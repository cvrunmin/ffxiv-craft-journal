import type {
  GearItem,
  GearItemSlot,
  GearSelectionMap,
  GearSlotId,
  MateriaRecord,
} from "./types.ts";

export interface GearSlotDefinition {
  readonly id: GearSlotId;
  readonly label: string;
  /** Which `gear-items.json.slot` value fills this UI slot. */
  readonly itemSlot: GearItemSlot;
}

/**
 * Display order and hardcoded labels. The game has no sheet for these names
 * (the EquipSlotCategory row ids are not user-facing).
 */
export const GEAR_SLOTS: readonly GearSlotDefinition[] = [
  { id: "mainHand", label: "主手", itemSlot: "mainHand" },
  { id: "offHand", label: "副手", itemSlot: "offHand" },
  { id: "head", label: "頭部", itemSlot: "head" },
  { id: "body", label: "身體", itemSlot: "body" },
  { id: "hands", label: "手臂", itemSlot: "hands" },
  { id: "legs", label: "腿部", itemSlot: "legs" },
  { id: "feet", label: "腳部", itemSlot: "feet" },
  { id: "ears", label: "耳部", itemSlot: "ears" },
  { id: "neck", label: "頸部", itemSlot: "neck" },
  { id: "wrist", label: "腕部", itemSlot: "wrist" },
  { id: "ringR", label: "右指", itemSlot: "ring" },
  { id: "ringL", label: "左指", itemSlot: "ring" },
];

export const GEAR_SLOT_BY_ID: ReadonlyMap<GearSlotId, GearSlotDefinition> =
  new Map(GEAR_SLOTS.map((slot) => [slot.id, slot]));

/** The character-sheet layout: six slots per column, no character model. */
export const GEAR_SLOT_COLUMNS: readonly (readonly GearSlotId[])[] = [
  ["mainHand", "head", "body", "hands", "legs", "feet"],
  ["offHand", "ears", "neck", "wrist", "ringR", "ringL"],
];

/**
 * Normal slots plus advanced (禁忌) slots. Advanced melding allows up to five
 * melds in total; a non-advanced item only has its guaranteed slots.
 */
export function gearMaxMeldSlots(item: Pick<GearItem, "materiaSlots" | "advancedMelding">): number {
  return item.advancedMelding ? 5 : item.materiaSlots;
}

/**
 * Normal slots and the first advanced-meld slot show even grades; the
 * remaining advanced slots show odd grades (their success rate is 0 for even
 * grades). `normalSlots` is `gear-items.json.materiaSlots`.
 */
export function isEvenMateriaSlot(slotIndex: number, normalSlots: number): boolean {
  return slotIndex <= normalSlots;
}

export function materiaTiersForSlot<T extends { readonly grade: number }>(
  tiers: readonly T[],
  slotIndex: number,
  normalSlots: number,
): T[] {
  const wantEven = isEvenMateriaSlot(slotIndex, normalSlots);
  return tiers.filter((tier) => {
    if (wantEven) return tier.grade % 2 === 0;
    // Grades II and IV are also allowed from the second advanced slot onward.
    return tier.grade % 2 === 1 || tier.grade === 2 || tier.grade === 4;
  });
}

/**
 * Slot parity plus the materia iLvl restriction: a materia can only go into
 * gear whose item level is at least the materia's own iLvl.
 */
export function materiaTiersForGear<T extends { readonly grade: number; readonly itemLevel: number }>(
  tiers: readonly T[],
  slotIndex: number,
  normalSlots: number,
  gearItemLevel: number,
): T[] {
  return materiaTiersForSlot(tiers, slotIndex, normalSlots).filter(
    (tier) => tier.itemLevel <= gearItemLevel,
  );
}

/**
 * Sum the native stats (HQ when selected) and every melded materia.
 * Returns BaseParam id -> total.
 */
export interface GearStatsFilter {
  readonly job?: number;
  readonly level?: number;
}

/** Character base stats that are not tied to any gear piece. */
export const CHARACTER_BASE_STATS: Readonly<Record<string, number>> = {
  "10": 400,
  "11": 180,
};

export interface IlvlRange {
  readonly min: number;
  readonly max: number;
}

/**
 * Default item-level window for a job at a given level:
 * max ilvl equippable now down to the min ilvl of the previous 10-level band.
 * Level 100 -> 560–750 with the current data.
 */
export function defaultIlvlRange(
  items: readonly Pick<GearItem, "jobs" | "level" | "itemLevel">[],
  job: number,
  level: number,
): IlvlRange {
  const usable = items.filter(
    (item) => item.jobs.includes(job) && item.level <= level && item.itemLevel > 1,
  );
  if (usable.length === 0) return { min: 1, max: 1 };

  const max = Math.max(...usable.map((item) => item.itemLevel));
  const previous = usable.filter(
    (item) => item.level >= level - 10 && item.level < level,
  );
  const pool = previous.length > 0 ? previous : usable;
  const min = Math.min(...pool.map((item) => item.itemLevel));
  return { min: Math.min(min, max), max };
}

export function gearTotals(
  items: readonly GearItem[],
  selection: GearSelectionMap,
  materia: Readonly<Record<string, MateriaRecord>>,
  filter: GearStatsFilter = {},
): Readonly<Record<string, number>> {
  const byId = new Map(items.map((item) => [item.id, item]));
  const totals: Record<string, number> = { ...CHARACTER_BASE_STATS };

  for (const slot of Object.values(selection)) {
    if (slot === undefined) continue;
    const item = byId.get(slot.itemId);
    if (item === undefined) continue;
    if (filter.job !== undefined && !item.jobs.includes(filter.job)) continue;
    if (filter.level !== undefined && item.level > filter.level) continue;

    const stats = slot.hq && item.statsHq !== undefined ? item.statsHq : item.stats;
    for (const [stat, value] of Object.entries(stats)) {
      totals[stat] = (totals[stat] ?? 0) + value;
    }

    for (const meld of slot.melds) {
      if (meld === null) continue;
      const record = materia[String(meld.stat)];
      const tier = record?.tiers.find((candidate) => candidate.grade === meld.grade);
      if (tier === undefined) continue;
      const key = String(meld.stat);
      totals[key] = (totals[key] ?? 0) + tier.value;
    }
  }

  return totals;
}
