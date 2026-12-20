import type {} from '@flagstone-engine/chat/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { defineScript, PlayerControlled, Position } from '@flagstone-engine/sim';
import { SkillUsed } from '@flagstone-engine/skills/shared';
import type {} from '@flagstone-engine/stats/shared';
import type {} from '../modules/barrows/shared.ts';
import type {} from '../modules/curses/shared.ts';

type SkillArgs = { caster: EntityId; skill: string; x: number; y: number; floor: number; targets: readonly EntityId[] };

export const HUSH = { wake: 8, focus: 20, cooldownMs: 120_000 };
export const HUSH_REFUSED = 'There is nothing here to hush.';

/**
 * Hush's cost and cooldown, kept here rather than in the skill's content: the
 * engine spends a skill's cost and cooldown before its script runs, and R36
 * says a Hush outside a barrow spends neither (docs/engine-notes.md, Engine
 * gaps). Keyed by entity, as the engine's own cooldowns are.
 */
const hushReady = new Map<EntityId, number>();

/** R36: Hush lowers the Wake of the caster's barrow by 8 (at least to 0); elsewhere it fails and costs nothing. */
export const hush = defineScript<SkillArgs>('barrowtakers:hush', (ctx, { caster, skill, x, y, floor }) => {
  const chat = ctx.use('chat');
  const stats = ctx.use('stats');
  const barrows = ctx.use('barrows');
  if (barrows.wake(ctx.instance) === undefined) {
    chat.system(HUSH_REFUSED, [caster]);
    return;
  }
  const left = (hushReady.get(caster) ?? 0) - ctx.instance.tick;
  if (left > 0) {
    chat.system(`Your bell is still ringing from the last Hush (${Math.ceil(left / ctx.instance.ticksFor(1000))} s).`, [caster]);
    return;
  }
  if ((stats.resource(caster, 'focus')?.current ?? 0) < HUSH.focus) {
    chat.system('You have not the focus to Hush.', [caster]);
    return;
  }
  stats.change(caster, 'focus', -HUSH.focus);
  hushReady.set(caster, ctx.instance.tick + ctx.instance.ticksFor(HUSH.cooldownMs));
  barrows.change(ctx.instance, -HUSH.wake);
  chat.system('The bell hushes the barrow. Something below settles back.', [caster]);
  // Tell the caster's hotbar about the real cooldown (the engine announced none).
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/28. Remove when the engine can let a skill refuse before it costs anything.
  ctx.instance.events.emit(SkillUsed, { caster, skill, x, y, floor, cooldownMs: HUSH.cooldownMs, globalMs: 0 });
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
