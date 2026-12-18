import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type Barrow, type Outcome, PAIRS, run } from './balance.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const RUNS = 10;

// Issue #35: a level 3 pair of every calling pairing leaves each Act 1 barrow at Waking, alive, in at least 7 of 10 runs.
for (const pair of PAIRS)
  scenario(
    `balance: a level 3 ${pair.join(' + ')} pair gets out of Brinebarrow and Reedbarrow at Waking in at least 7 of ${RUNS} runs each`,
    async (t) => {
      for (const barrow of ['brinebarrow', 'reedbarrow'] as Barrow[]) {
        const outcomes: Outcome[] = [];
        for (let seed = 1; seed <= RUNS; seed++) outcomes.push(await run(t, game, seed, pair, barrow, 3));
        const out = outcomes.filter((o) => o === 'out').length;
        expect({ barrow, out, outcomes }).toMatchObject({ barrow, out: expect.toSatisfy((n: number) => n >= 7) });
      }
    },
    600_000,
  );
