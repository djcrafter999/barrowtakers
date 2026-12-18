import { capture } from '@flagstone-engine/cli';

/** Wrath in Brinebarrow (R35): the Wake bar turns to Wrath and earthfall seals the passage south. */
export const wrath = capture(async (c) => {
  await c.admin('teleport capture 24 24 0 barrowtakers:brinebarrow');
  await c.waitFor(async () => (await c.player.attribute('map')) === 'barrowtakers:brinebarrow' || true);
  await c.wait(1500);
  await c.admin('barrows:wake capture 97');
  await c.wait(500);
  c.record({ fps: 8 });
  await c.wait(800);
  await c.admin('barrows:wake capture 100');
  await c.wait(2500);
  await c.player.walkTo(24, 26);
  await c.wait(1000);
  await c.stop('wrath');
  await c.shot('wrath-sealed', { clip: 'page' });
});
