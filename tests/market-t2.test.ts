import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { QUENNELL, TALLOW } from '../map-scripts/marrowby.ts';
import { cleanse, offer, openShopOf, sell, trade } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const DAYS = 3;

/** Houndbarrow's and Ashbarrow's non-grasping relics (tier 2, weight 2, cleanse rank 8). */
const TIER2 = ['hound_collar', 'fang_necklace', 'bone_whistle', 'iron_leash', 'hunt_horn', 'ash_ring', 'ember_bowl', 'char_knife', 'cinder_beads', 'smoke_glass'];

/** Act 1's relics that hold names: Brinebarrow's five, then Reedbarrow's. */
const ACT1_NAMES = ['gull_brooch', 'brine_torc', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye', 'silt_mirror', 'eel_bangle', 'otter_pin', 'heron_quill', 'reed_circlet'];

/**
 * Issue #59: the tier 2 market. Takers below rank 8 cannot cleanse a tier 2
 * relic, so the most it is worth to them is Tallow's price; a taker at rank 8
 * can cleanse it and sell it clean to Quennell. Each day, for each relic, the
 * game itself prices both sides: a rank-5 taker sells a copy to Tallow (the
 * seller's floor) and a rank-8 taker cleanses a copy and sells it clean (the
 * buyer's ceiling: Quennell's pay, commissions included, less the rite fee).
 * Then a rank-5 taker trades the relic to the rank-8 one, through the trade
 * window, at a price that splits the gap by a haggle drawn from a seeded
 * sequence (30-70% of the gap to the seller). Reported: the average trade
 * price as a share of value (design.md, Economy: about 45-55%).
 */
scenario(
  `tier 2 market: over ${DAYS} market days, takers below rank 8 sell tier 2 relics to takers at rank 8 for 40-60% of value on average`,
  async (t) => {
    const world = await t.startGame(game, { seed: 59 });
    const inventory = world.server.modules.use('inventory');
    const flags = world.server.modules.use('flags');
    const curses = world.server.modules.use('curses');
    const [sam, bea, cal] = (await world.bots('sam', 'bea', 'cal')) as [Bot, Bot, Bot];
    const id = (b: Bot) => b.self().id as EntityId;
    for (const [b, rank] of [[sam, 5], [bea, 8], [cal, 5]] as const) {
      world.server.modules.use('callings').choose(id(b), 'spade');
      flags.set(id(b), 'charter_tier', 2);
      // Name-rank counts the names learned (R29): the first `rank` of Act 1's.
      for (const relic of ACT1_NAMES.slice(0, rank)) flags.set(id(b), `name_${relic}`, 1);
      flags.set(id(b), 'name_rank', rank);
      inventory.addCurrency(id(b), 20_000);
    }
    world.command('teleport sam 26 22 0 barrowtakers:marrowby');
    world.command('teleport bea 27 22 0 barrowtakers:marrowby');
    world.command('teleport cal 28 22 0 barrowtakers:marrowby');
    await world.advance({ seconds: 1 });

    // Below rank 8 the Saltwell will not take a tier 2 relic (R28).
    inventory.give(id(cal), R('hound_collar'), 1);
    const listed = (await offer(world, cal)).find((o) => o.item === R('hound_collar'));
    expect(listed?.needs).toBe(8);
    expect((await cal.intent('curses:cleanse', { slot: listed?.slot ?? 0 })).ok).toBe(false);
    inventory.take(id(cal), R('hound_collar'), 1);
    await cal.intent('dialogue:close', {});

    let haggle = 59;
    const nextSplit = () => {
      haggle = (haggle * 1103515245 + 12345) % 2147483648;
      return 0.3 + 0.4 * (haggle / 2147483648);
    };
    const rows: { day: number; relic: string; value: number; fence: number; ceiling: number; price: number; commissioned: boolean }[] = [];
    for (let day = 1; day <= DAYS; day++) {
      if (day > 1) world.command('curses:market roll');
      await world.advance({ ticks: 1 });
      const families = curses.market().families as string[];
      for (const relic of TIER2) {
        const item = inventory.item(R(relic));
        const value = item?.value ?? 0;
        // The seller's floor: Tallow's price.
        inventory.give(id(cal), R(relic), 1);
        await openShopOf(world, cal, R('corvin_tallow'), TALLOW);
        const fence = (await sell(world, cal, R(relic))).paid ?? 0;
        await cal.intent('dialogue:close', {});
        // The buyer's ceiling: cleanse a copy, sell it clean.
        inventory.give(id(bea), R(relic), 1);
        const before = inventory.currency(id(bea));
        await cleanse(world, bea, R(relic));
        await openShopOf(world, bea, R('ilberd_quennell'), QUENNELL);
        await sell(world, bea, R(`${relic}_clean`));
        await bea.intent('dialogue:close', {});
        const ceiling = inventory.currency(id(bea)) - before;
        // The trade: rank 5 hands the relic over, rank 8 pays.
        inventory.give(id(sam), R(relic), 1);
        const price = Math.round(fence + nextSplit() * Math.max(0, ceiling - fence));
        world.command('teleport sam 26 22 0 barrowtakers:marrowby');
        world.command('teleport bea 27 22 0 barrowtakers:marrowby');
        await world.advance({ ticks: 2 });
        const had = inventory.currency(id(sam));
        await trade(world, sam, bea, [R(relic)], price);
        await world.advance({ ticks: 2 });
        expect(inventory.currency(id(sam)) - had).toBe(price);
        expect(inventory.count(id(bea), R(relic))).toBe(1);
        inventory.take(id(bea), R(relic), 1);
        const commissioned = (item?.tags ?? []).some((tag) => families.includes(tag));
        rows.push({ day, relic, value, fence, ceiling, price, commissioned });
      }
    }

    const share = (r: (typeof rows)[number]) => r.price / r.value;
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    const plain = rows.filter((r) => !r.commissioned);
    const comm = rows.filter((r) => r.commissioned);
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    console.log(
      [
        `tier 2 market (#59): ${rows.length} trades over ${DAYS} market days`,
        `  fence ${pct(avg(rows.map((r) => r.fence / r.value)))} of value; cleansed and sold, less the fee: ${pct(avg(plain.map((r) => r.ceiling / r.value)))} (${pct(avg(comm.map((r) => r.ceiling / r.value)))} commissioned)`,
        `  average trade price ${pct(avg(rows.map(share)))} of value (${pct(Math.min(...rows.map(share)))}-${pct(Math.max(...rows.map(share)))}); not commissioned ${pct(avg(plain.map(share)))} (${plain.length}), commissioned ${pct(avg(comm.map(share)))} (${comm.length})`,
        ...rows.map((r) => `  day ${r.day} ${r.relic.padEnd(14)} value ${r.value} fence ${r.fence} ceiling ${r.ceiling} price ${r.price} (${pct(share(r))})${r.commissioned ? ' commissioned' : ''}`),
      ].join('\n'),
    );
    expect(avg(rows.map(share))).toBeGreaterThanOrEqual(0.4);
    expect(avg(rows.map(share))).toBeLessThanOrEqual(0.6);
  },
  600_000,
);
