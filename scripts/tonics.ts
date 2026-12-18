import type { EntityId } from '@flagstone-engine/schema';
import { defineScript } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';

/** Hessel's Tonic (`barrowtakers:tonic_small`): restores 40 health. */
export const drinkTonic = defineScript<{ user: EntityId }>('barrowtakers:drink_tonic', (ctx, { user }) => {
  ctx.use('stats').heal(user, 40);
});
