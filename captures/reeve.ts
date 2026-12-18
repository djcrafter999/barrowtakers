import { capture } from '@flagstone-engine/cli';

/** Reeve Hasket in his Hall offering the charter (q_charter). */
export const reeve = capture(async (c) => {
  await c.admin('teleport capture 47 41 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'the Reeve did not talk' });
  await c.wait(400);
  await c.shot('reeve-talk', { clip: 'page' });
});
