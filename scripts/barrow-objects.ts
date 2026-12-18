import type { EntityId } from '@flagstone-engine/schema';
import type {} from '@flagstone-engine/chat/shared';
import { defineScript } from '@flagstone-engine/sim';
import type {} from '../modules/barrows/shared.ts';

/** Seal-stone onDeath: breaking a seal wakes the barrow by 4 (R32). */
export const sealBroken = defineScript<{ npc: EntityId }>('barrowtakers:seal_broken', (ctx) => {
  const barrows = ctx.use('barrows');
  barrows.change(ctx.instance, barrows.config.wakePerSeal);
});

/** The mouth of a barrow not built yet: it leads nowhere (docs/content.md, Maps). */
export const barrowNotOpen = defineScript<{ entity: EntityId; trigger: string }>('barrowtakers:barrow_not_open', (ctx, { entity }) => {
  ctx.use('chat').system('This barrow is not open.', [entity]);
});
