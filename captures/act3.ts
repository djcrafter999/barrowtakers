import { capture } from '@flagstone-engine/cli';

/** Act 3 (M5): Wenna by Saelred's coffin, the Reeve after the ending, and a titled taker's gold name tag. */
export const act3 = capture(async (c) => {
  await c.admin('callings:choose capture spade');
  await c.admin('flags:set capture charter_tier 3');
  await c.admin('stats:xp capture 100000');
  // Wenna at the Lid: to a taker the Saltwell did not send, she says nothing (#67).
  await c.admin('teleport capture 11 31 -2 barrowtakers:long_barrow');
  await c.wait(1500);
  await c.player.walkTo(11, 29);
  await c.wait(600);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'Wenna did not talk' });
  await c.wait(800);
  await c.shot('wenna-lid', { clip: 'page' });
  await c.player.press('Escape');
  // The Reeve, after the taker exposed him (#69).
  await c.admin('flags:set capture ending_exposed 1');
  await c.admin('teleport capture 47 41 0 barrowtakers:marrowby');
  await c.wait(1500);
  await c.player.press('KeyE');
  await c.waitFor(async () => (await c.player.panel('dialogue:window')) !== null, { message: 'the Reeve did not talk' });
  await c.wait(800);
  await c.shot('reeve-exposed', { clip: 'page' });
  await c.player.press('Escape');
  // Two takers by the Cross: Bob is a Layer of Kings, Cid is not.
  const bob = await c.bot('bob');
  const cid = await c.bot('cid');
  await c.wait(500);
  await c.admin('flags:set bob title_layer_of_kings 1');
  await c.admin('teleport cid 35 28 0 barrowtakers:marrowby');
  await c.admin('teleport bob 31 28 0 barrowtakers:marrowby');
  await c.admin('teleport capture 33 28 0 barrowtakers:marrowby');
  await c.wait(2500);
  await c.shot('title-tag', { clip: 'page' });
  void bob;
  void cid;
});
