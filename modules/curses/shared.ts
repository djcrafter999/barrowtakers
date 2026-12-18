import { z } from '@flagstone-engine/schema';
import type { EntityId } from '@flagstone-engine/schema';
import { defineEvent, defineModule } from '@flagstone-engine/sim';
import type { Family } from './relics.ts';

/** The module's config, given next to it in flagstone.config.ts: [curses, {}]. */
export const CursesConfigSchema = z.strictObject({
  maxStacks: z.number().int().min(1).default(3).describe('Most stacks of one curse family (R6).'),
  refreshMs: z.number().int().min(100).default(10_000).describe('How often carried curses are refreshed.'),
  leadenPerStack: z.number().min(0).default(0.2).describe('Walking time added per Leaden stack (R7).'),
  gnawingEveryMs: z.number().int().min(100).default(4000).describe('Gnawing deals 1 damage per stack this often (R9).'),
  wardDrainPerWeight: z.number().min(0).default(1 / 120).describe('Ward lost per second per point of carried weight (R16).'),
  wardRegenEveryMs: z.number().int().min(100).default(6000).describe('With nothing cursed, Ward regains 1 this often (R17).'),
  wardThin: z.number().int().min(0).default(30).describe('At or below this, the warning line and the pulsing bar (R18).'),
  wightswornRadius: z.number().int().min(1).default(8).describe('Barrow creatures this close (with sight) turn on a Wightsworn carrier (R11).'),
  wightswornEveryMs: z.number().int().min(50).default(500).describe('How often Wightsworn retargeting runs.'),
});
export type CursesConfig = z.output<typeof CursesConfigSchema>;

/** The carrier's Ward, sent to its own client when it changes (the Ward bar). */
export const WardChanged = defineEvent({
  name: 'curses:ward',
  schema: z.strictObject({ current: z.number(), max: z.number(), thin: z.boolean(), weight: z.number() }),
  broadcast: false,
});

export const cursesModule = defineModule({
  id: 'curses',
  version: '0.1.0',
  dependsOn: ['stats', 'combat', 'inventory', 'skills', 'npc', 'chat'],
  configSchema: CursesConfigSchema,
  events: { WardChanged },
});

/** What other modules and scripts get from ctx.use('curses'). */
export interface CursesApi {
  readonly config: CursesConfig;
  /** Cursed relics carried per family (not capped; warded families included). */
  carried(entity: EntityId): Readonly<Record<Family, number>>;
  /** W: summed weight of carried cursed relics (R16). */
  weight(entity: EntityId): number;
  /** Re-reads the bag and sets curse statuses and walking time now (R6). */
  evaluate(entity: EntityId): void;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    curses: CursesApi;
  }
}
