import { capture } from '@flagstone-engine/cli';

/** M6 particles (#78): curse auras on a party of carriers in Brinebarrow, then Wrath with grave dust and earthfall. */
export const m6Particles = capture(async (c) => {
  await c.admin('flags:set capture charter_tier 1');
  for (const r of ['brine_torc', 'whalebone_comb', 'whalebone_comb', 'sea_glass_eye', 'reed_circlet']) await c.admin(`inventory:give capture barrowtakers:${r} 1`);
  await c.admin('teleport capture 24 22 0 barrowtakers:brinebarrow');
  await c.wait(2000);
  await c.shot('m6-aura', { clip: 'page' });
  await c.admin('barrows:wake capture 97');
  await c.wait(600);
  c.record({ fps: 8 });
  await c.admin('barrows:wake capture 100');
  await c.wait(3000);
  await c.stop('m6-wrath-dust');
});
