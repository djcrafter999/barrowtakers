import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { relicInfo } from '../modules/curses/relics.ts';
import { TALLOW } from '../map-scripts/marrowby.ts';
import { cleanse, openShopOf, pickUp, sell, trade } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('XP comes only from kills, cleansing and quests: lifting, selling, trading and hawking give none; a weight-3 rite gives 45 (R30, R47)', async (t) => {
  const world = await t.startGame(game);
  const stats = world.server.modules.use('stats');
  const flags = world.server.modules.use('flags');
  const inventory = world.server.modules.use('inventory');
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  const a = ann.self().id as EntityId;
  const b = bob.self().id as EntityId;
  // XP as one number across level-ups.
  const total = (id: EntityId) => {
    let sum = stats.xp(id);
    for (let l = 1; l < stats.level(id); l++) sum += stats.xpToNext(l);
    return sum;
  };
  const both = () => [total(a), total(b)];
  const start = both();

  // Lifting: a relic picked up off the ground.
  await pickUp(world, ann, R('gull_brooch'));
  await pickUp(world, ann, R('twin_rings'));
  await pickUp(world, ann, R('drowned_cup'));
  await world.advance({ ticks: 2 });
  expect(inventory.count(a, R('gull_brooch'))).toBe(1);
  expect(both()).toEqual(start);

  // Hawking at the Cross.
  world.command('teleport ann 30 30 0 barrowtakers:marrowby');
  await world.advance({ seconds: 1 });
  expect((await ann.command('curses:hawk 1 20')).ok).toBe(true);
  await world.advance({ ticks: 2 });
  expect(both()).toEqual(start);

  // Trading the brooch to Bob, and Bob selling it to Tallow.
  world.command('teleport bob 31 30 0 barrowtakers:marrowby');
  await world.advance({ seconds: 1 });
  await trade(world, ann, bob, [R('gull_brooch')]);
  expect(inventory.count(b, R('gull_brooch'))).toBe(1);
  expect(both()).toEqual(start);
  await openShopOf(world, bob, R('corvin_tallow'), TALLOW);
  expect(await sell(world, bob, R('gull_brooch'))).toMatchObject({ paid: expect.any(Number) });
  await world.advance({ ticks: 2 });
  expect(both()).toEqual(start);

  // Cleansing a weight-3 relic (rank 18: eighteen real names first) gives 15 per weight point.
  const named = [...(world.server.world.project.content.get('items')?.keys() ?? [])]
    .filter((i) => i !== R('twin_rings') && relicInfo(inventory.item(i)?.tags)?.cursed === true && relicInfo(inventory.item(i)?.tags)?.whispers !== undefined)
    .map((i) => `name_${i.split(':')[1]}`);
  for (const f of named.slice(0, 18)) flags.set(a, f, 1);
  flags.set(a, 'name_rank', 18);
  inventory.addCurrency(a, 500);
  expect(relicInfo(inventory.item(R('twin_rings'))?.tags)).toMatchObject({ weight: 3 });
  await cleanse(world, ann, R('twin_rings'));
  expect(both()).toEqual([(start[0] ?? 0) + 45, start[1]]);
});
