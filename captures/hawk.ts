import { capture } from '@flagstone-engine/cli';

/** A taker on the Market Cross hawks a relic to every taker in the world (R43). */
export const hawk = capture(async (c) => {
  await c.admin('teleport capture 31 27 0 barrowtakers:marrowby');
  await c.admin('inventory:give capture barrowtakers:hrothmund_helm 1');
  await c.admin('inventory:give capture barrowtakers:gull_brooch 1');
  const bob = await c.bot('bob');
  await c.admin('teleport bob 29 25 0 barrowtakers:marrowby');
  await c.admin('inventory:give bob barrowtakers:drowned_cup 1');
  await c.wait(1500);
  await bob.command('curses:hawk 1 30');
  await c.wait(400);
  await c.player.say('/curses:hawk 1 320');
  await c.wait(400);
  await c.player.say('/curses:hawk 2 25');
  await c.wait(1200);
  await c.shot('hawk', { clip: 'page' });
});
