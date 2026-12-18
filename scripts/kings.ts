import { Target } from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, PlayerControlled, Position, type ScriptContext } from '@flagstone-engine/sim';
import { pull } from './monsters.ts';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';

/** What each king does (docs/content.md, Barrow creatures). */
const KINGS: Record<string, { skill: string; summon: string; summonCount: number; summonAt: number; pullFarthest?: number }> = {
  'barrowtakers:hrothmund_risen': {
    skill: 'barrowtakers:king_salt_spray', // every 8 s (its cooldown)
    summon: 'barrowtakers:brine_wight',
    summonCount: 2,
    summonAt: 0.5,
  },
  'barrowtakers:aelfrun_risen': {
    skill: 'barrowtakers:reed_drown', // every 10 s (its cooldown)
    summon: 'barrowtakers:reed_drowner',
    summonCount: 0,
    summonAt: 0.5,
    // Before each drowning she pulls in the farthest taker within this many tiles, and drowns them at her side.
    pullFarthest: 10,
  },
};

/** Kings that have called their wights already (entity ids are never reused within a run). */
const summoned = new Set<EntityId>();

/** onThink of a barrow king: its skill whenever ready and in reach; once, at half health, it calls two wights. */
export const kingThink = defineScript<{ npc: EntityId; state: string }>('barrowtakers:king_think', (ctx, { npc, state }) => {
  const king = KINGS[ctx.use('npc').npcOf(npc) ?? ''];
  if (king === undefined || state === 'dead') return;
  const stats = ctx.use('stats');
  const health = stats.resource(npc, 'health');
  const me = ctx.instance.entities.get(npc, Position);
  if (me === undefined || health === undefined) return;
  if (!summoned.has(npc) && health.current <= health.max * king.summonAt) {
    summoned.add(npc);
    for (let i = 0; i < king.summonCount; i++) ctx.use('npc').spawn(ctx.instance, king.summon, me);
  }
  let target = ctx.instance.entities.get(npc, Target)?.entity as EntityId | null | undefined;
  if (state !== 'chase' || target === null || target === undefined) return;
  const skills = ctx.use('skills');
  if (king.pullFarthest !== undefined && skills.cooldown(npc, king.skill) === 0) {
    const far = farthestPlayer(ctx, me, king.pullFarthest);
    if (far !== undefined) {
      pull(ctx, npc, far);
      target = far;
    }
  }
  const them = ctx.instance.entities.get(target, Position);
  const def = skills.skill(king.skill);
  if (them === undefined || def === undefined || them.floor !== me.floor || skills.cooldown(npc, king.skill) > 0) return;
  if (Math.max(Math.abs(me.x - them.x), Math.abs(me.y - them.y)) > def.range) return;
  skills.use(npc, king.skill, def.targeting === 'entity' ? { entity: target } : { x: them.x, y: them.y }, { learned: false });
});

/** The living player farthest from `at` within `radius` tiles on its floor (ties: lowest entity id). */
function farthestPlayer(ctx: ScriptContext, at: { x: number; y: number; floor: number }, radius: number): EntityId | undefined {
  let best: { id: EntityId; d: number } | undefined;
  for (const id of ctx.instance.entities.with(PlayerControlled)) {
    const p = ctx.instance.entities.get(id, Position);
    if (p === undefined || p.floor !== at.floor || (ctx.use('stats').resource(id, 'health')?.current ?? 0) <= 0) continue;
    const d = Math.max(Math.abs(p.x - at.x), Math.abs(p.y - at.y));
    if (d <= radius && (best === undefined || d > best.d || (d === best.d && id < best.id))) best = { id, d };
  }
  return best?.id;
}
