import { capture } from '@flagstone-engine/cli';

// One relic of each family; the second three carry two, for the bar under the sign.
const RELICS = { leaden: 'gull_brooch', brine: 'brine_torc', gnawing: 'whalebone_comb', feeble: 'drowned_cup', wightsworn: 'sea_glass_eye', whispering: 'reed_circlet' };

/** #237: other takers' curses on Market Cross: a sign for each family over the name, still while they walk. */
export const signs = capture(async (c) => {
  // The welcome card stays at the top, clear of the takers.
  const names = Object.keys(RELICS) as (keyof typeof RELICS)[];
  for (const n of names) await c.bot(n);
  for (const [i, n] of names.entries()) await c.admin(`inventory:give ${n} barrowtakers:${RELICS[n]} ${i < 3 ? 1 : 2}`);
  const all = await c.bot('all_six');
  for (const n of names) await c.admin(`inventory:give all_six barrowtakers:${RELICS[n]} 1`);
  for (const [i, n] of names.entries()) await c.admin(`teleport ${n} ${28 + (i % 3) * 4} ${25 + Math.floor(i / 3) * 3} 0 barrowtakers:marrowby`);
  await c.admin('teleport all_six 38 27 0 barrowtakers:marrowby');
  await c.admin('teleport capture 31 24 0 barrowtakers:marrowby');
  await c.wait(2500);
  c.record({ fps: 8 });
  await all.intent('core:moveTo', { x: 34, y: 26, floor: 0 });
  await c.wait(3000);
  await c.stop('curse-signs');
});
