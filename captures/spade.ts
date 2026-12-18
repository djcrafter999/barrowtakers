import { capture } from '@flagstone-engine/cli';

/** A level-10 Spade: its four skills on the hotbar and in the skill book, and Shore Up on. */
export const spade = capture(async (c) => {
  await c.admin('callings:choose capture spade');
  await c.admin('stats:xp capture 14000');
  await c.admin('teleport capture 20 30 0 barrowtakers:marrowby');
  await c.wait(1200);
  await c.player.press('Digit2');
  await c.wait(300);
  await c.player.press('KeyK');
  await c.wait(600);
  await c.shot('spade-skills', { clip: 'page' });
});
