import { Target } from '@flagstone-engine/combat/shared';
import type {} from '@flagstone-engine/npc/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, Position } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import type {} from '../modules/barrows/shared.ts';
import { reach } from './monsters.ts';

/** Saelred the Unburied (docs/content.md, Barrow creatures; R46). */
const KNOCK = 'barrowtakers:saelred_knock';
const COURTIER = 'barrowtakers:unburied_courtier';
/** He calls two courtiers once at each of these fractions of his health. */
export const SUMMON_AT = [0.75, 0.5];

/** Which of his summons each Saelred has made (entity ids are never reused within a run). */
const called = new Map<EntityId, number>();

/**
 * onThink of Saelred: the Knock whenever it is ready and a taker is in reach; two courtiers at
 * 75% and again at 50%. While he kneels at the Lid (R46, the barrows module) he does nothing.
 */
export const saelredThink = defineScript<{ npc: EntityId; state: string }>('barrowtakers:saelred_think', (ctx, { npc, state }) => {
  if (state === 'dead' || ctx.use('barrows').kneeling(ctx.instance)?.npc === npc) return;
  const health = ctx.use('stats').resource(npc, 'health');
  const me = ctx.instance.entities.get(npc, Position);
  if (health === undefined || me === undefined) return;
  const done = called.get(npc) ?? 0;
  const due = SUMMON_AT.filter((f) => health.current <= health.max * f).length;
  if (due > done) {
    called.set(npc, due);
    for (let i = done; i < due; i++) for (let n = 0; n < 2; n++) ctx.use('npc').spawn(ctx.instance, COURTIER, me);
  }
  const target = ctx.instance.entities.get(npc, Target)?.entity as EntityId | null | undefined;
  if (state !== 'chase' || target === null || target === undefined) return;
  const skills = ctx.use('skills');
  const them = ctx.instance.entities.get(target, Position);
  const def = skills.skill(KNOCK);
  if (them === undefined || def === undefined || them.floor !== me.floor || skills.cooldown(npc, KNOCK) > 0) return;
  if (Math.max(Math.abs(me.x - them.x), Math.abs(me.y - them.y)) > reach(def)) return;
  skills.use(npc, KNOCK, { x: me.x, y: me.y }, { learned: false });
});

/** Dialogue condition: Saelred kneels at the Lid in this copy of the barrow right now (R46). */
export const saelredKneeling = defineScript<{ player: EntityId }>('barrowtakers:saelred_kneeling', (ctx) => ctx.use('barrows').kneeling(ctx.instance) !== undefined);

/** Dialogue condition: the taker knows all five of Saelred's names (R46). */
export const knowsSaelred = defineScript<{ player: EntityId }>('barrowtakers:knows_saelred', (ctx, { player }) => ctx.use('barrows').knowsNames(player));

/** Dialogue action at the Lid: speak the five names, and lay him (R46). */
export const laySaelred = defineScript<{ player: EntityId }>('barrowtakers:lay_saelred', (ctx, { player }) => {
  ctx.use('barrows').lay(ctx.instance, player);
});
