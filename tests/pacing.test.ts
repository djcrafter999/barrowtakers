import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { line, play, PLAYER_PACE } from './pacing.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

// Issue #85: the pacing targets of docs/design.md (Progression). Bots at a person's
// pace, not people: see tests/pacing.ts. Level 5 is in pacing-level5.test.ts, so both files run at once.
scenario(
  'pacing: a solo spade following the main quests reaches level 10 in 4-6 hours',
  async (t) => {
    const p = await play(t, game, 1, 'spade', { to: 10, ...PLAYER_PACE });
    console.log(line('spade', p));
    expect(p.at[10]).toBeGreaterThanOrEqual(240);
    expect(p.at[10]).toBeLessThanOrEqual(360);
  },
  600_000,
);
