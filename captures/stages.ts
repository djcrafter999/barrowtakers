import { capture } from '@flagstone-engine/cli';

/** The Wake bar at each stage of Brinebarrow (R31-R35), and the Ward bar with a haul and when thin (R16-R18). */
export const stages = capture(async (c) => {
  await c.admin('teleport capture 24 30 0 barrowtakers:brinebarrow');
  await c.wait(1500);
  for (const [name, wake] of [['sleeping', 0], ['stirring', 25], ['waking', 50], ['risen', 75], ['wrath', 100]] as const) {
    await c.admin(`barrows:wake capture ${wake}`);
    await c.wait(1200);
    await c.shot(`wake-${name}`, { clip: 'page' });
  }
  // The Ward bar in town, away from the risen.
  await c.admin('teleport capture 20 27 0 barrowtakers:marrowby');
  await c.wait(1500);
  for (const item of ['gull_brooch', 'drowned_cup', 'sea_glass_eye']) await c.admin(`inventory:give capture barrowtakers:${item} 1`);
  await c.wait(1500);
  await c.shot('ward-haul', { clip: 'page' });
  await c.admin('stats:set capture ward 24');
  await c.wait(1500);
  await c.shot('ward-thin', { clip: 'page' });
});
