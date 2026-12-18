import type { Bot } from '@flagstone-engine/bots';
import { Bag } from '@flagstone-engine/inventory/shared';
import { NpcKilled } from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type { ScenarioContext } from '@flagstone-engine/testkit';
import { LID_DOOR, LID_SPOT } from '../map-scripts/long_barrow.ts';
import type {} from '../modules/barrows/shared.ts';
import type { Calling } from './balance.ts';
import { party } from './helpers.ts';

const R = (n: string) => `barrowtakers:${n}`;
const NAMES = ['name_nail_bracelet', 'name_lid_tablet', 'name_last_breath_flask', 'name_unrung_bell', 'name_burial_chain'];
/** Five takers as a Long Barrow party goes in: two Spades up front, a Bell, two Slings; the Bell and one Sling know the names. */
export const FIVE: readonly Calling[] = ['spade', 'spade', 'bell', 'sling', 'sling'];
const NAMED = [2, 3];
const WEAPON: Record<Calling, string> = { spade: 'kingsbane_spade', bell: 'tenor_bell', sling: 'bone_sling' };
const ARMOUR = [
  ['barrowmail', 'chest'],
  ['gravewarden_helm', 'head'],
  ['wightwalker_boots', 'feet'],
] as const;

export type LayingOutcome = 'laid' | 'wiped' | 'stalled';
/** What the last run looked like: seconds to the laying, deaths, kneels, tonics drunk, kills. */
export const lastLaying = { seconds: 0, deaths: 0, kneels: 0, tonics: 0, kills: 0 };

/**
 * One Laying run (#71): five level-`level` takers in tier 3 gear, five Strong
 * Tonics each, stand inside the Lid chamber door of their copy of the Long
 * Barrow at Wrath (the walk down is tests/long_barrow's business). They fight
 * whatever comes, Saelred first when he is up, with basic attacks and calling
 * skills; when he kneels, the nearest living taker who knows his names walks
 * to the Lid and speaks them. A taker who dies is out of the run (the Lychgate
 * is three floors up). Laid = Saelred laid within 10 minutes.
 */
export async function layingRun(t: ScenarioContext, game: string, seed: number, level = 14): Promise<LayingOutcome> {
  const world = await t.startGame(game, { seed });
  const stats = world.server.modules.use('stats');
  const inventory = world.server.modules.use('inventory');
  const flags = world.server.modules.use('flags');
  const npc = world.server.modules.use('npc');
  const skills = world.server.modules.use('skills');
  const barrows = world.server.modules.use('barrows');
  const combat = world.server.modules.use('combat');
  const names = ['ann', 'bob', 'cid', 'dot', 'eve'];
  const bots = await world.bots(...names);
  const idOf = (b: Bot) => b.self().id as EntityId;
  const tonic = R('tonic_large');
  for (const [i, b] of bots.entries()) {
    const id = idOf(b);
    const calling = FIVE[i] as Calling;
    world.server.modules.use('callings').choose(id, calling);
    while (stats.level(id) < level) stats.addXp(id, stats.xpToNext(stats.level(id)));
    flags.set(id, 'charter_tier', 3);
    if (NAMED.includes(i)) for (const f of NAMES) flags.set(id, f, 1);
    for (const [item, slot] of [[WEAPON[calling], 'main_hand'], ...ARMOUR] as const) {
      inventory.give(id, R(item), 1);
      const at = world.server.world.instanceOf(id)?.entities.get(id, Bag)?.slots.findIndex((s) => s?.item === R(item)) ?? -1;
      await b.intent('inventory:move', { from: { bag: at }, to: { equip: slot } });
    }
    inventory.give(id, tonic, 5);
    stats.restore(id);
  }
  await party(world, bots[0] as Bot, ...bots.slice(1));
  for (const [i, b] of bots.entries()) {
    world.command(`teleport ${b.self().name} ${LID_DOOR.x - 2 + i} ${LID_DOOR.y + 2} -2 barrowtakers:long_barrow`);
    await b.waitFor(() => b.mapId() === R('long_barrow'), { what: 'the Long Barrow' });
  }
  await world.advance({ ticks: 2 });
  const instance = world.server.world.instanceOf(idOf(bots[0] as Bot)) as MapInstance;
  barrows.set(instance, 100);
  await world.advance({ ticks: 2 });

  Object.assign(lastLaying, { seconds: 0, deaths: 0, kneels: 0, tonics: 0, kills: 0 });
  instance.events.on(NpcKilled, () => {
    lastLaying.kills++;
  });
  const out = new Set<number>();
  const alive = () => bots.filter((b, i) => !out.has(i) && !combat.isDead(idOf(b)));
  const posOf = (e: EntityId) => instance.entities.get(e, Position);
  const dist = (a: { x: number; y: number }, c: { x: number; y: number }) => Math.max(Math.abs(a.x - c.x), Math.abs(a.y - c.y));
  const healthFrac = (id: EntityId) => {
    const h = stats.resource(id, 'health');
    return h === undefined ? 1 : h.current / h.max;
  };
  const saelred = () => npc.list(instance).find((e) => npc.npcOf(e) === R('saelred_unburied') && npc.state(e) !== 'dead');
  const hostiles = (b: Bot, within: number) => {
    const me = posOf(idOf(b));
    if (me === undefined) return [];
    return npc
      .list(instance)
      .filter((e) => {
        if (npc.npc(npc.npcOf(e) ?? '')?.faction !== 'barrow' || npc.state(e) === 'dead' || !combat.canAttack(idOf(b), e)) return false;
        const p = posOf(e);
        return p !== undefined && p.floor === me.floor && dist(p, me) <= within;
      })
      .sort((a, c) => dist(posOf(a) as { x: number; y: number }, me) - dist(posOf(c) as { x: number; y: number }, me) || a - c);
  };
  const ready = (b: Bot, skill: string) => skills.cooldown(idOf(b), skill) === 0 && skills.known(idOf(b)).includes(skill);
  const drink = async (b: Bot) => {
    const slot = world.server.world.instanceOf(idOf(b))?.entities.get(idOf(b), Bag)?.slots.findIndex((s) => s?.item === tonic) ?? -1;
    if (slot < 0) return;
    lastLaying.tonics++;
    await b.intent('inventory:use', { bag: slot });
  };

  /** One second of a taker's attention: drink when low, a skill that fits, then the king if he is up, else the nearest. */
  const act = async (b: Bot, calling: Calling) => {
    const id = idOf(b);
    if (healthFrac(id) < 0.35) await drink(b);
    const king = saelred();
    const near = hostiles(b, calling === 'sling' ? 6 : 4);
    const kingOk = king !== undefined && combat.canAttack(id, king);
    // Adds near the back line come first; otherwise the king.
    const target = calling !== 'spade' && near[0] !== undefined && near[0] !== king ? near[0] : kingOk ? king : near[0];
    const others = alive().filter((o) => o !== b);
    const lowest = Math.min(healthFrac(id), ...others.map((o) => healthFrac(idOf(o))));
    if (calling === 'bell') {
      if (ready(b, R('passing_bell')) && lowest < 0.4) await b.intent('skills:use', { skill: R('passing_bell') });
      else if (ready(b, R('toll')) && lowest < 0.8) await b.intent('skills:use', { skill: R('toll') });
      else if (target !== undefined && ready(b, R('knell'))) await b.intent('skills:use', { skill: R('knell'), entity: target });
    } else if (calling === 'spade') {
      if (ready(b, R('shore_up')) && healthFrac(id) < 0.6 && near.length > 0) await b.intent('skills:use', { skill: R('shore_up') });
      else if (target !== undefined && ready(b, R('earthbreaker')) && near.length >= 2) {
        const p = posOf(target);
        if (p !== undefined) await b.intent('skills:use', { skill: R('earthbreaker'), x: p.x, y: p.y });
      }
      else if (target !== undefined && ready(b, R('spadework'))) await b.intent('skills:use', { skill: R('spadework'), entity: target });
    } else if (target !== undefined) {
      const p = posOf(target);
      if (p !== undefined && ready(b, R('volley'))) await b.intent('skills:use', { skill: R('volley'), x: p.x, y: p.y });
      else if (ready(b, R('sling_stone'))) await b.intent('skills:use', { skill: R('sling_stone'), entity: target });
    }
    if (target !== undefined && combat.target(id) !== target) await b.intent('combat:target', { entity: target });
    // Close in on the target: Spades and the Bell to its side, Slings to five tiles.
    const me = posOf(id);
    const tp = target === undefined ? undefined : posOf(target);
    if (me !== undefined && tp !== undefined && dist(me, tp) > (calling === 'sling' ? 5 : 1))
      void b.intent('core:moveTo', { x: tp.x, y: tp.y + (calling === 'sling' ? -4 : -1), floor: -2 });
    if (target === undefined && king === undefined) {
      // Nothing to fight: wait by the coffin's foot, where he rises.
      const me = posOf(id);
      if (me !== undefined && dist(me, LID_SPOT) > 6) void b.intent('core:moveTo', { x: LID_SPOT.x, y: LID_SPOT.y + 6, floor: -2 });
    }
  };

  let speaker: Bot | undefined;
  let wasKneeling = false;
  for (let s = 0; s < 600; s++) {
    for (const [i, b] of bots.entries())
      if (!out.has(i) && combat.isDead(idOf(b))) {
        out.add(i);
        lastLaying.deaths++;
      }
    if (flags.get(idOf(bots[0] as Bot), 'laid_saelred') === 1 || bots.some((b) => flags.get(idOf(b), 'laid_saelred') === 1)) return 'laid';
    if (alive().length === 0) return 'wiped';
    const kneeling = barrows.kneeling(instance) !== undefined;
    if (kneeling && !wasKneeling) lastLaying.kneels++;
    wasKneeling = kneeling;
    if (kneeling) {
      // The nearest living taker who knows the names walks to the Lid and speaks them.
      speaker ??= alive()
        .filter((b) => NAMED.includes(bots.indexOf(b)))
        .sort((a, c) => dist(posOf(idOf(a)) ?? LID_SPOT, LID_SPOT) - dist(posOf(idOf(c)) ?? LID_SPOT, LID_SPOT))[0];
      if (speaker !== undefined && !combat.isDead(idOf(speaker))) {
        const me = posOf(idOf(speaker));
        const lid = npc.list(instance).find((e) => npc.npcOf(e) === R('the_lid'));
        if (me !== undefined && lid !== undefined && dist(me, LID_SPOT) <= 2) {
          await speaker.intent('combat:target', { entity: null });
          if ((await speaker.intent('dialogue:talk', { entity: lid })).ok) {
            await world.advance({ ticks: 1 });
            await speaker.intent('dialogue:choose', { choice: 0 });
          }
        } else if (me !== undefined) {
          await speaker.intent('combat:target', { entity: null });
          void speaker.intent('core:moveTo', { x: LID_SPOT.x - 1, y: LID_SPOT.y + 1, floor: -2 });
        }
      }
    } else speaker = undefined;
    for (const [i, b] of bots.entries()) if (!out.has(i) && b !== speaker) await act(b, FIVE[i] as Calling);
    if (process.env['LAYING_DEBUG'] && s % 10 === 0) {
      const k = saelred();
      console.log(`t${s} king ${k === undefined ? '-' : `${stats.resource(k, 'health')?.current}/${stats.resource(k, 'health')?.max} at ${JSON.stringify(posOf(k))}`} stage ${barrows.stage(instance)} wake ${barrows.wake(instance)} kingState ${barrows.king(instance)} bots ${bots.map((b) => `${Math.round(healthFrac(idOf(b)) * 100)}@${posOf(idOf(b))?.x},${posOf(idOf(b))?.y}`).join(' ')} hostiles ${npc.list(instance).filter((e) => npc.npc(npc.npcOf(e) ?? '')?.faction === 'barrow' && npc.state(e) !== 'dead').length}`);
    }
    await world.advance({ seconds: 1 });
    lastLaying.seconds++;
  }
  return 'stalled';
}
