import { Target } from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, Position } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';

/** What each king does (docs/content.md, Barrow creatures). */
const KINGS: Record<string, { skill: string; summon: string; summonCount: number; summonAt: number }> = {
  'barrowtakers:hrothmund_risen': {
    skill: 'barrowtakers:king_salt_spray', // every 8 s (its cooldown)
    summon: 'barrowtakers:brine_wight',
    summonCount: 2,
    summonAt: 0.5,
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
  const target = ctx.instance.entities.get(npc, Target)?.entity as EntityId | null | undefined;
  if (state !== 'chase' || target === null || target === undefined) return;
  const them = ctx.instance.entities.get(target, Position);
  const skills = ctx.use('skills');
  const def = skills.skill(king.skill);
  if (them === undefined || def === undefined || them.floor !== me.floor || skills.cooldown(npc, king.skill) > 0) return;
  if (Math.max(Math.abs(me.x - them.x), Math.abs(me.y - them.y)) > def.range) return;
  skills.use(npc, king.skill, def.targeting === 'entity' ? { entity: target } : { x: them.x, y: them.y }, { learned: false });
});
