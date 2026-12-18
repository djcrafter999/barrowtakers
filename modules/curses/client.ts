import { defineClient } from '@flagstone-engine/client';
import { cursesModule } from './shared.ts';

export const curses = defineClient(cursesModule, () => ({}));
