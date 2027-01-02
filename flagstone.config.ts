import { audio } from '@flagstone-engine/audio';
import { kitRpg } from '@flagstone-engine/kit-rpg';
import { lighting } from '@flagstone-engine/lighting';
import { particles } from '@flagstone-engine/particles';
import { defineGame } from '@flagstone-engine/schema';
import { curses } from '#curses';
import { barrows } from '#barrows';
import { callings } from '#callings';
import { tips } from '#tips';

/**
 * XP from each level to the next, level 1 first (issue #85; docs/design.md, Stats). Against the engine's default
 * curve (100 x level^1.5) levels 2-4 cost a little more, 6-9 much less, because Act 2's quests run out before
 * level 10, and 10-14 the same in total, rising more steeply towards the end.
 */
const XP_TO_NEXT = [100, 300, 600, 1000, 1150, 1250, 1350, 1500, 1650, 2100, 2900, 4000, 5300, 6600];

// Module config as docs/engine-notes.md (Modules) describes it. An override
// replaces a module's whole config, so each one here is complete.
export default defineGame({
  id: 'barrowtakers',
  name: 'Barrowtakers',
  version: '0.1.0',
  tileSize: 32,
  startMap: 'barrowtakers:marrowby',
  startPosition: { x: 7, y: 27 }, // the Lychgate (map-scripts/marrowby.ts)
  // Names and numbers a little larger; the taker's own, the target's and damage are drawn above a barrow's darkness.
  mapText: { names: 12, floating: 13, aboveDark: 'own' },
  player: { sprite: 'barrowtakers:character', speedMs: 200 },
  modules: [
    ...kitRpg({
      // R3 (the callings module adds the calling bonuses).
      stats: {
        attributes: ['might', 'nerve', 'wit'],
        startAttribute: 5,
        attributePerLevel: 1,
        resources: {
          health: { base: 60, perLevel: 10, from: { might: 4 }, regenPerSecond: 1, public: true, color: '#c0392b' },
          focus: { base: 40, perLevel: 3, from: { wit: 3 }, regenPerSecond: 3, color: '#336fb8' },
          // The curses module drains and restores Ward (R16, R17); no engine regen.
          ward: { base: 100, perLevel: 0, from: { nerve: 2 }, regenPerSecond: 0, color: '#d8d2b0' },
        },
        derived: {
          attack: { base: 4, perLevel: 1.5, from: { might: 1, wit: 0.5 } },
          defense: { base: 2, perLevel: 1, from: { nerve: 0.5 } },
        },
        maxLevel: 15,
        xpCurve: (level) => XP_TO_NEXT[level - 1] ?? 6600,
      },
      flags: {},
      inventory: {
        bagSlots: 20,
        equipSlots: ['head', 'chest', 'feet', 'main_hand', 'off_hand', 'neck'],
        ownershipMs: 30_000,
        decayMs: 600_000, // relics dropped on death lie 10 minutes (R38)
        pickupRange: 1,
        currency: { name: 'groats', sprite: 'barrowtakers:items' },
        groundSprite: 'barrowtakers:items',
      },
      // R4: back at the Lychgate after 5 s, health and focus full, Ward as it was.
      combat: {
        swingMs: 1500,
        range: 1,
        regenInCombat: false,
        respawn: { delayMs: 5000, map: 'barrowtakers:marrowby', x: 7, y: 27, floor: 0, restore: 1, resources: { ward: 'keep' } },
      },
      npc: {
        factions: {
          barrow: { hostileTo: ['players'] },
          wild: { hostileTo: ['players'] },
          town: { hostileTo: [] },
          objects: { hostileTo: [] },
        },
        thinkMs: 500,
        corpseMs: 3000,
      },
      chat: {},
      quests: {},
      shops: { range: 2, buyBackSlots: 6 },
      dialogue: {},
      skills: { startingSkills: [], hotbarSize: 9, globalCooldownMs: 500, powerStat: 'attack' },
      trade: {},
      parties: { maxSize: 5, shareRange: 12, xp: 'full', loot: 'roundRobin' },
      guilds: false,
      pvp: false,
      instances: { emptyLifetimeMs: 300_000, maxInstances: 30 },
      building: false,
    }),
    [particles, { maxParticles: 2000 }],
    [audio, { musicVolume: 0.4 }],
    // #82: town and Downs stay bright (no day cycle); each barrow sets a dark ambient.
    [lighting, { defaultMap: 'none' }],
    [curses, {}],
    [barrows, {}],
    [callings, {}],
    [tips, {}],
  ],
});
