import { defineClient } from '@flagstone-engine/client';
import { barrowsModule } from './shared.ts';

export const barrows = defineClient(barrowsModule, () => ({}));
