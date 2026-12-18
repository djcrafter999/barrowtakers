import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { enterBrinebarrow, party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/** Raises a wight next to the bot and returns its maximum health. */
function raiseWight(world: TestWorld, who: EntityId): number {
  const instance = world.server.world.instanceOf(who) as MapInstance;
  const tile = instance.findFreeTile({ x: 24, y: 34, floor: 0 });
  if (tile === null) throw new Error('no room');
  const wight = world.server.modules.use('npc').spawn(instance, R('brine_wight'), { x: tile.x, y: tile.y, floor: 0 });
  if (wight === null) throw new Error('no wight');
  const health = world.server.modules.use('stats').resource(wight, 'health');
  expect(health?.current).toBe(health?.max);
  return health?.max ?? 0;
}

scenario('a wight rising in a 3-taker instance has 150% health; in a 1-taker instance 100% (R37)', async (t) => {
  const world = await t.startGame(game);
  const [ann, bob, cid, dee] = await world.bots('ann', 'bob', 'cid', 'dee');
  await enterBrinebarrow(world, dee);
  const alone = raiseWight(world, dee.self().id as EntityId);
  expect(alone).toBeGreaterThan(0);

  await party(world, ann, bob, cid);
  for (const b of [ann, bob, cid]) await enterBrinebarrow(world, b);
  expect(world.server.world.instanceOf(ann.self().id as EntityId)).toBe(world.server.world.instanceOf(cid.self().id as EntityId));
  expect(raiseWight(world, ann.self().id as EntityId)).toBe(Math.round(alone * 1.5));

  // The Claimant keeps its own rule (R19): not scaled.
  world.server.modules.use('inventory').give(bob.self().id as EntityId, R('gull_brooch'), 1);
  await world.advance({ seconds: 1.1 });
  expect(world.command('curses:claim bob').ok).toBe(true);
  const c = world.server.modules.use('curses').claimant(bob.self().id as EntityId) as EntityId;
  const stats = world.server.modules.use('stats');
  // Level 3 (carrier 1 + 2): 108 health, x3 (R19).
  expect(stats.resource(c, 'health')?.max).toBe(3 * 108);
});
