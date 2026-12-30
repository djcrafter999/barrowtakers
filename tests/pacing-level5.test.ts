import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { line, play, PLAYER_PACE } from './pacing.ts';
import { median } from './ward-wake.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

// Issues #85 and #87: the first pacing target. A single run lands a whole 25-minute cycle early or late on one quest
// hand-in or one death, so the target is held by the median of two runs of each calling.
scenario(
  'pacing: solo takers following the main quests reach level 5 in 80-110 minutes on median',
  async (t) => {
    const reached: number[] = [];
    for (const calling of ['spade', 'bell', 'sling'] as const)
      for (const seed of [1, 2]) {
        const p = await play(t, game, seed, calling, { to: 5, ...PLAYER_PACE });
        console.log(line(calling, p));
        reached.push(p.at[5] ?? Number.POSITIVE_INFINITY);
      }
    expect(median(reached)).toBeGreaterThanOrEqual(80);
    expect(median(reached)).toBeLessThanOrEqual(110);
  },
  900_000,
);
