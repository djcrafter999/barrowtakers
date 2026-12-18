import type {} from '@flagstone-engine/chat/shared';
import type {} from '@flagstone-engine/npc/shared';
import type {} from '@flagstone-engine/quests/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, PlayerControlled } from '@flagstone-engine/sim';
import { WENNA_SPOT } from '../map-scripts/ashbarrow.ts';

const WENNA = 'barrowtakers:wenna';

/**
 * Wenna's shrine in Ashbarrow (trigger `wenna_shrine`): counts `reach_wenna_shrine` for the
 * taker (q_ash_and_oath) and, the first time anyone in this copy of the barrow comes, Wenna
 * appears on her altar. She is not there before.
 */
export const wennaShrine = defineScript<{ entity: EntityId; trigger: string }>('barrowtakers:wenna_shrine', (ctx, { entity, trigger }) => {
  if (!ctx.instance.entities.has(entity, PlayerControlled)) return;
  if (ctx.has('quests')) ctx.use('quests').progress(entity, 'custom', `reach_${trigger}`);
  const npc = ctx.use('npc');
  if (npc.list(ctx.instance).some((e) => npc.npcOf(e) === WENNA)) return;
  if (npc.spawn(ctx.instance, WENNA, WENNA_SPOT) === null) return;
  const inside = [...ctx.instance.entities.with(PlayerControlled)];
  ctx.use('chat').system('The ash on the altar stirs, and a woman is sitting there who was not there before.', inside);
});

/** Dialogue condition: the speaker is in the Long Barrow, so this is Wenna at the Lid, not at her shrine. */
export const atTheLid = defineScript<{ player: EntityId }>('barrowtakers:at_the_lid', (ctx) => ctx.instance.mapId === 'barrowtakers:long_barrow');
