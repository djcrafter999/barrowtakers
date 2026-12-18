import { capture } from '@flagstone-engine/cli';

/** Wenna appears at her shrine in Ashbarrow when a taker first reaches it, and talks (#54). */
export const wenna = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 2');
  await c.admin('stats:xp capture 100000');
  await c.admin('teleport capture 10 21 -1 barrowtakers:ashbarrow');
  await c.wait(1500);
  c.record();
  await c.player.walkTo(6, 20);
  await c.wait(1200);
  await c.shot('wenna-appears', { clip: 'page' });
  await c.player.walkTo(6, 18);
  await c.wait(600);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'Wenna did not talk' });
  await c.wait(800);
  await c.shot('wenna-talk', { clip: 'page' });
  await c.stop('wenna');
});
