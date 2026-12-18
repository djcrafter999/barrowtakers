import { capture } from '@flagstone-engine/cli';

/** A new taker's first talk with Reeve Hasket: the calling choice (R1), and the kit it gives. */
export const callings = capture(async (c) => {
  await c.admin('teleport capture 47 41 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'the Reeve did not talk' });
  await c.wait(400);
  await c.shot('calling-choice', { clip: 'page' });
  await c.admin('callings:choose capture bell');
  await c.player.press('KeyE');
  await c.wait(400);
  await c.player.press('KeyC');
  await c.wait(600);
  await c.shot('calling-kit', { clip: 'page' });
});
