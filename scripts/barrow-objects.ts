import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, PlayerControlled } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/chat/shared';
import type {} from '@flagstone-engine/quests/shared';
import type {} from '../modules/barrows/shared.ts';

/** Seal-stone onDeath: breaking a seal wakes the barrow by 4 (R32). */
export const sealBroken = defineScript<{ npc: EntityId }>('barrowtakers:seal_broken', (ctx) => {
  const barrows = ctx.use('barrows');
  barrows.change(ctx.instance, barrows.config.wakePerSeal);
});

/** A barrow mouth on the Downs (trigger `<barrow>_mouth`): in if the charter runs that far (R40). */
export const barrowMouth = defineScript<{ entity: EntityId; trigger: string }>('barrowtakers:barrow_mouth', (ctx, { entity, trigger }) => {
  if (ctx.instance.entities.has(entity, PlayerControlled)) ctx.use('barrows').enterMouth(ctx.instance, entity, trigger);
});

/** Triggers placed for quests in barrows (`pell_mark`, `throne_<barrow>`): count `reach_<trigger>` for the taker. */
const kingsSeen = new WeakMap<object, Set<string>>();
export const reached = defineScript<{ entity: EntityId; trigger: string }>('barrowtakers:reached', (ctx, { entity, trigger }) => {
  if (!ctx.instance.entities.has(entity, PlayerControlled)) return;
  if (ctx.has('quests')) ctx.use('quests').progress(entity, 'custom', `reach_${trigger}`);
  // A throne room's door says so, once per taker in each copy of the barrow.
  const seen = kingsSeen.get(ctx.world) ?? new Set<string>();
  kingsSeen.set(ctx.world, seen);
  const key = `${ctx.instance.key}/${entity}`;
  if (trigger.startsWith('throne_') && !seen.has(key)) {
    seen.add(key);
    ctx.use('chat').system('You stand before a king.', [entity]);
  }
});
