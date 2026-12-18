import { capture } from '@flagstone-engine/cli';

/** Bob offers two Gnawing relics in the trade window (R42). The swap itself is checked in tests/trade.test.ts. */
export const trade = capture(async (c) => {
  await c.admin('teleport capture 30 30 0 barrowtakers:marrowby');
  const bob = await c.bot('bob');
  await c.admin('teleport bob 31 30 0 barrowtakers:marrowby');
  await c.admin('inventory:give bob barrowtakers:whalebone_comb 1');
  await c.admin('inventory:give bob barrowtakers:otter_pin 1');
  await c.wait(1500);
  const me = bob.entities().find((e) => e.name === 'capture');
  c.expect(me !== undefined, 'bob sees the player');
  if (me === undefined) return;
  await bob.intent('trade:request', { entity: me.id });
  await c.wait(600);
  // Pressing T by someone who asked to trade accepts (trade README).
  await c.player.press('KeyT');
  await c.waitFor(async () => (await c.player.panel('trade:window')) !== null, { message: 'the trade window did not open' });
  await bob.intent('trade:offer', { items: [{ slot: 0, count: 1 }, { slot: 1, count: 1 }], currency: 0 });
  await c.wait(800);
  await c.shot('trade-window', { clip: 'page' });
});
