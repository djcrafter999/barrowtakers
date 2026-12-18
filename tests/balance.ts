import type { Bot } from '@flagstone-engine/bots';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { NpcKilled } from '@flagstone-engine/npc/shared';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type { ScenarioContext, TestWorld } from '@flagstone-engine/testkit';
import { MOUTHS } from '../map-scripts/downs.ts';
import { ENTRY as BRINE_ENTRY, MOUTH_TILE as BRINE_MOUTH } from '../map-scripts/brinebarrow.ts';
import { ENTRY as REED_ENTRY, MOUTH_TILE as REED_MOUTH } from '../map-scripts/reedbarrow.ts';
import { BRINEBARROW_MOUTH } from '../map-scripts/downs.ts';
import { ENTRY as HOUND_ENTRY, MOUTH_TILE as HOUND_MOUTH } from '../map-scripts/houndbarrow.ts';
import { ENTRY as ASH_ENTRY, MOUTH_TILE as ASH_MOUTH } from '../map-scripts/ashbarrow.ts';
import { party } from './helpers.ts';

const R = (n: string) => `barrowtakers:${n}`;

export type Calling = 'spade' | 'bell' | 'sling';
export type Barrow = 'brinebarrow' | 'reedbarrow' | 'houndbarrow' | 'ashbarrow';

/** Each barrow: its mouth on the Downs, the side a taker comes at it from, its entry and mouth inside, and the rooms a party works through on floor 0, entry hall first. */
const BARROWS = {
  brinebarrow: { mouthOnDowns: BRINEBARROW_MOUTH, from: 1, tier: 1, entry: BRINE_ENTRY, mouth: BRINE_MOUTH, rooms: [{ x: 24, y: 33 }, { x: 24, y: 19 }, { x: 7, y: 19 }, { x: 41, y: 19 }] },
  reedbarrow: { mouthOnDowns: MOUTHS.reedbarrow, from: -1, tier: 1, entry: REED_ENTRY, mouth: REED_MOUTH, rooms: [{ x: 24, y: 41 }, { x: 24, y: 23 }, { x: 6, y: 26 }, { x: 42, y: 26 }] },
  houndbarrow: { mouthOnDowns: MOUTHS.houndbarrow, from: 1, tier: 2, entry: HOUND_ENTRY, mouth: HOUND_MOUTH, rooms: [{ x: 28, y: 40 }, { x: 28, y: 28 }, { x: 12, y: 27 }, { x: 44, y: 27 }] },
  ashbarrow: { mouthOnDowns: MOUTHS.ashbarrow, from: 1, tier: 2, entry: ASH_ENTRY, mouth: ASH_MOUTH, rooms: [{ x: 28, y: 40 }, { x: 28, y: 22 }, { x: 10, y: 22 }, { x: 46, y: 22 }] },
} as const;

/** How a balance run is set up: the stage to reach before turning for the mouth (2 Waking, 3 Risen), the tonic and how many, and how often a relic is lifted. */
export type RunOptions = { until?: number; tonic?: string; tonics?: number; liftEverySeconds?: number };

/** How a run ended: out alive at Waking, someone died, or it never got there in time. */
export type Outcome = 'out' | 'died' | 'stalled';
/** A balance run's party: two or three callings. */
export type Party = readonly Calling[];
/** What a run looked like, for tuning: lowest health either taker fell to (0-1), seconds inside, tonics drunk. */
export const lastRun = { lowest: 1, seconds: 0, tonics: 0, kills: 0 };

/**
 * One balance run (issues #35, #58): a level-`level` party of the given
 * callings (two or three), three tonics each, enters `barrow`, works through it
 * as players do (moving room to room, lifting a relic every ~20 s so Wake
 * climbs), fights whatever comes with basic attacks and their calling skills,
 * and turns for the mouth as soon as the barrow reaches `until` (Waking by
 * default). Out alive = all leave by the mouth without dying.
 */
export async function run(t: ScenarioContext, game: string, seed: number, callings: Party, barrow: Barrow, level = 4, options: RunOptions = {}): Promise<Outcome> {
  const { until = 2, tonic = R('tonic_small'), tonics = 3, liftEverySeconds = 20 } = options;
  const where = BARROWS[barrow];
  const names = ['ann', 'bob', 'cid'].slice(0, callings.length);
  const world = await t.startGame(game, { seed });
  const stats = world.server.modules.use('stats');
  const inventory = world.server.modules.use('inventory');
  const npc = world.server.modules.use('npc');
  const skills = world.server.modules.use('skills');
  const barrows = world.server.modules.use('barrows');
  const combat = world.server.modules.use('combat');
  const bots = await world.bots(...names);
  const idOf = (b: Bot) => b.self().id as EntityId;
  for (const [i, b] of bots.entries()) {
    const id = idOf(b);
    world.server.modules.use('callings').choose(id, callings[i] as Calling);
    while (stats.level(id) < level) stats.addXp(id, stats.xpToNext(stats.level(id)));
    stats.restore(id);
    inventory.give(id, tonic, tonics);
    world.server.modules.use('flags').set(id, 'charter_tier', where.tier);
  }
  await party(world, bots[0] as Bot, ...bots.slice(1));
  for (const b of bots) {
    world.command(`teleport ${b.self().name} ${where.mouthOnDowns.x} ${where.mouthOnDowns.y + where.from} 0 barrowtakers:downs`);
    await b.waitFor(() => b.mapId() === R('downs'), { what: 'the Downs' });
    await world.advance({ ticks: 2 });
    await b.intent('core:moveTo', { x: where.mouthOnDowns.x, y: where.mouthOnDowns.y, floor: 0 });
    await b.waitFor(() => b.mapId() === R(barrow), { what: barrow, timeoutTicks: 100 });
  }
  const instance = world.server.world.instanceOf(idOf(bots[0] as Bot)) as MapInstance;
  let died = false;
  const dead = () => bots.some((b) => combat.isDead(idOf(b)));

  const posOf = (e: EntityId) => instance.entities.get(e, Position);
  const hostiles = (b: Bot, within: number) => {
    const me = posOf(idOf(b));
    if (me === undefined) return [];
    return npc
      .list(instance)
      .filter((e) => {
        const def = npc.npc(npc.npcOf(e) ?? '');
        if (def?.faction !== 'barrow' || npc.state(e) === 'dead') return false;
        const p = posOf(e);
        return p !== undefined && p.floor === me.floor && Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y)) <= within;
      })
      .sort((a, c) => {
        const pa = posOf(a) as { x: number; y: number };
        const pc = posOf(c) as { x: number; y: number };
        return Math.max(Math.abs(pa.x - me.x), Math.abs(pa.y - me.y)) - Math.max(Math.abs(pc.x - me.x), Math.abs(pc.y - me.y)) || a - c;
      });
  };
  const ready = (b: Bot, skill: string) => skills.cooldown(idOf(b), skill) === 0 && skills.known(idOf(b)).includes(skill);
  const healthFrac = (id: EntityId) => {
    const h = stats.resource(id, 'health');
    return h === undefined ? 1 : h.current / h.max;
  };
  lastRun.lowest = 1;
  lastRun.seconds = 0;
  lastRun.tonics = 0;
  lastRun.kills = 0;
  instance.events.on(NpcKilled, () => {
    lastRun.kills++;
  });
  const drink = async (b: Bot) => {
    lastRun.tonics++;
    const slot = world.server.world.instanceOf(idOf(b))?.entities.get(idOf(b), Bag)?.slots.findIndex((s) => s?.item === tonic) ?? -1;
    if (slot >= 0) await b.intent('inventory:use', { bag: slot });
  };

  /** One second of a player's attention: drink when low, use a skill that fits, keep swinging at the nearest. */
  const act = async (b: Bot, calling: Calling, attack: boolean) => {
    const id = idOf(b);
    if (combat.isDead(id)) return;
    if (healthFrac(id) < 0.35) await drink(b);
    const near = hostiles(b, calling === 'sling' ? 6 : 4);
    const target = near[0];
    const others = bots.filter((o) => o !== b);
    const ally = others.reduce((low, o) => (healthFrac(idOf(o)) < healthFrac(idOf(low)) ? o : low), others[0] as Bot);
    if (calling === 'bell') {
      if (ready(b, R('passing_bell')) && Math.min(healthFrac(id), healthFrac(idOf(ally))) < 0.4) await b.intent('skills:use', { skill: R('passing_bell') });
      else if (ready(b, R('toll')) && Math.min(healthFrac(id), healthFrac(idOf(ally))) < 0.8) await b.intent('skills:use', { skill: R('toll') });
      else if (target !== undefined && ready(b, R('knell'))) await b.intent('skills:use', { skill: R('knell'), entity: target });
    } else if (calling === 'spade') {
      if (ready(b, R('shore_up')) && healthFrac(id) < 0.6 && near.length > 0) await b.intent('skills:use', { skill: R('shore_up') });
      else if (target !== undefined && ready(b, R('spadework'))) await b.intent('skills:use', { skill: R('spadework'), entity: target });
    } else if (target !== undefined) {
      const p = posOf(target);
      if (ready(b, R('pepper_shot')) && p !== undefined && near.filter((e) => hostiles(b, 3).includes(e)).length > 0)
        await b.intent('skills:use', { skill: R('pepper_shot'), x: p.x, y: p.y });
      else if (ready(b, R('sling_stone'))) await b.intent('skills:use', { skill: R('sling_stone'), entity: target });
    }
    if (attack && target !== undefined && combat.target(id) !== target) await b.intent('combat:target', { entity: target });
  };

  // The rooms the party works through on floor 0, from the entry hall north; a relic lifted in each.
  const rooms = where.rooms;
  let room = 0;
  for (let s = 0; s < 600; s++) {
    if (dead()) {
      died = true;
      break;
    }
    if ((barrows.stage(instance) ?? 0) >= until) break;
    const lead = bots[0] as Bot;
    if (s % liftEverySeconds === 0) {
      // Lift a relic (Wake +2, as R32) and move on to the next room when this one is quiet.
      barrows.change(instance, barrows.config.wakePerRelic);
      if (hostiles(lead, 5).length === 0 && room < rooms.length - 1) room++;
      const r = rooms[room] as { x: number; y: number };
      for (const [i, b] of bots.entries()) if (hostiles(b, 5).length === 0) void b.intent('core:moveTo', { x: r.x + i, y: r.y, floor: 0 });
    }
    for (const [i, b] of bots.entries()) await act(b, callings[i] as Calling, true);
    await world.advance({ seconds: 1 });
    lastRun.seconds++;
    for (const b of bots) lastRun.lowest = Math.min(lastRun.lowest, healthFrac(idOf(b)));
  }
  if (died) return 'died';
  if ((barrows.stage(instance) ?? 0) < until) return 'stalled';

  // Waking (or Risen): back to the mouth, fighting only what blocks the way.
  for (let s = 0; s < 240 && bots.some((b) => b.mapId() === R(barrow)); s++) {
    if (dead()) return 'died';
    for (const [i, b] of bots.entries()) {
      if (b.mapId() !== R(barrow)) continue;
      lastRun.lowest = Math.min(lastRun.lowest, healthFrac(idOf(b)));
      await act(b, callings[i] as Calling, false);
      if (s % 3 === 0) {
        await b.intent('combat:target', { entity: null });
        void b.intent('core:moveTo', { x: where.mouth.x, y: where.mouth.y, floor: 0 });
      }
    }
    await world.advance({ seconds: 1 });
  }
  if (dead()) return 'died';
  return bots.every((b) => b.mapId() === R('downs')) ? 'out' : 'stalled';
}

/** Every pair of callings, the same pair either way round counted once. */
export const PAIRS: readonly (readonly [Calling, Calling])[] = [
  ['spade', 'spade'],
  ['spade', 'bell'],
  ['spade', 'sling'],
  ['bell', 'bell'],
  ['bell', 'sling'],
  ['sling', 'sling'],
];

export type { TestWorld };
