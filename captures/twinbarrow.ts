import { capture } from '@flagstone-engine/cli';

/** Twinbarrow: twin shades in pairs in the Parting, then Osred and Oswy rising at the Twin Thrones and swapping places at Wrath (R35). */
export const twinbarrow = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 3');
  await c.admin('stats:xp capture 1000000');
  await c.admin('teleport capture 32 29 0 barrowtakers:twinbarrow');
  await c.wait(2500);
  await c.shot('twinbarrow-parting', { clip: 'page' });
  await c.admin('teleport capture 32 11 -1 barrowtakers:twinbarrow');
  await c.wait(1500);
  c.record();
  await c.admin('barrows:wake capture 100');
  await c.wait(18000);
  await c.shot('twins', { clip: 'page' });
  await c.stop('twins');
});
