import type { EffectFrame, EffectItem } from '@flagstone-engine/client';
import { FAMILIES, type Family } from './relics.ts';

/** Each family's frame in `bt-icons`: the picture its chip shows on your own screen (checked in tests/signs.test.ts). */
export const SIGN_FRAME: Record<Family, number> = {
  leaden: 1,
  brine: 2,
  gnawing: 3,
  feeble: 4,
  wightsworn: 5,
  whispering: 6,
};

const AURA = 'barrowtakers:fx_curse_';
const SIZE = 16; // CSS pixels: half a frame, as large as the picture on a chip
const GAP = 2;
const PER_ROW = 3; // a row is no wider than about two tiles, so neighbours stay apart
const LIFT = 1.3; // tiles from the middle of the taker's tile to the top of the name
const NAME = 4; // CSS pixels between a name and the lowest sign: names keep their size at every zoom

/** The families an entity's emitters show, in the usual order; `more` from 2 stacks. */
export function carried(emitters: readonly string[]): { family: Family; more: boolean }[] {
  return FAMILIES.filter((f) => emitters.includes(AURA + f)).map((family) => ({
    family,
    more: emitters.includes(`${AURA}${family}_more`),
  }));
}

/**
 * The signs over another taker's name (design.md, Curses): each carried
 * family's icon, with a pale bar under it from 2 stacks. They never move or
 * fade by themselves, and `screen` items are drawn above a barrow's darkness.
 */
export function curseSigns(
  emitters: readonly string[],
  at: { readonly x: number; readonly y: number },
  frame: Pick<EffectFrame, 'tileSize' | 'zoom' | 'originX' | 'originY'>,
  nameSize: number,
): EffectItem[] {
  const signs = carried(emitters);
  const step = SIZE + GAP;
  const middle = Math.round(((at.x + 0.5) * frame.tileSize - frame.originX) * frame.zoom);
  const bottom = Math.round(((at.y + 0.5 - LIFT) * frame.tileSize - frame.originY) * frame.zoom) - nameSize - NAME;
  const out: EffectItem[] = [];
  signs.forEach(({ family, more }, i) => {
    const row = Math.floor(i / PER_ROW);
    const inRow = Math.min(PER_ROW, signs.length - row * PER_ROW);
    const x = middle + ((i % PER_ROW) - (inRow - 1) / 2) * step;
    const y = bottom - SIZE / 2 - row * (step + 2);
    out.push({ kind: 'sprite', sprite: 'barrowtakers:bt-icons', frame: SIGN_FRAME[family], x, y, scale: SIZE / 32 / frame.zoom });
    if (more) out.push({ kind: 'rect', x: x - SIZE / 2, y: y + SIZE / 2, w: SIZE, h: 2, color: 0xf4f1e6 });
  });
  return out;
}
