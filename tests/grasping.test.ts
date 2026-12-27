import { fileURLToPath } from 'node:url';
import { Bag, GroundItem } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { TALLOW } from '../map-scripts/marrowby.ts';
import { cleanse, openShopOf, sell, trade } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const HELM = R('hrothmund_helm');
const VEIL = R('aelfrun_veil');

scenario('a grasping relic will not go to Tallow, crawls back when dropped, but leaves by trade and by cleansing (R13)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const flags = world.server.modules.use('flags');
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  const a = ann.self().id as EntityId;
  const b = bob.self().id as EntityId;
  for (const id of [a, b]) {
    stats.addModifier(id, { source: 'test', target: 'health', add: 5000 });
    stats.restore(id);
  }
  inventory.give(a, HELM, 1);
  inventory.give(a, VEIL, 1);

  // Tallow refuses it (R24).
  await openShopOf(world, ann, R('corvin_tallow'), TALLOW);
  expect(await sell(world, ann, HELM)).toEqual({ refused: true, kept: 1 });

  // Dropping it is refused: it stays in the bag, and nothing lies on the ground.
  const instance = world.server.world.instanceOf(a);
  const slot = instance?.entities.get(a, Bag)?.slots.findIndex((s) => s?.item === HELM) ?? -1;
  expect(await ann.intent('inventory:drop', { bag: slot })).toEqual({ ok: false, code: 'grasping' });
  await world.advance({ ticks: 1 });
  expect(inventory.count(a, HELM)).toBe(1);
  const ground = instance?.entities.with(GroundItem).filter((e) => instance.entities.get(e, GroundItem)?.item === HELM) ?? [];
  expect(ground).toEqual([]);
  expect(ann.heard().some((l) => l.text === "The Salt-King's Helm crawls back into your pack.")).toBe(true);

  // Traded, it stays with Bob.
  world.command('teleport ann 30 30');
  world.command('teleport bob 31 30');
  await world.advance({ ticks: 2 });
  await trade(world, ann, bob, [HELM]);
  await world.advance({ ticks: 2 });
  expect(inventory.count(a, HELM)).toBe(0);
  expect(inventory.count(b, HELM)).toBe(1);

  // Cleansed (regalia need name-rank 18, R28), the other one leaves as its clean twin and does not crawl back.
  for (let i = 0; i < 18; i++) flags.set(a, `name_test_${i}`, 1);
  inventory.addCurrency(a, 500);
  await cleanse(world, ann, VEIL);
  await world.advance({ ticks: 2 });
  expect(inventory.count(a, VEIL)).toBe(0);
  expect(inventory.count(a, `${VEIL}_clean`)).toBe(1);
});

scenario('Tallow buys every cursed relic that does not grasp, and no grasping one (R13, R24)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const buys = world.server.modules.use('shops').shop(R('shop_tallow'))?.buys;
  const listed = new Set(typeof buys === 'object' ? (buys.items ?? []) : []);
  const ids = [...(world.server.project.content.get('items')?.keys() ?? [])];
  const cursed = ids.filter((id) => inventory.item(id)?.tags.includes('cursed'));
  expect(cursed.length).toBeGreaterThan(0);
  for (const id of cursed) expect([id, listed.has(id)]).toEqual([id, !inventory.item(id)?.tags.includes('grasping')]);
});
