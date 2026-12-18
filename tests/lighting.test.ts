import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LightSource } from '@flagstone-engine/lighting/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { LANTERN } from '../modules/barrows/shared.ts';
import { enterBrinebarrow } from './helpers.ts';

const game = fileURLToPath(new URL('..', import.meta.url));
const R = (n: string) => `barrowtakers:${n}`;
const BARROWS = ['brinebarrow', 'reedbarrow', 'houndbarrow', 'ashbarrow', 'twinbarrow', 'long_barrow'];
const props = (map: string) => JSON.parse(readFileSync(new URL(`../content/maps/${map}/map.json`, import.meta.url), 'utf8')).properties;

scenario('every barrow is dark and a taker carries a lantern inside it, which goes out when they leave; town and Downs stay bright (#82)', async (t) => {
  for (const b of BARROWS) expect(props(b).lighting?.ambient, b).toMatch(/^#[0-9a-f]{6}$/);
  for (const m of ['marrowby', 'downs']) expect(props(m).lighting, m).toBeUndefined();

  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  const light = () => {
    const id = ann.self().id as EntityId;
    const l = (world.server.world.instanceOf(id) as MapInstance).entities.get(id, LightSource);
    return l === undefined || l.radius <= 0 ? undefined : l; // setLight(null) leaves an unlit light
  };
  await world.advance({ ticks: 2 });
  expect(light()).toBeUndefined();
  await enterBrinebarrow(world, ann);
  await world.advance({ ticks: 2 });
  expect(light()).toMatchObject(LANTERN);
  world.command('teleport ann 40 32 0 barrowtakers:downs');
  await ann.waitFor(() => ann.mapId() === R('downs'), { what: 'the Downs' });
  await world.advance({ ticks: 2 });
  expect(light()).toBeUndefined();
});
