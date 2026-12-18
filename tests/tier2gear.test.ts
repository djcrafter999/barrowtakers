import { fileURLToPath } from 'node:url';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { CRAY, HESSEL } from '../map-scripts/marrowby.ts';
import type {} from '../modules/callings/shared.ts';
import { answer, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

// docs/content.md, Gear (M4 rows): Cray's stock after the cap, boots and coat.
const TIER2 = [
  { item: 'barrow_mattock', slot: 'main_hand', price: 150, mods: { attack: 8, might: 1 } },
  { item: 'lych_bell', slot: 'main_hand', price: 150, mods: { attack: 6, focus: 25, nerve: 1 } },
  { item: 'gutstring_sling', slot: 'main_hand', price: 150, mods: { attack: 8, wit: 1 } },
  { item: 'coffin_lid_buckler', slot: 'off_hand', price: 140, mods: { defense: 5 } },
  { item: 'iron_cap', slot: 'head', price: 120, mods: { defense: 3, health: 15 } },
  { item: 'hobnail_boots', slot: 'feet', price: 120, mods: { defense: 3, nerve: 1 } },
] as const;

scenario('a taker buys each tier 2 piece from Cray and wears it for its stats', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.addCurrency(id, 2_000);
  const slots = () => world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? [];

  await talkTo(world, ann, R('tobin_cray'), CRAY);
  await answer(world, ann, 'Show me your iron.');
  for (const [i, piece] of TIER2.entries()) {
    const money = inventory.currency(id);
    expect(await ann.intent('shops:buy', { index: 3 + i }), piece.item).toEqual({ ok: true });
    expect(inventory.currency(id)).toBe(money - piece.price);
    // Bare-handed and bare-headed: each piece's own stats.
    for (const [slot, item] of Object.entries(inventory.equipped(id)))
      if (item !== undefined && item !== null) expect(await ann.intent('inventory:move', { from: { equip: slot }, to: { bag: slots().findIndex((s) => s === null) } })).toEqual({ ok: true });
    const before = Object.fromEntries(Object.keys(piece.mods).map((m) => [m, stats.value(id, m)]));
    const at = slots().findIndex((s) => s?.item === R(piece.item));
    expect(await ann.intent('inventory:move', { from: { bag: at }, to: { equip: piece.slot } }), piece.item).toEqual({ ok: true });
    expect((inventory.equipped(id) as Record<string, string | undefined>)[piece.slot]).toBe(R(piece.item));
    for (const [m, add] of Object.entries(piece.mods)) expect(stats.value(id, m) - (before[m] ?? 0), `${piece.item} ${m}`).toBeGreaterThanOrEqual(add);
  }
});

scenario("Hessel sells a Strong Tonic for 35 groats, and it restores 120 health", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.addCurrency(id, 100);
  stats.addModifier(id, { source: 'test', target: 'health', add: 500 });
  stats.restore(id);
  await talkTo(world, ann, R('mother_hessel'), HESSEL);
  await answer(world, ann, 'I need tonics.');
  const money = inventory.currency(id);
  expect(await ann.intent('shops:buy', { index: 2 })).toEqual({ ok: true });
  expect(inventory.currency(id)).toBe(money - 35);
  const max = stats.resource(id, 'health')?.max ?? 0;
  stats.set(id, 'health', max - 300);
  const slot = (world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? []).findIndex((s) => s?.item === R('tonic_large'));
  expect(await ann.intent('inventory:use', { bag: slot })).toEqual({ ok: true });
  expect(stats.resource(id, 'health')?.current).toBe(max - 180);
});
