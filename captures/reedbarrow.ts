import { capture } from '@flagstone-engine/cli';

/** Reedbarrow: drowners in the reed-pool on floor 0, then Aelfrun rising in the Reed Bower at Wrath (R35). */
export const reedbarrow = capture(async (c) => {
  await c.admin('teleport capture 24 34 0 barrowtakers:reedbarrow');
  await c.wait(2500);
  await c.shot('reedbarrow-hall', { clip: 'page' });
  await c.admin('teleport capture 24 43 -1 barrowtakers:reedbarrow');
  await c.wait(1500);
  c.record();
  await c.admin('barrows:wake capture 100');
  await c.wait(5500);
  await c.shot('aelfrun', { clip: 'page' });
  await c.stop('aelfrun');
});
