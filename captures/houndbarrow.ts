import { capture } from '@flagstone-engine/cli';

/** Houndbarrow: hounds asleep in the pens along the Long Run, then Cyneward rising on the Kennel Throne at Wrath (R35). */
export const houndbarrow = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 2');
  await c.admin('stats:xp capture 100000');
  await c.admin('teleport capture 13 26 0 barrowtakers:houndbarrow');
  await c.wait(2500);
  await c.shot('houndbarrow-run', { clip: 'page' });
  await c.admin('teleport capture 28 44 -1 barrowtakers:houndbarrow');
  await c.wait(1500);
  c.record();
  await c.admin('barrows:wake capture 100');
  await c.wait(4500);
  await c.shot('cyneward', { clip: 'page' });
  await c.stop('cyneward');
});
