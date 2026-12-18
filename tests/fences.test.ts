import { fileURLToPath } from 'node:url';
import { Bag } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/dialogue/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/shops/shared';
import type {} from '../modules/curses/shared.ts';
import type { EntityId } from '@flagstone-engine/schema';
import type { Bot } from '@flagstone-engine/bots';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { openShopOf, sell } from './helpers.ts';
import { QUENNELL, TALLOW } from '../map-scripts/marrowby.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('Tallow buys cursed relics at 35% and refuses clean ones; Quennell buys clean ones at full value and refuses cursed ones (R24, R25)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const shops = world.server.modules.use('shops');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  for (const r of ['gull_brooch', 'gull_brooch_clean', 'brine_torc', 'hrothmund_helm', 'tonic_small']) inventory.give(id, R(r), 1);

  await openShopOf(world, ann, R('corvin_tallow'), TALLOW);
  expect(shops.current(id)).toBeDefined();
  expect(await sell(world, ann, R('gull_brooch'))).toEqual({ paid: 12 }); // 35 x 0.35, rounded down
  expect(await sell(world, ann, R('brine_torc'))).toEqual({ paid: 14 }); // 40 x 0.35
  expect(await sell(world, ann, R('gull_brooch_clean'))).toEqual({ refused: true, kept: 1 });
  expect(await sell(world, ann, R('hrothmund_helm'))).toEqual({ refused: true, kept: 1 }); // grasping
  expect(await sell(world, ann, R('tonic_small'))).toEqual({ refused: true, kept: 1 });
  expect(shops.shop(R('shop_tallow'))?.stock ?? []).toEqual([]);

  inventory.give(id, R('gull_brooch'), 1);
  await openShopOf(world, ann, R('ilberd_quennell'), QUENNELL);
  // Full value, and half again on a day Quennell's patrons commission Leaden (R26; the seeded roll decides).
  const bonus = world.server.modules.use('curses').commissioned('leaden') ? 17 : 0;
  expect(await sell(world, ann, R('gull_brooch_clean'))).toEqual({ paid: 35 + bonus });
  expect(await sell(world, ann, R('gull_brooch'))).toEqual({ refused: true, kept: 1 });
  expect(await sell(world, ann, R('hrothmund_helm'))).toEqual({ refused: true, kept: 1 });
  expect(shops.shop(R('shop_quennell'))?.stock ?? []).toEqual([]);
});

scenario('selling a cursed relic lifts its curse within a tick (R6)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const skills = world.server.modules.use('skills');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.give(id, R('gull_brooch'), 1);
  await world.advance({ ticks: 1 });
  const leaden = () => skills.statuses(id).find((s) => s.id === R('curse_leaden'))?.stacks ?? 0;
  expect(leaden()).toBe(1);
  await openShopOf(world, ann, R('corvin_tallow'), TALLOW);
  expect(await sell(world, ann, R('gull_brooch'))).toEqual({ paid: 12 });
  await world.advance({ ticks: 1 });
  expect(leaden()).toBe(0);
});
