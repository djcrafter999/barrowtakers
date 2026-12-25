import type { Bot } from '@flagstone-engine/bots';
import { Died } from '@flagstone-engine/combat/shared';
import { OpenDialogue } from '@flagstone-engine/dialogue/shared';
import { Bag, GroundItem } from '@flagstone-engine/inventory/shared';
import { NpcKilled } from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { OpenShop } from '@flagstone-engine/shops/shared';
import type { ScenarioContext } from '@flagstone-engine/testkit';
import * as ash from '../map-scripts/ashbarrow.ts';
import * as brine from '../map-scripts/brinebarrow.ts';
import { BRINEBARROW_MOUTH, MARROWBY_GATE, MOUTHS } from '../map-scripts/downs.ts';
import * as hound from '../map-scripts/houndbarrow.ts';
import { CIRCLES, CRAY, EAST_GATE, HESSEL, QUENNELL, REEVE, TALLOW } from '../map-scripts/marrowby.ts';
import * as reed from '../map-scripts/reedbarrow.ts';
import type {} from '../modules/barrows/shared.ts';
import type {} from '../modules/callings/shared.ts';
import { relicInfo } from '../modules/curses/relics.ts';
import type { Calling } from './balance.ts';

const R = (n: string) => `barrowtakers:${n}`;
type Spot = { x: number; y: number; floor: number };
const at = (x: number, y: number, floor = 0): Spot => ({ x, y, floor });

/** Each barrow the bot works: its mouths, and its cists and seal-stones in the order a solo taker comes to them. */
const BARROWS = {
  brinebarrow: {
    tier: 1, guardian: 5, downs: BRINEBARROW_MOUTH, mouth: brine.MOUTH_TILE,
    stops: [at(20, 23), at(3, 22), at(7, 13), at(10, 9), at(3, 3), at(45, 22), at(41, 13), at(38, 9), at(45, 3), at(3, 4, -1), at(39, 9, -1), at(44, 9, -1)],
  },
  reedbarrow: {
    tier: 1, guardian: 6, downs: MOUTHS.reedbarrow, mouth: reed.MOUTH_TILE,
    stops: [at(19, 43), at(3, 23), at(7, 15), at(10, 12), at(3, 5), at(45, 23), at(41, 15), at(37, 12), at(45, 5), at(3, 3, -1), at(37, 8, -1), at(44, 3, -1), at(30, 43, -1)],
  },
  houndbarrow: {
    tier: 2, guardian: 10, downs: MOUTHS.houndbarrow, mouth: hound.MOUTH_TILE,
    stops: [at(13, 18), at(35, 18), at(3, 35), at(7, 14), at(12, 11), at(3, 4), at(50, 14), at(43, 11), at(52, 4), at(52, 18, -1), at(39, 34, -1), at(43, 6, -1), at(52, 5, -1)],
  },
  ashbarrow: {
    tier: 2, guardian: 11, downs: MOUTHS.ashbarrow, mouth: ash.MOUTH_TILE,
    stops: [at(34, 43), at(5, 22), at(50, 22), at(6, 12), at(10, 9), at(3, 3), at(49, 12), at(45, 9), at(52, 3), at(52, 23, -1), at(7, 29, -1), at(3, 33, -1), at(11, 43, -1)],
  },
} as const satisfies Record<string, { tier: number; guardian: number; downs: { x: number; y: number }; mouth: Spot; stops: Spot[] }>;
type Barrow = keyof typeof BARROWS;

/** The answers that take a main quest on (docs/story.md, Acts 1 and 2); hand-ins happen by talking. */
const YES = [
  'I want to be a taker', 'Is there a barrow for me?', 'Is there anything you need?',
  'Whose names are these?', 'Is there another barrow for me?', 'How do I go deeper?', 'What about Houndbarrow?',
  'The deeper pieces want a stronger rite.', 'Have you heard of a shrine', "I'll find your comb.", 'You look like a man with a suspicion.', 'Who is calling the names?',
];
/** Hessel's test of the greedy (q_the_claim): asked for on purpose, whole and with one relic left. */
const GREEDY = ['You said the greedy', "I'm carrying something. Do it.", 'Test my Ward again.', 'Ready.'];
const FIRST_ANSWER = { spade: 'The Spade', bell: 'The Bell', sling: 'The Sling' } as const;

/** Most relics a solo taker carries out of a run (design.md, Income targets: a tier 1 run is 6-8 relics; a tier 2 haul weighs 10). */
const HAUL = { 1: 8, 2: 5 } as const;

export type PacingOptions = {
  /** The level to stop at. */
  to: number;
  /** Simulated hours before the bot gives up. */
  hours?: number;
  /** The least time from the start of one run to the start of the next, in seconds (what the bot itself does counts). */
  cycle?: number;
  /** Seconds spent at each cist or seal-stone before going to it: finding the way, reading a relic, deciding. */
  look?: number;
};
export type Pacing = {
  /** Minutes at which each level was reached: `at[5]` is level 5. */
  at: Record<number, number>;
  /** XP by where it came from (R47). */
  xp: { kills: number; quests: number; rites: number };
  runs: { barrow: Barrow; minutes: number; relics: number; wake: number; level: number; died: boolean }[];
  /** Main quests done, with the minute of each. */
  quests: Record<string, number>;
  deaths: number;
};

/**
 * How fast a person plays. An assumption, untested with players: design.md (Players and sessions) puts two or three
 * runs in 45-90 minutes, so a run starts 25 minutes after the last one; and a taker stops a while at each cist or
 * seal-stone to find the way, read and decide. #85 guessed 25 s for that; at 25 s a taker is through a tier 1 barrow
 * in 8 minutes however slow its Wake, so #87 made it 45 s to match the session's runs of 10-15 minutes.
 */
export const PLAYER_PACE = { cycle: 25 * 60, look: 45 } as const;

/**
 * One solo taker played from the Lychgate on (issue #85): the main quests in
 * story order through the dialogues, and barrow runs between them. Nothing is
 * given or teleported: the bot walks everywhere, breaks cists and seal-stones,
 * lifts what falls, fights with basic attacks and its calling's skills, drinks
 * tonics it bought, turns for the mouth at Waking (Risen from the guardian's
 * level on) or when hurt with nothing left to drink, and in town cleanses what
 * it can pay for and may cleanse, sells the rest and buys gear. It reads the
 * server's state instead of a screen, and does no side quests, contracts or
 * trades, nor The Hound-Lord's Kennels (its guardian wants a party or level 10).
 */
export async function play(t: ScenarioContext, game: string, seed: number, calling: Calling, options: PacingOptions): Promise<Pacing> {
  const { to, hours = 8, cycle = 0, look = 0 } = options;
  const world = await t.startGame(game, { seed });
  const use = world.server.modules.use.bind(world.server.modules);
  const [stats, inventory, npc, skills, barrows, combat, quests, flags] = [use('stats'), use('inventory'), use('npc'), use('skills'), use('barrows'), use('combat'), use('quests'), use('flags')];
  const bot: Bot = await world.bot('ann');
  const me = () => bot.self().id as EntityId;
  const start = world.server.world.tick;
  /** Seconds of rest in town that are counted but not simulated: nothing happens in them. */
  let rested = 0;
  const seconds = () => (world.server.world.tick - start) / world.server.world.tickRate + rested;
  const simulated = () => seconds() - rested;
  const minutes = () => +(seconds() / 60).toFixed(1);
  const out: Pacing = { at: { 1: 0 }, xp: { kills: 0, quests: 0, rites: 0 }, runs: [], quests: {}, deaths: 0 };

  const here = () => world.server.world.instanceOf(me()) as MapInstance;
  const pos = (e: EntityId = me()): Spot | undefined => {
    const p = here()?.entities.get(e, Position);
    return p === undefined ? undefined : at(p.x, p.y, p.floor);
  };
  const far = (a: Spot | undefined, b: Spot | undefined) => (a === undefined || b === undefined || a.floor !== b.floor ? 999 : Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)));
  const health = () => {
    const h = stats.resource(me(), 'health');
    return h === undefined ? 1 : h.current / h.max;
  };
  const slots = () => here()?.entities.get(me(), Bag)?.slots ?? [];
  const relics = () => slots().flatMap((s) => (s !== null && relicInfo(inventory.item(s.item)?.tags)?.cursed === true ? [s.item] : []));
  const active = (q: string) => quests.state(me(), R(q)) === 'active';
  const done = (q: string) => quests.state(me(), R(q)) === 'done';
  const reach = calling === 'sling' ? 5 : 1;
  const finished = () => stats.level(me()) >= to || seconds() > hours * 3600;

  const heard = new Set<MapInstance>();
  /** Times the taker has died, wherever it was. */
  let fell = 0;
  const tick = async (s = 1) => {
    const inside = here();
    if (inside !== undefined && !heard.has(inside)) {
      heard.add(inside);
      inside.events.on(Died, ({ entity }) => {
        if (entity === me()) fell++;
      });
      inside.events.on(NpcKilled, ({ npc: which }) => {
        out.xp.kills += npc.npc(which)?.xp ?? 0;
      });
    }
    await world.advance({ seconds: s });
    for (let l = stats.level(me()); out.at[l] === undefined; l--) out.at[l] = minutes();
    for (const q of Object.keys(quests.log(me()).done)) out.quests[q.split(':')[1] as string] ??= minutes();
  };

  // ---- Fighting ----
  const foes = (within: number) => {
    const p = pos();
    const inside = here();
    if (p === undefined) return [];
    return npc
      .list(inside)
      .filter((e) => ['barrow', 'wild'].includes(npc.npc(npc.npcOf(e) ?? '')?.faction ?? '') && npc.npcOf(e) !== R('claimant') && npc.state(e) !== 'dead')
      .map((e) => ({ e, p: pos(e) as Spot }))
      .filter((f) => far(f.p, p) <= within && inside.canSee(p, f.p))
      .sort((a, b) => far(a.p, p) - far(b.p, p) || a.e - b.e);
  };
  const ready = (s: string) => skills.known(me()).includes(R(s)) && skills.cooldown(me(), R(s)) === 0;
  const cast = (s: string, target?: Spot & { e?: EntityId }) =>
    bot.intent('skills:use', { skill: R(s), ...(target === undefined ? {} : target.e === undefined ? { x: target.x, y: target.y } : { entity: target.e }) });
  const drink = async () => {
    const slot = slots().findIndex((s) => s?.item === R('tonic_large') || s?.item === R('tonic_small'));
    if (slot >= 0) await bot.intent('inventory:use', { bag: slot });
  };
  const tonics = () => inventory.count(me(), R('tonic_small')) + inventory.count(me(), R('tonic_large'));
  const strike = async (e: EntityId, p: Spot) => {
    if (combat.target(me()) !== e) await bot.intent('combat:target', { entity: e });
    if (far(pos(), p) > reach || !here().canSee(pos() as Spot, p)) await approach(p);
    else if (bot.self().moving) await bot.intent('core:stop', {});
  };
  /** Steps towards a thing that blocks its own tile: the free tile beside it. */
  const approach = async (p: Spot) => {
    const mine = pos() as Spot;
    const sides = [at(p.x, p.y + 1, p.floor), at(p.x + 1, p.y, p.floor), at(p.x - 1, p.y, p.floor), at(p.x, p.y - 1, p.floor)].sort((a, b) => far(a, mine) - far(b, mine));
    for (const s of sides) if (here().isFree(s.x, s.y, s.floor) && (await bot.intent('core:moveTo', s)).ok) return true;
    return false;
  };
  /** One second of a fight, if there is one: tonic, skill, swing. False when nothing is near. */
  const fight = async (): Promise<boolean> => {
    const near = foes(calling === 'sling' ? 6 : 5).filter((f) => npc.state(f.e) === 'chase' || far(f.p, pos()) <= 5);
    const first = near[0];
    if (first === undefined) return false;
    const target = { ...first.p, e: first.e };
    if (health() < 0.4) await drink();
    const d = far(first.p, pos());
    if (calling === 'spade') {
      if (health() < 0.6 && ready('shore_up')) await cast('shore_up');
      else if (d <= 1 && ready('bury')) await cast('bury', target);
      else if (d <= 1 && ready('spadework')) await cast('spadework', target);
    } else if (calling === 'bell') {
      if (health() < 0.8 && ready('toll')) await cast('toll');
      else if (d <= 5 && ready('knell')) await cast('knell', target);
    } else if (d <= 3 && ready('pepper_shot')) await cast('pepper_shot', first.p);
    else if (ready('sling_stone')) await cast('sling_stone', target);
    await strike(first.e, first.p);
    await tick();
    return true;
  };
  const dead = () => combat.isDead(me());

  // ---- Walking ----
  /** Walks to a tile (or beside it), fighting what comes; `hold` gives up the walk. True when there. */
  const go = async (to: Spot, near = 0, hold: () => boolean = () => false): Promise<boolean> => {
    const map = bot.mapId();
    for (let tries = 0; tries < 400; tries++) {
      if (dead() || bot.mapId() !== map || hold()) return false;
      if (far(pos(), to) <= near && (near === 0 || here().canSee(pos() as Spot, to))) return true;
      if (await fight()) continue;
      if (!bot.self().moving) {
        const r = near === 0 ? (await bot.intent('core:moveTo', to)).ok : await approach(to);
        if (!r && tries > 30) return false;
      }
      await tick();
    }
    return false;
  };
  /** Through a portal or a mouth: true once on the other map. */
  const cross = async (to: Spot, map: string) => {
    for (let tries = 0; tries < 20 && bot.mapId() !== R(map) && !dead(); tries++) {
      await go(to);
      await tick();
    }
    return bot.mapId() === R(map);
  };

  // ---- In a barrow ----
  const pick = async () => {
    for (const e of here().entities.with(GroundItem, Position)) {
      const p = pos(e);
      if (far(p, pos()) > 7 || p === undefined || !here().canSee(pos() as Spot, p)) continue;
      if (far(p, pos()) > 1) await go(p);
      if (here()?.entities.exists(e)) await bot.intent('inventory:pickUp', { entity: e });
    }
  };
  const open = async (stop: Spot, hold: () => boolean) => {
    for (const from = seconds(); seconds() - from < look && !dead() && !hold(); ) if (!(await fight())) await tick();
    for (let tries = 0; tries < 60; tries++) {
      const thing = npc.list(here()).find((e) => far(pos(e), stop) === 0 && npc.state(e) !== 'dead');
      if (thing === undefined) break;
      if (!(await go(stop, reach, hold))) return;
      if (await fight()) continue;
      await strike(thing, stop);
      await tick();
    }
    if (!dead() && !hold()) await pick();
  };

  const chooseBarrow = (): Barrow => {
    const unknown = (king: string) => 5 - flags.get(me(), `names_${king}`);
    const deep = flags.get(me(), 'charter_tier') >= 2 && flags.get(me(), 'name_rank') >= 8;
    if (deep) {
      if (active('q_ash_and_oath') || active('q_wennas_comb') || active('q_hasket_ledger')) return 'ashbarrow';
      return unknown('cyneward') >= unknown('eadric') ? 'houndbarrow' : 'ashbarrow';
    }
    if (active('q_reed_queen')) return 'reedbarrow';
    if (!done('q_first_lift') || !done('q_salt_names')) return 'brinebarrow';
    return unknown('aelfrun') >= unknown('hrothmund') ? 'reedbarrow' : 'brinebarrow';
  };

  /** When the bot last came out of each barrow, in simulated seconds: its copy is only given up five minutes later (R31). */
  const left: Partial<Record<Barrow, number>> = {};
  let began = 0;
  /** When the last barrow was left, in simulated seconds. */
  let emptied = -999;
  const run = async () => {
    const which = chooseBarrow();
    const b = BARROWS[which];
    // A copy still awake is no place to go back to: rest in town until it is given up, and until the wounds are closed.
    while (!finished() && (health() < 0.95 || simulated() < (left[which] ?? -999) + 310)) await tick(5);
    began = seconds();
    if (!(await cross({ ...EAST_GATE, floor: 0 }, 'downs')) || !(await cross({ x: b.downs.x, y: b.downs.y, floor: 0 }, which))) return;
    const inside = here();
    const from = minutes();
    const before = fell;
    const level = stats.level(me());
    // The guardian walks at Risen: a solo taker below its level is gone by Waking.
    const until = level >= b.guardian ? 3 : 2;
    /** Time to go: the barrow has woken far enough, or the taker is hurt with nothing left to drink. */
    const turn = () => fell > before || (barrows.stage(inside) ?? 0) >= until || (tonics() === 0 && health() < ((barrows.stage(inside) ?? 0) >= 2 ? 0.7 : 0.45)) || finished();
    const full = () => turn() || relics().length >= HAUL[b.tier];

    if (which === 'reedbarrow' && active('q_reed_queen')) await go({ ...reed.BOWER_DOOR, y: reed.BOWER_DOOR.y + 1 }, 0, turn);
    if (which === 'ashbarrow') {
      if (active('q_ash_and_oath') || (done('q_ash_and_oath') && !active('q_wennas_comb') && !done('q_wennas_comb'))) {
        await go(ash.SHRINE, 0, turn);
        await tick(2);
        if (!turn() && (await go({ ...ash.WENNA_SPOT, y: ash.WENNA_SPOT.y + 1 }, 0, turn))) await talk('wenna');
      }
      if (active('q_hasket_ledger')) await open(ash.HASKET_SEAL, turn);
      if (active('q_wennas_comb')) await open(ash.HEARTH_CIST, turn);
    }
    for (const stop of b.stops) if (!full() && !dead()) await open(stop, full);

    // Out by the mouth, fighting only what blocks the way.
    for (let s = 0; s < 400 && bot.mapId() === R(which) && fell === before; s++) {
      if (health() < 0.4) await drink();
      if (!bot.self().moving) {
        await bot.intent('core:moveTo', b.mouth);
        await tick();
        if (!bot.self().moving && bot.mapId() === R(which)) await fight();
      } else await tick();
    }
    const wake = barrows.highest(inside) ?? 0;
    const died = fell > before;
    left[which] = emptied = simulated();
    out.runs.push({ barrow: which, minutes: +(minutes() - from).toFixed(1), relics: died ? 0 : relics().length, wake, level, died });
    while (dead()) await tick();
    await tick();
    if (bot.mapId() === R('downs')) await cross({ ...MARROWBY_GATE, floor: 0 }, 'marrowby');
  };

  // ---- In town ----
  /** Talks to someone in reach: hand-ins happen on hello; every main quest on offer is taken. Five seconds a page, to read it. */
  const talk = async (who: string, yes = YES) => {
    for (let again = 0; again < 8; again++) {
      const e = npc.list(here()).find((n) => npc.npcOf(n) === R(who));
      if (e === undefined || !(await bot.intent('dialogue:talk', { entity: e })).ok) return;
      let took = false;
      for (let page = 0; page < 8; page++) {
        await tick(5);
        const shown = here().entities.get(me(), OpenDialogue)?.choices ?? [];
        const first = page === 0 ? [FIRST_ANSWER[calling]] : [`Yes. ${FIRST_ANSWER[calling]}`];
        let choice = shown.findIndex((c) => [...first, ...yes].some((y) => c.startsWith(y)));
        if (choice >= 0) took = true;
        else if (shown.length === 1 && shown[0] === 'Continue') choice = 0;
        if (choice < 0 || !(await bot.intent('dialogue:choose', { choice })).ok) break;
        if (shown[choice] === GREEDY[1] || shown[choice] === GREEDY[3]) break; // the Claimant is on its way: run
      }
      await bot.intent('dialogue:close', {});
      if (!took || yes === GREEDY) return;
    }
  };
  const visit = async (who: string, spot: { x: number; y: number }, yes = YES) => {
    if (await go({ x: spot.x, y: spot.y, floor: 0 }, 1)) await talk(who, yes);
  };
  /** Opens a shop by its keeper's first answer that starts with `ask`. */
  const shop = async (who: string, spot: { x: number; y: number }, ask: string) => {
    if (!(await go({ x: spot.x, y: spot.y, floor: 0 }, 1))) return false;
    const e = npc.list(here()).find((n) => npc.npcOf(n) === R(who));
    if (e === undefined || !(await bot.intent('dialogue:talk', { entity: e })).ok) return false;
    await tick(1);
    const choice = here().entities.get(me(), OpenDialogue)?.choices.findIndex((c) => c.startsWith(ask)) ?? -1;
    if (choice < 0 || !(await bot.intent('dialogue:choose', { choice })).ok) return false;
    await tick(1);
    return true;
  };
  const sellAll = async (match: (item: string) => boolean) => {
    for (const [slot, s] of slots().entries()) if (s !== null && match(s.item)) await bot.intent('shops:sell', { slot, count: 1 });
    await tick(1);
  };
  /** Sells cursed relics to Tallow; a taker who falls on the way goes again from the Lychgate. */
  const fence = async (match: (item: string) => boolean) => {
    for (let tries = 0; tries < 3 && relics().some(match); tries++) {
      while (dead()) await tick();
      if (await shop('corvin_tallow', TALLOW, 'Show me')) await sellAll(match);
    }
  };
  const fee = (item: string) => Math.floor((inventory.item(item)?.value ?? 0) * 0.4);
  const mayCleanse = (item: string) => (relicInfo(inventory.item(item)?.tags)?.rank ?? 0) <= flags.get(me(), 'name_rank');
  const isNew = (item: string) => flags.get(me(), `name_${item.split(':')[1]}`) < 1;
  const rite = async (item: string) => {
    if (!(await go({ ...HESSEL, floor: 0 }, 1))) return;
    const slot = slots().findIndex((s) => s?.item === item);
    if (!(await shop('mother_hessel', HESSEL, 'I have something to put down.')) || !(await bot.intent('curses:cleanse', { slot })).ok) return;
    const circle = CIRCLES[0] as { x: number; y: number };
    await go({ ...circle, floor: 0 });
    const clean = inventory.count(me(), `${item}_clean`);
    for (let s = 0; s < 60 && inventory.count(me(), `${item}_clean`) === clean; s++) await tick();
  };
  /** Buys one of an item from the shop that is open. */
  const buy = async (item: string) => {
    const index = here().entities.get(me(), OpenShop)?.stock.findIndex((s) => s.item === R(item)) ?? -1;
    return index >= 0 && (await bot.intent('shops:buy', { index, count: 1 })).ok;
  };
  const TIER2 = { spade: 'barrow_mattock', bell: 'lych_bell', sling: 'gutstring_sling' } as const;
  const GEAR = ['leather_cap', 'marsh_boots', 'takers_coat', TIER2[calling], 'coffin_lid_buckler', 'iron_cap', 'hobnail_boots'];
  const owned = new Set<string>();

  /** Tonics, up to five in the bag, as far as the purse goes. */
  const stock = async () => {
    if (await shop('mother_hessel', HESSEL, 'I need tonics')) {
      const strong = stats.level(me()) >= 7;
      while (tonics() < 5 && (await buy(strong ? 'tonic_large' : 'tonic_small')));
    }
  };

  const inTown = async () => {
    const from = began;
    const cursed = (i: string) => relicInfo(inventory.item(i)?.tags)?.cursed === true;
    // Hurt and bitten by Gnawing with nothing to drink: those relics go to Tallow before anything else.
    const bites = (i: string) => cursed(i) && relicInfo(inventory.item(i)?.tags)?.family === 'gnawing';
    if (health() < 0.6 && tonics() === 0 && relics().some(bites)) await fence(bites);
    await visit('mother_hessel', HESSEL);
    const greedy = done('q_two_ways') && !done('q_the_claim');
    // Rites: Gnawing first (it drains more than rest gives back), then new names, then the dearest, as far as the purse goes. One relic is kept for the fence
    // while Hessel wants to see both ways, and one for her test of the greedy.
    const keep = active('q_two_ways') || greedy ? 1 : 0;
    const gnaws = (i: string) => relicInfo(inventory.item(i)?.tags)?.family === 'gnawing';
    const queue = relics().filter(mayCleanse).sort((a, b) => Number(gnaws(b)) - Number(gnaws(a)) || Number(isNew(b)) - Number(isNew(a)) || (inventory.item(b)?.value ?? 0) - (inventory.item(a)?.value ?? 0));
    for (const item of queue) if (inventory.currency(me()) >= fee(item) && relics().length > keep) await rite(item);
    // The test brings a Claimant: it fades once the last relic is with Tallow (R21).
    const tested = greedy && relics().length > 0 && !relics().some(gnaws);
    while (tested && health() < 0.9) await tick(5);
    if (tested) await visit('mother_hessel', HESSEL, GREEDY);
    if (relics().length > 0) await fence(cursed);
    if (greedy) await tick(5);
    if (slots().some((s) => s !== null && s.item.endsWith('_clean')) && (await shop('ilberd_quennell', QUENNELL, 'I have clean relics'))) await sellAll((i) => i.endsWith('_clean'));
    await visit('ilberd_quennell', QUENNELL);
    await visit('reeve_hasket', REEVE);
    const next = GEAR.find((g) => !owned.has(g));
    if (next !== undefined && inventory.currency(me()) >= (inventory.item(R(next))?.value ?? 0) + 60 && (await go({ ...CRAY, floor: 0 }, 1)) && (await shop('tobin_cray', CRAY, 'Show me')))
      for (const g of GEAR) {
        const def = inventory.item(R(g));
        if (owned.has(g) || def === undefined || inventory.currency(me()) < def.value + 60 || !(await buy(g))) continue;
        owned.add(g);
        const slot = slots().findIndex((s) => s?.item === R(g));
        await bot.intent('inventory:move', { from: { bag: slot }, to: { equip: def.slot } });
      }
    await visit('mother_hessel', HESSEL);
    await stock();
    // The rest of the cycle: talk, trade, a look at the market. Simulated until the barrow's copy is given up (R31), then only counted.
    while (simulated() < emptied + 310 && seconds() - from < cycle && !finished()) await tick(5);
    rested += Math.max(0, cycle - (seconds() - from));
  };

  await visit('reeve_hasket', REEVE);
  for (const [who, spot] of [['mother_hessel', HESSEL], ['corvin_tallow', TALLOW], ['ilberd_quennell', QUENNELL], ['reeve_hasket', REEVE], ['mother_hessel', HESSEL]] as const) await visit(who, spot);
  await stock();
  while (!finished()) {
    await run();
    if (!finished()) await inTown();
  }

  let total = stats.xp(me());
  for (let l = 1; l < stats.level(me()); l++) total += stats.xpToNext(l);
  for (const q of Object.keys(quests.log(me()).done)) out.xp.quests += quests.quest(q)?.rewards.xp ?? 0;
  out.deaths = fell;
  out.xp.rites = total - out.xp.kills - out.xp.quests;
  return out;
}

/** A run in one line, for the test log. */
export const line = (who: Calling, p: Pacing) =>
  `pacing (#85), ${who}: ${Object.entries(p.at).map(([l, m]) => `level ${l} at ${m} min`).join(', ')}; ${p.runs.length} runs, ${p.deaths} deaths; XP ${JSON.stringify(p.xp)}`;
