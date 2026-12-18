import { z } from '@flagstone-engine/schema';
import { defineModule } from '@flagstone-engine/sim';

/** The module's config, given next to it in flagstone.config.ts: [barrows, {}]. */
export const BarrowsConfigSchema = z.strictObject({});
export type BarrowsConfig = z.output<typeof BarrowsConfigSchema>;

const Spot = z.strictObject({ x: z.number().int().min(0), y: z.number().int().min(0), floor: z.number().int().default(0) });

/** The `barrow` map property: what makes a map a barrow (docs/content.md, Other content types). */
export const BarrowPropertySchema = z.strictObject({
  tier: z.number().int().min(1).max(3).describe('Charter tier needed to enter (R40) and the relic tier.'),
  king: z.string().describe('The king NPC that rises at Wrath (R35).'),
  guardian: z.string().describe('The guardian NPC that spawns once on reaching Risen (R34).'),
  guardianSpot: Spot.describe('Where the guardian spawns.'),
  throneSpot: Spot.describe('Where the king rises.'),
  wight: z.string().describe('The NPC that rises from graves (R34).'),
  earthfall: z.array(Spot).min(1).describe('Tiles that become walls for 90 s at Wrath (R35).'),
});
export type BarrowProperty = z.output<typeof BarrowPropertySchema>;

export const barrowsModule = defineModule({
  id: 'barrows',
  version: '0.1.0',
  configSchema: BarrowsConfigSchema,
  entityTypes: {
    /** A grave: wights rise here (R34). Drawn as a grave-slab tile under it. */
    grave: z.strictObject({}),
  },
  mapProperties: { barrow: BarrowPropertySchema },
});

/** What other modules and scripts get from ctx.use('barrows'). */
export interface BarrowsApi {
  readonly config: BarrowsConfig;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    barrows: BarrowsApi;
  }
}
