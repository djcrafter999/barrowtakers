import { capture } from '@flagstone-engine/cli';

/** M6 (#83): a Claimant chases its carrier across Market Cross: smoke trail, the arrival stinger and the screen-edge pulse. */
export const m6Chase = capture(async (c) => {
  await c.admin('teleport capture 34 30 0 barrowtakers:marrowby');
  await c.admin('inventory:give capture barrowtakers:gull_brooch 1');
  await c.admin('inventory:give capture barrowtakers:drowned_cup 1');
  await c.wait(1500);
  c.record({ fps: 8 });
  await c.admin('curses:claim capture');
  await c.wait(1500);
  await c.player.walkTo(29, 30).catch(() => undefined);
  await c.shot('m6-chase', { clip: 'page' });
  await c.player.walkTo(29, 25).catch(() => undefined);
  await c.wait(800);
  c.expect((await c.player.attribute('names'))?.includes('The Claimant') === true, 'the Claimant is in view');
  await c.stop('m6-chase');
});
