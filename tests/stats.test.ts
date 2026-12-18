import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/stats/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));

// R3 without callings: might, nerve and wit start at 5 and gain 1 per level.
const expected = (level: number) => {
  const attr = 5 + (level - 1);
  return {
    health: 60 + 10 * (level - 1) + 4 * attr,
    focus: 40 + 3 * (level - 1) + 3 * attr,
    ward: 100 + 2 * attr,
    attack: 4 + 1.5 * (level - 1) + attr + 0.5 * attr,
    defense: 2 + (level - 1) + 0.5 * attr,
  };
};

scenario('a level-1 and a level-5 taker have the stats R3 gives', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const ann = (await world.bot('ann')).self().id as EntityId;
  const bob = (await world.bot('bob')).self().id as EntityId;
  while (stats.level(bob) < 5) stats.addXp(bob, 100);
  expect(stats.level(bob)).toBe(5);
  for (const [id, level] of [
    [ann, 1],
    [bob, 5],
  ] as const) {
    const want = expected(level);
    const got = {
      health: stats.value(id, 'health'),
      focus: stats.value(id, 'focus'),
      ward: stats.value(id, 'ward'),
      attack: stats.value(id, 'attack'),
      defense: stats.value(id, 'defense'),
    };
    expect(got).toEqual(want);
  }
  expect(expected(1)).toEqual({ health: 80, focus: 55, ward: 110, attack: 11.5, defense: 4.5 });
});

scenario('a dead taker wakes at the Lychgate after 5 s, health and focus full, Ward unchanged (R4)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const alice = await world.bot('alice');
  const spawn = { x: alice.self().x, y: alice.self().y };
  expect(await alice.moveTo(spawn.x + 3, spawn.y)).toEqual({ ok: true });
  world.command('stats:set alice focus 5');
  world.command('stats:set alice ward 42');
  expect(world.command('stats:set alice health 0').ok).toBe(true);
  await world.advance({ seconds: 4.5 });
  expect(alice.self().x).toBe(spawn.x + 3); // still lying where it fell
  await world.advance({ seconds: 1 });
  await alice.waitFor(() => alice.self().x === spawn.x && alice.self().y === spawn.y, { what: 'the respawn' });
  const me = alice.self().id as EntityId;
  expect(stats.resource(me, 'health')).toEqual({ current: 80, max: 80 });
  expect(stats.resource(me, 'focus')).toEqual({ current: 55, max: 55 });
  expect(stats.resource(me, 'ward')?.current).toBe(42);
});
