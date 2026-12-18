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
