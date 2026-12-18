import { capture } from '@flagstone-engine/cli';

/** Nan Gessop's stall on the Cross and her shop. */
export const gessop = capture(async (c) => {
  await c.admin('teleport capture 37 24 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'Gessop did not talk' });
  await c.wait(400);
  await c.shot('gessop-talk', { clip: 'page' });
  await c.player.press('Escape');
  await c.admin('shops:open capture barrowtakers:shop_gessop');
  await c.wait(800);
  await c.shot('gessop-shop', { clip: 'page' });
});
