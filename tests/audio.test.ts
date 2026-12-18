import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/audio/shared';
import type {} from '@flagstone-engine/flags/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import { scenario } from '@flagstone-engine/testkit';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type { Bot } from '@flagstone-engine/bots';
import { LID_SPOT } from '../map-scripts/long_barrow.ts';
import { ambienceFor } from '../modules/barrows/shared.ts';
import type {} from '../modules/curses/shared.ts';
import { unkillable } from './helpers.ts';
import { atTheLid, beatDown, speak } from './laying-helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

/** The headless audio log: every sound the server plays, in order (#79). */
function audioLog(world: TestWorld) {
  const audio = world.server.modules.use('audio');
  const log: { id: string; to: readonly number[] | undefined }[] = [];
  const play = audio.play.bind(audio);
  audio.play = (id, at, to) => {
    log.push({ id: id.replace('barrowtakers:', ''), to });
    return play(id, at, to);
  };
  return { log, ids: () => log.map((l) => l.id), clear: () => log.splice(0) };
}

scenario('a carrier hears the relic chime, the curse settle and lift, the Ward warning and the Claimant come and fade', async (t) => {
  const world = await t.startGame(game);
  const { ids, clear } = audioLog(world);
  const inventory = world.server.modules.use('inventory');
  const curses = world.server.modules.use('curses');
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.command('teleport ann 30 30');
  await world.advance({ seconds: 1.1 });
  clear(); // the first market day's bell

  inventory.give(id, R('brine_torc'), 1);
  await world.advance({ ticks: 1 });
  expect(ids()).toEqual(['relic_pickup_brine', 'curse_settles']);
  inventory.give(id, R('brine_torc_clean'), 1); // a clean twin is not cursed: no chime
  await world.advance({ ticks: 1 });
  expect(ids()).toHaveLength(2);

  world.command('stats:set ann ward 20');
  await world.advance({ seconds: 1.1 });
  expect(ids()).toContain('ward_warning');
  world.command('stats:set ann ward 0');
  await world.advance({ seconds: 1.1 });
  expect(curses.claimed(id)).toBe(true);
  expect(ids()).toContain('claimant_arrives');

  inventory.take(id, R('brine_torc'), 1);
  await world.advance({ seconds: 6 });
  expect(ids()).toContain('curse_lifts');
  expect(curses.claimed(id)).toBe(false);
  expect(ids()).toContain('claimant_fades');
});

scenario('a barrow plays each stage stinger once, the wights rise, the king horn and earthfall at Wrath, and a cist breaks (R33-R35)', async (t) => {
  const { world, instance, barrows } = await unkillable(t, game);
  const { ids } = audioLog(world);
  const npc = world.server.modules.use('npc');
  barrows.set(instance, 30);
  barrows.set(instance, 55);
  barrows.set(instance, 40); // falling and climbing again does not repeat a stinger
  barrows.set(instance, 55);
  barrows.set(instance, 80);
  await world.advance({ seconds: 25 });
  barrows.set(instance, 100);
  const stingers = ids().filter((s) => s.startsWith('stinger_'));
  expect(stingers).toEqual(['stinger_stirring', 'stinger_waking', 'stinger_risen', 'stinger_wrath']);
  expect(ids()).toContain('wight_rise');
  expect(ids()).toContain('king_rising');
  expect(ids().filter((s) => s === 'earthfall')).toHaveLength(1);
  await world.advance({ seconds: 91 });
  expect(ids().filter((s) => s === 'earthfall')).toHaveLength(2); // and again as it clears

  const cist = npc.list(instance).find((e) => npc.npcOf(e)?.startsWith(R('cist_')) && npc.state(e) !== 'dead');
  if (cist === undefined) throw new Error('no cist');
  world.server.modules.use('stats').set(cist as EntityId, 'health', 0);
  await world.advance({ ticks: 2 });
  expect(ids()).toContain('cist_break');
});

scenario('three slow knocks under the Lid every 20 s until Saelred is laid', async (t) => {
  const world = await t.startGame(game);
  const { ids } = audioLog(world);
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  world.server.modules.use('flags').set(id, 'charter_tier', 3);
  world.command(`teleport ann ${LID_SPOT.x - 3} ${LID_SPOT.y - 3} -2 barrowtakers:long_barrow`);
  await ann.waitFor(() => ann.mapId() === R('long_barrow'), { what: 'the Long Barrow' });
  const stats = world.server.modules.use('stats');
  stats.addModifier(id, { source: 'test', target: 'health', add: 1_000_000 });
  stats.restore(id);
  await world.advance({ seconds: 41 });
  expect(ids().filter((s) => s === 'lid_knock').length).toBeGreaterThanOrEqual(2);
});

scenario('coins at the fence, the market bell for a new market day, and a sound cued for every calling skill', async (t) => {
  const world = await t.startGame(game);
  const { ids, log } = audioLog(world);
  world.command('curses:market roll');
  expect(log.at(-1)).toEqual({ id: 'market_bell', to: undefined }); // everyone
  const ann = await world.bot('ann');
  const id = ann.self().id as EntityId;
  const inventory = world.server.modules.use('inventory');
  inventory.give(id, R('gull_brooch'), 1);
  const shops = world.server.modules.use('shops');
  expect(shops.open(id, R('shop_tallow')).ok).toBe(true);
  const bag = (world.server.world.instanceOf(id) as MapInstance).entities.get(id, Bag)?.slots ?? [];
  expect(shops.sell(id, bag.findIndex((s) => s?.item === R('gull_brooch'))).ok).toBe(true);
  expect(ids()).toContain('coins');

  // Calling skills play on the broadcast skills:used event: each of the 12 has a cue.
  const cued = new Set<string>();
  for (const f of readdirSync(new URL('../content/sounds/', import.meta.url)).filter((f) => f.endsWith('.json'))) {
    const s = JSON.parse(readFileSync(new URL(`../content/sounds/${f}`, import.meta.url), 'utf8')) as { on?: { event: string; when?: { skill?: string } }[] };
    for (const c of s.on ?? []) if (c.event === 'skills:used' && c.when?.skill !== undefined) cued.add(c.when.skill);
  }
  const callings = world.server.modules.use('callings');
  for (const c of Object.values(callings.config.callings)) for (const { skill } of c.skills) expect(cued.has(skill), skill).toBe(true);
});

/**
 * The ambience the barrows client loops, replayed from what a bot heard: the same rule as
 * modules/barrows/client.ts (ambienceFor of the last Wake stage, silent once the king is laid), repeats folded (#80).
 */
function ambienceHeard(bot: Bot) {
  const out: (string | null)[] = [];
  let stage = -1;
  let laid = false;
  for (const e of bot.events()) {
    if (e.name === 'barrows:wake') {
      stage = (e.data as { stage: number }).stage;
      if (stage < 0) laid = false;
    } else if (e.name === 'barrows:kneeling' && (e.data as { laid: boolean }).laid) laid = true;
    else continue;
    const a = ambienceFor(stage, laid)?.replace('barrowtakers:', '') ?? null;
    if (out.at(-1) !== a) out.push(a);
  }
  return out;
}

scenario('every map loops its music; a barrow plays each Wake stage its ambience in turn, with one stinger each (#80, R33)', async (t) => {
  for (const map of readdirSync(new URL('../content/maps', import.meta.url))) {
    const music = JSON.parse(readFileSync(new URL(`../content/maps/${map}/map.json`, import.meta.url), 'utf8')).properties?.music as string;
    expect(music, map).toMatch(/^barrowtakers:music_/);
    expect(JSON.parse(readFileSync(new URL(`../content/sounds/${music.replace('barrowtakers:', '')}.json`, import.meta.url), 'utf8')).channel).toBe('music');
  }
  expect(ambienceFor(-1)).toBeNull();

  const { world, ann, instance, barrows } = await unkillable(t, game);
  const { ids } = audioLog(world);
  for (const w of [30, 55, 80, 100]) {
    barrows.set(instance, w);
    await world.advance({ ticks: 2 });
  }
  expect(ambienceHeard(ann).filter((a) => a !== null)).toEqual(['sleeping', 'stirring', 'waking', 'risen', 'wrath'].map((s) => `amb_${s}`));
  expect(ids().filter((i) => i.startsWith('stinger_'))).toEqual(['stinger_stirring', 'stinger_waking', 'stinger_risen', 'stinger_wrath']);
  world.command('teleport ann 30 30 0 barrowtakers:marrowby');
  await ann.waitFor(() => ann.mapId() === R('marrowby'), { what: 'Marrowby' });
  await world.advance({ ticks: 2 });
  expect(ambienceHeard(ann).at(-1)).toBeNull();
});

scenario('laying Saelred plays the Laying choir once and stills the barrow ambience (#80)', async (t) => {
  const world = await t.startGame(game, { seed: 7 });
  const { ids } = audioLog(world);
  const { bots, saelred, lid } = await atTheLid(world, ['ann'], ['ann']);
  const ann = bots[0] as Bot;
  await beatDown(world, saelred);
  expect((await speak(world, ann, lid)).ok).toBe(true);
  await world.advance({ ticks: 4 });
  expect(ids().filter((i) => i === 'music_laying')).toHaveLength(1);
  expect(ambienceHeard(ann).slice(-2)).toEqual(['amb_wrath', null]);
});
