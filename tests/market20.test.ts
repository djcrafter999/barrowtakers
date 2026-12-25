import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Bot } from '@flagstone-engine/bots';
import type {} from '@flagstone-engine/flags/shared';
import { Bag, GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { CIRCLES, QUENNELL, TALLOW } from '../map-scripts/marrowby.ts';
import type {} from '../modules/barrows/shared.ts';
import type {} from '../modules/callings/shared.ts';
import type {} from '../modules/curses/shared.ts';
import { relicInfo } from '../modules/curses/relics.ts';
import { offer, openShopOf, party, sell, trade } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const DAYS = 6;
const NAMES = ['ann', 'bob', 'cid', 'dee', 'eve', 'fay', 'gus', 'hal', 'ivy', 'jon', 'kit', 'lou', 'may', 'ned', 'oda', 'pip', 'quin', 'rob', 'sal', 'tom'];
/** Act 1's relics that hold names, for name-ranks up to 10. */
const ACT1_NAMES = ['gull_brooch', 'brine_torc', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye', 'silt_mirror', 'eel_bangle', 'otter_pin', 'heron_quill', 'reed_circlet'];
const BARROWS = ['houndbarrow', 'ashbarrow'] as const;
type Barrow = (typeof BARROWS)[number];

type Sale = { day: number; relic: string; value: number; fence: number; ceiling: number; split: number; price: number; commissioned: boolean };

const idOf = (b: Bot) => b.self().id as EntityId;
const slotsOf = (world: TestWorld, b: Bot) => world.server.world.instanceOf(idOf(b))?.entities.get(idOf(b), Bag)?.slots ?? [];
const cursed = (world: TestWorld, b: Bot) =>
  slotsOf(world, b).flatMap((s) => (s !== null && relicInfo(world.server.modules.use('inventory').item(s.item)?.tags)?.cursed === true ? Array<string>(s.count).fill(s.item) : []));

/** A party walks into its barrow by the mouth on the Downs. */
async function enter(world: TestWorld, bots: Bot[], barrow: Barrow) {
  const mouth = MOUTHS[barrow];
  for (const b of bots) {
    for (let tries = 0; tries < 10 && b.mapId() !== R(barrow); tries++) {
      const downs = world.server.world.instances.list().find((i) => i.mapId === R('downs'));
      const beside = [-1, 1].find((dy) => downs === undefined || downs.isFree(mouth.x, mouth.y + dy, 0)) ?? 1;
      world.command(`teleport ${b.self().name} ${mouth.x} ${mouth.y + beside} 0 barrowtakers:downs`);
      await world.advance({ ticks: 3 });
      await b.moveTo(mouth.x, mouth.y); // the portal ends the walk
      await world.advance({ ticks: 2 });
    }
    if (b.mapId() !== R(barrow)) throw new Error(`${b.self().name} could not get into ${barrow}`);
  }
}

/** Each taker of a party breaks `each` cists and lifts what falls: the relics are the barrow's own loot rolls. */
async function lift(world: TestWorld, bots: Bot[], each: number) {
  const npc = world.server.modules.use('npc');
  const instance = world.server.world.instanceOf(idOf(bots[0] as Bot)) as MapInstance;
  for (let round = 0; round < each; round++) {
    for (const b of bots) {
      const had = cursed(world, b).length;
      for (let tries = 0; tries < 4 && cursed(world, b).length === had; tries++) {
        const cist = npc.list(instance).find((e) => npc.npcOf(e)?.startsWith(R('cist_')) === true && npc.state(e) !== 'dead');
        const at = cist === undefined ? undefined : instance.entities.get(cist, Position);
        if (cist === undefined || at === undefined) throw new Error(`no cist left in ${instance.mapId}`);
        const { x, y, floor } = at;
        const tile = instance.findFreeTile({ x, y: y + 1, floor });
        if (tile === null) throw new Error('no room beside a cist');
        world.command(`teleport ${b.self().name} ${tile.x} ${tile.y} ${tile.floor}`);
        await world.advance({ ticks: 2 });
        await b.intent('combat:target', { entity: cist });
        for (let s = 0; s < 30 && instance.entities.exists(cist) && npc.state(cist) !== 'dead'; s++) await world.advance({ seconds: 1 });
        await b.intent('combat:target', { entity: null });
        for (const e of [...instance.entities.with(GroundItem, Position)]) {
          const p = instance.entities.get(e, Position);
          if (p !== undefined && p.floor === floor && Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= 1) {
            world.command(`teleport ${b.self().name} ${p.x} ${p.y} ${p.floor}`);
            await world.advance({ ticks: 1 });
            await b.intent('inventory:pickUp', { entity: e });
          }
        }
      }
    }
  }
}

/**
 * Issue #86: the market with 20 takers. Five parties of four break cists in
 * Houndbarrow and Ashbarrow, two each, and bring the relics to Market Cross.
 * Twelve of the takers are below rank 8 and cannot cleanse a tier 2 relic; the
 * eight at rank 8 or more can. Every relic the twelve lifted is sold to one of
 * the eight through the trade window, and the buyers really pay the rite,
 * stand it out and sell the clean relic to Quennell, so what they net is the
 * game's own answer. The commissions change every day.
 *
 * What is assumed, not simulated: the haggling. The seller will not go under
 * Tallow's price nor the buyer over what the relic nets clean, and they split
 * that gap. Each taker has a fixed hardness; two alike meet in the middle, and
 * the hardest against the softest gets 70% of the gap. The report also works
 * the same relics out for a market that favours one side, and for one where the
 * buyers take only the better-paying half.
 */
scenario(
  `market with 20 takers: over ${DAYS} market days tier 2 relics trade for 40-60% of value on average (#86)`,
  async (t) => {
    const world = await t.startGame(game, { seed: 86 });
    const use = world.server.modules.use.bind(world.server.modules);
    const [inventory, flags, stats, curses] = [use('inventory'), use('flags'), use('stats'), use('curses')];
    const bots = await world.bots(...NAMES);
    let seed = 86;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };

    // In every party two or three takers are below rank 8 (ranks 3-7) and the rest at 8-10.
    const isBuyer = (i: number) => i % 5 === 3 || i % 5 === 4;
    const callings = ['spade', 'bell', 'sling'] as const;
    const hardness = new Map<Bot, number>();
    for (const [i, b] of bots.entries()) {
      const id = idOf(b);
      use('callings').choose(id, callings[i % 3] as (typeof callings)[number]);
      while (stats.level(id) < 8) stats.addXp(id, stats.xpToNext(stats.level(id)));
      // This is about prices: nobody dies on the way.
      stats.addModifier(id, { source: 'test', target: 'health', add: 5000 });
      stats.restore(id);
      const rank = isBuyer(i) ? 8 + (i % 3) : 3 + (i % 5);
      for (const relic of ACT1_NAMES.slice(0, rank)) flags.set(id, `name_${relic}`, 1);
      flags.set(id, 'name_rank', rank);
      flags.set(id, 'charter_tier', 2);
      inventory.addCurrency(id, 600);
      hardness.set(b, random());
    }
    const sellers = bots.filter((_, i) => !isBuyer(i));
    const buyers = bots.filter((_, i) => isBuyer(i));
    const parties = [0, 4, 8, 12, 16].map((n) => bots.slice(n, n + 4));
    for (const p of parties) await party(world, p[0] as Bot, ...p.slice(1));
    const purse = (who: Bot[]) => who.reduce((sum, b) => sum + inventory.currency(idOf(b)), 0) / who.length;

    const fenceRate = (JSON.parse(readFileSync(new URL('../content/shops/shop_tallow.json', import.meta.url), 'utf8')) as { sellRate: number }).sellRate;
    const { cleanseFee, commissionBonus } = curses.config;
    const valueOf = (relic: string) => inventory.item(relic)?.value ?? 0;
    const wanted = (relic: string) => {
      const family = relicInfo(inventory.item(relic)?.tags)?.family;
      return family !== undefined && curses.commissioned(family);
    };
    /** What a relic nets a taker who cleanses it and sells it clean: Quennell's pay, his bonus, less Hessel's fee. */
    const nets = (relic: string) => {
      const v = valueOf(relic);
      return v + (wanted(relic) ? Math.floor(v * commissionBonus) : 0) - Math.floor(v * cleanseFee);
    };
    const toSquare = async (who: Bot[], x: number, y: number) => {
      for (const [i, b] of who.entries()) world.command(`teleport ${b.self().name} ${x + (i % 4)} ${y + Math.floor(i / 4)} 0 barrowtakers:marrowby`);
      await world.advance({ ticks: 2 });
    };

    const sales: Sale[] = [];
    let earned = 0;
    for (let day = 1; day <= DAYS; day++) {
      if (day > 1) world.command('curses:market roll');
      // Each party swaps barrows every day, so its copy is given up (R31) and new again when it comes back.
      for (const [i, p] of parties.entries()) {
        await enter(world, p, BARROWS[(i + day) % 2] as Barrow);
        await lift(world, p, 2);
        await toSquare(p, 26, 21);
      }

      // One relic goes to Tallow, to hold him to his rate.
      const [first] = sellers;
      const [spare] = first === undefined ? [] : cursed(world, first);
      if (first === undefined || spare === undefined) throw new Error('nothing to fence');
      await openShopOf(world, first, R('corvin_tallow'), TALLOW);
      expect(await sell(world, first, spare)).toEqual({ paid: Math.floor(valueOf(spare) * fenceRate) });
      await first.intent('dialogue:close', {});

      // Market Cross: the relics in the order they are hawked, the buyers in turn.
      const hawked = sellers.flatMap((seller) => cursed(world, seller).map((relic) => ({ seller, relic, order: random() }))).sort((a, b) => a.order - b.order);
      for (const [n, { seller, relic }] of hawked.entries()) {
        const buyer = buyers[(n + day) % buyers.length] as Bot;
        const fence = Math.floor(valueOf(relic) * fenceRate);
        const ceiling = nets(relic);
        const split = 0.5 + 0.2 * ((hardness.get(seller) ?? 0) - (hardness.get(buyer) ?? 0));
        const price = Math.round(fence + split * (ceiling - fence));
        await toSquare([seller, buyer], 26, 26);
        // The trade window moves whole stacks: put a second copy aside while the first is sold.
        const extra = inventory.count(idOf(seller), relic) - 1;
        if (extra > 0) inventory.take(idOf(seller), relic, extra);
        const [had, held] = [inventory.currency(idOf(seller)), inventory.count(idOf(buyer), relic)];
        await trade(world, seller, buyer, [relic], price);
        await world.advance({ ticks: 2 });
        if (extra > 0) inventory.give(idOf(seller), relic, extra);
        expect(inventory.currency(idOf(seller)) - had).toBe(price);
        expect(inventory.count(idOf(buyer), relic)).toBe(held + 1);
        sales.push({ day, relic, value: valueOf(relic), fence, ceiling, split, price, commissioned: wanted(relic) });
        await toSquare([seller, buyer], 26 + (n % 4), 21);
      }

      // The Saltwell, four circles at a time; then Quennell. What the buyers net is checked against `nets`.
      await toSquare(buyers, 26, 21);
      const before = purse(buyers) * buyers.length;
      const due = buyers.flatMap((b) => cursed(world, b)).reduce((sum, relic) => sum + nets(relic), 0);
      while (buyers.some((b) => cursed(world, b).length > 0)) {
        const four = buyers.filter((b) => cursed(world, b).length > 0).slice(0, CIRCLES.length);
        const left = four.map((b) => cursed(world, b).length);
        for (const [i, b] of four.entries()) {
          const [o] = await offer(world, b);
          expect(o?.needs).toBe(0);
          expect((await b.intent('curses:cleanse', { slot: o?.slot ?? 0 })).ok).toBe(true);
          const circle = CIRCLES[i] as { x: number; y: number };
          expect(await b.moveTo(circle.x, circle.y)).toEqual({ ok: true });
        }
        await world.advance({ seconds: 1 });
        for (const [i, b] of four.entries()) await b.waitFor(() => cursed(world, b).length < (left[i] ?? 0), { what: 'the rite', timeoutTicks: 1200 });
        await toSquare(four, 26, 21);
      }
      for (const b of buyers) {
        await openShopOf(world, b, R('ilberd_quennell'), QUENNELL);
        for (let clean; (clean = slotsOf(world, b).find((s) => s?.item.endsWith('_clean') === true)) !== undefined && clean !== null; ) await sell(world, b, clean.item);
        await b.intent('dialogue:close', {});
      }
      const netted = purse(buyers) * buyers.length - before;
      expect(netted).toBe(due);
      earned += netted;
    }

    // ---- The report ----
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    const share = (s: Sale) => s.price / s.value;
    const plain = sales.filter((s) => !s.commissioned);
    const comm = sales.filter((s) => s.commissioned);
    const at = (s: Sale, split: number) => (s.fence + split * (s.ceiling - s.fence)) / s.value;
    const leaning = (by: number) => avg(sales.map((s) => at(s, s.split + by)));
    const days = Array.from({ length: DAYS }, (_, i) => sales.filter((s) => s.day === i + 1));
    // Buyers who take only the better-paying half of each day's relics; the rest go to Tallow.
    const picked = days.flatMap((d) => [...d].sort((a, b) => b.ceiling - b.price - (a.ceiling - a.price)).slice(0, Math.ceil(d.length / 2)));
    // The seller's share of the gap at which the average leaves 40-60% of value.
    const edge = (target: number) => (target - avg(sales.map((s) => at(s, 0)))) / (avg(sales.map((s) => at(s, 1))) - avg(sales.map((s) => at(s, 0))));
    console.log(
      [
        `market with 20 takers (#86): ${sales.length} tier 2 trades over ${DAYS} market days, ${sellers.length} sellers, ${buyers.length} buyers`,
        `  Tallow pays ${pct(fenceRate)}; cleansed and sold, less the fee: ${pct(avg(plain.map((s) => s.ceiling / s.value)))} of value, ${pct(avg(comm.map((s) => s.ceiling / s.value)))} commissioned`,
        `  average price ${(100 * avg(sales.map(share))).toFixed(1)}% of value (${pct(Math.min(...sales.map(share)))}-${pct(Math.max(...sales.map(share)))}); not commissioned ${pct(avg(plain.map(share)))} (${plain.length}), commissioned ${pct(avg(comm.map(share)))} (${comm.length})`,
        `  by day: ${days.map((d) => `${pct(avg(d.map(share)))} (${d.filter((s) => s.commissioned).length} of ${d.length} commissioned)`).join(', ')}`,
        `  if buyers have the upper hand (20 points of the gap) ${pct(leaning(-0.2))}, if sellers do ${pct(leaning(0.2))}; if buyers take only the better half ${pct(avg(picked.map(share)))}`,
        `  the average stays in 40-60% while sellers get ${pct(edge(0.4))}-${pct(edge(0.6))} of the gap`,
        `  groats a relic: seller ${Math.round(avg(sales.map((s) => s.price)))} (Tallow ${Math.round(avg(sales.map((s) => s.fence)))}); buyer keeps ${Math.round(avg(sales.map((s) => s.ceiling - s.price)))}; all rites netted ${earned}`,
        `  purses at the end, from 600: sellers ${Math.round(purse(sellers))}, buyers ${Math.round(purse(buyers))}`,
      ].join('\n'),
    );
    expect(sales.length).toBeGreaterThanOrEqual(100);
    expect(avg(sales.map(share))).toBeGreaterThanOrEqual(0.4);
    expect(avg(sales.map(share))).toBeLessThanOrEqual(0.6);
  },
  600_000,
);
