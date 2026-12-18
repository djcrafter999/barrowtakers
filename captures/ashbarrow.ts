import { capture } from '@flagstone-engine/cli';

/** Ashbarrow: moths and husks in the ash of the Burned Hall, then Eadric rising at the Hearth Throne at Wrath (R35). */
export const ashbarrow = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 2');
  await c.admin('stats:xp capture 100000');
  await c.admin('teleport capture 28 26 0 barrowtakers:ashbarrow');
  await c.wait(2500);
  await c.shot('ashbarrow-hall', { clip: 'page' });
  await c.admin('teleport capture 28 44 -1 barrowtakers:ashbarrow');
  await c.wait(1500);
  c.record();
  await c.admin('barrows:wake capture 100');
  await c.wait(5000);
  await c.shot('eadric', { clip: 'page' });
  await c.stop('eadric');
});
