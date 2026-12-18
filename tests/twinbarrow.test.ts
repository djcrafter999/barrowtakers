import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { ENTRY, MIRROR_X, MOUTH_TILE } from '../map-scripts/twinbarrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario("a tier-3 taker walks up to Twinbarrow's door, arrives at its entry, and walks out by its mouth; a tier-2 one is refused", async (t) => {
  const world = await t.startGame(game);
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  const flags = world.server.modules.use('flags');
  flags.set(ann.self().id as EntityId, 'charter_tier', 3);
  flags.set(bob.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.twinbarrow;
  for (const b of [ann, bob]) {
    world.command(`teleport ${b.self().name} ${mouth.x} ${mouth.y + 2} 0 barrowtakers:downs`);
    await b.waitFor(() => b.mapId() === R('downs'), { what: 'the Downs' });
  }
  await world.advance({ ticks: 2 });

  await bob.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await bob.waitFor(() => bob.heard().some((l) => l.text.includes('Your charter does not run that far')), { what: 'the refusal', timeoutTicks: 60 });
  expect(bob.mapId()).toBe(R('downs'));
  await bob.intent('core:moveTo', { x: mouth.x + 2, y: mouth.y + 3, floor: 0 });
  await world.advance({ ticks: 20 });

  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('twinbarrow'), { what: 'Twinbarrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y + 2 });
});

scenario("Twinbarrow's two wings are mirrors: on both floors a tile at x is open exactly when the tile at 64 - x is", async (t) => {
  const world = await t.startGame(game);
  for (const floor of [0, -1]) {
    const rows = world
      .ascii(floor, R('twinbarrow'))
      .split('\n')
      .filter((r) => r.length === 64);
    expect(rows).toHaveLength(48);
    rows.forEach((row, y) => {
      for (let x = 1; x < 64; x++) {
        const twin = 2 * MIRROR_X - x;
        if ((row[x] === '#') !== (row[twin] === '#')) throw new Error(`floor ${floor}: (${x},${y}) and (${twin},${y}) differ`);
      }
    });
  }
});
