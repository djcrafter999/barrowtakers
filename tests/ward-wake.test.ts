import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { median, type RunSeen, session, type SessionOptions } from './ward-wake.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

/** Every barrow, one to five takers. Alone or in twos, and in tier 1, they turn at Waking; three or more in the deeper barrows at Risen. */
const EVENINGS: Omit<SessionOptions, 'runs' | 'hold'>[] = [
  { barrow: 'brinebarrow', callings: ['spade'], until: 2, seed: 3 },
  { barrow: 'brinebarrow', callings: ['spade', 'bell'], until: 2, seed: 1 },
  { barrow: 'reedbarrow', callings: ['spade', 'bell', 'sling'], until: 2, seed: 2 },
  { barrow: 'houndbarrow', callings: ['spade', 'sling'], until: 2, seed: 3 },
  { barrow: 'houndbarrow', callings: ['spade', 'bell', 'sling'], until: 3, seed: 1 },
  { barrow: 'ashbarrow', callings: ['sling'], until: 2, seed: 4 },
  { barrow: 'ashbarrow', callings: ['spade', 'bell', 'sling', 'bell'], until: 3, seed: 2 },
  { barrow: 'twinbarrow', callings: ['spade', 'bell', 'sling', 'spade', 'bell'], until: 3, seed: 1 },
  { barrow: 'long_barrow', callings: ['spade', 'spade', 'bell', 'sling', 'sling'], until: 3, seed: 2 },
];

// Issue #87. Bots at an assumed pace, not people: see tests/ward-wake.ts and docs/design.md (Ward and Wake check).
scenario(
  'ward and wake: the median barrow run lasts 10-15 minutes and the median taker meets under 1 Claimant an hour (#87)',
  async (t) => {
    const runs: RunSeen[] = [];
    const claims: number[] = [];
    const report: string[] = [];
    for (const e of EVENINGS) {
      const s = await session(t, game, { ...e, runs: 1, hold: 600 });
      runs.push(...s.runs);
      claims.push(...s.takers.map((x) => x.claims / x.hours));
      for (const r of s.runs) report.push(`  ${e.barrow.padEnd(12)} ${e.callings.length} takers  ${r.minutes.toFixed(1).padStart(5)} min  Wake ${String(r.wake).padStart(3)}  ${r.relics} relics  left: ${r.why}, ${r.deaths} deaths, thinnest Ward ${r.ward}`);
    }
    const minutes = median(runs.map((r) => r.minutes));
    console.log(`ward and wake (#87): median run ${minutes.toFixed(1)} min, median Claims an hour ${median(claims)}, highest ${Math.max(...claims).toFixed(1)}\n${report.join('\n')}`);
    expect(minutes).toBeGreaterThanOrEqual(10);
    expect(minutes).toBeLessThanOrEqual(15);
    expect(median(claims)).toBeLessThan(1);
  },
  900_000,
);
