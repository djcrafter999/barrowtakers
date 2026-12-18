import { capture } from '@flagstone-engine/cli';

/** A carrier's Ward breaks on Market Cross: the Claimant comes for them, and a passing taker (bob) helps kill it (R19, R21). */
export const claimant = capture(async (c) => {
  await c.admin('teleport capture 28 30 0 barrowtakers:marrowby');
  const bob = await c.bot('bob');
  await c.admin('teleport bob 33 27 0 barrowtakers:marrowby');
  await c.admin('inventory:give capture barrowtakers:gull_brooch 1');
  await c.admin('inventory:give capture barrowtakers:drowned_cup 1');
  await c.wait(1500);
  c.record();
  await c.admin('curses:claim capture');
  await c.wait(1200);
  await c.shot('claimant-comes', { clip: 'page' });
  await c.player.walkTo(25, 30).catch(() => undefined);
  await c.wait(1500);
  const shade = bob.entities().find((e) => e.name === 'The Claimant');
  c.expect(shade !== undefined, 'the Claimant is here');
  if (shade !== undefined) {
    await bob.moveTo(shade.x, shade.y + 1);
    await bob.intent('combat:target', { entity: shade.id });
  }
  await c.wait(4000);
  await c.shot('claimant-fight', { clip: 'page' });
  await c.stop('claimant');
});
