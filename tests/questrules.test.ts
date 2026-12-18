import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const read = (...p: string[]) => readFileSync(join(game, ...p), 'utf8');

/** story.md's quests: id, milestone, giver and prerequisites, from each quest's heading and Giver line. */
function storyQuests() {
  const text = read('docs', 'story.md');
  const out = new Map<string, { milestone: number; giver: string; requires: string[] }>();
  const parts = text.split(/^### `barrowtakers:(q_\w+)` - .*\(.*milestone M(\d)\)\s*$/m);
  for (let i = 1; i + 2 < parts.length + 1; i += 3) {
    const [id, m, body = ''] = [parts[i], parts[i + 1], parts[i + 2]];
    if (id === undefined || m === undefined) continue;
    const giver = /\*\*Giver:\*\* ([^.(]+?)[.(\n]/.exec(body)?.[1]?.trim() ?? '';
    const pre = /\*\*Prerequisite:\*\*([\s\S]*?)\.(\s|$)/.exec(body)?.[1] ?? '';
    // "(not ...)" notes name quests that are not prerequisites.
    const requires = [...pre.replace(/\(not[^)]*\)/g, '').matchAll(/q_\w+/g)].map((x) => R(x[0]));
    out.set(R(id), { milestone: Number(m), giver, requires });
  }
  return out;
}

/** Each dialogue's `startQuest` actions, wherever they sit (node `do`, choice `do`). */
function starts(node: unknown, found: string[] = []): string[] {
  if (Array.isArray(node)) for (const n of node) starts(n, found);
  else if (node !== null && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'startQuest' && typeof v === 'string') found.push(v);
      else starts(v, found);
    }
  }
  return found;
}

scenario('quests start only from dialogue: each has exactly one starting dialogue, its giver, and the prerequisites story.md lists (R45)', async (t) => {
  const world = await t.startGame(game);
  const quests = world.server.modules.use('quests');
  const story = storyQuests();
  const ids = [...(world.server.project.content.get('quests')?.keys() ?? [])].sort();
  expect(ids.length).toBeGreaterThan(10);

  // Every quest story.md puts in M1-M3 is in the game, every quest in the game is in story.md,
  // and none is from a milestone after M4 (M4's arrive issue by issue).
  const due = [...story].filter(([, q]) => q.milestone <= 3).map(([id]) => id).sort();
  expect(ids).toEqual(expect.arrayContaining(due));
  for (const id of ids) expect([id, (story.get(id)?.milestone ?? 99) <= 4]).toEqual([id, true]);

  // Who starts what.
  const startedBy = new Map<string, string[]>();
  for (const file of readdirSync(join(game, 'content', 'dialogues'))) {
    const d = JSON.parse(read('content', 'dialogues', file)) as { npc?: string };
    for (const q of starts(d)) startedBy.set(q, [...(startedBy.get(q) ?? []), d.npc ?? file]);
  }
  const npcs = world.server.modules.use('npc');
  for (const id of ids) {
    const by = [...new Set(startedBy.get(id) ?? [])];
    expect([id, by.length]).toEqual([id, 1]);
    const s = story.get(id);
    // story.md may shorten a name ("Reeve Hasket" for "Reeve Osric Hasket").
    const name = npcs.npc(by[0] ?? '')?.name ?? '';
    expect([id, (s?.giver ?? '?').split(' ').every((w) => name.split(/[\s,]+/).includes(w))]).toEqual([id, true]);
    expect([id, [...(quests.quest(id)?.requires?.quests ?? [])].sort()]).toEqual([id, [...(s?.requires ?? [])].sort()]);
  }

  // No script or module starts a quest itself.
  for (const dir of ['scripts', 'modules']) {
    const files = readdirSync(join(game, dir), { recursive: true }).map(String).filter((f) => f.endsWith('.ts'));
    for (const f of files) expect([f, /\.start\(\s*\w+\s*,|startQuest/.test(read(dir, f))]).toEqual([f, false]);
  }
});
