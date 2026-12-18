import type {} from '@flagstone-engine/flags/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import type {} from '../modules/curses/shared.ts';

/**
 * The repeatable contracts' onComplete (story.md, Repeatable contracts): records the hand-in, so the
 * contract waits its hour or its market day, and pays the part of the reward that scales.
 */
export const contractDone = defineScript<{ entity: EntityId; quest: string }>('barrowtakers:contract_done', (ctx, { entity, quest }) => {
  ctx.use('curses').contractDone(entity, quest);
  const stats = ctx.use('stats');
  // Claimant Bounty: 100 XP x level (its groats and salt are plain rewards).
  if (quest === 'barrowtakers:q_claimant_bounty') stats.addXp(entity, 100 * stats.level(entity));
});
