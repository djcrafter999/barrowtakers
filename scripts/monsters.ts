import { Target } from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, Position } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/skills/shared';

/** The skills each monster uses on its target when they are ready (docs/content.md, Monster skills). */
const SKILLS: Record<string, readonly string[]> = {
  'barrowtakers:brine_wight': ['barrowtakers:wight_grasp'],
  'barrowtakers:salt_guardian': ['barrowtakers:king_salt_spray', 'barrowtakers:wight_grasp'],
  'barrowtakers:hrothmund_risen': ['barrowtakers:king_salt_spray'],
};

/** onThink of barrow monsters: while chasing, use the first ready skill that reaches the target. */
export const monsterThink = defineScript<{ npc: EntityId; state: string }>(
  'barrowtakers:monster_think',
  (ctx, { npc, state }) => {
    if (state !== 'chase') return;
    const skills = SKILLS[ctx.use('npc').npcOf(npc) ?? ''];
    const target = ctx.instance.entities.get(npc, Target)?.entity as EntityId | null | undefined;
    if (skills === undefined || target === null || target === undefined) return;
    const me = ctx.instance.entities.get(npc, Position);
    const them = ctx.instance.entities.get(target, Position);
    if (me === undefined || them === undefined || me.floor !== them.floor) return;
    const api = ctx.use('skills');
    const dist = Math.max(Math.abs(me.x - them.x), Math.abs(me.y - them.y));
    for (const id of skills) {
      const skill = api.skill(id);
      if (skill === undefined || api.cooldown(npc, id) > 0 || dist > skill.range) continue;
      const aim = skill.targeting === 'entity' ? { entity: target } : { x: them.x, y: them.y };
      if (api.use(npc, id, aim, { learned: false }).ok) return;
    }
  },
);
