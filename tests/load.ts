import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Bot, BotClock, EntityView } from '@flagstone-engine/bots';
import { CombatState, Target } from '@flagstone-engine/combat/shared';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import { Bag, GroundItem } from '@flagstone-engine/inventory/shared';
import { NpcTag } from '@flagstone-engine/npc/shared';
import { OpenShop } from '@flagstone-engine/shops/shared';
import { KnownSkills } from '@flagstone-engine/skills/shared';
import { Vitals } from '@flagstone-engine/stats/shared';
import { MOUTHS as DOWNS_MOUTHS, BRINEBARROW_MOUTH, MARROWBY_GATE } from '../map-scripts/downs.ts';
import { CIRCLES, EAST_GATE, HESSEL, TALLOW } from '../map-scripts/marrowby.ts';
import type { CallingId } from '../modules/callings/shared.ts';
import { relicInfo } from '../modules/curses/relics.ts';

/**
 * The takers of the load test (issue #88). They know only what a client is sent and act only by
 * intents, so the same 60 play in simulated time (`load.test.ts`) and over real sockets against
 * `flagstone start` (`load-server.ts`). Admin commands only set them up, before the clock starts.
 */

const R = (n: string) => `barrowtakers:${n}`;
type Spot = { x: number; y: number; floor: number };

export const BARROWS = ['brinebarrow', 'reedbarrow', 'houndbarrow', 'ashbarrow', 'twinbarrow', 'long_barrow'] as const;
export type BarrowName = (typeof BARROWS)[number];
const CALLINGS: readonly CallingId[] = ['spade', 'bell', 'sling', 'spade'];
/** What each calling casts, best first, and how near the foe must be (skills `known` decides what it has). */
const SKILLS: Record<CallingId, readonly { skill: string; within: number; at: 'self' | 'foe' | 'tile' }[]> = {
  spade: [{ skill: 'earthbreaker', within: 3, at: 'tile' }, { skill: 'bury', within: 1, at: 'foe' }, { skill: 'shore_up', within: 2, at: 'self' }, { skill: 'spadework', within: 1, at: 'foe' }],
  bell: [{ skill: 'toll', within: 4, at: 'self' }, { skill: 'knell', within: 5, at: 'foe' }, { skill: 'passing_bell', within: 4, at: 'self' }],
  sling: [{ skill: 'volley', within: 6, at: 'tile' }, { skill: 'tripline', within: 5, at: 'tile' }, { skill: 'pepper_shot', within: 3, at: 'tile' }, { skill: 'sling_stone', within: 5, at: 'foe' }],
};

const readJson = <T>(...path: string[]): T => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'content', ...path), 'utf8')) as T;
type Placed = { id: string; type: string; x: number; y: number; floor?: number; props?: { npc?: string } };

/** A barrow from its map files: the mouth on the Downs, the way out, the king's place, and what there is to break open. */
const barrow = (name: BarrowName) => {
  const map = readJson<{ properties: { barrow: { throneSpot: Spot } } }>('maps', name, 'map.json');
  const placed = readJson<Placed[] | { entities: Placed[] }>('maps', name, 'entities.json');
  const all = Array.isArray(placed) ? placed : placed.entities;
  const spot = (e: Placed): Spot => ({ x: e.x, y: e.y, floor: e.floor ?? 0 });
  const mouth = all.find((e) => e.type === 'portal');
  if (mouth === undefined) throw new Error(`${name} has no way out`);
  const on = name === 'brinebarrow' ? BRINEBARROW_MOUTH : DOWNS_MOUTHS[name];
  return {
    downs: { x: on.x, y: on.y, floor: 0 },
    mouth: spot(mouth),
    throne: map.properties.barrow.throneSpot,
    stops: all.filter((e) => /:(cist_|seal_stone|hasket_seal)/.test(e.props?.npc ?? '')).map(spot),
  };
};
const PLACES = Object.fromEntries(BARROWS.map((n) => [n, barrow(n)])) as Record<BarrowName, ReturnType<typeof barrow>>;
const CURSED = new Set(readJson<{ id: string; tags?: string[] }[]>('items', 'relics.json').filter((i) => relicInfo(i.tags)?.cursed === true).map((i) => R(i.id.split(':').at(-1) as string)));

/** Everything the takers need from where they play. */
export interface LoadHost {
  readonly bots: readonly Bot[];
  readonly clock: BotClock;
  /** Runs an admin command, for setting up. */
  command(line: string): { ok: boolean; output: string } | Promise<{ ok: boolean; output: string }>;
}

/** What the takers did, to show the load was real. */
export type Played = {
  intents: number;
  refused: Record<string, number>;
  runs: Record<BarrowName, number>;
  /** Runs by the highest stage reached, Sleeping first. */
  stages: number[];
  lifted: number;
  sold: number;
  cleansed: number;
  deaths: number;
  /** Anything that broke: a lost connection, no answer in ten seconds, a taker's own exception. */
  errors: string[];
};

type Party = {
  index: number;
  run: number;
  barrow: BarrowName;
  /** The stage at which this party turns for the mouth: Waking, Risen, or Wrath (and then the king). */
  until: number;
  phase: 'in' | 'out';
  stops: Spot[];
  /** Seconds since the party began on this stop, and since the king rose. */
  onStop: number;
  atKing: number;
  stage: number;
  ready: Set<number>;
};

export const PARTIES = 15;
export const PARTY_SIZE = 4;
export const TAKERS = Array.from({ length: PARTIES * PARTY_SIZE }, (_, i) => `taker${String(i + 1).padStart(2, '0')}`);
const TICKS_PER_SECOND = 20;

const WEAPON: Record<CallingId, string> = { spade: 'kingsbane_spade', bell: 'tenor_bell', sling: 'bone_sling' };
/** Most relics a taker carries at once (design.md, Income targets: a run is 5 to 8). */
const HAUL = 6;
/** Most tonics carried, bought back from Hessel after each run. */
const TONICS = 5;

/** Level 14 takers in tier 3 gear, with their calling, every charter and rank, and tonics, in parties of four. */
export async function prepare(host: LoadHost): Promise<void> {
  const run = async (line: string) => {
    const r = await host.command(line);
    if (!r.ok) throw new Error(`${line}: ${r.output}`);
  };
  for (const [i, bot] of host.bots.entries()) {
    const n = bot.name;
    await run(`callings:choose ${n} ${CALLINGS[i % PARTY_SIZE]}`);
    await run(`stats:xp ${n} 28000`);
    await run(`flags:set ${n} charter_tier 3`);
    await run(`flags:set ${n} name_rank 18`);
    await run(`inventory:give ${n} ${R('tonic_large')} ${TONICS}`);
    for (const item of [WEAPON[CALLINGS[i % PARTY_SIZE] as CallingId], 'barrowmail', 'gravewarden_helm', 'wightwalker_boots']) await run(`inventory:give ${n} ${R(item)}`);
  }
  for (let i = 0; i < 3; i++) await host.clock.nextTick();
  for (const bot of host.bots) {
    for (const [item, equip] of [[WEAPON.spade, 'main_hand'], [WEAPON.bell, 'main_hand'], [WEAPON.sling, 'main_hand'], ['barrowmail', 'chest'], ['gravewarden_helm', 'head'], ['wightwalker_boots', 'feet']] as const) {
      const slot = bot.self().get(Bag)?.slots.findIndex((s) => s?.item === R(item)) ?? -1;
      if (slot >= 0 && !(await bot.intent('inventory:move', { from: { bag: slot }, to: { equip } })).ok) throw new Error(`${bot.name} could not wear ${item}`);
    }
  }
  for (let p = 0; p < host.bots.length; p += PARTY_SIZE) {
    const [leader, ...rest] = host.bots.slice(p, p + PARTY_SIZE) as [Bot, ...Bot[]];
    for (const other of rest) {
      const invited = await leader.intent('parties:invite', { name: other.name });
      await host.clock.nextTick();
      const joined = await other.intent('parties:answer', { entity: leader.self().id, accept: true });
      if (!invited.ok || !joined.ok) throw new Error(`${other.name} could not join ${leader.name}: ${JSON.stringify([invited, joined])}`);
    }
  }
}

/** Plays `seconds` of game time with everyone at once: each taker acts about once a second, as a person does. */
export async function playAll(host: LoadHost, seconds: number): Promise<Played> {
  const out: Played = {
    intents: 0, refused: {}, runs: Object.fromEntries(BARROWS.map((b) => [b, 0])) as Record<BarrowName, number>,
    stages: [0, 0, 0, 0, 0], lifted: 0, sold: 0, cleansed: 0, deaths: 0, errors: [],
  };
  const begin = (index: number, run: number): Omit<Party, 'index' | 'run'> => {
    const name = BARROWS[(index + run) % BARROWS.length] as BarrowName;
    return { barrow: name, until: 2 + ((index + Math.floor(index / 3) + run) % 3), phase: 'in', stops: [...PLACES[name].stops], onStop: 0, atKing: 0, stage: 0, ready: new Set() };
  };
  const parties: Party[] = Array.from({ length: Math.ceil(host.bots.length / PARTY_SIZE) }, (_, index) => ({ index, run: 0, ...begin(index, 0) }));
  let over = false;
  const wait = async (ticks: number) => {
    for (let i = 0; i < ticks; i++) await host.clock.nextTick();
  };

  const taker = async (bot: Bot, index: number): Promise<void> => {
    const party = parties[Math.floor(index / PARTY_SIZE)] as Party;
    const place = index % PARTY_SIZE;
    const calling = CALLINGS[place] as CallingId;
    const reach = calling === 'sling' ? 5 : 1;
    const cooling = new Map<string, number>();
    /** Things it could not get at, and until which second it leaves them alone. */
    const ignored = new Map<number, number>();
    let second = 0;
    let wasDead = false;
    let chasing = { id: 0, since: 0 };

    const intent = async (name: string, data: unknown) => {
      out.intents++;
      const r = await bot.intent(name, data);
      if (!r.ok) out.refused[`${name} ${r.code}`] = (out.refused[`${name} ${r.code}`] ?? 0) + 1;
      return r.ok;
    };
    const me = () => bot.self();
    const far = (a: Spot, b: Spot) => (a.floor !== b.floor ? 999 : Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)));
    const alive = (e: EntityView) => e.get(CombatState)?.dead !== true;
    const relics = () => (me().get(Bag)?.slots ?? []).flatMap((s, slot) => (s !== null && CURSED.has(s.item) ? [{ slot, item: s.item }] : []));
    const walk = async ({ x, y, floor }: Spot) => me().moving || (await intent('core:moveTo', { x, y, floor }));
    /** Walks to a free side of something that blocks its tile; each of the party tries another side first. */
    const beside = async ({ x, y, floor }: Spot) => {
      const sides = [{ x, y: y + 1, floor }, { x: x + 1, y, floor }, { x: x - 1, y, floor }, { x, y: y - 1, floor }];
      for (let i = 0; i < 4; i++) if (await intent('core:moveTo', sides[(i + place) % 4])) return true;
      return false;
    };
    const stage = () => (bot.events().findLast((e) => e.name === 'barrows:wake')?.data as { stage: number } | undefined)?.stage ?? 0;

    const attack = async (foe: EntityView) => {
      if (chasing.id !== foe.id) chasing = { id: foe.id, since: second };
      if (me().get(Target)?.entity !== foe.id && !(await intent('combat:target', { entity: foe.id }))) ignored.set(foe.id, second + 10);
      if (far(me(), foe) > reach) {
        if (!me().moving && !(await beside(foe))) ignored.set(foe.id, second + 10);
        if (second - chasing.since > 20) ignored.set(foe.id, second + 20);
      } else if (me().moving) await intent('core:stop', {});
    };
    const fight = async (within: number): Promise<boolean> => {
      const foes = bot
        .entities()
        .filter((e) => e.get(NpcTag)?.hostile === true && alive(e) && far(me(), e) <= within && (ignored.get(e.id) ?? 0) <= second)
        .sort((a, b) => far(me(), a) - far(me(), b) || a.id - b.id);
      const foe = foes[0];
      if (foe === undefined) return false;
      const health = me().get(Vitals)?.bars.health;
      const tonic = me().get(Bag)?.slots.findIndex((s) => s?.item === R('tonic_large')) ?? -1;
      if (health !== undefined && health.current < health.max * 0.4 && tonic >= 0) await intent('inventory:use', { bag: tonic });
      const known = me().get(KnownSkills)?.skills ?? [];
      const cast = SKILLS[calling].find((s) => known.includes(R(s.skill)) && far(me(), foe) <= s.within && (cooling.get(s.skill) ?? 0) <= second);
      if (cast !== undefined) {
        cooling.set(cast.skill, second + (cast.skill === 'passing_bell' ? 90 : cast.skill === 'sling_stone' ? 3 : 8));
        await intent('skills:use', { skill: R(cast.skill), ...(cast.at === 'self' ? {} : cast.at === 'foe' ? { entity: foe.id } : { x: foe.x, y: foe.y }) });
      }
      await attack(foe);
      return true;
    };
    const loot = async (): Promise<boolean> => {
      if (relics().length >= HAUL || (me().get(Bag)?.slots ?? []).every((s) => s !== null)) return false;
      const thing = bot.entities().find((e) => e.get(GroundItem) !== undefined && far(me(), e) <= 7 && (ignored.get(e.id) ?? 0) <= second);
      if (thing === undefined) return false;
      if (far(me(), thing) > 1) {
        if (!(await walk(thing))) ignored.set(thing.id, second + 30);
      } else if (await intent('inventory:pickUp', { entity: thing.id })) out.lifted++;
      else ignored.set(thing.id, second + 10);
      return true;
    };

    const inBarrow = async () => {
      const here = PLACES[party.barrow];
      if (bot.mapId() !== R(party.barrow)) party.phase = 'out'; // the party moved on without this one
      party.stage = Math.max(party.stage, stage());
      if (party.phase === 'out') {
        if (await fight(1)) return;
        const map = bot.mapId()?.split(':')[1] as BarrowName;
        await walk(PLACES[map].mouth);
        return;
      }
      if (await fight(5)) return;
      if (await loot()) return;
      const stop = party.stops[0];
      if (place === 0) {
        party.onStop++;
        if (party.until < 4 && party.stage >= party.until) party.phase = 'out';
        if (party.stage >= 4 && ++party.atKing > 150) party.phase = 'out';
        // A stop nobody gets at in 45 seconds (behind a seal, say) goes to the end of the list.
        if (stop !== undefined && party.onStop > 45) {
          party.stops.push(party.stops.shift() as Spot);
          party.onStop = 0;
        }
      }
      if (stop === undefined || party.stage >= 4) {
        if (far(me(), here.throne) > 4) await walk({ ...here.throne, x: here.throne.x + (place % 2), y: here.throne.y + 1 + (place >> 1) });
        return;
      }
      if (far(me(), stop) > 8) return void (await beside(stop));
      const thing = bot.entities().find((e) => e.get(NpcTag) !== undefined && far(e, stop) === 0 && alive(e));
      if (thing === undefined) {
        if (party.stops[0] === stop) {
          party.stops.shift();
          // The nearest next, on this floor first.
          party.stops.sort((a, b) => far(me(), a) - far(me(), b));
          party.onStop = 0;
        }
      } else if ((ignored.get(thing.id) ?? 0) <= second) await attack(thing);
    };

    /** Walks up to someone in Marrowby and picks the answer that starts with `ask`. */
    const talk = async (npc: string, spot: { x: number; y: number }, ask: string): Promise<boolean> => {
      const at = { ...spot, floor: 0 };
      for (let s = 0; s < 60 && !over && far(me(), at) > 1; s++) {
        if (!me().moving) await beside(at);
        await wait(TICKS_PER_SECOND);
      }
      const who = bot.entities().find((e) => e.get(NpcTag)?.id === R(npc));
      if (who === undefined || !(await intent('dialogue:talk', { entity: who.id }))) return false;
      await wait(TICKS_PER_SECOND);
      const choice = me().get(OpenDialogue)?.choices.findIndex((c) => c.startsWith(ask)) ?? -1;
      const picked = choice >= 0 && (await intent('dialogue:choose', { choice }));
      await wait(TICKS_PER_SECOND);
      return picked;
    };
    /** Buys tonics back up to a full belt, as far as the purse goes. */
    const stock = async () => {
      const held = me().get(Bag)?.slots.reduce((n, s) => n + (s?.item === R('tonic_large') ? s.count : 0), 0) ?? 0;
      if (held >= TONICS || !(await talk('mother_hessel', HESSEL, 'I need tonics'))) return;
      const index = me().get(OpenShop)?.stock.findIndex((s) => s.item === R('tonic_large')) ?? -1;
      if (index >= 0) await intent('shops:buy', { index, count: TONICS - held });
    };
    /** Once a run: hawk a relic, fence all but one, and stand the rite for that one. */
    const market = async () => {
      const first = relics()[0];
      if (first === undefined) return;
      await bot.command(`curses:hawk ${first.slot + 1} 50`);
      await bot.say(`${bot.name} is back from ${party.barrow}`, 'global');
      if (await talk('corvin_tallow', TALLOW, 'Show me'))
        for (const r of relics().slice(1)) if (await intent('shops:sell', { slot: r.slot })) out.sold++;
      const kept = relics()[0];
      if (kept === undefined || !(await talk('mother_hessel', HESSEL, 'I have something to put down.'))) return;
      if (!(await intent('curses:cleanse', { slot: kept.slot }))) return;
      const circle = { ...(CIRCLES[place] as { x: number; y: number }), floor: 0 };
      for (let s = 0; s < 90 && !over && relics().some((r) => r.slot === kept.slot); s++) {
        if (far(me(), circle) > 0) await walk(circle);
        await wait(TICKS_PER_SECOND);
      }
      if (!relics().some((r) => r.slot === kept.slot)) out.cleansed++;
    };

    let done = -1;
    const inTown = async () => {
      if (party.phase === 'in') return void (await walk({ ...EAST_GATE, floor: 0 }));
      if (done !== party.run) {
        done = party.run;
        await market();
        await stock();
      }
      party.ready.add(place);
      if (party.ready.size === PARTY_SIZE) {
        out.runs[party.barrow]++;
        out.stages[party.stage] = (out.stages[party.stage] ?? 0) + 1;
        Object.assign(party, { run: party.run + 1, ...begin(party.index, party.run + 1) });
      }
    };

    // The parties set out four seconds apart, and no two takers act on the same tick of a second for long.
    await wait(party.index * 4 * TICKS_PER_SECOND + index);
    while (!over) {
      second++;
      const dead = me().get(CombatState)?.dead === true;
      if (dead && !wasDead) out.deaths++;
      wasDead = dead;
      if (!dead) {
        const map = bot.mapId();
        if (map === R('marrowby')) await inTown();
        else if (map === R('downs')) {
          if (!(await fight(2))) await walk(party.phase === 'in' ? PLACES[party.barrow].downs : { ...MARROWBY_GATE, floor: 0 });
        } else await inBarrow();
      }
      await wait(TICKS_PER_SECOND);
    }
  };

  const everyone = host.bots.map((bot, i) =>
    taker(bot, i).catch((e: unknown) => {
      out.errors.push(`${bot.name}: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
    }),
  );
  await wait(seconds * TICKS_PER_SECOND);
  over = true;
  await Promise.all(everyone);
  return out;
}
