import { capture } from '@flagstone-engine/cli';

/** The Long Barrow: lid-crawlers on the processional way, then the Steward's Shade walking in the court at Risen. */
export const longBarrow = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 3');
  await c.admin('stats:xp capture 1000000');
  await c.admin('teleport capture 16 20 0 barrowtakers:long_barrow');
  await c.wait(2500);
  await c.shot('long-barrow-way', { clip: 'page' });
  await c.admin('teleport capture 16 71 -1 barrowtakers:long_barrow');
  await c.wait(1500);
  c.record();
  await c.admin('barrows:wake capture 75');
  await c.wait(6000);
  await c.shot('steward', { clip: 'page' });
  await c.stop('steward');
});
