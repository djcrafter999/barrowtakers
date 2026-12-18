import { fileURLToPath } from 'node:url';
import type {} from '@flagstone-engine/inventory/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));

// docs/content.md, Cursed relics (M1 rows).
const RELICS = [
  { id: 'brine_torc', family: 'brine', weight: 1, value: 40, grasping: false, rank: 0, name: 'Saltfather' },
  { id: 'gull_brooch', family: 'leaden', weight: 1, value: 35, grasping: false, rank: 0, name: 'Gull-Counter' },
  { id: 'whalebone_comb', family: 'gnawing', weight: 1, value: 30, grasping: false, rank: 0, name: 'Hroth' },
  { id: 'drowned_cup', family: 'feeble', weight: 1, value: 45, grasping: false, rank: 0, name: 'Wavebreaker' },
  { id: 'sea_glass_eye', family: 'wightsworn', weight: 1, value: 50, grasping: false, rank: 0, name: 'First of the Shore' },
  { id: 'hrothmund_helm', family: 'brine', weight: 3, value: 400, grasping: true, rank: 18, name: undefined },
].map((r) => ({ ...r, king: 'Hrothmund' }));
// docs/content.md, Cursed relics (Reedbarrow, M2).
const REED = [
  { id: 'reed_circlet', family: 'whispering', weight: 1, value: 45, grasping: false, rank: 0, name: 'Aelf' },
  { id: 'otter_pin', family: 'gnawing', weight: 1, value: 35, grasping: false, rank: 0, name: 'Reed-Mother' },
  { id: 'eel_bangle', family: 'brine', weight: 1, value: 30, grasping: false, rank: 0, name: 'She Under Water' },
  { id: 'heron_quill', family: 'feeble', weight: 1, value: 40, grasping: false, rank: 0, name: 'the Quiet Queen' },
  { id: 'silt_mirror', family: 'leaden', weight: 1, value: 50, grasping: false, rank: 0, name: 'Aelfrun Who Waited' },
  { id: 'aelfrun_veil', family: 'whispering', weight: 3, value: 400, grasping: true, rank: 18, name: undefined },
].map((r) => ({ ...r, king: 'Aelfrun' }));

// docs/content.md, Cursed relics (Houndbarrow, M4).
const HOUND = [
  { id: 'hound_collar', family: 'wightsworn', weight: 2, value: 120, grasping: false, rank: 8, name: 'Cyne' },
  { id: 'fang_necklace', family: 'gnawing', weight: 2, value: 100, grasping: false, rank: 8, name: 'Pack-Father' },
  { id: 'bone_whistle', family: 'whispering', weight: 2, value: 110, grasping: false, rank: 8, name: 'Caller of Nine' },
  { id: 'iron_leash', family: 'leaden', weight: 2, value: 130, grasping: false, rank: 8, name: 'Warden of the Gate' },
  { id: 'hunt_horn', family: 'feeble', weight: 2, value: 140, grasping: false, rank: 8, name: 'Cyneward Who Ran' },
  { id: 'cyneward_spear', family: 'wightsworn', weight: 3, value: 420, grasping: true, rank: 18, name: undefined },
].map((r) => ({ ...r, king: 'Cyneward' }));

// docs/content.md, Cursed relics (Ashbarrow, M4).
const ASH = [
  { id: 'ash_ring', family: 'gnawing', weight: 2, value: 100, grasping: false, rank: 8, name: 'Ead' },
  { id: 'ember_bowl', family: 'brine', weight: 2, value: 110, grasping: false, rank: 8, name: 'Hearth-Keeper' },
  { id: 'char_knife', family: 'feeble', weight: 2, value: 120, grasping: false, rank: 8, name: 'Ashhand' },
  { id: 'cinder_beads', family: 'whispering', weight: 2, value: 130, grasping: false, rank: 8, name: 'the Burned Oath' },
  { id: 'smoke_glass', family: 'leaden', weight: 2, value: 140, grasping: false, rank: 8, name: 'Eadric Unforgiven' },
  { id: 'eadric_gauntlet', family: 'gnawing', weight: 3, value: 420, grasping: true, rank: 18, name: undefined },
].map((r) => ({ ...r, king: 'Eadric' }));

// docs/content.md, Cursed relics (Twinbarrow, M5). The clean twins carry the king tag `twins`.
const TWIN = [
  { id: 'twin_rings', family: 'whispering', weight: 3, value: 260, grasping: false, rank: 18, name: 'Os' },
  { id: 'split_coin', family: 'feeble', weight: 3, value: 220, grasping: false, rank: 18, name: 'the Halves' },
  { id: 'brother_blade', family: 'wightsworn', weight: 3, value: 320, grasping: true, rank: 18, name: 'Born Together' },
  { id: 'shared_cup', family: 'brine', weight: 3, value: 240, grasping: false, rank: 18, name: 'Osred-and-Oswy' },
  { id: 'two_faced_mask', family: 'leaden', weight: 3, value: 280, grasping: false, rank: 18, name: 'Who Buried Whom' },
  { id: 'twin_circlets', family: 'whispering', weight: 3, value: 450, grasping: true, rank: 18, name: undefined },
].map((r) => ({ ...r, king: 'Twin Kings', kingTag: 'twins' }));

// docs/content.md, Cursed relics (the Long Barrow, M5): Saelred's five names.
const LONG = [
  { id: 'nail_bracelet', family: 'gnawing', weight: 3, value: 260, grasping: false, rank: 18, name: 'Sael' },
  { id: 'lid_tablet', family: 'whispering', weight: 3, value: 300, grasping: false, rank: 18, name: 'Still Breathing' },
  { id: 'last_breath_flask', family: 'brine', weight: 3, value: 240, grasping: false, rank: 18, name: "the Steward's King" },
  { id: 'unrung_bell', family: 'wightsworn', weight: 3, value: 280, grasping: false, rank: 18, name: 'Saelred Who Knocked' },
  { id: 'burial_chain', family: 'leaden', weight: 3, value: 320, grasping: true, rank: 18, name: 'King Under the Lid' },
].map((r) => ({ ...r, king: 'Saelred' }));

scenario('barrow relics carry exactly R5 tags; clean twins carry R15 tags', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  for (const r of [...RELICS, ...REED, ...HOUND, ...ASH, ...TWIN, ...LONG].map((r) => ({ kingTag: r.king.toLowerCase(), ...r }))) {
    const cursed = inventory.item(`barrowtakers:${r.id}`);
    expect(cursed, r.id).toBeDefined();
    const tags = [
      'relic',
      'cursed',
      r.family,
      `weight${r.weight}`,
      ...(r.grasping ? ['grasping'] : []),
      ...(r.rank > 0 ? [`rank${r.rank}`] : []),
      ...(r.name === undefined ? ['regalia'] : [`whispers:${r.name}`]),
    ];
    expect([...(cursed?.tags ?? [])].sort()).toEqual(tags.sort());
    expect(cursed?.value).toBe(r.value);
    expect(cursed?.description).toContain(r.king);
    const clean = inventory.item(`barrowtakers:${r.id}_clean`);
    expect(clean, `${r.id}_clean`).toBeDefined();
    expect([...(clean?.tags ?? [])].sort()).toEqual(['clean', r.kingTag, 'relic'].sort());
    expect(clean?.value).toBe(r.value);
    expect(clean?.name).toBe(`${cursed?.name} (cleansed)`);
    expect(clean?.description).toContain(r.king);
  }
});
