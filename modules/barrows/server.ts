import { defineServer } from '@flagstone-engine/server';
import { type BarrowsApi, barrowsModule } from './shared.ts';

export const barrows = defineServer(barrowsModule, (ctx): BarrowsApi => {
  return { config: ctx.config };
});
