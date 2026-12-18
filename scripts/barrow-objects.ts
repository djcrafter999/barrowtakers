import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, PlayerControlled } from '@flagstone-engine/sim';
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
