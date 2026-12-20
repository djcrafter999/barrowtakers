import type {} from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, type MapInstance, Movement, Position, type ScriptContext } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';

/** Twinbarrow's creatures (docs/content.md, Barrow creatures): the twin shades, the Twin Guardian and the Twin Kings. */
const OSRED = 'barrowtakers:osred_risen';
const OSWY = 'barrowtakers:oswy_risen';
const KINGS = [OSRED, OSWY];
const SHADE = 'barrowtakers:twin_shade';
const GUARDIAN = 'barrowtakers:twin_guardian';
/** The twins swap places this often, and level their health when it is more than this far apart. */
export const SWAP_MS = 15_000;
export const LEVEL_APART = 0.2;
/** How far the Twin Guardian looks for something to swap with. */
const SWAP_RANGE = 12;

/** Swaps the tiles of two entities on the same floor, stopping both walks. */
export function swapPlaces(instance: MapInstance, a: EntityId, b: EntityId): boolean {
  const pa = instance.entities.get(a, Position);
  const pb = instance.entities.get(b, Position);
  if (pa === undefined || pb === undefined || pa.floor !== pb.floor) return false;
  instance.entities.set(a, Position, { ...pa, x: pb.x, y: pb.y });
  instance.entities.set(b, Position, { ...pb, x: pa.x, y: pa.y });
  for (const id of [a, b]) {
    const mov = instance.entities.get(id, Movement);
    if (mov !== undefined) instance.entities.set(id, Movement, { ...mov, path: [], step: null });
  }
  return true;
}

const living = (ctx: ScriptContext, npcs: readonly string[]) => {
  const api = ctx.use('npc');
  return api.list(ctx.instance).filter((e) => npcs.includes(api.npcOf(e) ?? '') && api.state(e) !== 'dead');
};

/** When each pair of twins last swapped, by instance. */
const lastSwap = new WeakMap<MapInstance, number>();

/**
 * onThink of Osred and Oswy: every 15 s Osred trades places with Oswy, and whichever twin is
 * more than 20% of his health behind the other heals to match him.
 */
export const twinsThink = defineScript<{ npc: EntityId; state: string }>('barrowtakers:twins_think', (ctx, { npc, state }) => {
  if (state === 'dead') return;
  const api = ctx.use('npc');
  const me = api.npcOf(npc);
  const other = living(ctx, KINGS).find((e) => e !== npc);
  if (other === undefined) return;
  const stats = ctx.use('stats');
  const mine = stats.resource(npc, 'health');
  const theirs = stats.resource(other, 'health');
  if (mine !== undefined && theirs !== undefined && mine.max > 0 && theirs.max > 0) {
    const behind = theirs.current / theirs.max - mine.current / mine.max;
    if (behind > LEVEL_APART) stats.set(npc, 'health', Math.round((theirs.current / theirs.max) * mine.max));
  }
  if (me !== OSRED) return;
  const last = lastSwap.get(ctx.instance);
  if (last === undefined) {
    lastSwap.set(ctx.instance, ctx.tick); // the first swap comes 15 s after they rise
    return;
  }
  if (ctx.tick - last < ctx.instance.ticksFor(SWAP_MS)) return;
  if (swapPlaces(ctx.instance, npc, other)) lastSwap.set(ctx.instance, ctx.tick);
});

/**
 * onDeath of Osred and Oswy: the first twin to fall drops nothing; when the second falls the
 * Twin Circlets and the kings' groats drop where he fell (loot_twins).
 */
export const twinFell = defineScript<{ npc: EntityId; killer?: EntityId | null; attackers?: readonly EntityId[] }>(
  'barrowtakers:twin_fell',
  (ctx, { npc }) => {
    if (living(ctx, KINGS).some((e) => e !== npc)) return;
    const at = ctx.instance.entities.get(npc, Position);
    // The barrow's copy belongs to one party, so the loot needs no owners.
    if (at !== undefined) ctx.use('inventory').dropLoot(ctx.instance, at, 'barrowtakers:loot_twins');
  },
);

/** True while a shade's pair is being spawned (its own onSpawn makes no third). */
let pairing = false;

/** onSpawn of a twin shade: a second shade rises beside it, unless it is itself the second. */
export const shadePair = defineScript<{ npc: EntityId }>('barrowtakers:shade_pair', (ctx, { npc }) => {
  // At boot the npc module fills the map templates before its own API is enabled (docs/engine-notes.md,
  // Engine gaps); nobody plays in a template, so its shades stay single. Every barrow copy pairs them.
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/19. Remove when the engine can run onSpawn scripts that use the npc API at boot.
  if (!ctx.has('npc')) return;
  const seen = pairsOf(ctx.instance);
  if (pairing || seen.has(npc)) return;
  const at = ctx.instance.entities.get(npc, Position);
  if (at === undefined) return;
  pairing = true;
  try {
    const twin = ctx.use('npc').spawn(ctx.instance, SHADE, at);
    if (twin !== null) seen.add(twin);
  } finally {
    pairing = false;
  }
  seen.add(npc);
});
/** Shades already paired, by instance. */
const pairSets = new WeakMap<MapInstance, Set<EntityId>>();
function pairsOf(instance: MapInstance): Set<EntityId> {
  let s = pairSets.get(instance);
  if (s === undefined) {
    s = new Set();
    pairSets.set(instance, s);
  }
  return s;
}

/** Skill script of the Twin Guardian's Swap: it trades places with the nearest twin shade or twin king (within 12 tiles). */
export const twinSwap = defineScript<{ caster: EntityId }>('barrowtakers:twin_swap', (ctx, { caster }) => {
  const me = ctx.instance.entities.get(caster, Position);
  if (me === undefined) return;
  let best: { id: EntityId; d: number } | undefined;
  for (const id of living(ctx, [SHADE, GUARDIAN, ...KINGS])) {
    if (id === caster) continue;
    const p = ctx.instance.entities.get(id, Position);
    if (p === undefined || p.floor !== me.floor) continue;
    const d = Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y));
    if (d <= SWAP_RANGE && d > 1 && (best === undefined || d < best.d || (d === best.d && id < best.id))) best = { id, d };
  }
  if (best !== undefined) swapPlaces(ctx.instance, caster, best.id);
});
