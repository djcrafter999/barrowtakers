import type { EntityId } from '@flagstone-engine/schema';
import { defineScript } from '@flagstone-engine/sim';
import type {} from '../modules/barrows/shared.ts';

/** Seal-stone onDeath: breaking a seal wakes the barrow by 4 (R32). */
export const sealBroken = defineScript<{ npc: EntityId }>('barrowtakers:seal_broken', (ctx) => {
  const barrows = ctx.use('barrows');
  barrows.change(ctx.instance, barrows.config.wakePerSeal);
});
