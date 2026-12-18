import { capture } from '@flagstone-engine/cli';

/** Cray's smithy with the tier 3 iron (M5) at the bottom of his stock. */
export const tier3gear = capture(async (c) => {
  await c.admin('teleport capture 55 8 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.admin('shops:open capture barrowtakers:shop_cray');
  await c.wait(800);
  await c.shot('cray-tier3', { clip: 'page' });
});
