import { capture } from '@flagstone-engine/cli';

/** Cray's smithy with the tier 2 iron (M4), and Hessel's tonics with the Strong Tonic. */
export const tier2gear = capture(async (c) => {
  await c.admin('teleport capture 55 8 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.admin('shops:open capture barrowtakers:shop_cray');
  await c.wait(800);
  await c.shot('cray-tier2', { clip: 'page' });
  await c.player.press('Escape');
  await c.admin('teleport capture 15 43 0 barrowtakers:marrowby');
  await c.wait(1200);
  await c.admin('shops:open capture barrowtakers:shop_hessel');
  await c.wait(800);
  await c.shot('hessel-strong-tonic', { clip: 'page' });
});
