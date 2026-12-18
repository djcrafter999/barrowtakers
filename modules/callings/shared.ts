import { type EntityId, z } from '@flagstone-engine/schema';
import { defineComponent, defineEvent, defineModule } from '@flagstone-engine/sim';

export const CALLINGS = ['spade', 'bell', 'sling'] as const;
export type CallingId = (typeof CALLINGS)[number];

const Calling = z.strictObject({
  name: z.string().describe('Shown name.'),
  value: z.number().int().min(1).describe('What the `calling` flag holds for this calling.'),
  attribute: z.string().describe('The attribute the calling raises (R3).'),
  bonus: z.number().default(2).describe('How much it raises it, re-applied on every entry.'),
  weapon: z.string().describe('The calling weapon in the starting kit (equipped in main_hand).'),
  range: z.number().int().min(1).optional().describe('Basic attack range, if not the combat default (Sling: 5).'),
  sprite: z.string().optional().describe("The character's look once it has this calling (a sprite ID)."),
  skills: z
    .array(z.strictObject({ level: z.number().int().min(1), skill: z.string() }))
    .describe('Skills learned at each level (R2): levels 1, 3, 6 and 10.'),
});

/** The module's config, given next to it in flagstone.config.ts: [callings, {}]. */
export const CallingsConfigSchema = z.strictObject({
  flag: z.string().default('calling').describe('The flag that stores the choice (R1).'),
  kit: z
    .array(z.strictObject({ item: z.string(), count: z.number().int().min(1).default(1), equip: z.boolean().default(false) }))
    .default([{ item: 'barrowtakers:waxed_jerkin', count: 1, equip: true }])
    .describe('Starting kit given to every calling, besides its weapon.'),
  currency: z.number().int().min(0).default(20).describe('Groats in the starting kit.'),
  titles: z
    .array(z.strictObject({ flag: z.string(), title: z.string() }))
    .default([
      { flag: 'title_layer_of_kings', title: 'Layer of Kings' },
      { flag: 'title_keeper', title: 'Keeper of the Catalogue' },
    ])
    .describe('Titles a character has earned, by the flag that grants each; the first earned one is shown.'),
  titleColor: z.string().default('#e8c547').describe("Name-tag colour of a titled character."),
  callings: z
    .record(z.enum(CALLINGS), Calling)
    .default({
      spade: {
        name: 'Spade',
        value: 1,
        attribute: 'might',
        bonus: 2,
        weapon: 'barrowtakers:iron_spade',
        sprite: 'barrowtakers:bt-taker_spade',
        skills: [
          { level: 1, skill: 'barrowtakers:spadework' },
          { level: 3, skill: 'barrowtakers:shore_up' },
          { level: 6, skill: 'barrowtakers:bury' },
          { level: 10, skill: 'barrowtakers:earthbreaker' },
        ],
      },
      bell: {
        name: 'Bell',
        value: 2,
        attribute: 'nerve',
        bonus: 2,
        weapon: 'barrowtakers:handbell',
        sprite: 'barrowtakers:bt-taker_bell',
        skills: [
          { level: 1, skill: 'barrowtakers:toll' },
          { level: 3, skill: 'barrowtakers:knell' },
          { level: 6, skill: 'barrowtakers:hush' },
          { level: 10, skill: 'barrowtakers:passing_bell' },
        ],
      },
      sling: {
        name: 'Sling',
        value: 3,
        attribute: 'wit',
        bonus: 2,
        weapon: 'barrowtakers:leather_sling',
        sprite: 'barrowtakers:bt-taker_sling',
        range: 5,
        skills: [
          { level: 1, skill: 'barrowtakers:sling_stone' },
          { level: 3, skill: 'barrowtakers:pepper_shot' },
          { level: 6, skill: 'barrowtakers:tripline' },
          { level: 10, skill: 'barrowtakers:volley' },
        ],
      },
    })
    .describe('Spade, Bell and Sling: bonus, weapon, range and skills (design.md, Callings).'),
});
export type CallingsConfig = z.output<typeof CallingsConfigSchema>;

/** A character chose a calling (R1). Broadcast, for quests and the M6 sound. */
export const CallingChosen = defineEvent({
  name: 'callings:chosen',
  schema: z.strictObject({ entity: z.number(), calling: z.enum(CALLINGS) }),
  broadcast: true,
});

/** The character's shown title (Layer of Kings...; empty for none), seen by everyone around: the client colours the name tag. */
export const Title = defineComponent({
  id: 'callings:title',
  schema: z.strictObject({ title: z.string() }),
  version: 1,
  persist: false,
  sync: 'observers',
});

export const callingsModule = defineModule({
  id: 'callings',
  version: '0.1.0',
  dependsOn: ['stats', 'flags', 'inventory', 'combat', 'skills', 'dialogue', 'chat'],
  configSchema: CallingsConfigSchema,
  events: { CallingChosen },
  components: { Title },
});

/** What other modules and scripts get from ctx.use('callings'). */
export interface CallingsApi {
  readonly config: CallingsConfig;
  /** The character's calling, or undefined before the choice. */
  calling(entity: EntityId): CallingId | undefined;
  /**
   * Chooses a calling (R1): sets the flag, gives the kit, applies the bonus
   * and teaches the skills for the character's level. Refused (false) when a
   * calling is already chosen.
   */
  choose(entity: EntityId, calling: CallingId): boolean;
  /** The title the character shows, or undefined. Read from the title flags (config `titles`). */
  title(entity: EntityId): string | undefined;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    callings: CallingsApi;
  }
}
