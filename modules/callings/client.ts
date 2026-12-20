import { defineClient } from '@flagstone-engine/client';
import { callingsModule, Title } from './shared.ts';

/**
 * Callings have no UI of their own: the Reeve's dialogue, the skill book and the hotbar show them.
 * A titled character's name tag is drawn in the title colour (the engine draws no title text yet:
 * docs/engine-notes.md).
 */
export const callings = defineClient(callingsModule, (ctx) => {
  // ENGINE-GAP: https://github.com/djcrafter999/flagstone-engine/issues/31. Remove when the engine can add a title line to a name tag.
  ctx.decorate((e) => ((e.get(Title)?.title ?? '') === '' ? undefined : { labelColor: ctx.config.titleColor }));
  return {};
});
