import { fileURLToPath } from 'node:url';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));

scenario(
  'a taker walks from the Lychgate through the east gate and along the chalk road to the Brinebarrow mouth',
  async (t) => {
    const world = await t.startGame(game);
    const ann = await world.bot('ann');
    expect(ann.mapId()).toBe('barrowtakers:marrowby');
    expect({ x: ann.self().x, y: ann.self().y }).toEqual({ x: 7, y: 27 });
    await ann.intent('core:moveTo', { x: 63, y: 27, floor: 0 });
    await ann.waitFor(() => ann.mapId() === 'barrowtakers:downs', { what: 'the Downs', timeoutTicks: 2000 });
    expect(await ann.moveTo(40, 31)).toEqual({ ok: true });
    const mouth = world.instance('barrowtakers:downs');
    expect(mouth).toBeDefined();
    // The mouth is the walkable tile north of the road's end.
    expect(world.ascii(0, 'barrowtakers:downs').split('\n')[30]?.[40]).not.toBe('#');
  },
  60_000,
);
