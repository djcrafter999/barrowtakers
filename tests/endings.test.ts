import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { Bot } from '@flagstone-engine/bots';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { Title } from '../modules/callings/shared.ts';
import { HESSEL, PELL, QUENNELL, REEVE, TALLOW } from '../map-scripts/marrowby.ts';
import { answer, finishQuest, openShopOf, sell, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/** What the NPC says first, and the answers offered. */
async function greeting(world: Parameters<typeof talkTo>[0], bot: Bot, npc: string, at: { x: number; y: number }) {
  await talkTo(world, bot, R(npc), at);
  const id = bot.self().id as EntityId;
  const open = world.server.world.instanceOf(id)?.entities.get(id, OpenDialogue);
  await bot.intent('dialogue:close', {});
  return { text: open?.text ?? '', choices: open?.choices ?? [] };
}

scenario('the ending changes how the Reeve, Tallow and Hessel greet a taker, and nothing else they offer', async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const [none, exposed, silent] = await world.bots('none', 'exp', 'sil');
  if (none === undefined || exposed === undefined || silent === undefined) throw new Error('no bots');
  for (const b of [none, exposed, silent]) {
    world.server.modules.use('callings').choose(b.self().id as EntityId, 'spade');
    finishQuest(world, b.self().id as EntityId, R('q_charter'));
  }
  flags.set(exposed.self().id as EntityId, 'ending_exposed', 1);
  flags.set(silent.self().id as EntityId, 'ending_silent', 1);

  const lines: [string, { x: number; y: number }, string, string][] = [
    ['reeve_hasket', REEVE, 'Not the Reeve any more', 'nothing said at the Cross'],
    ['corvin_tallow', TALLOW, 'Bad for business, honesty', 'Somebody got paid'],
    ['mother_hessel', HESSEL, 'I keep the salt and the charter both', 'You took his money'],
  ];
  for (const [npc, at, ex, si] of lines) {
    const plain = await greeting(world, none, npc, at);
    const a = await greeting(world, exposed, npc, at);
    const b = await greeting(world, silent, npc, at);
    expect([npc, plain.text.includes(ex) || plain.text.includes(si)]).toEqual([npc, false]);
    expect([npc, a.text.includes(ex), a.text.includes(si)]).toEqual([npc, true, false]);
    expect([npc, b.text.includes(si), b.text.includes(ex)]).toEqual([npc, true, false]);
    expect(a.choices).toEqual(plain.choices);
    expect(b.choices).toEqual(plain.choices);
  }
  // The ending greetings are copies of each hello with only the words changed, so they cannot drift.
  for (const file of ['dlg_reeve', 'dlg_tallow', 'dlg_hessel']) {
    const d = JSON.parse(readFileSync(fileURLToPath(new URL(`../content/dialogues/${file}.json`, import.meta.url)), 'utf8')) as {
      nodes: Record<string, { choices?: unknown }>;
    };
    expect([file, d.nodes.hello_exposed?.choices]).toEqual([file, d.nodes.hello?.choices]);
    expect([file, d.nodes.hello_silent?.choices]).toEqual([file, d.nodes.hello?.choices]);
  }
});

scenario('selling Quennell the 37th clean relic gives the title Keeper of the Catalogue; finishing the Laying gives Layer of Kings; others see the title on the name tag', async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const inventory = world.server.modules.use('inventory');
  const callings = world.server.modules.use('callings');
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  const id = ann.self().id as EntityId;
  callings.choose(id, 'spade');
  const clean = [...(world.server.world.project.content.get('items')?.keys() ?? [])].filter((i) => inventory.item(i)?.tags.includes('clean'));
  expect(clean).toHaveLength(37);
  for (const item of clean.slice(1)) flags.set(id, `cat_${(item.split(':')[1] ?? item).replace(/_clean$/, '')}`, 1);
  expect(callings.title(id)).toBeUndefined();

  // Thirty-six: one short. The last one, sold, makes the page whole.
  inventory.give(id, clean[0] as string, 1);
  await openShopOf(world, ann, R('ilberd_quennell'), QUENNELL);
  expect(await sell(world, ann, clean[0] as string)).toMatchObject({ paid: expect.any(Number) });
  await world.advance({ ticks: 1 });
  expect(flags.get(id, 'title_keeper')).toBe(1);
  expect(callings.title(id)).toBe('Keeper of the Catalogue');
  expect(ann.heard().some((l) => l.text.includes('You are a Keeper of the Catalogue'))).toBe(true);
  // The name tag: Bob, standing by, sees Ann's title.
  await bob.intent('dialogue:close', {});
  world.command(`teleport bob ${QUENNELL.x + 1} ${QUENNELL.y + 1}`);
  await world.advance({ ticks: 12 });
  const instance = world.server.world.instanceOf(id) as MapInstance;
  expect(instance.entities.get(id, Title)).toEqual({ title: 'Keeper of the Catalogue' });
  await bob.waitFor(() => bob.see(id)?.get(Title)?.title === 'Keeper of the Catalogue', { what: 'the title', timeoutTicks: 20 });

  // The Laying's reward: the first title in order wins.
  finishQuest(world, id, R('q_the_laying'));
  await world.advance({ ticks: 11 });
  expect(flags.get(id, 'title_layer_of_kings')).toBe(1);
  expect(instance.entities.get(id, Title)).toEqual({ title: 'Layer of Kings' });
});

scenario('after the Laying, Pell and Quennell point a taker at Wrath runs, the catalogue and carrying newer takers; before it they do not', async (t) => {
  const world = await t.startGame(game);
  const flags = world.server.modules.use('flags');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('callings').choose(id, 'spade');
  finishQuest(world, id, R('q_charter'));
  const asks: [string, { x: number; y: number }, string, string[]][] = [
    ['old_pell', PELL, "Saelred's laid. What now?", ['Wrath', 'take the new ones down']],
    ['ilberd_quennell', QUENNELL, 'What is left for a taker now?', ['catalogue', 'Wrath runs']],
  ];
  for (const [npc, at, ask] of asks) expect((await greeting(world, ann, npc, at)).choices).not.toContain(ask);
  flags.set(id, 'laid_saelred', 1);
  for (const [npc, at, ask, says] of asks) {
    expect((await greeting(world, ann, npc, at)).choices).toContain(ask);
    await talkTo(world, ann, R(npc), at);
    await answer(world, ann, ask);
    const text = world.server.world.instanceOf(id)?.entities.get(id, OpenDialogue)?.text ?? '';
    for (const s of says) expect([npc, text.includes(s)]).toEqual([npc, true]);
    await ann.intent('dialogue:close', {});
  }
});
