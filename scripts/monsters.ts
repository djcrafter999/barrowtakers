import { Target } from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, Movement, Position, type ScriptContext } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/skills/shared';

/** The skills each monster uses on its target when they are ready (docs/content.md, Monster skills). */
const SKILLS: Record<string, readonly string[]> = {
  'barrowtakers:brine_wight': ['barrowtakers:wight_grasp'],
  'barrowtakers:salt_guardian': ['barrowtakers:king_salt_spray', 'barrowtakers:wight_grasp'],
  'barrowtakers:reed_drowner': ['barrowtakers:drowner_pull'],
  'barrowtakers:reed_guardian': ['barrowtakers:drowner_pull', 'barrowtakers:wight_grasp'],
  'barrowtakers:barrow_hound': ['barrowtakers:hound_bite'],
  'barrowtakers:hound_wight': ['barrowtakers:wight_grasp'],
  'barrowtakers:kennel_guardian': ['barrowtakers:hound_howl', 'barrowtakers:hound_bite'],
  'barrowtakers:ash_husk': ['barrowtakers:husk_flare'],
  'barrowtakers:hearth_guardian': ['barrowtakers:ash_burst', 'barrowtakers:husk_flare'],
  'barrowtakers:mirror_wight': ['barrowtakers:wight_grasp'],
  'barrowtakers:twin_guardian': ['barrowtakers:twin_swap'],
  'barrowtakers:lid_crawler': ['barrowtakers:hound_bite'],
  'barrowtakers:unburied_courtier': ['barrowtakers:wight_grasp'],
  'barrowtakers:steward_shade': ['barrowtakers:saelred_knock', 'barrowtakers:wight_grasp'],
};

/** How near the target must be for a skill to be worth using: its range, or for a self skill its circle (none: any distance). */
export function reach(skill: { targeting: string; range: number; shape?: { type: string; radius?: number } }): number {
  if (skill.targeting !== 'self') return skill.range;
  return skill.shape?.type === 'circle' ? (skill.shape.radius ?? 0) : Number.POSITIVE_INFINITY;
}

/** Uses the first of `skills` that is ready and reaches the NPC's combat target. */
export function useReadySkill(ctx: ScriptContext, npc: EntityId, skills: readonly string[]): void {
  const target = ctx.instance.entities.get(npc, Target)?.entity as EntityId | null | undefined;
  if (target === null || target === undefined) return;
  const me = ctx.instance.entities.get(npc, Position);
  const them = ctx.instance.entities.get(target, Position);
  if (me === undefined || them === undefined || me.floor !== them.floor) return;
  const api = ctx.use('skills');
  const dist = Math.max(Math.abs(me.x - them.x), Math.abs(me.y - them.y));
  for (const id of skills) {
    const skill = api.skill(id);
    if (skill === undefined || api.cooldown(npc, id) > 0 || dist > reach(skill)) continue;
    const aim = skill.targeting === 'entity' ? { entity: target } : skill.targeting === 'self' ? { x: me.x, y: me.y } : { x: them.x, y: them.y };
    if (api.use(npc, id, aim, { learned: false }).ok) return;
  }
}

/** onThink of barrow monsters: while chasing, use the first ready skill that reaches the target. */
export const monsterThink = defineScript<{ npc: EntityId; state: string }>(
  'barrowtakers:monster_think',
  (ctx, { npc, state }) => {
    const skills = SKILLS[ctx.use('npc').npcOf(npc) ?? ''];
    if (state === 'chase' && skills !== undefined) useReadySkill(ctx, npc, skills);
  },
);

/**
 * Drowner's Pull (skill script): drags each target to the free tile nearest the caster.
 * The skill's `drowned` status then holds them there for 2 s.
 */
export const pullIn = defineScript<{ caster: EntityId; targets: readonly EntityId[] }>('barrowtakers:pull_in', (ctx, { caster, targets }) => {
  for (const target of targets) pull(ctx, caster, target);
});

/** Moves `target` to the free tile nearest `to` on the same floor (if any), stopping its walk. */
export function pull(ctx: ScriptContext, to: EntityId, target: EntityId): void {
  const me = ctx.instance.entities.get(to, Position);
  const them = ctx.instance.entities.get(target, Position);
  if (me === undefined || them === undefined || me.floor !== them.floor) return;
  if (Math.max(Math.abs(me.x - them.x), Math.abs(me.y - them.y)) <= 1) return;
  const spot = ctx.instance.findFreeTile({ x: me.x, y: me.y, floor: me.floor });
  if (spot === null) return;
  ctx.instance.entities.set(target, Position, { ...them, x: spot.x, y: spot.y });
  const mov = ctx.instance.entities.get(target, Movement);
  if (mov !== undefined) ctx.instance.entities.set(target, Movement, { ...mov, path: [], step: null });
}
