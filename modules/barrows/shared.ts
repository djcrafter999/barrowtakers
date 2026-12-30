import { type EntityId, z } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { defineEvent, defineModule } from '@flagstone-engine/sim';

/** The module's config, given next to it in flagstone.config.ts: [barrows, {}]. */
export const BarrowsConfigSchema = z.strictObject({
  healthPerExtraPlayer: z.number().min(0).default(0.25).describe('Barrow creatures spawned with more than one player inside get this much more maximum health per extra player (R37).'),
  unscaled: z.array(z.string()).default(['barrowtakers:claimant']).describe('NPCs R37 does not scale (the Claimant has its own health rule, R19).'),
  wakeEveryMs: z.number().int().min(100).default(24_000).describe('Wake +1 this often while a player is inside (R32).'),
  whisperEveryMs: z.number().int().min(100).default(30_000).describe('Wake +1 per Whispering stack carried inside, this often (R12).'),
  charterRefused: z.string().default('Your charter does not run that far, taker.').describe('The R40 line.'),
  relicsDropped: z.string().default('You fall, and your relics lie where you fell. Go back for them within five minutes, before the barrow closes over them.').describe('Said to a taker who dies in a barrow with relics (R38).'),
  notOpen: z.string().default('This barrow is not open.').describe('Said by the mouth of a barrow not built yet.'),
  wakePerRelic: z.number().int().min(0).default(2).describe('Wake per relic first lifted from the barrow floor (R32).'),
  wakePerSeal: z.number().int().min(0).default(4).describe('Wake per seal-stone broken (R32).'),
  earthfallMs: z.number().int().min(1000).default(90_000).describe('How long earthfall seals the way out (R35).'),
  wakeAfterKing: z.number().int().min(0).max(100).default(60).describe('Wake when the king dies (R35).'),
  laying: z
    .strictObject({
      kneelBelow: z.number().min(0).max(1).default(0.25),
      kneelMs: z.number().int().min(1000).default(30_000),
      riseAt: z.number().min(0).max(1).default(0.5),
      names: z.array(z.string()).default(['name_nail_bracelet', 'name_lid_tablet', 'name_last_breath_flask', 'name_unrung_bell', 'name_burial_chain']),
      flag: z.string().default('laid_saelred'),
      status: z.string().default('barrowtakers:kneeling'),
      loot: z.array(z.string()).default(['barrowtakers:loot_saelred', 'barrowtakers:loot_saelred_gear']),
    })
    .prefault({})
    .describe('R46, the Laying: a barrow with a `lid` has a king who kneels below `kneelBelow` of his health for `kneelMs`, is laid by a taker with every flag in `names`, and otherwise rises at `riseAt`.'),
  rising: z
    .array(z.strictObject({ everyMs: z.number().int().min(1000), graves: z.number().int().min(1), cap: z.number().int().min(1) }))
    .length(5)
    .default([
      { everyMs: 1_000_000_000, graves: 1, cap: 1 },
      { everyMs: 45_000, graves: 2, cap: 12 },
      { everyMs: 30_000, graves: 3, cap: 18 },
      { everyMs: 20_000, graves: 4, cap: 24 },
      { everyMs: 20_000, graves: 4, cap: 24 },
    ])
    .describe('Per stage (Sleeping first, unused): how often wights rise, from how many graves, and the most risen alive (R34).'),
});
export type BarrowsConfig = z.output<typeof BarrowsConfigSchema>;

const Spot = z.strictObject({ x: z.number().int().min(0), y: z.number().int().min(0), floor: z.number().int().default(0) });

/** The `barrow` map property: what makes a map a barrow (docs/content.md, Other content types). */
export const BarrowPropertySchema = z.strictObject({
  tier: z.number().int().min(1).max(3).describe('Charter tier needed to enter (R40) and the relic tier.'),
  king: z.string().describe('The king NPC that rises at Wrath (R35).'),
  guardian: z.string().describe('The guardian NPC that spawns once on reaching Risen (R34).'),
  guardianSpot: Spot.describe('Where the guardian spawns.'),
  throneSpot: Spot.describe('Where the king rises.'),
  lid: Spot.optional().describe('R46: where the Lid lies. The king of a barrow with a lid cannot be killed, only laid (the Long Barrow).'),
  twin: z
    .strictObject({ king: z.string(), throneSpot: Spot })
    .optional()
    .describe('A second king who rises with the first at his own throne (Twinbarrow); R35 holds when both are dead.'),
  entry: Spot.describe('Where a taker who comes in by the mouth on the Downs stands (R40).'),
  wight: z.string().describe('The NPC that rises from graves (R34).'),
  earthfall: z.array(Spot).min(1).describe('Tiles that become walls for 90 s at Wrath (R35).'),
  earthfallTile: z
    .string()
    .default('barrowtakers:bt-tiles/11')
    .describe('The wall tile earthfall puts down, as <tileset id>/<index> (one of the map\'s tilesets).'),
});
export type BarrowProperty = z.output<typeof BarrowPropertySchema>;

/** #82: the lantern every taker carries inside a barrow (the barrow's map sets a dark `lighting` ambient). */
export const LANTERN = { radius: 5, color: '#ffd9a0', intensity: 1, flicker: 0.15 } as const;

/** R33: stages, lowest first, with the Wake they start at. `text`: the stage's colour made light enough to read, for its name and the bar's edge. */
export const STAGES = [
  { name: 'Sleeping', from: 0, color: '#8a8a8a', text: '#c8c8c8', line: '' },
  { name: 'Stirring', from: 25, color: '#d0a040', text: '#e8b850', line: 'The barrow stirs. Something below has heard you.' },
  { name: 'Waking', from: 50, color: '#d07030', text: '#f59a5c', line: 'The barrow is waking. The dead are getting up.' },
  { name: 'Risen', from: 75, color: '#c03030', text: '#ff8a7a', line: 'The barrow has risen. Its guardian walks.' },
  { name: 'Wrath', from: 100, color: '#4a0a0a', text: '#ff8a7a', line: 'Wrath! The king rises, and the earth falls behind you.' },
] as const;
export type StageName = (typeof STAGES)[number]['name'];

/** The ambient loop a barrow plays at a stage (index into STAGES), or null outside barrows and once the king is laid. */
export const ambienceFor = (stage: number, laid = false): string | null => {
  const name = STAGES[stage]?.name;
  return name === undefined || laid ? null : `barrowtakers:amb_${name.toLowerCase()}`;
};

/** Wake and stage of the barrow the player is in, sent to its client (the Wake bar). `stage` -1: not in a barrow. */
export const WakeChanged = defineEvent({
  name: 'barrows:wake',
  schema: z.strictObject({ wake: z.number(), stage: z.number().int() }),
  broadcast: false,
});

/** Earthfall came down (sealed) or cleared, for the dust burst and sound. */
export const Earthfall = defineEvent({
  name: 'barrows:earthfall',
  schema: z.strictObject({ sealed: z.boolean(), x: z.number(), y: z.number(), floor: z.number() }),
  broadcast: true,
});

/** A taker came out of a barrow by its mouth carrying relics (for quests: `carry_out`). */
export const CarriedOut = defineEvent({
  name: 'barrows:carriedOut',
  schema: z.strictObject({
    barrow: z.string(),
    player: z.number(),
    relics: z.number().int(),
    items: z.array(z.string()),
    /** The highest stage the run's barrow reached (index into STAGES; it only rises). */
    stage: z.number().int(),
  }),
  broadcast: false,
});

/** A barrow entered a new stage: the stinger (M6 sound) for everyone inside. */
export const StageRisen = defineEvent({
  name: 'barrows:stage',
  schema: z.strictObject({ stage: z.number().int(), name: z.string() }),
  broadcast: true,
});

export const barrowsModule = defineModule({
  id: 'barrows',
  version: '0.1.0',
  dependsOn: ['stats', 'npc', 'combat', 'inventory', 'instances', 'chat', 'parties', 'skills', 'flags'],
  optionalDependsOn: ['particles', 'quests', 'audio', 'lighting'],
  configSchema: BarrowsConfigSchema,
  entityTypes: {
    /** A grave: wights rise here (R34). Drawn as a grave-slab tile under it. */
    grave: z.strictObject({}),
  },
  mapProperties: { barrow: BarrowPropertySchema },
  events: { WakeChanged, StageRisen, Earthfall, CarriedOut },
});

/** What other modules and scripts get from ctx.use('barrows'). */
export interface BarrowsApi {
  readonly config: BarrowsConfig;
  /** The barrow property of the instance's map, if it is a barrow. */
  barrow(instance: MapInstance): BarrowProperty | undefined;
  /** Wake of a barrow instance (undefined outside barrows). */
  wake(instance: MapInstance): number | undefined;
  /** Index into STAGES of the instance's stage (it only rises). */
  stage(instance: MapInstance): number | undefined;
  /** Highest Wake the instance reached. */
  highest(instance: MapInstance): number | undefined;
  /** The king of this instance: not yet risen, alive, or dead for good (R35). */
  king(instance: MapInstance): 'sleeping' | 'risen' | 'dead' | undefined;
  /** Whether earthfall seals the way out right now. */
  sealed(instance: MapInstance): boolean;
  /** Risen wights alive in the instance. */
  risen(instance: MapInstance): readonly EntityId[];
  /** Changes Wake by `delta` (0..100). Raising it may raise the stage; lowering never lowers it (R33). */
  change(instance: MapInstance, delta: number): void;
  /** Sets Wake (0..100), as `change`. */
  set(instance: MapInstance, value: number): void;
  /**
   * A taker steps into a barrow mouth (the trigger `<barrow>_mouth`): sends them in if their
   * charter runs that far (R40), else says why. A barrow not built yet is not open.
   */
  enterMouth(instance: MapInstance, entity: EntityId, trigger: string): 'entered' | 'refused' | 'closed';
  /** R46: the king kneeling at the Lid in this instance, and until which tick; undefined if he is not. */
  kneeling(instance: MapInstance): { npc: EntityId; until: number } | undefined;
  /** R46: whether this taker knows every name the Laying needs. */
  knowsNames(player: EntityId): boolean;
  /**
   * R46: a taker speaks the names at the Lid. Lays the kneeling king if they know them all:
   * 'laid', or why not ('not_kneeling', 'no_names').
   */
  lay(instance: MapInstance, player: EntityId): 'laid' | 'not_kneeling' | 'no_names';
}

/** R46: the king knelt at the Lid (kneeling: true), or rose again or was laid (kneeling: false, laid). */
export const Kneeling = defineEvent({
  name: 'barrows:kneeling',
  schema: z.strictObject({ npc: z.number(), kneeling: z.boolean(), laid: z.boolean() }),
  broadcast: true,
});

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    barrows: BarrowsApi;
  }
}
