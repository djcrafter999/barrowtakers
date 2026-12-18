import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import type { Bot } from '@flagstone-engine/bots';
import { Bag } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { TradeCompleted } from '@flagstone-engine/trade/shared';
import { expect } from 'vitest';
import { MOUTH_TILE as BRINE_MOUTH } from '../map-scripts/brinebarrow.ts';
import { BRINEBARROW_MOUTH, MOUTHS } from '../map-scripts/downs.ts';
import { MOUTH_TILE as REED_MOUTH } from '../map-scripts/reedbarrow.ts';
import { cleanse, openShopOf, party, pickUp, sell, trade } from './helpers.ts';
import { TALLOW } from '../map-scripts/marrowby.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

const BARROWS = {
  brinebarrow: { downs: BRINEBARROW_MOUTH, approach: 1, mouth: BRINE_MOUTH, relics: ['gull_brooch', 'brine_torc', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye'] },
  reedbarrow: { downs: MOUTHS.reedbarrow, approach: -1, mouth: REED_MOUTH, relics: ['silt_mirror', 'eel_bangle', 'otter_pin', 'heron_quill', 'reed_circlet'] },
} as const;
type Barrow = keyof typeof BARROWS;

/** The world's tick times, measured one tick at a time while the world runs by itself. */
const tickMs: number[] = [];
async function run(world: TestWorld, seconds: number) {
  const ticks = Math.round(seconds * world.server.world.tickRate);
  for (let i = 0; i < ticks; i++) {
    const t0 = performance.now();
    await world.advance({ ticks: 1 });
    tickMs.push(performance.now() - t0);
  }
}

const idOf = (b: Bot) => b.self().id as EntityId;

/** A party walks into its barrow by the mouth on the Downs. */
async function enter(world: TestWorld, bots: Bot[], barrow: Barrow) {
  const where = BARROWS[barrow];
  const combat = world.server.modules.use('combat');
  for (const b of bots) {
    world.server.modules.use('flags').set(idOf(b), 'charter_tier', 1);
    for (let tries = 0; tries < 20 && b.mapId() !== R(barrow); tries++) {
      // A taker who died in town comes back at the Lychgate first (R4).
      if (combat.isDead(idOf(b))) {
        await run(world, 1);
        continue;
      }
      world.command(`teleport ${b.self().name} ${where.downs.x} ${where.downs.y + where.approach} 0 barrowtakers:downs`);
      await world.advance({ ticks: 3 });
      await b.moveTo(where.downs.x, where.downs.y); // the mouth portal ends the walk
      await world.advance({ ticks: 2 });
      if (b.mapId() !== R(barrow)) await run(world, 1);
    }
    if (b.mapId() !== R(barrow)) throw new Error(`${b.self().name} could not get into ${barrow}: at ${b.mapId()} ${b.self().x},${b.self().y}; at the mouth: ${JSON.stringify(b.entities().filter((e) => e.x === where.downs.x && e.y === where.downs.y).map((e) => e.name))}`);
  }
}

/** Every living member walks out by the mouth (a dead one is already at the Lychgate). */
async function leave(world: TestWorld, bots: Bot[], barrow: Barrow) {
  const combat = world.server.modules.use('combat');
  const m = BARROWS[barrow].mouth;
  // Nearest the mouth first, so nobody waits behind a friend in the passage.
  const near = (x: Bot) => Math.abs(x.self().x - m.x) + Math.abs(x.self().y - m.y) + (x.self().floor === m.floor ? 0 : 1000);
  for (const b of [...bots].sort((x, y) => near(x) - near(y))) {
    if (b.mapId() !== R(barrow) || combat.isDead(idOf(b))) continue;
    await b.intent('combat:target', { entity: null });
    // A drowner's hold or a trip may stop a taker for a moment: try again a second later.
    for (let tries = 0; tries < 30 && b.mapId() === R(barrow); tries++) {
      // From the passage just inside the mouth (a free tile: the party may be standing there).
      const inside = world.server.world.instanceOf(idOf(b));
      // At Wrath the earthfall seals the way out for 90 s (R35): wait it out.
      while (inside !== undefined && world.server.modules.use('barrows').sealed(inside)) await run(world, 5);
      const tile = inside?.findFreeTile({ x: m.x, y: m.y - 2, floor: m.floor });
      if (tile !== null && tile !== undefined && !(tile.x === m.x && tile.y === m.y)) {
        world.command(`teleport ${b.self().name} ${tile.x} ${tile.y} ${tile.floor}`);
        await world.advance({ ticks: 2 });
      }
      const r = await b.moveTo(m.x, m.y); // the mouth portal ends the walk
      if (b.mapId() === R(barrow)) {
        // A critter that wandered into the mouth's throat stands in the way: clear it, as a player would.
        const npc = world.server.modules.use('npc');
        const blocker = inside === undefined ? undefined : npc.list(inside).find((e) => {
          const p = inside.entities.get(e, Position);
          return p !== undefined && p.floor === m.floor && Math.abs(p.x - m.x) <= 1 && Math.abs(p.y - m.y) <= 2 && npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow';
        });
        if (blocker !== undefined) {
          await b.intent('combat:target', { entity: blocker });
          await world.advance({ seconds: 4 });
          await b.intent('combat:target', { entity: null });
        } else if (r.ok === false && r.code !== 'stopped') await world.advance({ seconds: 1 });
      }
    }
    await b.waitFor(() => b.mapId() === R('downs'), { what: 'the Downs', timeoutTicks: 600 });
  }
}

const cursed = (world: TestWorld, b: Bot) => {
  const inventory = world.server.modules.use('inventory');
  const slots = world.server.world.instanceOf(idOf(b))?.entities.get(idOf(b), Bag)?.slots ?? [];
  return slots.flatMap((s) => (s !== null && inventory.item(s.item)?.tags.includes('cursed') === true ? [s.item] : []));
};

scenario(
  'ten takers in three parties run both barrows, trade, hawk, cleanse and kill a Claimant together for 30 minutes: no errors, tick p99 under 50 ms',
  async (t) => {
    const world = await t.startGame(game, { seed: 47 });
    const stats = world.server.modules.use('stats');
    const inventory = world.server.modules.use('inventory');
    const curses = world.server.modules.use('curses');
    const names = ['ann', 'bob', 'cid', 'dee', 'eve', 'fay', 'gus', 'hal', 'ivy', 'jon'];
    const bots = await world.bots(...names);
    const callings = ['spade', 'bell', 'sling'] as const;
    for (const [i, b] of bots.entries()) {
      const id = idOf(b);
      world.server.modules.use('callings').choose(id, callings[i % 3] as (typeof callings)[number]);
      while (stats.level(id) < 5) stats.addXp(id, stats.xpToNext(stats.level(id)));
      // Sturdy enough that thirty minutes of barrows don't end in a wipe; deaths may still happen.
      stats.addModifier(id, { source: 'test', target: 'health', add: 2000 });
      stats.restore(id);
      inventory.addCurrency(id, 1000);
    }
    const [a, b, c] = [bots.slice(0, 4), bots.slice(4, 7), bots.slice(7, 10)] as [Bot[], Bot[], Bot[]];
    for (const p of [a, b, c]) await party(world, p[0] as Bot, ...p.slice(1));
    // Each party swaps barrows every cycle, so an instance rests ten minutes and is released between runs
    // (R31): every run starts at Wake 0, as players coming back from town would find it.
    const other = (x: Barrow): Barrow => (x === 'brinebarrow' ? 'reedbarrow' : 'brinebarrow');
    const parties: [Bot[], Barrow][] = [
      [a, 'brinebarrow'],
      [b, 'reedbarrow'],
      [c, 'brinebarrow'],
    ];
    const plan = (cycle: number) => parties.map(([p, x]): [Bot[], Barrow] => [p, cycle % 2 === 0 ? x : other(x)]);

    let trades = 0;
    const marrowby = world.server.world.instances.list().find((i) => i.mapId === R('marrowby')) as MapInstance;
    marrowby.events.on(TradeCompleted, () => trades++);
    let rites = 0;
    let claimantsKilled = 0;
    let fenced = 0;
    const start = world.server.world.tick;
    const minutes = () => (world.server.world.tick - start) / world.server.world.tickRate / 60;

    for (let cycle = 0; minutes() < 30; cycle++) {
      // ---- Into the barrows: each taker lifts two relics, and they stay a minute ----
      for (const [p, barrow] of plan(cycle)) {
        await enter(world, p, barrow);
        for (const [i, bot] of p.entries()) {
          const relics = BARROWS[barrow].relics;
          await pickUp(world, bot, R(relics[(cycle + i) % relics.length] as string));
          await pickUp(world, bot, R(relics[(cycle + i + 2) % relics.length] as string));
        }
      }
      await run(world, 60);
      for (const [p, barrow] of plan(cycle)) await leave(world, p, barrow);

      // ---- Market Cross: everyone back in town, in pairs ----
      for (const [i, bot] of bots.entries()) world.command(`teleport ${bot.self().name} ${26 + (i % 2)} ${22 + 2 * Math.floor(i / 2)} 0 barrowtakers:marrowby`);
      await world.advance({ seconds: 1 });
      // Five trades: the odd taker of each pair hands its first cursed relic to the even one.
      for (let i = 0; i + 1 < bots.length; i += 2) {
        const [from, to] = [bots[i + 1] as Bot, bots[i] as Bot];
        const [item] = cursed(world, from);
        if (item !== undefined && !world.server.modules.use('combat').isDead(idOf(from))) await trade(world, from, to, [item], 10);
        await world.advance({ ticks: 2 });
      }
      // Three takers hawk.
      for (const bot of bots.slice(cycle % 3, (cycle % 3) + 3)) {
        const slots = world.server.world.instanceOf(idOf(bot))?.entities.get(idOf(bot), Bag)?.slots ?? [];
        const slot = slots.findIndex((s) => s !== null && inventory.item(s.item)?.tags.includes('relic') === true);
        if (slot >= 0) await bot.command(`curses:hawk ${slot + 1} ${40 + cycle}`);
      }
      // Two rites a cycle (Hessel has four circles).
      for (const [i, cleanser] of ([bots[(2 * cycle) % bots.length], bots[(2 * cycle + 1) % bots.length]] as Bot[]).entries()) {
        const relic = cursed(world, cleanser).find((r) => !(inventory.item(r)?.tags.includes('grasping') ?? false));
        if (relic === undefined || world.server.modules.use('combat').isDead(idOf(cleanser))) continue;
        await cleanse(world, cleanser, relic, i);
        rites++;
      }
      // Every other cycle a Claimant comes for someone and three strangers put it down.
      if (cycle % 2 === 0) {
        const carrier = bots[(cycle + 3) % bots.length] as Bot;
        if (cursed(world, carrier).length === 0) inventory.give(idOf(carrier), R('gull_brooch'), 1);
        world.command(`teleport ${carrier.self().name} 32 30 0 barrowtakers:marrowby`);
        await world.advance({ ticks: 2 });
        if (world.command(`curses:claim ${carrier.self().name}`).ok) {
          const claimant = curses.claimant(idOf(carrier)) as EntityId;
          const at = marrowby.entities.get(claimant, Position);
          const helpers = bots.filter((x) => x !== carrier).slice(0, 3);
          for (const [i, h] of helpers.entries()) {
            const tile = at === undefined ? null : marrowby.findFreeTile({ x: at.x + i - 1, y: at.y + 1, floor: 0 });
            if (tile !== null) world.command(`teleport ${h.self().name} ${tile.x} ${tile.y} 0 barrowtakers:marrowby`);
          }
          await world.advance({ ticks: 2 });
          for (const h of helpers) await h.intent('combat:target', { entity: claimant });
          await run(world, 20);
          if (curses.claimed(idOf(carrier))) stats.set(claimant, 'health', 1); // finish it within the minute
          await run(world, 5);
          if (!curses.claimed(idOf(carrier))) claimantsKilled++;
        }
      }
      // Heavy bags go to the fence: nobody keeps more than three cursed relics into the next run.
      for (const bot of bots) {
        if (cursed(world, bot).length <= 3 || world.server.modules.use('combat').isDead(idOf(bot))) continue;
        await openShopOf(world, bot, R('corvin_tallow'), TALLOW);
        for (const item of cursed(world, bot).slice(3)) if ((await sell(world, bot, item)).paid !== undefined) fenced++;
      }
      // The rest of a five-minute cycle passes in town.
      const left = (cycle + 1) * 5 - minutes();
      if (left > 0) await run(world, left * 60);
    }

    tickMs.sort((x, y) => x - y);
    const p99 = tickMs[Math.floor(tickMs.length * 0.99)] ?? 0;
    console.log(`market sim: ${minutes().toFixed(1)} min, ${tickMs.length} ticks timed, p99 ${p99.toFixed(2)} ms, trades ${trades}, rites ${rites}, Claimants killed ${claimantsKilled}, fenced ${fenced}`);
    expect(minutes()).toBeGreaterThanOrEqual(30);
    expect(p99).toBeLessThan(50);
    expect(trades).toBeGreaterThanOrEqual(10);
    expect(rites).toBeGreaterThanOrEqual(5);
    expect(claimantsKilled).toBeGreaterThanOrEqual(1);
  },
  600_000,
);
