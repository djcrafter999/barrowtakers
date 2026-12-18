import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { enterBrinebarrow, instanceKey } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

const wakeOf = (world: TestWorld, bot: Bot) => world.server.modules.use('barrows').wake(world.server.world.instanceOf(bot.self().id as EntityId) as MapInstance);

/** Ann in Brinebarrow at Wake 40 with a relic, then logged out. */
async function inAndOut(world: TestWorld) {
  const ann = await world.bot('ann');
  await enterBrinebarrow(world, ann);
  const a = ann.self().id as EntityId;
  world.server.modules.use('inventory').give(a, R('gull_brooch'), 1);
  expect(world.command('barrows:wake ann 40').ok).toBe(true);
  await world.advance({ ticks: 2 });
  const key = instanceKey(world, ann);
  const ward = world.server.modules.use('stats').resource(a, 'ward')?.current;
  const wake = wakeOf(world, ann);
  ann.close();
  return { key, ward, wake };
}


scenario('a taker who logs out in Brinebarrow and back within 5 minutes is in the same instance, Wake and Ward unchanged (R31, R16)', async (t) => {
  const world = await t.startGame(game);
  const { key, ward, wake } = await inAndOut(world);
  await world.advance({ seconds: 4 * 60 + 50 });
  const back = await world.bot('ann');
  await world.advance({ ticks: 2 });
  expect(back.mapId()).toBe(R('brinebarrow'));
  expect(instanceKey(world, back)).toBe(key);
  expect(wakeOf(world, back)).toBe(wake); // an empty barrow does not stir
  // Ward did not drain while away (weight 1 would have cost 2 in those minutes).
  expect(world.server.modules.use('stats').resource(back.self().id as EntityId, 'ward')?.current).toBe(ward);
});

scenario('after 6 minutes away the barrow has been released: a fresh instance at Wake 0 (R31)', async (t) => {
  const world = await t.startGame(game);
  const { key } = await inAndOut(world);
  await world.advance({ seconds: 6 * 60 });
  expect(world.server.world.instances.list().some((i) => i.key === key)).toBe(false);
  const back = await world.bot('ann');
  await world.advance({ ticks: 2 });
  expect(back.mapId()).toBe(R('brinebarrow'));
  expect(wakeOf(world, back)).toBe(0);
});
