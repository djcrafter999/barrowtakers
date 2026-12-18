import { z } from '@flagstone-engine/schema';
import type { EntityId } from '@flagstone-engine/schema';
import { defineEvent, defineIntent, defineModule } from '@flagstone-engine/sim';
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
  cleanser: z.string().default('barrowtakers:mother_hessel').describe('The NPC who offers the cleansing rite (R27).'),
  cleanserRange: z.number().int().min(1).default(3).describe('How close (tiles, any direction) a player must be to the cleanser to start a rite.'),
  cleanseFee: z.number().min(0).max(1).default(0.4).describe("The rite's fee: this share of the relic's value, rounded down (R27)."),
  riteReachMs: z.number().int().min(1000).default(60_000).describe('Time to step onto a free circle once paid (R27).'),
  riteMsPerWeight: z.number().int().min(100).default(10_000).describe('Time on the circle per weight point (R27).'),
  fence: z.string().default('barrowtakers:shop_tallow').describe('The shop whose cursed-relic purchases count as `sold_to_fence` for quests.'),
  cleanseXpPerWeight: z.number().int().min(0).default(15).describe('XP per weight point for a finished rite (R30).'),
  claimant: z.string().default('barrowtakers:claimant').describe('The NPC that comes at Ward 0 (R19).'),
  claimRadius: z.number().int().min(1).default(4).describe('The Claimant appears on the nearest free tile this close to its carrier (R19).'),
  claimantLevels: z.number().int().min(0).default(2).describe("The Claimant's level above its carrier's (R19)."),
  claimantHealth: z.number().min(1).default(3).describe("The Claimant's health, times a normal NPC of its level (R19)."),
  claimFadeMs: z.number().int().min(0).default(3000).describe('A carrier with no cursed relic this long sees the Claimant fade (R21).'),
  claimReturnMs: z.number().int().min(0).default(10_000).describe('After entering the world at Ward 0, the Claimant comes this much later (R22).'),
  wardAfterClaimantKilled: z.number().int().min(0).default(40).describe("The carrier's Ward when their Claimant is killed (R21)."),
  wardAfterClaimed: z.number().int().min(0).default(50).describe("The carrier's Ward on respawn after their Claimant killed them (R20)."),
  catalogueTitle: z.string().default('title_keeper').describe('The flag set when every clean relic is catalogued (title "Keeper of the Catalogue").'),
  antiquarian: z.string().default('barrowtakers:shop_quennell').describe('The shop that pays the commission bonus on clean relics (R26).'),
  marketDayMs: z.number().int().min(1000).default(7_200_000).describe('A market day: this much server time (R26).'),
  hawkEveryMs: z.number().int().min(0).default(60_000).describe('One /hawk per player this often (R43).'),
  commissionBonus: z.number().min(0).default(0.5).describe("On top of the sale, this share of a commissioned clean relic's value (R26)."),
});
export type CursesConfig = z.output<typeof CursesConfigSchema>;

/** Map property `place`: what `/hawk` calls the map, and named areas on it (R43: "at Market Cross"). */
export const PlacePropertySchema = z.strictObject({
  name: z.string().describe('What the map is called in hawk lines.'),
  areas: z
    .array(z.strictObject({ name: z.string(), x: z.number().int(), y: z.number().int(), width: z.number().int().min(1), height: z.number().int().min(1) }))
    .default([])
    .describe('Named rectangles; a player standing in one is "at" it.'),
});

/** The carrier's Ward, sent to its own client when it changes (the Ward bar). */
export const WardChanged = defineEvent({
  name: 'curses:ward',
  schema: z.strictObject({ current: z.number(), max: z.number(), thin: z.boolean(), weight: z.number(), claimed: z.boolean() }),
  broadcast: false,
});

/** Hessel's cleansing panel: the cursed relics in the player's bag and what each costs (R27). */
export const CleansingOffer = defineEvent({
  name: 'curses:cleansing',
  schema: z.strictObject({
    relics: z.array(
      z.strictObject({
        slot: z.number(),
        item: z.string(),
        name: z.string(),
        weight: z.number(),
        fee: z.number(),
        /** R28: the name-rank it needs, when the player's is lower (0: they may cleanse it). */
        needs: z.number(),
      }),
    ),
  }),
  broadcast: false,
});

/** A rite's progress, for the player's own client: walking to a circle, standing on one, or over. */
export const RiteChanged = defineEvent({
  name: 'curses:rite',
  schema: z.strictObject({
    state: z.enum(['reach', 'stand', 'done', 'cancelled']),
    item: z.string(),
    /** Ms left: to reach a circle, or on it. */
    leftMs: z.number(),
  }),
  broadcast: false,
});

/** Pays for the rite on the relic in bag slot `slot` (R27). */
export const CleanseIntent = defineIntent({
  name: 'curses:cleanse',
  schema: z.strictObject({ slot: z.number().int().min(0).max(255) }),
});

export const cursesModule = defineModule({
  id: 'curses',
  version: '0.1.0',
  dependsOn: ['stats', 'combat', 'inventory', 'skills', 'npc', 'chat', 'dialogue', 'flags'],
  optionalDependsOn: ['shops', 'quests', 'trade', 'particles', 'audio'],
  configSchema: CursesConfigSchema,
  intents: { CleanseIntent },
  mapProperties: { place: PlacePropertySchema },
  events: { WardChanged, CleansingOffer, RiteChanged },
});

/** What other modules and scripts get from ctx.use('curses'). */
export interface CursesApi {
  readonly config: CursesConfig;
  /** Cursed relics carried per family (not capped; warded families included). */
  carried(entity: EntityId): Readonly<Record<Family, number>>;
  /** Families warded by the charm the character wears (R14). */
  warded(entity: EntityId): readonly Family[];
  /** W: summed weight of carried cursed relics, warded families at half (R16, R14). */
  weight(entity: EntityId): number;
  /** Re-reads the bag and sets curse statuses and walking time now (R6). */
  evaluate(entity: EntityId): void;
  /** Whether a Claimant is after this character now (R19; nothing lifts their Ward while it lives). */
  claimed(entity: EntityId): boolean;
  /** The character's Claimant, if one is after them. */
  claimant(entity: EntityId): EntityId | undefined;
  /** Server time counted while the server runs, kept across restarts (ms). */
  clockMs(): number;
  /** Whether a repeatable contract may be taken again: its wait since the last hand-in has passed. */
  contractOpen(entity: EntityId, quest: string, options: { everyMs?: number; perMarketDay?: boolean }): boolean;
  /** Records a contract's hand-in now (for `contractOpen` and the dialogue condition `contract_open`). */
  contractDone(entity: EntityId, quest: string): void;
  /** The Cleansing Contract's tier: the lowest tier of the commissioned relics counted for it (0: none yet). */
  contractTier(entity: EntityId): number;
  /** R26: today's market day (1 the first) and its two commissioned families. */
  market(): { readonly day: number; readonly families: readonly Family[]; readonly leftMs: number };
  /** Whether a family is commissioned this market day (R26). */
  commissioned(family: Family): boolean;
  /** The player's rite in progress, if any (R27). */
  rite(entity: EntityId): { item: string; slot: number; fee: number; circle: { x: number; y: number; floor: number } | null } | undefined;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    curses: CursesApi;
  }
}
