import { capture } from '@flagstone-engine/cli';

/** A cist in Brinebarrow (#240): it breaks, leaves its relic, and is gone 1 s later. */
export const cist = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 1');
  await c.admin('stats:xp capture 14000'); // breaks it in one or two swings
  await c.admin('teleport capture 10 8 0 barrowtakers:brinebarrow');
  await c.wait(2500);
  c.record({ fps: 10 });
  await c.player.click(10, 9);
  await c.wait(7000);
  await c.stop('cist');
});
