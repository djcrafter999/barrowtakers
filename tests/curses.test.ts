import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import { Target } from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { Movement } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { enterBrinebarrow, party, pickUp, stacks } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/** Ticks a bot takes to walk `tiles` tiles east and back. */
async function walkTicks(world: TestWorld, bot: Bot, tiles: number): Promise<number> {
  const start = bot.self();
  const before = world.server.world.tick;
  expect(await bot.moveTo(start.x + tiles, start.y)).toEqual({ ok: true });
  const ticks = world.server.world.tick - before;
  expect(await bot.moveTo(start.x, start.y)).toEqual({ ok: true });
  return ticks;
}

scenario('Leaden: 1 stack and a 20% longer step per relic, dropping within a tick of a sale (R6, R7)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const speed = () => world.server.world.instanceOf(id)?.entities.get(id, Movement)?.speedMs;
  const plain = await walkTicks(world, ann, 10);
  expect(speed()).toBe(200);

  await pickUp(world, ann, R('gull_brooch'));
  expect(stacks(world, ann, R('curse_leaden'))).toBe(1);
  expect(speed()).toBe(240);
  const one = await walkTicks(world, ann, 10);
  expect(one / plain).toBeGreaterThan(1.15);
  expect(one / plain).toBeLessThan(1.25);

  await pickUp(world, ann, R('gull_brooch'));
  expect(stacks(world, ann, R('curse_leaden'))).toBe(2);
  expect(speed()).toBe(280);

  // Selling is the shop's job (#14); any removal from the bag counts the same.
  inventory.take(id, R('gull_brooch'), 1);
  expect(stacks(world, ann, R('curse_leaden'))).toBe(1);
  expect(speed()).toBe(240);
  inventory.take(id, R('gull_brooch'), 1);
  expect(stacks(world, ann, R('curse_leaden'))).toBe(0);
  expect(speed()).toBe(200);
});

scenario('Brine lowers max health 10% a stack; Feeble lowers attack 15% a stack (R8, R10)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.give(id, R('brine_torc'), 1);
  expect(stats.value(id, 'health')).toBeCloseTo(80 * 0.9);
  inventory.give(id, R('brine_torc'), 1);
  expect(stats.value(id, 'health')).toBeCloseTo(80 * 0.8);
  inventory.give(id, R('drowned_cup'), 1);
  expect(stats.value(id, 'attack')).toBeCloseTo(11.5 * 0.85);
  inventory.give(id, R('drowned_cup'), 2);
  expect(stacks(world, ann, R('curse_feeble'))).toBe(3); // at most 3
  expect(stats.value(id, 'attack')).toBeCloseTo(11.5 * (1 - 3 * 0.15));
});

scenario('Gnawing bites 1 per stack every 4 s and can kill (R9)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.give(id, R('whalebone_comb'), 2);
  await world.advance({ seconds: 8 });
  const h0 = stats.resource(id, 'health')?.current ?? 0;
  await world.advance({ seconds: 8 });
  expect(h0 - (stats.resource(id, 'health')?.current ?? 0)).toBe(4); // 2 bites of 2
  stats.set(id, 'health', 5);
  await world.advance({ seconds: 13 });
  expect(world.server.modules.use('combat').isDead(id)).toBe(true);
});

scenario('Wightsworn turns a wight onto its carrier and adds 10% attack (R11)', async (t) => {
  const world = await t.startGame(game, { seed: 4 });
  const npc = world.server.modules.use('npc');
  const stats = world.server.modules.use('stats');
  const [ann, bob] = await world.bots('ann', 'bob');
  await party(world, ann, bob);
  await enterBrinebarrow(world, ann);
  await enterBrinebarrow(world, bob);
  expect(await bob.moveTo(28, 31)).toEqual({ ok: true });
  const instance = world.server.world.instanceOf(ann.self().id as EntityId);
  if (instance === undefined) throw new Error('no instance');
  const wight = npc.spawn(instance, R('brine_wight'), { x: 21, y: 33, floor: 0 });
  if (wight === null) throw new Error('no room');
  await ann.waitFor(() => instance.entities.get(wight, Target)?.entity === ann.self().id, { what: 'the wight on ann', timeoutTicks: 40 });
  await pickUp(world, bob, R('sea_glass_eye'));
  expect(stacks(world, bob, R('curse_wightsworn'))).toBe(1);
  await bob.waitFor(() => instance.entities.get(wight, Target)?.entity === bob.self().id, { what: 'the wight on bob', timeoutTicks: 12 });
  expect(stats.value(bob.self().id as EntityId, 'attack')).toBeCloseTo(11.5 * 1.1);
});

scenario('a taker who logs out with a relic has its curse again on return (R6)', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  await pickUp(world, ann, R('brine_torc'));
  expect(stacks(world, ann, R('curse_brine'))).toBe(1);
  ann.close();
  await world.advance({ seconds: 2 });
  const again = await world.bot('ann');
  await world.advance({ ticks: 1 });
  expect(stacks(world, again, R('curse_brine'))).toBe(1);
  expect(world.server.modules.use('stats').value(again.self().id as EntityId, 'health')).toBeCloseTo(72);
});
