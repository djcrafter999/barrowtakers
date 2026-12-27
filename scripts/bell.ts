import type {} from '@flagstone-engine/chat/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, PlayerControlled, Position } from '@flagstone-engine/sim';
import type {} from '@flagstone-engine/stats/shared';
import type {} from '../modules/barrows/shared.ts';
import type {} from '../modules/curses/shared.ts';

type SkillArgs = { caster: EntityId; skill: string; x: number; y: number; floor: number; targets: readonly EntityId[] };

/** How far a Hush lowers the Wake. */
const HUSH_WAKE = 8;

/** R36: Hush needs a barrow. Asked before its cost and cooldown, so a refused Hush spends neither; the line is in the skill's `refusals`. */
export const canHush = defineScript<{ caster: EntityId }>('barrowtakers:can_hush', (ctx) =>
  ctx.use('barrows').wake(ctx.instance) === undefined ? 'nothing_to_hush' : undefined,
);

/** R36: Hush lowers the Wake of the caster's barrow by 8, at least to 0. */
export const hush = defineScript<SkillArgs>('barrowtakers:hush', (ctx, { caster }) => {
  ctx.use('barrows').change(ctx.instance, -HUSH_WAKE);
  ctx.use('chat').system('The bell hushes the barrow. Something below settles back.', [caster]);
});

/** Passing Bell: +10 Ward to each player it reaches (the caster too), not above max, never to one whose Claimant lives. */
export const passingBell = defineScript<SkillArgs>('barrowtakers:passing_bell', (ctx, { targets }) => {
  const stats = ctx.use('stats');
  const curses = ctx.use('curses');
  for (const id of targets) {
    if (!ctx.instance.entities.has(id, PlayerControlled) || !ctx.instance.entities.has(id, Position)) continue;
    if (curses.claimed(id)) continue;
    stats.change(id, 'ward', 10);
  }
});
