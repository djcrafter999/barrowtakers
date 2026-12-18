import { defineClient } from '@flagstone-engine/client';
import { callingsModule } from './shared.ts';

/** Callings have no UI of their own: the Reeve's dialogue, the skill book and the hotbar show them. */
export const callings = defineClient(callingsModule, () => ({}));
