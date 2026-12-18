import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, PlayerControlled } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import type {} from '../modules/curses/shared.ts';
import { useReadySkill } from './monsters.ts';

/**
 * The Claimant's think (R19). The curses module keeps it on its carrier (a
 * combat rule lets it attack nobody else); this lays the Claiming Touch on
 * them whenever it is ready and in reach.
 */
export const claimantThink = defineScript<{ npc: EntityId; state: string }>('barrowtakers:claimant_think', (ctx, { npc, state }) => {
  if (state !== 'dead') useReadySkill(ctx, npc, ['barrowtakers:claimant_touch']);
});

/** The Claiming Touch: the carrier's Ward stays at 0 while the Claimant lives (no salt or bell lifts it). */
export const claimTouch = defineScript<{ caster: EntityId; targets: readonly EntityId[] }>('barrowtakers:claim_touch', (ctx, { targets }) => {
  for (const id of targets) if (ctx.instance.entities.has(id, PlayerControlled)) ctx.use('stats').set(id, 'ward', 0);
});
