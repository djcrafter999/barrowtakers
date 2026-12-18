import { capture } from '@flagstone-engine/cli';

/** The Reed Queen's Bower: stepping through its door counts for q_reed_queen and says "You stand before a king." */
export const act1 = capture(async (c) => {
  await c.admin('teleport capture 24 27 -1 barrowtakers:reedbarrow');
  await c.wait(1500);
  await c.player.walkTo(24, 32).catch(() => undefined);
  await c.wait(1500);
  await c.shot('bower-door', { clip: 'page' });
});
