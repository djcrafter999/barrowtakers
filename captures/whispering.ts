import { capture } from '@flagstone-engine/cli';

/** Two Reed Circlets carried into Brinebarrow: the curse's line (R44) and the Wake climbing faster (R12). */
export const whispering = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 1');
  await c.admin('teleport capture 40 31 0 barrowtakers:downs');
  await c.wait(800);
  await c.admin('inventory:give capture barrowtakers:reed_circlet 2');
  await c.wait(600);
  await c.player.walkTo(40, 30).catch(() => undefined);
  await c.wait(2500);
  await c.admin('barrows:wake capture 20');
  await c.wait(31000);
  await c.player.press('i');
  await c.wait(600);
  await c.shot('whispering', { clip: 'page' });
});
