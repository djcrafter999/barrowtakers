import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { lastLaying, type LayingOutcome, layingRun } from './laying-balance.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const RUNS = Number(process.env['LAYING_RUNS'] ?? 10);

// Issue #71: five level-14 takers in tier 3 gear lay Saelred in at least 6 of 10 runs.
scenario(
  `balance: five level 14 takers in tier 3 gear lay Saelred at the Lid in at least 6 of ${RUNS} runs`,
  async (t) => {
    const outcomes: LayingOutcome[] = [];
    const notes: string[] = [];
    for (let seed = 1; seed <= RUNS; seed++) {
      outcomes.push(await layingRun(t, game, seed));
      notes.push(`seed ${seed}: ${outcomes.at(-1)} ${JSON.stringify(lastLaying)}`);
    }
    console.log(`laying balance:\n${notes.join('\n')}`);
    const laid = outcomes.filter((o) => o === 'laid').length;
    expect({ laid, outcomes }).toMatchObject({ laid: expect.toSatisfy((n: number) => n >= 6) });
  },
  900_000,
);
