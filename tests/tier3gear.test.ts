import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { CRAY } from '../map-scripts/marrowby.ts';
import type {} from '../modules/callings/shared.ts';
import { answer, talkTo } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

// docs/content.md, Gear (M5 rows): Cray's stock after the tier 1 and tier 2 pieces.
const TIER3 = [
  { item: 'kingsbane_spade', slot: 'main_hand', price: 520, mods: { attack: 14, might: 2 } },
  { item: 'tenor_bell', slot: 'main_hand', price: 520, mods: { attack: 10, focus: 40, nerve: 2 } },
  { item: 'bone_sling', slot: 'main_hand', price: 520, mods: { attack: 13, wit: 2 } },
  { item: 'barrowmail', slot: 'chest', price: 450, mods: { defense: 9, health: 60 } },
  { item: 'gravewarden_helm', slot: 'head', price: 400, mods: { defense: 6, ward: 10 } },
  { item: 'wightwalker_boots', slot: 'feet', price: 400, mods: { defense: 5, nerve: 2 } },
] as const;

scenario('a taker buys each tier 3 piece from Cray and wears it for its stats', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  inventory.addCurrency(id, 5_000);
  const slots = () => world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots ?? [];

  await talkTo(world, ann, R('tobin_cray'), CRAY);
  await answer(world, ann, 'Show me your iron.');
  for (const [i, piece] of TIER3.entries()) {
    const money = inventory.currency(id);
    expect(await ann.intent('shops:buy', { index: 9 + i }), piece.item).toEqual({ ok: true });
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

scenario('the tier 3 pieces drop where docs/content.md says: guardians roll the armour, the twins and Saelred the weapons', async (t) => {
  await t.startGame(game); // the tables load
  const items = (id: string) => {
    const tb = JSON.parse(readFileSync(new URL(`../content/loot_tables/${id}.json`, import.meta.url), 'utf8')) as { entries?: { item: string }[]; always?: { item: string }[] };
    return [...(tb?.entries ?? []), ...(tb?.always ?? [])].map((e) => e.item.replace('barrowtakers:', ''));
  };
  for (const g of ['loot_guardian_t3', 'loot_guardian_long']) expect(items(g)).toEqual(expect.arrayContaining(['barrowmail', 'gravewarden_helm', 'wightwalker_boots']));
  expect(items('loot_twins')).toEqual(expect.arrayContaining(['kingsbane_spade', 'tenor_bell', 'bone_sling', 'twin_circlets']));
  expect(items('loot_saelred_gear')).toEqual(['kingsbane_spade', 'tenor_bell', 'bone_sling', 'barrowmail']);
  for (const k of ['loot_cyneward', 'loot_eadric']) expect(items(k)).toContain('barrowmail');
});
