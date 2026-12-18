import { capture } from '@flagstone-engine/cli';

/** Brother Amis's yard, the Takers' Stone at the fork, and adders on their chalk. */
export const downs = capture(async (c) => {
  await c.wait(1500);
  await c.shot('amis-yard', { clip: 'page' });
  await c.admin('teleport capture 24 49 0 barrowtakers:downs');
  await c.wait(1500);
  await c.player.press('KeyE');
  await c.wait(800);
  await c.shot('takers-stone', { clip: 'page' });
  await c.player.press('Escape');
  await c.admin('teleport capture 58 45 0 barrowtakers:downs');
  await c.wait(1200);
  c.record();
  await c.player.walkTo(58, 42).catch(() => undefined);
  await c.wait(4000);
  await c.shot('adders', { clip: 'page' });
  await c.stop('adders');
});
