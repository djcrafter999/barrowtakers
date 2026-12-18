import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/flags/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { MOUTHS } from '../map-scripts/downs.ts';
import { COFFIN_TILES, ENTRY, LID_DOOR, MOUTH_TILE, STAIRS_0, STAIRS_1 } from '../map-scripts/long_barrow.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario("a tier-3 taker walks up to the Long Barrow's door, arrives at its entry, and walks out by its mouth; a tier-2 one is refused", async (t) => {
  const world = await t.startGame(game);
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  const flags = world.server.modules.use('flags');
  flags.set(ann.self().id as EntityId, 'charter_tier', 3);
  flags.set(bob.self().id as EntityId, 'charter_tier', 2);
  const mouth = MOUTHS.long_barrow; // the road meets it from the north
  for (const b of [ann, bob]) {
    world.command(`teleport ${b.self().name} ${mouth.x} ${mouth.y - 2} 0 barrowtakers:downs`);
    await b.waitFor(() => b.mapId() === R('downs'), { what: 'the Downs' });
  }
  await world.advance({ ticks: 2 });

  await bob.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await bob.waitFor(() => bob.heard().some((l) => l.text.includes('Your charter does not run that far')), { what: 'the refusal', timeoutTicks: 60 });
  expect(bob.mapId()).toBe(R('downs'));
  await bob.intent('core:moveTo', { x: mouth.x + 3, y: mouth.y - 3, floor: 0 });
  await world.advance({ ticks: 20 });

  await ann.intent('core:moveTo', { x: mouth.x, y: mouth.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('long_barrow'), { what: 'the Long Barrow', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: ENTRY.x, y: ENTRY.y });
  await ann.intent('core:moveTo', { x: MOUTH_TILE.x, y: MOUTH_TILE.y, floor: 0 });
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'out by the mouth', timeoutTicks: 60 });
  expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: mouth.x, y: mouth.y - 2 });
});

scenario('the way to the Lid runs the whole mound three times: entry to the south stairs, the court road north, down to the Lid chamber', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.server.modules.use('flags').set(ann.self().id as EntityId, 'charter_tier', 3);
  world.command(`teleport ann ${ENTRY.x} ${ENTRY.y} 0 barrowtakers:long_barrow`);
  await ann.waitFor(() => ann.mapId() === R('long_barrow'), { what: 'the Long Barrow' });
  await world.advance({ ticks: 2 });
  world.command('stats:set ann health 100000'); // nothing here yet, but the walk is long
  const walk = async (x: number, y: number, floor: number, then: number) => {
    await ann.intent('core:moveTo', { x, y, floor });
    await ann.waitFor(() => ann.self().floor === then, { what: `floor ${then}`, timeoutTicks: 2000 });
    await world.advance({ ticks: 2 });
  };
  await walk(STAIRS_0.x, STAIRS_0.y, 0, -1);
  await walk(STAIRS_1.x, STAIRS_1.y, -1, -2);
  await ann.intent('core:moveTo', { x: LID_DOOR.x, y: LID_DOOR.y + 4, floor: -2 });
  await ann.waitFor(() => ann.self().y === LID_DOOR.y + 4, { what: 'the Lid chamber', timeoutTicks: 400 });
  // The coffin itself cannot be walked onto.
  const rows = world.ascii(-2, R('long_barrow')).split('\n');
  for (let y = COFFIN_TILES.y; y < COFFIN_TILES.y + COFFIN_TILES.h; y++)
    for (let x = COFFIN_TILES.x; x < COFFIN_TILES.x + COFFIN_TILES.w; x++) expect(rows[y]?.[x]).toBe('#');
});
