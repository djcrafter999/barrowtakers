import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { FAMILIES, relicCard } from '../modules/curses/relics.ts';

type ItemDef = { id: string; name: string; description?: string; tags?: string[]; value?: number };
const relics = JSON.parse(readFileSync(new URL('../content/items/relics.json', import.meta.url), 'utf8')) as ItemDef[];

test('every relic tooltip shows its family icon, one-line effect, weight, king, cleanse rank and value (#81, design.md UI)', () => {
  expect(relics.length).toBeGreaterThan(70);
  for (const r of relics) {
    const card = relicCard(r);
    expect(card, r.id).toBeDefined();
    if (card === undefined) continue;
    expect(card.king, r.id).toMatch(/^(the )?[A-Z]/);
    expect(card.value, r.id).toBeGreaterThan(0);
    expect(card.flavour.length, r.id).toBeGreaterThan(10);
    expect(card.flavour, r.id).not.toMatch(/From the barrow|Weight \d|Cleansed at/);
    if (card.clean) {
      expect(card.family, r.id).toBeUndefined();
      expect(card.effect, r.id).toMatch(/^It (whispered the name|held no name)/);
    } else {
      expect(FAMILIES, r.id).toContain(card.family);
      expect(card.effect.toLowerCase().startsWith(`${card.family}:`), `${r.id}: ${card.effect}`).toBe(true);
      expect(card.effect, r.id).not.toContain('.');
      expect(card.weight, r.id).toBeGreaterThanOrEqual(1);
    }
  }
  expect(relicCard(relics.find((r) => r.id === 'brine_torc'))).toEqual({
    name: 'Tide-Torc',
    family: 'brine',
    clean: false,
    flavour: 'A twisted torc of sea-green bronze, cold and wet to the touch however long it is kept dry.',
    effect: 'Brine: your health is lower',
    king: 'Hrothmund the Salt-King',
    weight: 1,
    rank: 0,
    value: 40,
  });
  expect(relicCard({ name: 'Groats', tags: ['currency'] })).toBeUndefined();
});
