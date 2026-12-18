import { capture } from '@flagstone-engine/cli';

/** M6 UI (#81): the themed bag full of relics. A capture cannot hover a slot, so tools/shoot-tooltips.cjs takes the tooltip shots. */
export const m6Ui = capture(async (c) => {
  await c.admin('teleport capture 15 43 0 barrowtakers:marrowby');
  await c.wait(800);
  for (const item of ['reed_circlet', 'crown_half_moon', 'hrothmund_helm', 'gull_brooch_clean', 'whalebone_comb', 'drowned_cup', 'brine_torc']) {
    await c.admin(`inventory:give capture barrowtakers:${item} 1`);
  }
  await c.wait(1500);
  await c.player.press('KeyI');
  await c.wait(800);
  await c.shot('m6-bag', { clip: 'page' });
});
