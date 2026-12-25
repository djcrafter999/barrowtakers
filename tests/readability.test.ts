import { expect, test } from 'vitest';
import { STAGES } from '../modules/barrows/shared.ts';
import { THEME_CSS } from '../modules/curses/theme.ts';

const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast: 4.5 is the least for text this size, 3 for the edge of a bar. */
const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const themed = (name: string): string => new RegExp(`--bt-${name}: (#[0-9a-f]{6});`).exec(THEME_CSS)?.[1] ?? 'missing';

test("every Wake stage's name and bar edge can be read, Wrath's black-red included (design.md, UI)", () => {
  // The bar's box is 80% black: over a white floor that is #333333, the bar's empty track.
  for (const s of STAGES) expect(contrast(s.text, '#333333'), s.name).toBeGreaterThanOrEqual(4.5);
});

test('window text reads on the lightest parchment (design.md, UI)', () => {
  for (const ink of ['ink', 'faded', 'salt', 'gold']) expect(contrast(themed(ink), themed('parchment-light')), ink).toBeGreaterThanOrEqual(4.5);
});
