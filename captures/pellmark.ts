import { capture } from '@flagstone-engine/cli';

/** Pell's mark in Reedbarrow's flooded west gallery (q_pells_last_run). */
export const pellmark = capture(async (c) => {
  await c.admin('teleport capture 5 15 -1 barrowtakers:reedbarrow');
  await c.wait(1800);
  await c.shot('pell-mark', { clip: 'page' });
});
