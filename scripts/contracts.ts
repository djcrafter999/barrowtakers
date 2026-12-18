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
  const curses = ctx.use('curses');
  const stats = ctx.use('stats');
  // Cleansing Contract: 30 groats and 80 XP per tier of the lower-tier relic (read before the hand-in clears it).
  if (quest === 'barrowtakers:q_cleansing_contract') {
    const tier = Math.max(1, curses.contractTier(entity));
    ctx.use('inventory').addCurrency(entity, 30 * tier);
    stats.addXp(entity, 80 * tier);
  }
  curses.contractDone(entity, quest);
  // Claimant Bounty: 100 XP x level (its groats and salt are plain rewards).
  if (quest === 'barrowtakers:q_claimant_bounty') stats.addXp(entity, 100 * stats.level(entity));
});
