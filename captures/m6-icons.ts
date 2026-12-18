import { capture } from '@flagstone-engine/cli';

/** M6 icons (#77): one relic of each curse family in the bag, so the six curse status icons show together. */
export const m6Icons = capture(async (c) => {
  await c.admin('teleport capture 24 30 0 barrowtakers:marrowby');
  await c.wait(800);
  for (const item of ['gull_brooch', 'brine_torc', 'whalebone_comb', 'drowned_cup', 'sea_glass_eye', 'reed_circlet', 'brine_torc_clean']) {
    await c.admin(`inventory:give capture barrowtakers:${item} 1`);
  }
  await c.wait(3000);
  await c.player.press('i');
  await c.wait(800);
  await c.shot('m6-curse-icons', { clip: 'page' });
});
