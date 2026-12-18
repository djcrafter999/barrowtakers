import { capture } from '@flagstone-engine/cli';

/** A taker with no charter walks into the Brinebarrow mouth and is turned back (R40). */
export const charter = capture(async (c) => {
  await c.admin('teleport capture 40 31 0 barrowtakers:downs');
  await c.wait(1500);
  await c.player.walkTo(40, 30).catch(() => undefined);
  await c.wait(1200);
  await c.shot('charter-refused', { clip: 'page' });
});
