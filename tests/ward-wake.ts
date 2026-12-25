import type { Bot } from '@flagstone-engine/bots';
import { Died } from '@flagstone-engine/combat/shared';
import { Bag, GroundItem } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type { ScenarioContext } from '@flagstone-engine/testkit';
import * as ash from '../map-scripts/ashbarrow.ts';
import * as brine from '../map-scripts/brinebarrow.ts';
import { BRINEBARROW_MOUTH, MOUTHS } from '../map-scripts/downs.ts';
import * as hound from '../map-scripts/houndbarrow.ts';
import * as long from '../map-scripts/long_barrow.ts';
import * as reed from '../map-scripts/reedbarrow.ts';
import * as twin from '../map-scripts/twinbarrow.ts';
import type {} from '../modules/barrows/shared.ts';
import type {} from '../modules/callings/shared.ts';
import { relicInfo } from '../modules/curses/relics.ts';
import type {} from '../modules/curses/shared.ts';
import type { Calling } from './balance.ts';
import { party } from './helpers.ts';
import { PLAYER_PACE } from './pacing.ts';

const R = (n: string) => `barrowtakers:${n}`;
type Spot = { x: number; y: number; floor: number };

const BARROWS = {
  brinebarrow: { tier: 1, downs: BRINEBARROW_MOUTH, mouth: brine.MOUTH_TILE },
  reedbarrow: { tier: 1, downs: MOUTHS.reedbarrow, mouth: reed.MOUTH_TILE },
  houndbarrow: { tier: 2, downs: MOUTHS.houndbarrow, mouth: hound.MOUTH_TILE },
  ashbarrow: { tier: 2, downs: MOUTHS.ashbarrow, mouth: ash.MOUTH_TILE },
  twinbarrow: { tier: 3, downs: MOUTHS.twinbarrow, mouth: twin.MOUTH_TILE },
  long_barrow: { tier: 3, downs: MOUTHS.long_barrow, mouth: long.MOUTH_TILE },
} as const;
export type Barrow = keyof typeof BARROWS;

/**
 * A party at each tier: its level, its takers' name-ranks (some can cleanse the tier's relics, some cannot, R28),
 * its tonics, its gear, and the most relics one taker carries (design.md, Income targets).
 */
const TIERS = {
  1: { level: 4, ranks: [0, 0, 0, 0, 0], tonic: 'tonic_small', gear: ['leather_cap', 'marsh_boots', 'takers_coat'], haul: 8 },
  2: { level: 8, ranks: [9, 5, 8, 6, 9], tonic: 'tonic_large', gear: ['iron_cap', 'hobnail_boots', 'takers_coat'], haul: 5 },
  3: { level: 13, ranks: [19, 15, 18, 14, 20], tonic: 'tonic_large', gear: ['gravewarden_helm', 'wightwalker_boots', 'barrowmail'], haul: 5 },
} as const;
const WEAPONS = {
  1: { spade: undefined, bell: undefined, sling: undefined },
  2: { spade: 'barrow_mattock', bell: 'lych_bell', sling: 'gutstring_sling' },
  3: { spade: 'kingsbane_spade', bell: 'tenor_bell', sling: 'bone_sling' },
} as const;

export type SessionOptions = {
  barrow: Barrow;
  callings: readonly Calling[];
  seed: number;
  /** Runs, one every `cycle` seconds. */
  runs: number;
  /** Seconds a taker keeps the relics they cannot cleanse in town, looking for a buyer, before they go to the fence. */
  hold: number;
  /** The stage the party turns for the mouth at (2 Waking, 3 Risen). */
  until: number;
};
export type RunSeen = { barrow: Barrow; minutes: number; wake: number; relics: number; opened: number; why: 'stage' | 'full' | 'cleared' | 'hurt'; deaths: number; ward: number };
export type Session = {
  runs: RunSeen[];
  /** Per taker: hours played and Claimants that came for them. */
  takers: { hours: number; claims: number; lowestWard: number }[];
};

/**
 * Issue #87: a party's evening at a person's pace. It walks into its barrow from the Downs, goes from cist to cist
 * and seal-stone to seal-stone (nearest first, `look` seconds at each before it is touched), shares what falls,
 * fights what comes, and turns for the mouth when the barrow reaches `until`, when everyone is full, when nothing is
 * left to open, or when someone is hurt with nothing to drink. In town each taker stands a rite for every relic their
 * name-rank allows (10 s a weight point, `look` to pay and walk up) and keeps the rest for `hold` seconds before it
 * goes. Ward and the Claimant are the game's own throughout. The rest of the `cycle` is counted, with the Ward it
 * gives back (R17), and not simulated: nobody carries anything in it.
 */
export async function session(t: ScenarioContext, game: string, o: SessionOptions): Promise<Session> {
  const { cycle, look } = PLAYER_PACE;
  const b = BARROWS[o.barrow];
  const kit = TIERS[b.tier];
  const world = await t.startGame(game, { seed: o.seed });
  const use = world.server.modules.use.bind(world.server.modules);
  const [stats, inventory, npc, skills, barrows, combat, curses, flags] = [use('stats'), use('inventory'), use('npc'), use('skills'), use('barrows'), use('combat'), use('curses'), use('flags')];
  const bots = await world.bots(...['ann', 'bob', 'cid', 'dot', 'eve'].slice(0, o.callings.length));
  const idOf = (bot: Bot) => bot.self().id as EntityId;
  const callingOf = (bot: Bot) => o.callings[bots.indexOf(bot)] as Calling;
  const rankOf = (bot: Bot) => kit.ranks[bots.indexOf(bot)] ?? 0;
  const slots = (bot: Bot) => world.server.world.instanceOf(idOf(bot))?.entities.get(idOf(bot), Bag)?.slots ?? [];
  const relics = (bot: Bot) => slots(bot).flatMap((s) => (s !== null && relicInfo(inventory.item(s.item)?.tags)?.cursed === true ? Array<string>(s.count).fill(s.item) : []));

  for (const bot of bots) {
    const id = idOf(bot);
    use('callings').choose(id, callingOf(bot));
    while (stats.level(id) < kit.level) stats.addXp(id, stats.xpToNext(stats.level(id)));
    flags.set(id, 'charter_tier', b.tier);
    for (const item of [WEAPONS[b.tier][callingOf(bot)], ...kit.gear]) {
      if (item === undefined) continue;
      inventory.give(id, R(item), 1);
      await bot.intent('inventory:move', { from: { bag: slots(bot).findIndex((s) => s?.item === R(item)) }, to: { equip: inventory.item(R(item))?.slot ?? '' } });
    }
    stats.restore(id);
  }
  if (bots.length > 1) await party(world, bots[0] as Bot, ...bots.slice(1));

  const out: Session = { runs: [], takers: bots.map(() => ({ hours: 0, claims: 0, lowestWard: 999 })) };
  const claimed = new Set<Bot>();
  let clock = 0;
  const second = async () => {
    await world.advance({ seconds: 1 });
    clock++;
    for (const [i, bot] of bots.entries()) {
      const taker = out.takers[i] as Session['takers'][number];
      taker.lowestWard = Math.min(taker.lowestWard, stats.resource(idOf(bot), 'ward')?.current ?? 999);
      if (!curses.claimed(idOf(bot))) claimed.delete(bot);
      else if (!claimed.has(bot)) {
        claimed.add(bot);
        taker.claims++;
      }
    }
  };

  for (let r = 0; r < o.runs; r++) {
    const began = clock;
    for (const bot of bots) {
      const id = idOf(bot);
      inventory.give(id, R(kit.tonic), Math.max(0, 5 - inventory.count(id, R(kit.tonic))));
      // Rested: health and focus full, Ward as it stands.
      const ward = stats.resource(id, 'ward')?.current ?? 0;
      stats.restore(id);
      stats.set(id, 'ward', ward);
      for (let tries = 0; tries < 10 && bot.mapId() !== R(o.barrow); tries++) {
        const downs = world.server.world.instances.list().find((i) => i.mapId === R('downs'));
        const beside = [1, -1].find((dy) => downs === undefined || downs.isFree(b.downs.x, b.downs.y + dy, 0)) ?? 1;
        world.command(`teleport ${bot.self().name} ${b.downs.x} ${b.downs.y + beside} 0 barrowtakers:downs`);
        await world.advance({ ticks: 3 });
        await bot.moveTo(b.downs.x, b.downs.y);
        await world.advance({ ticks: 2 });
      }
    }
    const inside = world.server.world.instanceOf(idOf(bots[0] as Bot)) as MapInstance;
    if (inside.mapId !== R(o.barrow)) throw new Error(`could not get into ${o.barrow}`);
    const entered = clock;
    let deaths = 0;
    const fallen = new Set<Bot>();
    inside.events.on(Died, ({ entity }) => {
      const bot = bots.find((x) => idOf(x) === entity);
      if (bot !== undefined) (fallen.add(bot), deaths++);
    });

    const pos = (e: EntityId): Spot | undefined => {
      const p = inside.entities.get(e, Position);
      return p === undefined ? undefined : { x: p.x, y: p.y, floor: p.floor };
    };
    const far = (p: Spot | undefined, q: Spot | undefined) => (p === undefined || q === undefined || p.floor !== q.floor ? 999 : Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)));
    const health = (bot: Bot) => {
      const h = stats.resource(idOf(bot), 'health');
      return h === undefined ? 1 : h.current / h.max;
    };
    const up = () => bots.filter((x) => !fallen.has(x) && x.mapId() === R(o.barrow) && !combat.isDead(idOf(x)));
    const beside = async (bot: Bot, p: Spot) => {
      const mine = pos(idOf(bot)) as Spot;
      const sides = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: p.x + dx, y: p.y + dy, floor: p.floor }))).filter((s) => far(s, p) === 1);
      for (const s of sides.sort((x, y) => far(x, mine) - far(y, mine))) if (inside.isFree(s.x, s.y, s.floor) && (await bot.intent('core:moveTo', s)).ok) return true;
      return false;
    };
    const ready = (bot: Bot, s: string) => skills.known(idOf(bot)).includes(R(s)) && skills.cooldown(idOf(bot), R(s)) === 0;
    const cast = (bot: Bot, s: string, target?: EntityId) => bot.intent('skills:use', { skill: R(s), ...(target === undefined ? {} : { entity: target }) });

    /** Foes seen but out of reach (behind kennel bars): left alone after 10 s without a scratch. */
    const scratched = new Map<EntityId, { health: number; at: number }>();
    const reachable = (e: EntityId) => {
      const now = stats.resource(e, 'health')?.current ?? 0;
      const seen = scratched.get(e);
      if (seen === undefined || seen.health !== now || clock - seen.at > 30) scratched.set(e, { health: now, at: clock });
      return clock - (scratched.get(e)?.at ?? clock) < 10;
    };
    /** A taker's second against what is near: true if there was a fight. */
    const fight = async (bot: Bot, within: number): Promise<boolean> => {
      const id = idOf(bot);
      const me = pos(id);
      if (me === undefined) return false;
      if (health(bot) < 0.4) {
        const slot = slots(bot).findIndex((s) => s?.item === R('tonic_large') || s?.item === R('tonic_small'));
        if (slot >= 0) await bot.intent('inventory:use', { bag: slot });
      }
      const [first] = npc
        .list(inside)
        .filter((e) => npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow' && npc.state(e) !== 'dead' && far(pos(e), me) <= within && inside.canSee(me, pos(e) as Spot) && reachable(e))
        .sort((x, y) => far(pos(x), me) - far(pos(y), me) || x - y);
      if (first === undefined) return false;
      const d = far(pos(first), me);
      const low = Math.min(...up().map(health));
      const calling = callingOf(bot);
      if (calling === 'spade') {
        if (health(bot) < 0.6 && ready(bot, 'shore_up')) await cast(bot, 'shore_up');
        else if (d <= 1 && ready(bot, 'spadework')) await cast(bot, 'spadework', first);
      } else if (calling === 'bell') {
        if (low < 0.8 && ready(bot, 'toll')) await cast(bot, 'toll');
        else if (d <= 5 && ready(bot, 'knell')) await cast(bot, 'knell', first);
      } else if (ready(bot, 'sling_stone')) await cast(bot, 'sling_stone', first);
      await strike(bot, first);
      return true;
    };
    const strike = async (bot: Bot, e: EntityId) => {
      const p = pos(e);
      if (p === undefined) return;
      if (combat.target(idOf(bot)) !== e) await bot.intent('combat:target', { entity: e });
      if (far(pos(idOf(bot)), p) > (callingOf(bot) === 'sling' ? 5 : 1) || !inside.canSee(pos(idOf(bot)) as Spot, p)) await beside(bot, p);
      else if (bot.self().moving) await bot.intent('core:stop', {});
    };
    /** Everyone's second: whoever has nothing to fight does `idle`. */
    const together = async (idle: (bot: Bot) => Promise<void>) => {
      let quiet = true;
      for (const bot of up()) if (await fight(bot, callingOf(bot) === 'sling' ? 6 : 5)) quiet = false;
      else await idle(bot);
      await second();
      return quiet;
    };

    const left = () => npc.list(inside).filter((e) => /(cist_|seal)/.test(npc.npcOf(e) ?? '') && npc.state(e) !== 'dead');
    const haveRoom = () => up().filter((x) => relics(x).length < kit.haul);
    const why = (): RunSeen['why'] | undefined => {
      if (up().length === 0) return 'hurt';
      if ((barrows.stage(inside) ?? 0) >= o.until) return 'stage';
      if (haveRoom().length === 0) return 'full';
      if (deaths > 0 || up().some((x) => health(x) < 0.4 && inventory.count(idOf(x), R(kit.tonic)) === 0)) return 'hurt';
      return undefined;
    };
    /** What could not be reached yet (behind a seal-stone): tried again once something else is open. */
    let shut = new Set<EntityId>();
    let opened = 0;
    let again = 0;
    let end: RunSeen['why'] | undefined;
    while ((end = why()) === undefined) {
      const lead = up()[0] as Bot;
      const me = pos(idOf(lead)) as Spot;
      const stairs = (p: Spot | undefined) => (p === undefined ? 999 : Math.abs(p.floor - me.floor) * 100 + Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y)));
      const [next] = left().filter((e) => !shut.has(e)).sort((x, y) => stairs(pos(x)) - stairs(pos(y)) || x - y);
      if (next === undefined) {
        // Everything left was out of reach: one more round of it, then home.
        if (shut.size > 0 && again++ < 2) {
          shut = new Set();
          continue;
        }
        end = 'cleared';
        break;
      }
      const spot = pos(next) as Spot;
      if (!(await beside(lead, spot))) {
        shut.add(next);
        continue;
      }
      // There, all of them, fighting what comes.
      for (let still = 0, s = 0; still < 4 && s < 90 && why() === undefined && far(pos(idOf(up()[0] as Bot)), spot) > 1; ) {
        const from = pos(idOf(lead));
        const quiet = await together(async (bot) => {
          if (!bot.self().moving && far(pos(idOf(bot)), spot) > (bot === lead ? 1 : 3)) await beside(bot, spot); // the rest hang back a little
        });
        if (quiet) s++;
        still = quiet && far(pos(idOf(lead)), from) === 0 ? still + 1 : 0;
      }
      if (why() !== undefined) continue;
      if (far(pos(idOf(up()[0] as Bot)), spot) > 1) {
        shut.add(next);
        continue;
      }
      for (let s = 0; s < look && why() === undefined; ) if (await together(async () => {})) s++;
      for (let s = 0; s < 60 && why() === undefined && inside.entities.exists(next) && npc.state(next) !== 'dead'; s++) await together((bot) => strike(bot, next));
      if (inside.entities.exists(next) && npc.state(next) !== 'dead') continue;
      opened++;
      again = 0;
      shut = new Set();
      // What fell goes to whoever carries least.
      for (let s = 0; s < 10; s++) {
        const [g] = [...inside.entities.with(GroundItem, Position)].filter((e) => far(pos(e), spot) <= 6 && relicInfo(inventory.item(inside.entities.get(e, GroundItem)?.item ?? '')?.tags)?.cursed === true);
        // Party loot has one owner each: whoever has room and stands by it tries, the least laden first.
        const takers = haveRoom().sort((x, y) => relics(x).length - relics(y).length);
        if (g === undefined || takers.length === 0) break;
        const at = pos(g) as Spot;
        for (const x of takers) {
          if (!inside.entities.exists(g)) break;
          if (far(pos(idOf(x)), at) <= 1) await x.intent('inventory:pickUp', { entity: g });
          else if (!x.self().moving) await beside(x, at);
        }
        await second();
      }
    }

    // Out by the mouth, fighting only what blocks the way.
    for (const bot of up()) await bot.intent('combat:target', { entity: null });
    for (let s = 0; s < 400 && up().length > 0; s++) {
      for (const bot of up()) {
        if (health(bot) < 0.4) await fight(bot, 1);
        else if (!bot.self().moving && !(await bot.intent('core:moveTo', b.mouth)).ok) await fight(bot, 2);
      }
      await second();
    }
    const carriers = bots.filter((x) => !fallen.has(x));
    out.runs.push({
      barrow: o.barrow,
      minutes: +((clock - entered) / 60).toFixed(1),
      wake: barrows.highest(inside) ?? 0,
      relics: carriers.reduce((n, x) => n + relics(x).length, 0),
      opened,
      why: end,
      deaths,
      ward: Math.min(...carriers.map((x) => stats.resource(idOf(x), 'ward')?.current ?? 999)),
    });

    // Town: a minute's walk, then each taker's rites one after another and the wait for a buyer. A Claim ends the wait: everything goes at once.
    for (let s = 0; s < 8 && bots.some((x) => combat.isDead(idOf(x))); s++) await second();
    for (let s = 0; s < 60; s++) await second();
    for (const [i, bot] of bots.entries()) world.command(`teleport ${bot.self().name} ${24 + i * 2} 24 0 barrowtakers:marrowby`);
    const home = clock;
    const busy = new Map<Bot, { item: string; until: number }>();
    while (bots.some((x) => relics(x).length > 0)) {
      for (const bot of bots) {
        const held = relics(bot);
        const give = (item: string) => inventory.take(idOf(bot), item, 1);
        if (curses.claimed(idOf(bot))) for (const item of held) give(item);
        const rite = busy.get(bot);
        if (rite !== undefined && clock >= rite.until) {
          give(rite.item);
          busy.delete(bot);
        }
        const can = (item: string) => (relicInfo(inventory.item(item)?.tags)?.rank ?? 0) <= rankOf(bot);
        const next = relics(bot).find(can);
        if (next !== undefined && !busy.has(bot)) busy.set(bot, { item: next, until: clock + look + 10 * (relicInfo(inventory.item(next)?.tags)?.weight ?? 1) });
        if (clock - home >= o.hold) for (const item of relics(bot).filter((x) => !can(x))) give(item);
      }
      await second();
    }
    for (let s = 0; s < 5; s++) await second();
    // The copy is given up five minutes after it empties (R31); the rest of the cycle is counted, with the Ward it gives back.
    while (world.server.world.instances.list().some((x) => x === inside)) await second();
    const rest = Math.max(0, cycle - (clock - began));
    clock += rest;
    for (const bot of bots) stats.change(idOf(bot), 'ward', Math.floor((rest * 1000) / curses.config.wardRegenEveryMs));
  }
  for (const taker of out.takers) taker.hours = clock / 3600;
  return out;
}

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 === 1 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
};
