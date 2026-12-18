import { capture } from '@flagstone-engine/cli';

/** The south marsh of the Downs: a pair of marsh-hounds notice a taker and run at her (R41). */
export const marsh = capture(async (c) => {
  await c.admin('stats:xp capture 100000');
  await c.admin('teleport capture 70 66 0 barrowtakers:downs');
  await c.wait(2000);
  c.record();
  await c.player.walkTo(70, 71);
  await c.wait(3500);
  await c.shot('marsh-hounds', { clip: 'page' });
  await c.stop('marsh-hounds');
});
