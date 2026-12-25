import { type EntityId, z } from '@flagstone-engine/schema';
import { defineEvent, defineModule } from '@flagstone-engine/sim';

/** The first-run tips, in the order a new taker meets them (design.md, UI). */
export const TIPS = ['start', 'wake', 'curse', 'ward'] as const;
export type TipId = (typeof TIPS)[number];

/** The module's config, given next to it in flagstone.config.ts: [tips, {}]. */
export const TipsConfigSchema = z.strictObject({
  until: z.string().default('barrowtakers:q_first_lift').describe('Tips show until the character has done this quest.'),
  showMs: z.number().int().min(1000).default(30_000).describe('How long a tip stays up if nobody presses Got it.'),
});
export type TipsConfig = z.output<typeof TipsConfigSchema>;

/** A tip for one player's own client. `item`: the relic that set it off (the curse tip). */
export const TipShown = defineEvent({
  name: 'tips:show',
  schema: z.strictObject({ tip: z.enum(TIPS), item: z.string().optional() }),
  broadcast: false,
});

export const tipsModule = defineModule({
  id: 'tips',
  version: '0.1.0',
  dependsOn: ['inventory', 'quests', 'callings', 'curses', 'barrows'],
  configSchema: TipsConfigSchema,
  events: { TipShown },
});

/** What other modules and scripts get from ctx.use('tips'). */
export interface TipsApi {
  readonly config: TipsConfig;
  /** Whether the character still gets tips: First Lift is not done, and tips were not turned off this visit. */
  novice(entity: EntityId): boolean;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    tips: TipsApi;
  }
}
