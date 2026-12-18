import { capture } from '@flagstone-engine/cli';

/** A new taker wakes at the Lychgate and Brother Amis speaks first; Old Pell on the Cross explains the Wake bar. */
export const townsfolk = capture(async (c) => {
  await c.wait(1200);
  const scout = await c.bot('scout');
  await c.admin('teleport scout 3 32');
  await c.wait(400);
  const amis = scout.entities().find((e) => e.name === 'Brother Amis');
  if (amis !== undefined) await c.admin(`teleport capture ${amis.x} ${amis.y + 1}`);
  await c.wait(600);
  await c.player.press('KeyE');
  await c.wait(800);
  await c.shot('amis-talk', { clip: 'page' });
  await c.player.press('Escape');
  await c.admin('teleport scout 26 34');
  await c.wait(400);
  const pell = scout.entities().find((e) => e.name === 'Old Pell');
  if (pell !== undefined) await c.admin(`teleport capture ${pell.x} ${pell.y + 1}`);
  await c.wait(800);
  await c.player.press('KeyE');
  await c.wait(800);
  await c.shot('pell-talk', { clip: 'page' });
});
