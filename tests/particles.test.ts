import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/inventory/shared';
import { Emitters } from '@flagstone-engine/particles/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { enterBrinebarrow, party } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
/** The particle files with the module's defaults (`flagstone docs module particles`). */
const defs = new Map(
  readdirSync(new URL('../content/particles/', import.meta.url))
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const d = JSON.parse(readFileSync(new URL(`../content/particles/${f}`, import.meta.url), 'utf8'));
      return [R(f.replace('.json', '')), { rate: d.rate ?? 10, burst: d.burst ?? 16, lifetimeMs: d.lifetimeMs ?? 1000, lifetimeSpread: d.lifetimeSpread ?? 0.3 }];
    }),
);
const emitters = (instance: MapInstance, id: EntityId) => instance.entities.get(id, Emitters)?.ids ?? [];
// One cursed relic of each family (content/items/relics.json).
const ONE_OF_EACH = ['gull_brooch', 'brine_torc', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye', 'reed_circlet'];

scenario('a carrier shows motes in each carried family colour, more from 2 stacks, and they go when the relics do', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const here = () => world.server.world.instanceOf(id) as MapInstance;

  inventory.give(id, R('brine_torc'), 1);
  inventory.give(id, R('whalebone_comb'), 2);
  await world.advance({ ticks: 2 });
  expect(emitters(here(), id)).toEqual(expect.arrayContaining([R('fx_curse_brine'), R('fx_curse_gnawing'), R('fx_curse_gnawing_more')]));
  expect(emitters(here(), id)).not.toContain(R('fx_curse_brine_more'));

  // A map change makes the character anew: the aura comes with it.
  world.command('teleport ann 40 31 0 barrowtakers:downs');
  await ann.waitFor(() => ann.mapId() === 'barrowtakers:downs', { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  expect(emitters(here(), id)).toContain(R('fx_curse_gnawing_more'));

  inventory.take(id, R('whalebone_comb'), 2);
  await world.advance({ ticks: 2 });
  expect(emitters(here(), id)).toEqual([R('fx_curse_brine')]);
});

scenario('the Claimant trails smoke', async (t) => {
  const world = await t.startGame(game);
  const curses = world.server.modules.use('curses');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('inventory').give(id, R('brine_torc'), 1);
  world.command('teleport ann 30 30');
  await world.advance({ seconds: 1.1 });
  world.command('stats:set ann ward 0');
  await world.advance({ seconds: 1.1 });
  const claimant = curses.claimant(id);
  expect(claimant).toBeDefined();
  expect(emitters(world.server.world.instanceOf(id) as MapInstance, claimant as EntityId)).toContain(R('fx_claimant'));
});

scenario('a five-taker Wrath fight in Brinebarrow, every family on everyone, stays under 2,000 particles (#78)', async (t) => {
  const world = await t.startGame(game, { seed: 5 });
  const inventory = world.server.modules.use('inventory');
  const stats = world.server.modules.use('stats');
  const barrows = world.server.modules.use('barrows');
  const particles = world.server.modules.use('particles');
  const bursts: { fx: string; tick: number }[] = [];
  const burst = particles.burst.bind(particles);
  const bots = await Promise.all(['ann', 'bea', 'cal', 'dot', 'eli'].map((n) => world.bot(n)));
  const [leader, ...rest] = bots;
  if (leader === undefined) throw new Error('no bots');
  await party(world, leader, ...rest);
  for (const b of bots) {
    await enterBrinebarrow(world, b);
    const id = b.self().id as EntityId;
    stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
    stats.restore(id);
    for (const r of ONE_OF_EACH) inventory.give(id, R(r), 3); // 3 stacks of all six families: the most a carrier can show
  }
  const instance = world.server.world.instanceOf(leader.self().id as EntityId) as MapInstance;
  for (const b of rest) expect(world.server.world.instanceOf(b.self().id as EntityId)).toBe(instance);
  particles.burst = (fx, at) => {
    bursts.push({ fx, tick: instance.tick });
    return burst(fx, at);
  };
  barrows.set(instance, 75);
  await world.advance({ seconds: 5 });
  barrows.set(instance, 100); // Wrath: the king rises, earthfall seals, graves give up wights
  let worst = 0;
  for (let s = 0; s < 20; s++) {
    await world.advance({ seconds: 1 });
    // Steady emitters: rate x longest life. Bursts: every burst still alive, at full size.
    let alive = 0;
    for (const e of instance.entities.with(Emitters)) {
      for (const fx of instance.entities.get(e, Emitters)?.ids ?? []) {
        const d = defs.get(fx);
        if (d !== undefined) alive += (d.rate * d.lifetimeMs * (1 + d.lifetimeSpread)) / 1000;
      }
    }
    const ms = (ticks: number) => (ticks * 1000) / world.server.world.config.tickRate;
    for (const b of bursts) {
      const d = defs.get(b.fx);
      if (d !== undefined && ms(instance.tick - b.tick) < d.lifetimeMs * (1 + d.lifetimeSpread)) alive += d.burst;
    }
    worst = Math.max(worst, alive);
  }
  console.log(`five takers at Wrath, all six curses at 3 stacks: at most ${Math.round(worst)} particles alive`);
  expect(worst).toBeGreaterThan(0);
  expect(worst).toBeLessThan(2000);
});
