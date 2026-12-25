import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { line, play, PLAYER_PACE } from './pacing.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

// Issue #85: the first pacing target for the callings pacing.test.ts does not play to level 10.
for (const calling of ['bell', 'sling'] as const)
  scenario(
    `pacing: a solo ${calling} following the main quests reaches level 5 in 80-110 minutes`,
    async (t) => {
      const p = await play(t, game, 1, calling, { to: 5, ...PLAYER_PACE });
      console.log(line(calling, p));
      expect(p.at[5]).toBeGreaterThanOrEqual(80);
      expect(p.at[5]).toBeLessThanOrEqual(110);
    },
    600_000,
  );
