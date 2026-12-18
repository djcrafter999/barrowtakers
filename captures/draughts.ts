import { capture } from '@flagstone-engine/cli';

/** Hessel's shop with the Focus Draught beside her tonic. */
export const draughts = capture(async (c) => {
  await c.admin('teleport capture 15 43 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.admin('shops:open capture barrowtakers:shop_hessel');
  await c.wait(800);
  await c.shot('hessel-shop', { clip: 'page' });
});
