import { defineClient } from '@flagstone-engine/client';
import { Name } from '@flagstone-engine/sim';
import { callingsModule, Title } from './shared.ts';

/**
 * Callings have no UI of their own: the Reeve's dialogue, the skill book and the hotbar show them.
 * A titled character's name tag is drawn in the title colour and says the title after the name.
 */
export const callings = defineClient(callingsModule, (ctx) => {
  ctx.decorate((e) => {
    const title = e.get(Title)?.title ?? '';
    const name = e.get(Name)?.name;
    return title === '' || name === undefined ? undefined : { label: `${name}, ${title}`, labelColor: ctx.config.titleColor };
  });
  return {};
});
