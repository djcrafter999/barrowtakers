import { capture } from '@flagstone-engine/cli';

/** Tobin Cray's smithy and his shop (M2 stock). */
export const cray = capture(async (c) => {
  await c.admin('teleport capture 55 8 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'Cray did not talk' });
  await c.wait(400);
  await c.shot('cray-talk', { clip: 'page' });
  await c.player.press('Escape');
  await c.admin('shops:open capture barrowtakers:shop_cray');
  await c.wait(800);
  await c.shot('cray-shop', { clip: 'page' });
});
