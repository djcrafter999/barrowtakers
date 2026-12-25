import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { line, play, PLAYER_PACE } from './pacing.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

// Issue #85: the pacing targets of docs/design.md (Progression). Bots at a person's
// pace, not people: see tests/pacing.ts. The other two callings, to level 5, are in pacing-level5.test.ts, so both files run at once.
scenario(
  'pacing: a solo spade following the main quests reaches level 5 in 80-110 minutes and level 10 in 4-6 hours',
  async (t) => {
    const p = await play(t, game, 1, 'spade', { to: 10, ...PLAYER_PACE });
    console.log(line('spade', p));
    expect(p.at[5]).toBeGreaterThanOrEqual(80);
    expect(p.at[5]).toBeLessThanOrEqual(110);
    expect(p.at[10]).toBeGreaterThanOrEqual(240);
    expect(p.at[10]).toBeLessThanOrEqual(360);
  },
  600_000,
);
