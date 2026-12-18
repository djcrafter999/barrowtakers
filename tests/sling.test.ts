import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { Position } from '@flagstone-engine/sim';
import { SkillLanded } from '@flagstone-engine/skills/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/callings/shared.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('Sling Stone hits at 6 tiles; Tripline holds every wight in its circle for 3 s; Volley hits a radius-2 circle', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const skills = world.server.modules.use('skills');
  const npc = world.server.modules.use('npc');
  const combat = world.server.modules.use('combat');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('callings').choose(id, 'sling');
  while (stats.level(id) < 10) stats.addXp(id, stats.xpToNext(stats.level(id)));
  stats.addModifier(id, { source: 'test', target: 'health', add: 100_000 });
  stats.addModifier(id, { source: 'test', target: 'focus', add: 1_000 });
  stats.restore(id);
  world.command('teleport ann 20 30');
  await world.advance({ ticks: 3 });
  const instance = world.server.world.instanceOf(id) as MapInstance;
  const landed: { skill: string; targets: readonly number[] }[] = [];
  instance.events.on(SkillLanded, (e) => {
    if (e.caster === id) landed.push(e);
  });
  const wights: EntityId[] = [];
  const wight = (x: number, y: number) => {
    const w = npc.spawn(instance, R('brine_wight'), { x, y, floor: 0 }) as EntityId;
    stats.addModifier(w, { source: 'test', target: 'health', add: 100_000 });
    stats.restore(w);
    wights.push(w);
    return w;
  };
  const clear = () => {
    for (const w of wights.splice(0)) npc.despawn(w);
    landed.length = 0;
  };

  // Sling Stone flies 6 tiles and lands on its target.
  const far = wight(26, 30);
  expect(await ann.intent('skills:use', { skill: R('sling_stone'), entity: far })).toEqual({ ok: true });
  await world.advance({ seconds: 0.8 });
  expect(landed.find((l) => l.skill === R('sling_stone'))?.targets).toEqual([far]);
  expect(stats.resource(far, 'health')?.current).toBeLessThan(stats.resource(far, 'health')?.max ?? 0);
  clear();

  // Tripline at (26,30): three wights around it are held, one two tiles out is not.
  await world.advance({ seconds: 1 }); // past the global cooldown
  const held = [wight(25, 29), wight(26, 30), wight(27, 31)];
  const free = wight(28, 30);
  for (const w of [...held, free]) combat.setTarget(w, id);
  expect(await ann.intent('skills:use', { skill: R('tripline'), x: 26, y: 30 })).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  for (const w of held) expect(skills.prevented(w, 'move')).toBe(true);
  expect(skills.prevented(free, 'move')).toBe(false);
  const pinned = held.map((w) => ({ ...instance.entities.get(w, Position) }));
  await world.advance({ seconds: 2.8 });
  for (const [i, w] of held.entries()) expect(instance.entities.get(w, Position)).toMatchObject({ x: pinned[i]?.x, y: pinned[i]?.y });
  await world.advance({ seconds: 0.4 });
  for (const w of held) expect(skills.prevented(w, 'move')).toBe(false);
  clear();

  // Volley on (26,30): radius 2 reaches (26,30), (28,30) and (27,32), not (29,30) or (28,32).
  world.command('teleport ann 20 30');
  await world.advance({ ticks: 2 });
  const inside = [wight(26, 30), wight(28, 30), wight(27, 32)];
  const outside = [wight(29, 30), wight(28, 32)];
  for (const w of [...inside, ...outside]) {
    stats.addModifier(w, { source: 'test-root', target: 'attack', add: -1000 });
    skills.applyStatus(w, R('buried'));
  }
  expect(await ann.intent('skills:use', { skill: R('volley'), x: 26, y: 30 })).toEqual({ ok: true });
  await world.advance({ seconds: 1.2 });
  const hit = landed.find((l) => l.skill === R('volley'))?.targets ?? [];
  expect([...hit].sort()).toEqual([...inside].sort());
  for (const w of outside) expect(hit).not.toContain(w);
});
