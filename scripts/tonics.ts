import type { EntityId } from '@flagstone-engine/schema';
import { defineScript } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';

/** Hessel's Tonic (`barrowtakers:tonic_small`): restores 40 health. */
export const drinkTonic = defineScript<{ user: EntityId }>('barrowtakers:drink_tonic', (ctx, { user }) => {
  ctx.use('stats').heal(user, 40);
});

/** Hessel's Focus Draught (`barrowtakers:focus_draught`): restores 40 focus. */
export const drinkFocusDraught = defineScript<{ user: EntityId }>('barrowtakers:drink_focus_draught', (ctx, { user }) => {
  ctx.use('stats').change(user, 'focus', 40);
});

/** Hessel's Strong Tonic (`barrowtakers:tonic_large`, from Act 2): restores 120 health. */
export const drinkStrongTonic = defineScript<{ user: EntityId }>('barrowtakers:drink_strong_tonic', (ctx, { user }) => {
  ctx.use('stats').heal(user, 120);
});
