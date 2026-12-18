import { capture } from '@flagstone-engine/cli';

/** A new market day on the Market Cross, and four takers hawk their relics to the world (R26, R43). */
export const marketcross = capture(async (c) => {
  await c.admin('teleport capture 31 28 0 barrowtakers:marrowby');
  const names = ['wynn', 'oswin', 'brede', 'tamsin'];
  const bots = [];
  for (const [i, n] of names.entries()) {
    const bot = await c.bot(n);
    bots.push(bot);
    await c.admin(`teleport ${n} ${28 + 2 * i} 26 0 barrowtakers:marrowby`);
  }
  await c.admin('inventory:give wynn barrowtakers:sea_glass_eye 1');
  await c.admin('inventory:give oswin barrowtakers:drowned_cup 1');
  await c.admin('inventory:give brede barrowtakers:hrothmund_helm 1');
  await c.admin('inventory:give tamsin barrowtakers:gull_brooch 1');
  await c.wait(1500);
  c.record({ fps: 8 });
  await c.admin('curses:market roll');
  await c.wait(1200);
  for (const [i, bot] of bots.entries()) {
    await bot.command(`curses:hawk 1 ${[45, 30, 260, 25][i]}`);
    await c.wait(900);
  }
  await c.shot('marketcross-hawks', { clip: 'page' });
  await c.wait(1500);
  await c.stop('marketcross');
});
