import { z } from '@flagstone-engine/schema';
import { defineModule } from '@flagstone-engine/sim';

/** The module's config, given next to it in flagstone.config.ts: [curses, {}]. */
export const CursesConfigSchema = z.strictObject({});
export type CursesConfig = z.output<typeof CursesConfigSchema>;

export const cursesModule = defineModule({
  id: 'curses',
  version: '0.1.0',
  dependsOn: ['stats', 'combat'],
  configSchema: CursesConfigSchema,
});

/** What other modules and scripts get from ctx.use('curses'). */
export interface CursesApi {
  readonly config: CursesConfig;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    curses: CursesApi;
  }
}
