import { capture } from '@flagstone-engine/cli';

/** A level-10 Bell in Brinebarrow: Hush brings the Wake bar down by 8 (R36). */
export const bell = capture(async (c) => {
  await c.admin('callings:choose capture bell');
  await c.admin('stats:xp capture 14000');
  await c.admin('teleport capture 24 30 0 barrowtakers:brinebarrow');
  await c.wait(1500);
  await c.admin('barrows:wake capture 40');
  await c.wait(800);
  await c.shot('hush-before', { clip: 'page' });
  c.record();
  await c.player.press('Digit3');
  await c.wait(2600);
  await c.stop('hush');
  await c.shot('hush-after', { clip: 'page' });
});
