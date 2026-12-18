import { capture } from '@flagstone-engine/cli';

/** A level-10 Sling (a bot) on Market Cross: Sling Stone, Tripline on three crabs, then Volley. */
export const sling = capture(async (c) => {
  const bob = await c.bot('bob');
  await c.admin('callings:choose bob sling');
  await c.admin('stats:xp bob 14000');
  await c.admin('teleport bob 22 30 0 barrowtakers:marrowby');
  await c.admin('teleport capture 24 27 0 barrowtakers:marrowby');
  await c.wait(1500);
  for (const [x, y] of [[28, 29], [29, 30], [30, 31], [33, 30]]) await c.admin(`npc:spawn barrowtakers:shore_crab ${x} ${y} 0 barrowtakers:marrowby`);
  await c.wait(300);
  c.record();
  const wights = bob.entities().filter((e) => e.name === 'Shore Crab');
  c.expect(wights.length === 4, 'four crabs');
  await bob.intent('skills:use', { skill: 'barrowtakers:tripline', x: 29, y: 30 });
  await c.wait(1200);
  await bob.intent('skills:use', { skill: 'barrowtakers:volley', x: 29, y: 30 });
  await c.wait(1500);
  await c.shot('sling-volley', { clip: 'page' });
  await c.wait(800);
  await c.stop('sling');
});
