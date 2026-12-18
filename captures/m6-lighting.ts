import { capture } from '@flagstone-engine/cli';

/** M6 lighting (#82): a carrier's lantern and curse auras in dark Brinebarrow, then the darker Long Barrow. */
export const m6Lighting = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 3');
  for (const r of ['brine_torc', 'whalebone_comb', 'sea_glass_eye', 'reed_circlet']) await c.admin(`inventory:give capture barrowtakers:${r} 1`);
  await c.admin('teleport capture 24 22 0 barrowtakers:brinebarrow');
  await c.wait(3000);
  await c.shot('m6-lighting-brine', { clip: 'page' });
  await c.admin('teleport capture 24 8 0 barrowtakers:long_barrow');
  await c.wait(3000);
  await c.shot('m6-lighting-long', { clip: 'page' });
});
