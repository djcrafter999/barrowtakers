/** What a relic's tags say (R5): family, weight, grasping. Shared by the server parts. */

export const FAMILIES = ['leaden', 'brine', 'gnawing', 'feeble', 'wightsworn', 'whispering'] as const;
export type Family = (typeof FAMILIES)[number];

export interface RelicInfo {
  readonly cursed: boolean;
  readonly clean: boolean;
  readonly family: Family | undefined;
  readonly weight: number;
  readonly grasping: boolean;
  /** R28: the name-rank needed to cleanse it (tag `rank<N>`; none: 0). */
  readonly rank: number;
  /** R29: the king's name it whispers when first cleansed (tag `whispers:<name>`); regalia and crown halves hold none. */
  readonly whispers: string | undefined;
}

export function relicInfo(tags: readonly string[] | undefined): RelicInfo | undefined {
  if (tags === undefined || !tags.includes('relic')) return undefined;
  const weightTag = tags.find((t) => /^weight[1-4]$/.test(t));
  return {
    cursed: tags.includes('cursed'),
    clean: tags.includes('clean'),
    family: FAMILIES.find((f) => tags.includes(f)),
    weight: weightTag === undefined ? 0 : Number(weightTag.slice(6)),
    grasping: tags.includes('grasping'),
    rank: Number(tags.find((t) => /^rank\d+$/.test(t))?.slice(4) ?? 0),
    whispers: tags.find((t) => t.startsWith('whispers:'))?.slice(9),
  };
}

/** The status id of a family's curse. */
export const curseStatus = (family: Family): string => `barrowtakers:curse_${family}`;

/** What a relic's tooltip shows (design.md, UI): family icon, one-line effect, weight, king, cleanse rank and value. */
export interface RelicCard {
  readonly name: string;
  /** The family's curse icon (an animation of `barrowtakers:bt-icons`); undefined for a clean relic or regalia. */
  readonly family: Family | undefined;
  readonly clean: boolean;
  /** The relic's own lines, without the king and effect sentences. */
  readonly flavour: string;
  /** "Brine: your health is lower", or for a clean relic the name it whispered. */
  readonly effect: string;
  readonly king: string;
  readonly weight: number;
  readonly rank: number;
  readonly value: number;
}

const KING = /\s*(?:From the barrow of ([^.]+)\.|Cleansed at the Saltwell; it was (.+?)'s?\.)/;
const EFFECT = /\s*((?:Leaden|Brine|Gnawing|Feeble|Wightsworn|Whispering)[^:.]*: [^.]+)\./;
const WEIGHT = /\s*Weight \d\./;
const WHISPER = /\s*(It whispered the name [^.]+|It held no name)\./;

/** A relic's tooltip from its item definition; undefined for anything that is not a relic. */
export function relicCard(def: { name: string; description?: string; tags?: readonly string[]; value?: number } | undefined): RelicCard | undefined {
  const info = relicInfo(def?.tags);
  if (def === undefined || info === undefined) return undefined;
  let text = def.description ?? '';
  const king = KING.exec(text);
  const effect = EFFECT.exec(text);
  const whisper = WHISPER.exec(text);
  for (const m of [king, effect, whisper]) if (m !== null) text = text.replace(m[0], '');
  text = text.replace(WEIGHT, '');
  return {
    name: def.name,
    family: info.clean ? undefined : info.family,
    clean: info.clean,
    flavour: text.trim(),
    effect: effect?.[1] ?? whisper?.[1] ?? '',
    king: king?.[1] ?? king?.[2] ?? '',
    weight: info.weight,
    rank: info.rank,
    value: def.value ?? 0,
  };
}
