import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;

scenario('/hawk posts the R43 line to everyone, refuses an empty slot and a tonic, and once a minute (R43)', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const ann = await world.bot('ann');
  const bob = await world.bot('bob');
  const a = ann.self().id as EntityId;
  inventory.give(a, R('gull_brooch'), 1); // slot 1
  inventory.give(a, R('tonic_small'), 1); // slot 2
  inventory.give(a, R('hrothmund_helm'), 1); // slot 3
  inventory.give(a, R('brine_torc_clean'), 1); // slot 4
  world.command('teleport ann 30 30'); // on the Market Cross
  world.command('teleport bob 5 40 0 barrowtakers:downs');
  await world.advance({ seconds: 1 });
  const hawks = () => bob.heard().filter((l) => l.text.startsWith('ann hawks '));

  expect((await ann.command('curses:hawk 5 10')).ok).toBe(false); // empty
  expect((await ann.command('curses:hawk 2 10')).ok).toBe(false); // a tonic is no relic
  expect((await ann.command('curses:hawk 1')).ok).toBe(false); // no price
  await world.advance({ ticks: 2 });
  expect(hawks()).toHaveLength(0);

  const first = await ann.command('/curses:hawk 1 20');
  expect(first.ok).toBe(true);
  await world.advance({ ticks: 2 });
  expect(hawks().map((l) => l.text)).toEqual(['ann hawks Gull Brooch (Leaden, weight 1, rank 0) for 20 groats at Market Cross.']);

  // Once a minute.
  await world.advance({ seconds: 30 });
  expect((await ann.command('curses:hawk 3 300')).ok).toBe(false);
  await world.advance({ seconds: 31 });
  expect((await ann.command('curses:hawk 3 300')).ok).toBe(true);
  await world.advance({ ticks: 2 });
  expect(hawks().at(-1)?.text).toBe("ann hawks Salt-King's Helm (Brine, weight 3, rank 18) for 300 groats at Market Cross.");

  // Away from the Cross, the map's name; a clean relic says so.
  world.command('teleport ann 50 40');
  await world.advance({ seconds: 61 });
  expect((await ann.command('curses:hawk 4 40')).ok).toBe(true);
  await world.advance({ ticks: 2 });
  expect(hawks().at(-1)?.text).toBe('ann hawks Tide-Torc (cleansed) (clean, once Brine) for 40 groats at Marrowby.');
});
