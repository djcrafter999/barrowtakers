import { kitRpg } from '@flagstone-engine/kit-rpg';
import { defineGame } from '@flagstone-engine/schema';

export default defineGame({
  id: 'barrowtakers',
  name: 'Barrowtakers',
  version: '0.1.0',
  tileSize: 32,
  startMap: 'barrowtakers:town',
  startPosition: { x: 6, y: 9 },
  player: { sprite: 'barrowtakers:character', speedMs: 200 },
  modules: [
    // Every RPG module (`npx flagstone docs modules`); override a module's config by its ID, `false` drops one.
    ...kitRpg({
      inventory: { currency: { name: 'gold', sprite: 'barrowtakers:items' }, groundSprite: 'barrowtakers:items' },
      skills: { startingSkills: ['barrowtakers:firebolt'] },
    }),
  ],
});
