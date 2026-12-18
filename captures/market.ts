import { capture } from '@flagstone-engine/cli';

/** A new market day is announced to everyone, and /curses:commissions prints it (R26). */
export const market = capture(async (c) => {
  await c.admin('teleport capture 45 19 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.admin('curses:market roll');
  await c.wait(800);
  await c.player.say('/curses:commissions');
  await c.wait(1200);
  await c.shot('market-day', { clip: 'page' });
});
