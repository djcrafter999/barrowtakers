import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../modules/callings/shared.ts';
import { enterBrinebarrow } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const SPADE = ['spadework', 'shore_up', 'bury', 'earthbreaker'].map(R);
const OTHERS = ['toll', 'knell', 'hush', 'passing_bell', 'sling_stone', 'pepper_shot', 'tripline', 'volley'].map(R);

scenario('a Spade learns its four skills at levels 1, 3, 6 and 10 and never another calling\'s (R2)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const skills = world.server.modules.use('skills');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  expect(skills.known(id)).toEqual([]);
  world.server.modules.use('callings').choose(id, 'spade');
  const seen: Record<number, string[]> = {};
  seen[1] = [...skills.known(id)];
  while (stats.level(id) < 10) {
    stats.addXp(id, stats.xpToNext(stats.level(id)));
    await world.advance({ ticks: 1 });
    seen[stats.level(id)] = [...skills.known(id)];
  }
  expect(seen[1]).toEqual(SPADE.slice(0, 1));
  expect(seen[2]).toEqual(SPADE.slice(0, 1));
  expect(seen[3]).toEqual(SPADE.slice(0, 2));
  expect(seen[5]).toEqual(SPADE.slice(0, 2));
  expect(seen[6]).toEqual(SPADE.slice(0, 3));
  expect(seen[9]).toEqual(SPADE.slice(0, 3));
  expect(seen[10]).toEqual(SPADE);
  for (const s of OTHERS) expect(skills.knows(id, s)).toBe(false);

  // A skill of another calling given by hand is gone on the next entry.
  skills.learn(id, R('toll'));
  await world.restart();
  const again = await world.bot('ann');
  await world.advance({ ticks: 2 });
  expect(world.server.modules.use('skills').known(again.self().id as EntityId)).toEqual(SPADE);
});

scenario('Bury holds a wight still for 2 s; Shore Up gives +6 defense for 8 s', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const stats = world.server.modules.use('stats');
  const skills = world.server.modules.use('skills');
  const npc = world.server.modules.use('npc');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('callings').choose(id, 'spade');
  while (stats.level(id) < 6) stats.addXp(id, stats.xpToNext(stats.level(id)));
  await world.advance({ ticks: 1 });
  stats.addModifier(id, { source: 'test', target: 'health', add: 10_000 });
  stats.restore(id);

  const before = stats.value(id, 'defense');
  expect(await ann.intent('skills:use', { skill: R('shore_up') })).toEqual({ ok: true });
  expect(stats.value(id, 'defense')).toBe(before + 6);
  await world.advance({ seconds: 8.2 });
  expect(stats.value(id, 'defense')).toBe(before);

  await enterBrinebarrow(world, ann);
  const instance = world.server.world.instanceOf(id) as MapInstance;
  const me = ann.self();
  const wight = npc.spawn(instance, R('brine_wight'), { x: me.x + 1, y: me.y, floor: me.floor ?? 0 }) as EntityId;
  stats.addModifier(wight, { source: 'test', target: 'health', add: 10_000 });
  stats.restore(wight);
  expect(await ann.intent('combat:target', { entity: wight })).toEqual({ ok: true });
  await world.advance({ seconds: 2.5 }); // cooldown of the global kind, and let it settle
  expect(await ann.intent('skills:use', { skill: R('bury'), entity: wight })).toEqual({ ok: true });
  expect(skills.prevented(wight, 'move')).toBe(true);
  expect(skills.prevented(wight, 'cast')).toBe(true);
  // Step away: a free wight would follow at once; a buried one stays put for 2 s.
  const at = instance.entities.get(wight, Position);
  await ann.intent('core:moveTo', { x: me.x - 2, y: me.y, floor: me.floor ?? 0 });
  await world.advance({ seconds: 1.8 });
  expect(instance.entities.get(wight, Position)).toMatchObject({ x: at?.x, y: at?.y });
  await world.advance({ seconds: 0.4 });
  expect(skills.prevented(wight, 'move')).toBe(false);
  await world.advance({ seconds: 2 });
  const after = instance.entities.get(wight, Position);
  expect(after?.x !== at?.x || after?.y !== at?.y).toBe(true);
});
