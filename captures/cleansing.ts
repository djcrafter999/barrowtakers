import { capture } from '@flagstone-engine/cli';

/** Mother Hessel's cleansing panel (R27): talk to her, ask to put something down, see the fees. */
export const cleansing = capture(async (c) => {
  for (const item of ['drowned_cup', 'gull_brooch', 'hrothmund_helm']) await c.admin(`inventory:give capture barrowtakers:${item} 1`);
  await c.admin('teleport capture 15 43 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'Hessel did not talk' });
  await c.wait(400);
  await c.shot('hessel-talk', { clip: 'page' });
  // "I have something to put down" opens the panel; a script cannot click a dialogue answer, so open it as admin.
  await c.player.press('Escape');
  await c.admin('curses:cleansing capture');
  await c.waitFor(async () => (await c.player.panel('curses:cleansing')) !== null, { message: 'the cleansing panel did not open' });
  await c.wait(400);
  await c.shot('cleansing-panel', { clip: 'page' });
});
