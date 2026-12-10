/**
 * Turns the parsed sheets into the JSON assets consumed by the web app.
 *
 * Every rule here was agreed with the project owner:
 *  - only crafting-relevant items are kept (see `buildItemIds`);
 *  - food and medicine are split by `Item.FilterGroup` (5 = meal, 6 = medicine);
 *  - a recipe may be level-synced: the player's level indexes
 *    `GathererCrafterLvAdjustTable` and gives the effective recipe level;
 *  - gathering nodes are found through `GatheringPointBase.Item[]` (the
 *    `GatheringItemPoint` sheet only covers a subset of nodes and is ignored);
 *  - fishing (GatheringType 5/6) is out of scope;
 *  - node timers: rare-pop durations 160 -> 2 h, 300 -> 3 h;
 *  - stat caps: `ItemLevel[ilvl][stat] * BaseParam[stat][slotPercent] / 1000`;
 *  - nothing about collectables, quests or status requirements.
 */
import type { Sheet, SheetRow } from "./sheet.ts";

/** BaseParam ids that matter for crafting/gathering gear. */
export const STAT_PARAMS = [10, 11, 70, 71, 72, 73] as const;
export type StatParam = (typeof STAT_PARAMS)[number];

const STAT_PARAM_SET: ReadonlySet<number> = new Set(STAT_PARAMS);

/** ItemAction 844 = meal, 845 = medicine (Data[0] 48), 846 = medicine (Data[0] 49). */
const CONSUMABLE_ACTIONS: ReadonlySet<number> = new Set([844, 845, 846]);

/** Item.FilterGroup: 5 = Meal, 6 = Medicine. */
const FILTER_GROUP_MEAL = 5;
const FILTER_GROUP_MEDICINE = 6;

/**
 * Territory 1 is the generic "Eorzea" placeholder used by quest/event nodes.
 * It has no usable fixed map, so the gathering notebook leaves it out.
 * The Diadem instances (901/929/939, map 雲冠群島) are real notebook content
 * and stay; only their obsolete open-world "重建伊修加爾德" duplicates are
 * removed below.
 */
const SPECIAL_GATHERING_TERRITORIES: ReadonlySet<number> = new Set([1]);

/** GatheringPointBase.GatheringType: 5 and 6 are fishing, which is out of scope. */
const FISHING_GATHERING_TYPES: ReadonlySet<number> = new Set([5, 6]);

/** Node windows are stored in "hundreds of Eorzea hours" (900 = 09:00). */
const TIME_SCALE = 100;

export interface SheetBundle {
  readonly Action: Sheet;
  readonly BaseParam: Sheet;
  readonly ClassJobCategory: Sheet;
  readonly CraftAction: Sheet;
  readonly CraftType: Sheet;
  readonly EquipSlotCategory: Sheet;
  readonly ExportedGatheringPoint: Sheet;
  readonly GathererCrafterLvAdjustTable: Sheet;
  readonly GatheringItem: Sheet;
  readonly GatheringPoint: Sheet;
  readonly GatheringPointBase: Sheet;
  readonly GatheringPointTransient: Sheet;
  readonly GatheringRarePopTimeTable: Sheet;
  readonly GatheringSubCategory: Sheet;
  readonly GatheringType: Sheet;
  readonly Item: Sheet;
  readonly ItemAction: Sheet;
  readonly ItemFood: Sheet;
  readonly ItemLevel: Sheet;
  readonly ItemUICategory: Sheet;
  readonly Map: Sheet;
  readonly Materia: Sheet;
  readonly NotebookDivision: Sheet;
  readonly NotebookDivisionCategory: Sheet;
  readonly PlaceName: Sheet;
  readonly Recipe: Sheet;
  readonly RecipeLevelTable: Sheet;
  readonly TerritoryType: Sheet;
  readonly WKSMissionLotterySpecialCond: Sheet;
  readonly WKSMissionRecipe: Sheet;
  readonly WKSMissionUnit: Sheet;
}

export type Slot =
  | "mainHand"
  | "offHand"
  | "head"
  | "body"
  | "hands"
  | "waist"
  | "legs"
  | "feet"
  | "ears"
  | "neck"
  | "wrist"
  | "ring";

/** `EquipSlotCategory` flag -> app slot. Order matters: the first match wins. */
const SLOT_FLAGS: ReadonlyArray<readonly [string, Slot]> = [
  ["MainHand", "mainHand"],
  ["OffHand", "offHand"],
  ["Head", "head"],
  ["Body", "body"],
  ["Gloves", "hands"],
  ["Waist", "waist"],
  ["Legs", "legs"],
  ["Feet", "feet"],
  ["Ears", "ears"],
  ["Neck", "neck"],
  ["Wrists", "wrist"],
  ["FingerL", "ring"],
  ["FingerR", "ring"],
];

/** `BaseParam` column holding the share of the ilvl budget a slot may use. */
const SLOT_PERCENT_COLUMNS: Readonly<Record<Slot, string>> = {
  mainHand: "OneHandWeaponPercent",
  offHand: "OffHandPercent",
  head: "HeadPercent",
  body: "ChestPercent",
  hands: "HandsPercent",
  waist: "WaistPercent",
  legs: "LegsPercent",
  feet: "FeetPercent",
  ears: "EarringPercent",
  neck: "NecklacePercent",
  wrist: "BraceletPercent",
  ring: "RingPercent",
};

/** `ItemLevel` column for each tracked stat. */
const ILVL_COLUMNS: Readonly<Record<StatParam, string>> = {
  10: "GP",
  11: "CP",
  70: "Craftsmanship",
  71: "Control",
  72: "Gathering",
  73: "Perception",
};

export interface ItemRecord {
  readonly name: string;
  /** Icon id; the asset URL is built by the client against xivapi. */
  readonly icon: number;
  readonly canHq: boolean;
  readonly isUntradable: boolean;
  readonly stackSize: number;
  /** ItemUICategory row id. */
  readonly category: number;
  /** LevelEquip. */
  readonly level: number;
  /** ItemLevel row id, needed to compute the initial quality from HQ ingredients. */
  readonly itemLevel: number;
  /** ClassJobCategory row id. */
  readonly jobCategory: number;
  readonly slot: Slot | null;
  readonly materiaSlots: number;
  readonly advancedMelding: boolean;
  /** BaseParam id -> NQ value, only for `STAT_PARAMS`. */
  readonly stats: Readonly<Record<string, number>>;
  /** BaseParam id -> HQ value (NQ + `BaseParamValueSpecial`); omitted when equal. */
  readonly statsHq?: Readonly<Record<string, number>>;
}

export interface Ingredient {
  readonly item: number;
  readonly amount: number;
}

/** One row of `NotebookDivision`, as needed by the recipe list filter. */
export interface NotebookDivisionRecord {
  readonly id: number;
  readonly name: string;
  readonly category: string;
  /** CraftOpeningLevel; 255 means "not applicable" in the game data. */
  readonly openingLevel: number;
}

export interface NotebookDivisionTable {
  /** Divisions shown in the filter: named, row-mapped, CraftOpeningLevel !== 255. */
  readonly list: readonly NotebookDivisionRecord[];
  /** `RecipeNotebookList` row id -> NotebookDivision id. */
  readonly rowToDivision: ReadonlyMap<number, number>;
}

/**
 * `RecipeNotebookList` values >= 1000 address the special divisions. Each
 * division owns a fixed block of eight rows (one per craft type); rows for
 * disallowed craft types simply stay empty. The blocks start at 1000 and follow
 * the division id order, so row = 1000 + (divisionId - 1000) * 8.
 *
 * Divisions with `CraftOpeningLevel` 255 (傳承錄, collectables, search-excluded
 * categories) still occupy their block but are not offered in the filter.
 */
export function buildNotebookDivisions(sheets: SheetBundle): NotebookDivisionTable {
  const categoryName = (id: number): string =>
    sheets.NotebookDivisionCategory.row(id)?.get("Name") ?? "";
  /** "其他" (and "秘笈：其他") always sort last among their siblings. */
  const isOtherName = (name: string): boolean =>
    name === "其他" || name.endsWith("其他");

  const list: NotebookDivisionRecord[] = [];
  const rowToDivision = new Map<number, number>();
  const canonicalByKey = new Map<string, number>();
  const categoryRank = new Map<string, number>();

  for (const row of sheets.NotebookDivision.rows) {
    if (row.key < 1000) continue;

    const allowed = [0, 1, 2, 3, 4, 5, 6, 7].filter(
      (index) => row.get(`AllowedCraftTypes[${index}]`) === "True",
    ).length;
    const name = row.get("Name");
    if (allowed === 0 && name === "") continue;

    const openingLevel = toInt(row.get("CraftOpeningLevel"));
    let targetId = row.key;

    if (name !== "" && openingLevel !== 255) {
      const category = categoryName(toInt(row.get("NotebookDivisionCategory")));
      const key = `${category}\u0000${name}`;
      const existing = canonicalByKey.get(key);
      if (existing !== undefined) {
        // Same name in the same category is the same activity in game (e.g.
        // 中庸工藝館交易 is split over three divisions), so merge them.
        targetId = existing;
      } else {
        canonicalByKey.set(key, row.key);
        if (!categoryRank.has(category)) categoryRank.set(category, categoryRank.size);
        list.push({ id: row.key, name, category, openingLevel });
      }
    }

    const start = 1000 + (row.key - 1000) * 8;
    for (let offset = 0; offset < 8; offset += 1) {
      rowToDivision.set(start + offset, targetId);
    }
  }

  const rankOf = (category: string): number =>
    category === "其他"
      ? Number.MAX_SAFE_INTEGER
      : (categoryRank.get(category) ?? Number.MAX_SAFE_INTEGER);

  list.sort(
    (a, b) =>
      rankOf(a.category) - rankOf(b.category) ||
      Number(isOtherName(a.name)) - Number(isOtherName(b.name)) ||
      a.id - b.id,
  );

  return { list, rowToDivision };
}


export interface RecipeRecord {
  /** Item produced by the recipe. */
  readonly item: number;
  /** CraftType row id (0 = 木工 … 7 = 烹調). */
  readonly job: number;
  /** RecipeLevelTable row id used when the recipe is not level-scaled. */
  readonly rlvl: number;
  readonly jobLevel: number;
  readonly stars: number;
  /** RecipeLevelTable.ConditionsFlag. */
  readonly conditions: number;
  readonly expert: boolean;
  readonly canHq: boolean;
  readonly requiredQuality: number;
  readonly amount: number;
  readonly reqCraftsmanship: number;
  readonly reqControl: number;
  readonly ingredients: readonly Ingredient[];

  // Difficulty, quality and durability are NOT precomputed: they depend on the
  // player's level for level-scaled recipes (see `buildRecipeLevels`).
  // effective rlvl = maxLevelScaling === 0 ? rlvl
  //                 : levelSync[min(maxLevelScaling, playerLevel)]
  readonly progressFactor: number;
  readonly qualityFactor: number;
  readonly durabilityFactor: number;
  /** Recipe.MaterialQualityFactor, used for the initial quality from HQ mats. */
  readonly materialFactor: number;
  /** Recipe.MaxAdjustableJobLevel; 0 when the recipe is not level-scaled. */
  readonly maxLevelScaling: number;
  /** NotebookDivision id, or 0 for a normal (levelling) recipe. */
  readonly notebook: number;
  /** Recipe.DisplayPriority; larger values sort later in the in-game log. */
  readonly displayPriority: number;
}

/** LevelGroup -> mission grade (FFXIVClientStructs: 1-4 = D/C/B/A). */
const GRADES: Readonly<Record<number, string>> = {
  1: "D",
  2: "C",
  3: "B",
  4: "A",
  5: "高難",
  6: "高難+",
};

/** One `RecipeLevelTable` row, as consumed by the simulator. */
export interface RecipeLevelRecord {
  readonly jobLevel: number;
  readonly maxProgress: number;
  readonly maxQuality: number;
  readonly maxDurability: number;
  readonly progressDiv: number;
  readonly qualityDiv: number;
  readonly progressMod: number;
  readonly qualityMod: number;
  readonly conditions: number;
  readonly stars: number;
}

export interface ConsumableEffect {
  readonly stat: StatParam;
  readonly relative: boolean;
  readonly value: number;
  readonly max: number;
  readonly valueHq: number;
  readonly maxHq: number;
}

export interface ConsumableRecord {
  readonly name: string;
  readonly icon: number;
  readonly itemLevel: number;
  readonly canHq: boolean;
  readonly effects: readonly ConsumableEffect[];
}

export interface MateriaTier {
  readonly item: number;
  readonly value: number;
  /** 1 = 壹型 … 12 = 拾貳型. */
  readonly grade: number;
  readonly gradeLabel: string;
  /** Materia item level; can only be melded into gear with at least this iLvl. */
  readonly itemLevel: number;
}

export interface MateriaRecord {
  readonly stat: StatParam;
  readonly name: string;
  /** 魔晶石簡稱, e.g. 名匠 / 巨匠 / 魔匠. */
  readonly shortName: string;
  readonly tiers: readonly MateriaTier[];
}

/**
 * A crafting action. Progress/quality/durability actions come from
 * `CraftAction`; buffs (儉約, 崇敬, 闊步, 改革, 最終確認, 長期儉約, 掌握) live in
 * `Action` with `ActionCategory = 7`.
 */
export interface CraftActionRecord {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  /** Default icon (the CRP variant). */
  readonly icon: number;
  /** Job index (0 = 木工 … 7 = 烹調) -> job-specific icon. */
  readonly icons: Readonly<Record<string, number>>;
  readonly level: number;
  readonly cost: number;
  readonly specialist: boolean;
}

/** A spawn window in Eorzea hours (9.5 = 09:30). */
export interface NodeWindow {
  readonly start: number;
  readonly end: number;
}

/** A gathering window; ephemeral nodes are also gated by weather. */
export interface GatheringWindow extends NodeWindow {
  readonly ephemeral: boolean;
}

/** A `GatheringSubCategory` row used by the gathering notebook filter. */
export interface GatheringNotebookRecord {
  readonly id: number;
  readonly name: string;
  readonly division: number;
  /** `GatheringSubCategory.GatheringType` (0–3). */
  readonly gatheringType: number;
}

/** Search metadata for one gatherable item. */
export interface GatheringItemRecord {
  readonly name: string;
  readonly icon: number;
  readonly itemLevel: number;
  readonly canHq: boolean;
  /** Lowest/highest GatheringLevel among the item's normal points. */
  readonly minLevel: number;
  readonly maxLevel: number;
  /** GatheringType ids (0 採掘, 1 碎石, 2 採伐, 3 割草). */
  readonly types: readonly number[];
  /** Has at least one timed point (rare pop or ephemeral). */
  readonly timed: boolean;
  /** Has at least one ephemeral (weather-gated) point. */
  readonly ephemeral: boolean;
  /** Has at least one always-available point. */
  readonly untimed: boolean;
  readonly pointCount: number;
  /** Maps where the item can be gathered, with the parent region for grouping. */
  readonly territories: readonly {
    readonly id: number;
    readonly name: string;
    readonly parent: string;
  }[];
  /** Gathering notebook categories this item belongs to (usually one). */
  readonly notebooks: readonly GatheringNotebookRecord[];
}

/** Map image + marker for one gathering point. */
export interface GatheringMapRecord {
  /** `Map.Id`, e.g. `s1f1/00`; used as `/asset/map/<id>`. */
  readonly id: string;
  readonly name: string;
  /** In-game map coordinates (0–100) shown to the player. */
  readonly x: number;
  readonly y: number;
  /** Marker position in percent of the 2048×2048 composed map image. */
  readonly imageX: number;
  readonly imageY: number;
  /** Marker radius in percent of the composed map image. */
  readonly radius: number;
}

export interface GatheringPointRecord {
  /** GatheringType row id (0 採掘, 1 碎石, 2 採伐, 3 割草). */
  readonly gatheringType: number;
  readonly gatheringTypeName: string;
  /** GatheringPointBase.GatheringLevel. */
  readonly level: number;
  /** TerritoryType row id. */
  readonly territory: number;
  /** Map name (`TerritoryType.PlaceName`, e.g. 庫爾札斯中央高地). */
  readonly territoryName: string;
  /** Parent region for map-filter grouping (`TerritoryType.PlaceNameRegion`). */
  readonly parentName: string;
  /** PlaceName row id, or null when the point has none. */
  readonly place: number | null;
  readonly placeName: string;
  /** GatheringSubCategory row, when the point belongs to a notebook category. */
  readonly notebook: GatheringNotebookRecord | null;
  /** Composed map + marker; null when the point has no exported coordinates. */
  readonly map: GatheringMapRecord | null;
  /** Empty when the node is always available. */
  readonly windows: readonly GatheringWindow[];
}

export interface GearData {
  /** ItemLevel -> stat id -> budget. */
  readonly ilvlBudget: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /** Slot -> stat id -> per-mille of the ilvl budget. */
  readonly slotPercent: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /** BaseParam id -> display name, for the stats that have a cap. */
  readonly statNames: Readonly<Record<string, string>>;
}

/** One equipable item in the gear builder's catalog. */
export interface GearItemRecord {
  readonly name: string;
  readonly icon: number;
  readonly slot: Slot;
  readonly itemLevel: number;
  readonly level: number;
  readonly canHq: boolean;
  readonly materiaSlots: number;
  readonly advancedMelding: boolean;
  /** Crafting job indices (0 = 木工 … 7 = 烹調) that can equip this item. */
  readonly jobs: readonly number[];
  readonly stats: Readonly<Record<string, number>>;
  readonly statsHq?: Readonly<Record<string, number>>;
  /** BaseParam id -> materia cap. */
  readonly caps: Readonly<Record<string, number>>;
}

/**
 * A stellar mission (宇宙探索). `levelGroup` is the mission class:
 * 1 = D, 2 = C, 3 = B, 4 = A, 5 = 高難, 6 = 高難+ (FFXIVClientStructs'
 * `AgentWKSMission.MissionEntry.MissionGroup`). The remaining fields feed the
 * "時間限定 / 天氣限定 / 連續任務 / 緊急任務" tags on the client side.
 */
export interface WksMissionRecord {
  readonly name: string;
  /** ClassJobCategory row ids the mission is available to. */
  readonly jobCategories: readonly number[];
  /** CraftType ids of the mission's recipes. */
  readonly craftTypes: readonly number[];
  /** Items produced by the mission's recipes. */
  readonly items: readonly number[];
  readonly recipes: readonly number[];
  readonly levelGroup: number;
  /** D / C / B / A / 高難 / 高難+ — from LevelGroup (see FFXIVClientStructs). */
  readonly grade: string;
  /** Row id in `WKSMissionLotterySpecialCond`; 0 when the mission has no special condition. */
  readonly condition: number;
  /** Weather id required by the mission, or null. */
  readonly weather: number | null;
  /** Availability window in Eorzea hours, or null. */
  readonly window: NodeWindow | null;
  /** Non-zero when the mission is the next step of a chain. */
  readonly lockedBehind: number;
  readonly isSpecialQuest: boolean;
  /** Time limit in seconds; 0 when the mission is untimed. */
  readonly missionTime: number;
}

export interface DatasetCounts {
  readonly items: number;
  readonly recipes: number;
  readonly actions: number;
  readonly gearItems: number;
  readonly materia: number;
  readonly food: number;
  readonly medicine: number;
  readonly gatheringPoints: number;
  readonly gatheringItems: number;
  readonly wksMissions: number;
}

export interface Dataset {
  readonly manifest: {
    readonly version: number;
    readonly generatedAt: string;
    readonly counts: DatasetCounts;
  };
  readonly items: Readonly<Record<string, ItemRecord>>;
  readonly recipes: Readonly<Record<string, RecipeRecord>>;
  /** RecipeLevelTable rows, keyed by rlvl id. */
  readonly rlvls: Readonly<Record<string, RecipeLevelRecord>>;
  /** CraftType id -> job name (木工 … 烹調). */
  readonly craftTypes: Readonly<Record<string, string>>;
  /** CraftAction row id -> action (progress/quality actions and buffs). */
  readonly actions: Readonly<Record<string, CraftActionRecord>>;
  readonly materia: Readonly<Record<string, MateriaRecord>>;
  readonly gear: GearData;
  /** Slim gear-builder catalog. */
  readonly gearItems: Readonly<Record<string, GearItemRecord>>;
  /** Player level -> effective RecipeLevelTable id. */
  readonly levelSync: Readonly<Record<string, number>>;
  readonly food: Readonly<Record<string, ConsumableRecord>>;
  readonly medicine: Readonly<Record<string, ConsumableRecord>>;
  readonly gathering: {
    readonly points: Readonly<Record<string, GatheringPointRecord>>;
    /** Item id -> gathering point ids. */
    readonly items: Readonly<Record<string, readonly number[]>>;
    /** Item id -> search metadata for the gathering notebook. */
    readonly meta: Readonly<Record<string, GatheringItemRecord>>;
  };
  readonly wks: Readonly<Record<string, WksMissionRecord>>;
  /** Divisions offered by the recipe list's 筆記類型 filter. */
  readonly notebookDivisions: readonly NotebookDivisionRecord[];
}

const toInt = (value: string | undefined): number => {
  const parsed = Number(value ?? "0");
  return Number.isFinite(parsed) ? parsed : 0;
};

const slotOf = (sheet: Sheet, equipSlotCategory: number): Slot | null => {
  const row = sheet.row(equipSlotCategory);
  if (row === undefined) return null;
  for (const [flag, slot] of SLOT_FLAGS) {
    if (row.get(flag) === "1") return slot;
  }
  return null;
};

/** Item ids referenced by a recipe (result, ingredients, required item). */
function recipeItemIds(recipe: Sheet): Set<number> {
  const ids = new Set<number>();
  for (const row of recipe.rows) {
    for (const column of ["ItemResult", "ItemRequired"]) {
      const id = toInt(row.get(column));
      if (id > 0) ids.add(id);
    }
    for (let i = 0; i < 8; i += 1) {
      const id = toInt(row.get(`Ingredient[${i}]`));
      if (id > 0) ids.add(id);
    }
  }
  return ids;
}

/** Item ids referenced by the materia rows that matter for crafting/gathering. */
function materiaItemIds(materia: Sheet): Set<number> {
  const ids = new Set<number>();
  for (const row of materia.rows) {
    if (!STAT_PARAM_SET.has(toInt(row.get("BaseParam")))) continue;
    for (let i = 0; i < 16; i += 1) {
      const id = toInt(row.get(`Item[${i}]`));
      if (id > 0) ids.add(id);
    }
  }
  return ids;
}

/** Item rows whose own BaseParam list includes a crafting/gathering stat. */
function statItemIds(item: Sheet): Set<number> {
  const ids = new Set<number>();
  for (const row of item.rows) {
    for (let i = 0; i < 6; i += 1) {
      if (STAT_PARAM_SET.has(toInt(row.get(`BaseParam[${i}]`)))) {
        ids.add(row.key);
        break;
      }
    }
  }
  return ids;
}

/**
 * Meal/medicine rows: the item has an ItemAction whose Action is 844/845/846,
 * and the ItemFood row it points at grants a crafting/gathering stat.
 * That Data[1] -> ItemFood indirection is community knowledge, not in a schema.
 */
function consumableItems(item: Sheet, itemAction: Sheet, itemFood: Sheet): Set<number> {
  const ids = new Set<number>();
  for (const row of item.rows) {
    const actionRow = itemAction.row(toInt(row.get("ItemAction")));
    if (actionRow === undefined) continue;
    if (!CONSUMABLE_ACTIONS.has(toInt(actionRow.get("Action")))) continue;
    const food = itemFood.row(toInt(actionRow.get("Data[1]")));
    if (food === undefined) continue;
    if ([0, 1, 2].some((i) => STAT_PARAM_SET.has(toInt(food.get(`BaseParam[${i}]`))))) {
      ids.add(row.key);
    }
  }
  return ids;
}

export function buildItemIds(sheets: SheetBundle): Set<number> {
  const ids = new Set<number>([
    ...recipeItemIds(sheets.Recipe),
    ...materiaItemIds(sheets.Materia),
    ...statItemIds(sheets.Item),
    ...consumableItems(sheets.Item, sheets.ItemAction, sheets.ItemFood),
  ]);
  // Recipe 37429 has an Ingredient[7] of -1; keep the filter honest about it.
  for (const id of ids) if (id <= 0) ids.delete(id);
  return ids;
}

export function buildItems(sheets: SheetBundle, ids: ReadonlySet<number>): Record<string, ItemRecord> {
  const items: Record<string, ItemRecord> = {};
  for (const id of ids) {
    const row = sheets.Item.row(id);
    if (row === undefined) continue;

    const canHq = row.get("CanBeHq") === "True";
    const stats: Record<string, number> = {};
    for (let i = 0; i < 6; i += 1) {
      const param = toInt(row.get(`BaseParam[${i}]`));
      if (!STAT_PARAM_SET.has(param)) continue;
      const value = toInt(row.get(`BaseParamValue[${i}]`));
      if (value !== 0) stats[String(param)] = value;
    }

    // HQ stats are the NQ values plus `BaseParamValueSpecial`, but the special
    // array is indexed by `BaseParamSpecial`, not `BaseParam` (tools shift it).
    const statsHq: Record<string, number> = { ...stats };
    let hasSpecial = false;
    for (let i = 0; i < 6; i += 1) {
      const param = toInt(row.get(`BaseParamSpecial[${i}]`));
      if (!STAT_PARAM_SET.has(param)) continue;
      const value = toInt(row.get(`BaseParamValueSpecial[${i}]`));
      if (value === 0) continue;
      statsHq[String(param)] = (statsHq[String(param)] ?? 0) + value;
      hasSpecial = true;
    }

    items[String(id)] = {
      name: row.get("Name"),
      icon: toInt(row.get("Icon")),
      canHq,
      isUntradable: row.get("IsUntradable") === "True",
      stackSize: toInt(row.get("StackSize")),
      category: toInt(row.get("ItemUICategory")),
      level: toInt(row.get("LevelEquip")),
      itemLevel: toInt(row.get("LevelItem")),
      jobCategory: toInt(row.get("ClassJobCategory")),
      slot: slotOf(sheets.EquipSlotCategory, toInt(row.get("EquipSlotCategory"))),
      materiaSlots: toInt(row.get("MateriaSlotCount")),
      advancedMelding: row.get("IsAdvancedMeldingPermitted") === "True",
      stats,
      ...(canHq && hasSpecial ? { statsHq } : {}),
    };
  }
  return items;
}

export function buildRecipes(
  sheets: SheetBundle,
  itemIds: ReadonlySet<number>,
  notebookRows: ReadonlyMap<number, number>,
): Record<string, RecipeRecord> {
  const recipes: Record<string, RecipeRecord> = {};

  for (const row of sheets.Recipe.rows) {
    const item = toInt(row.get("ItemResult"));
    if (item <= 0 || !itemIds.has(item)) continue;

    const level = sheets.RecipeLevelTable.row(toInt(row.get("RecipeLevelTable")));
    if (level === undefined) continue;

    const ingredients: Ingredient[] = [];
    for (let i = 0; i < 8; i += 1) {
      const id = toInt(row.get(`Ingredient[${i}]`));
      if (id <= 0) continue;
      ingredients.push({ item: id, amount: toInt(row.get(`AmountIngredient[${i}]`)) });
    }

    recipes[String(row.key)] = {
      item,
      job: toInt(row.get("CraftType")),
      rlvl: level.key,
      jobLevel: toInt(level.get("ClassJobLevel")),
      stars: toInt(level.get("Stars")),
      conditions: toInt(level.get("ConditionsFlag")),
      expert: row.get("IsExpert") === "True",
      canHq: row.get("CanHq") === "True",
      requiredQuality: toInt(row.get("RequiredQuality")),
      amount: toInt(row.get("AmountResult")),
      reqCraftsmanship: toInt(row.get("RequiredCraftsmanship")),
      reqControl: toInt(row.get("RequiredControl")),
      ingredients,
      progressFactor: toInt(row.get("DifficultyFactor")),
      qualityFactor: toInt(row.get("QualityFactor")),
      durabilityFactor: toInt(row.get("DurabilityFactor")),
      materialFactor: toInt(row.get("MaterialQualityFactor")),
      maxLevelScaling: toInt(row.get("MaxAdjustableJobLevel")),
      notebook:
        notebookRows.get(toInt(row.get("RecipeNotebookList"))) ?? 0,
      displayPriority: toInt(row.get("DisplayPriority")),
    };
  }

  return recipes;
}

/** Base values that the factors are applied to at simulation time. */
export function buildRecipeLevels(sheets: SheetBundle): Record<string, RecipeLevelRecord> {
  const levels: Record<string, RecipeLevelRecord> = {};
  for (const row of sheets.RecipeLevelTable.rows) {
    levels[String(row.key)] = {
      jobLevel: toInt(row.get("ClassJobLevel")),
      maxProgress: toInt(row.get("Difficulty")),
      maxQuality: toInt(row.get("Quality")),
      maxDurability: toInt(row.get("Durability")),
      progressDiv: toInt(row.get("ProgressDivider")),
      qualityDiv: toInt(row.get("QualityDivider")),
      progressMod: toInt(row.get("ProgressModifier")),
      qualityMod: toInt(row.get("QualityModifier")),
      conditions: toInt(row.get("ConditionsFlag")),
      stars: toInt(row.get("Stars")),
    };
  }
  return levels;
}

export function buildCraftTypes(sheets: SheetBundle): Record<string, string> {
  const craftTypes: Record<string, string> = {};
  for (const row of sheets.CraftType.rows) {
    craftTypes[String(row.key)] = row.get("Name");
  }
  return craftTypes;
}

/** Materia grade labels, index 0 = 壹型 … index 11 = 拾貳型. */
const MATERIA_GRADE_LABELS = [
  "壹型",
  "貳型",
  "參型",
  "肆型",
  "伍型",
  "陸型",
  "柒型",
  "捌型",
  "玖型",
  "拾型",
  "拾壹型",
  "拾貳型",
] as const;

export function buildMateria(sheets: SheetBundle): Record<string, MateriaRecord> {
  const materia: Record<string, MateriaRecord> = {};
  for (const row of sheets.Materia.rows) {
    const param = toInt(row.get("BaseParam"));
    if (!STAT_PARAM_SET.has(param)) continue;
    const tiers: MateriaTier[] = [];
    for (let i = 0; i < 16; i += 1) {
      const item = toInt(row.get(`Item[${i}]`));
      if (item <= 0) continue;
      const itemRow = sheets.Item.row(item);
      tiers.push({
        item,
        value: toInt(row.get(`Value[${i}]`)),
        grade: i + 1,
        gradeLabel: MATERIA_GRADE_LABELS[i] ?? `${i + 1}型`,
        itemLevel: toInt(itemRow?.get("LevelItem")),
      });
    }
    // "名匠魔晶石壹型" -> "名匠"; the six stats use 名匠/巨匠/魔匠/器識/達識/博識.
    const firstItem = tiers[0]?.item;
    const firstName = firstItem
      ? (sheets.Item.row(firstItem)?.get("Name") ?? "")
      : "";

    materia[String(param)] = {
      stat: param as StatParam,
      name: sheets.BaseParam.row(param)?.get("Name") ?? String(param),
      shortName: firstName.split("魔晶石")[0] ?? "",
      tiers,
    };
  }
  return materia;
}

/** Food/medicine effects keyed by the item that grants them. */
function buildConsumables(
  sheets: SheetBundle,
  ids: ReadonlySet<number>,
  filterGroup: number,
): Record<string, ConsumableRecord> {
  const result: Record<string, ConsumableRecord> = {};

  for (const id of ids) {
    const row = sheets.Item.row(id);
    if (row === undefined || toInt(row.get("FilterGroup")) !== filterGroup) continue;

    const actionRow = sheets.ItemAction.row(toInt(row.get("ItemAction")));
    if (actionRow === undefined) continue;
    const food = sheets.ItemFood.row(toInt(actionRow.get("Data[1]")));
    if (food === undefined) continue;

    const effects: ConsumableEffect[] = [];
    for (let i = 0; i < 3; i += 1) {
      const param = toInt(food.get(`BaseParam[${i}]`));
      if (!STAT_PARAM_SET.has(param)) continue;
      effects.push({
        stat: param as StatParam,
        relative: food.get(`IsRelative[${i}]`) === "True",
        value: toInt(food.get(`Value[${i}]`)),
        max: toInt(food.get(`Max[${i}]`)),
        valueHq: toInt(food.get(`ValueHQ[${i}]`)),
        maxHq: toInt(food.get(`MaxHQ[${i}]`)),
      });
    }

    // Meals and medicines that only touch combat stats are not interesting.
    if (effects.length === 0) continue;

    result[String(id)] = {
      name: row.get("Name"),
      icon: toInt(row.get("Icon")),
      itemLevel: toInt(row.get("LevelItem")),
      canHq: row.get("CanBeHq") === "True",
      effects,
    };
  }

  return result;
}

export function buildFood(
  sheets: SheetBundle,
  ids: ReadonlySet<number>,
): Record<string, ConsumableRecord> {
  return buildConsumables(sheets, ids, FILTER_GROUP_MEAL);
}

export function buildMedicine(
  sheets: SheetBundle,
  ids: ReadonlySet<number>,
): Record<string, ConsumableRecord> {
  return buildConsumables(sheets, ids, FILTER_GROUP_MEDICINE);
}

export function buildGear(sheets: SheetBundle): GearData {
  const statNames: Record<string, string> = {};
  const slotPercent: Record<string, Record<string, number>> = {};
  const ilvlBudget: Record<string, Record<string, number>> = {};

  for (const param of STAT_PARAMS) {
    const baseParam = sheets.BaseParam.row(param);
    statNames[String(param)] = baseParam?.get("Name") ?? String(param);

    for (const [slot, column] of Object.entries(SLOT_PERCENT_COLUMNS)) {
      const percent = toInt(baseParam?.get(column));
      if (percent === 0) continue;
      slotPercent[slot] ??= {};
      slotPercent[slot]![String(param)] = percent;
    }
  }

  for (const row of sheets.ItemLevel.rows) {
    const budget: Record<string, number> = {};
    for (const [param, column] of Object.entries(ILVL_COLUMNS)) {
      budget[param] = toInt(row.get(column));
    }
    ilvlBudget[String(row.key)] = budget;
  }

  return { ilvlBudget, slotPercent, statNames };
}

/** ClassJobCategory columns for the eight crafting jobs, in job-index order. */
const CRAFT_JOB_COLUMNS = [
  "CRP",
  "BSM",
  "ARM",
  "GSM",
  "LTW",
  "WVR",
  "ALC",
  "CUL",
] as const;

/**
 * Slim catalog for the gear builder: only equipable items with a tracked stat,
 * with job eligibility and materia caps precomputed.
 */
export function buildGearItems(
  sheets: SheetBundle,
  items: Readonly<Record<string, ItemRecord>>,
  gear: GearData,
): Record<string, GearItemRecord> {
  const result: Record<string, GearItemRecord> = {};

  for (const [id, item] of Object.entries(items)) {
    if (item.slot === null) continue;
    if (Object.keys(item.stats).length === 0) continue;

    const category = sheets.ClassJobCategory.row(item.jobCategory);
    if (category === undefined) continue;

    const jobs: number[] = [];
    for (const [index, column] of CRAFT_JOB_COLUMNS.entries()) {
      if (category.get(column) === "True") jobs.push(index);
    }
    if (jobs.length === 0) continue;

    const caps: Record<string, number> = {};
    const budget = gear.ilvlBudget[String(item.itemLevel)];
    const percents = gear.slotPercent[item.slot];
    if (budget !== undefined && percents !== undefined) {
      for (const stat of STAT_PARAMS) {
        const percent = percents[String(stat)] ?? 0;
        const value = budget[String(stat)] ?? 0;
        if (percent <= 0 || value <= 0) continue;
        caps[String(stat)] = Math.floor((value * percent) / 1000);
      }
    }

    result[id] = {
      name: item.name,
      icon: item.icon,
      slot: item.slot,
      itemLevel: item.itemLevel,
      level: item.level,
      canHq: item.canHq,
      materiaSlots: item.materiaSlots,
      advancedMelding: item.advancedMelding,
      jobs,
      stats: item.stats,
      ...(item.statsHq ? { statsHq: item.statsHq } : {}),
      caps,
    };
  }

  return result;
}

/** `Action.ActionCategory` for crafting buffs (儉約, 崇敬, 闊步, 改革, …). */
const CRAFT_BUFF_ACTION_CATEGORY = 7;

/** `ClassJobCategory` rows 9-16 are CRP..CUL; used when `ClassJob` is 0. */
const CRAFT_JOB_CATEGORY_BASE = 9;

/**
 * `CraftAction` stores 8 rows per action (one per job) plus deprecated rows
 * whose `ClassJob` is -1. Deprecated rows must not leak into `actions.json`.
 */
export function buildActions(
  sheets: SheetBundle,
): Record<string, CraftActionRecord> {
  interface Draft {
    readonly name: string;
    readonly source: "craftAction" | "action";
    readonly rows: SheetRow[];
  }

  const drafts = new Map<string, Draft>();

  const add = (row: SheetRow, source: Draft["source"]): void => {
    const name = row.get("Name")?.trim() ?? "";
    if (name === "") return;

    const classJob = toInt(row.get("ClassJob"));
    if (source === "craftAction") {
      // 201 deprecated rows use ClassJob = -1; skip them before grouping.
      if (classJob === -1) return;
    } else {
      if (classJob < 8 || classJob > 15) return;
      if (toInt(row.get("ActionCategory")) !== CRAFT_BUFF_ACTION_CATEGORY) return;
    }

    const draft = drafts.get(name);
    if (draft === undefined) {
      drafts.set(name, { name, source, rows: [row] });
    } else {
      draft.rows.push(row);
    }
  };

  for (const row of sheets.CraftAction.rows) add(row, "craftAction");
  for (const row of sheets.Action.rows) add(row, "action");

  const jobIndexOf = (row: SheetRow): number => {
    const classJob = toInt(row.get("ClassJob"));
    if (classJob >= 8 && classJob <= 15) return classJob - 8;
    // 冒進 has ClassJob = 0; its eight rows are identified by ClassJobCategory.
    const category = toInt(row.get("ClassJobCategory"));
    if (category >= CRAFT_JOB_CATEGORY_BASE && category < CRAFT_JOB_CATEGORY_BASE + 8) {
      return category - CRAFT_JOB_CATEGORY_BASE;
    }
    return -1;
  };

  const actions: Record<string, CraftActionRecord> = {};
  for (const draft of drafts.values()) {
    const first = draft.rows[0];
    if (first === undefined) continue;

    const icons: Record<string, number> = {};
    for (const row of draft.rows) {
      const job = jobIndexOf(row);
      const icon = toInt(row.get("Icon"));
      if (job >= 0 && icon > 0) icons[String(job)] = icon;
    }

    const id =
      draft.source === "craftAction"
        ? toInt(first.get("CRP")) || Math.min(...draft.rows.map((row) => row.key))
        : Math.min(...draft.rows.map((row) => row.key));
    const cost =
      draft.source === "craftAction"
        ? toInt(first.get("Cost"))
        : toInt(first.get("PrimaryCostValue"));

    actions[String(id)] = {
      id,
      name: draft.name,
      description:
        draft.source === "craftAction" ? first.get("Description") : "",
      icon: icons["0"] ?? toInt(first.get("Icon")),
      icons,
      level: toInt(first.get("ClassJobLevel")),
      cost,
      specialist:
        draft.source === "craftAction" &&
        first.get("Specialist") === "True",
    };
  }

  return Object.fromEntries(
    Object.entries(actions).sort(
      ([, a], [, b]) => a.level - b.level || a.id - b.id,
    ),
  );
}

/** Player level -> effective recipe level, for level-scaled recipes. */
export function buildLevelSync(sheets: SheetBundle): Record<string, number> {
  const sync: Record<string, number> = {};
  for (const row of sheets.GathererCrafterLvAdjustTable.rows) {
    sync[String(row.key)] = toInt(row.get("RecipeLevel"));
  }
  return sync;
}

export function buildGathering(sheets: SheetBundle): Dataset["gathering"] {
  const placeNameOf = (id: number): string =>
    id > 0 ? (sheets.PlaceName.row(id)?.get("Name") ?? "") : "";
  // GatheringItem row id -> item id.
  const gatheringItemToItem = new Map<number, number>();
  for (const row of sheets.GatheringItem.rows) {
    const id = toInt(row.get("Item"));
    if (id > 0) gatheringItemToItem.set(row.key, id);
  }

  const base = sheets.GatheringPointBase;
  const fishingBases = new Set<number>();
  for (const row of base.rows) {
    if (FISHING_GATHERING_TYPES.has(toInt(row.get("GatheringType")))) fishingBases.add(row.key);
  }

  interface MapSource {
    readonly id: string;
    readonly territory: number;
    readonly name: string;
    readonly size: number;
    readonly offsetX: number;
    readonly offsetY: number;
    readonly priority: number;
    readonly priorityCategory: number;
  }

  const mapsByTerritory = new Map<number, MapSource[]>();
  const mapsByName = new Map<string, MapSource[]>();
  for (const row of sheets.Map.rows) {
    if (row.get("IsEvent") === "True") continue;
    const id = row.get("Id");
    if (id === "" || id === "default/00") continue;
    const mapTerritory = toInt(row.get("TerritoryType"));
    if (mapTerritory === 0) continue;
    const name = placeNameOf(toInt(row.get("PlaceName")));
    const source: MapSource = {
      id,
      territory: mapTerritory,
      name,
      size: toInt(row.get("SizeFactor")),
      offsetX: toInt(row.get("OffsetX")),
      offsetY: toInt(row.get("OffsetY")),
      priority: toInt(row.get("PriorityUI")),
      priorityCategory: toInt(row.get("PriorityCategoryUI")),
    };
    const territoryList = mapsByTerritory.get(mapTerritory);
    if (territoryList === undefined) mapsByTerritory.set(mapTerritory, [source]);
    else territoryList.push(source);
    if (name !== "") {
      const nameList = mapsByName.get(name);
      if (nameList === undefined) mapsByName.set(name, [source]);
      else nameList.push(source);
    }
  }

  const pickMap = (list: readonly MapSource[] | undefined): MapSource | undefined =>
    list
      ?.slice()
      .sort(
        (a, b) =>
          b.priority - a.priority ||
          b.priorityCategory - a.priorityCategory ||
          a.id.localeCompare(b.id),
      )[0];

  // 929/939 are Diadem sub-territories without their own Map rows; fall back to
  // the map with the same display name (雲冠群島 → 901's a2fx/00).
  const mapFor = (territory: number, name: string): MapSource | undefined =>
    pickMap(mapsByTerritory.get(territory)) ?? pickMap(mapsByName.get(name));

  interface MutableMeta {
    name: string;
    icon: number;
    itemLevel: number;
    canHq: boolean;
    minLevel: number;
    maxLevel: number;
    types: Set<number>;
    timed: boolean;
    ephemeral: boolean;
    untimed: boolean;
    pointCount: number;
    territories: Map<number, { name: string; parent: string }>;
    notebooks: Map<string, GatheringNotebookRecord>;
  }

  const points: Record<string, GatheringPointRecord> = {};
  const items: Record<string, number[]> = {};
  const meta = new Map<number, MutableMeta>();

  for (const point of sheets.GatheringPoint.rows) {
    const territory = toInt(point.get("TerritoryType"));
    // Quest/event/Diadem nodes have no usable fixed location, so the gathering
    // notebook only keeps open-world points (see agent-docs/04).
    if (SPECIAL_GATHERING_TERRITORIES.has(territory)) continue;

    const baseRow = base.row(toInt(point.get("GatheringPointBase")));
    if (baseRow === undefined || fishingBases.has(baseRow.key)) continue;

    const pointItems = new Set<number>();
    for (let i = 0; i < 8; i += 1) {
      const item = gatheringItemToItem.get(toInt(baseRow.get(`Item[${i}]`)));
      if (item === undefined) continue;
      const itemRow = sheets.Item.row(item);
      if (itemRow === undefined || itemRow.get("Name") === "") continue;
      pointItems.add(item);
    }
    if (pointItems.size === 0) continue;

    const territoryRow = sheets.TerritoryType.row(territory);
    // TerritoryType.PlaceName is the map (中拉諾西亞); PlaceNameRegion is the
    // parent used to group the map filter (拉諾西亞). PlaceNameZone is a
    // fallback for rows whose region is blank.
    const territoryPlace = toInt(territoryRow?.get("PlaceName"));
    const territoryName = placeNameOf(territoryPlace);
    if (territoryName === "") continue;
    const parentName =
      placeNameOf(toInt(territoryRow?.get("PlaceNameRegion"))) ||
      placeNameOf(toInt(territoryRow?.get("PlaceNameZone"))) ||
      territoryName;

    const subCategoryId = toInt(point.get("GatheringSubCategory"));
    const subCategoryRow = sheets.GatheringSubCategory.row(subCategoryId);
    const notebookName = subCategoryRow?.get("FolkloreBook") ?? "";
    const notebookDivision = toInt(subCategoryRow?.get("Division"));
    const notebook: GatheringNotebookRecord | null =
      subCategoryRow !== undefined && notebookName !== ""
        ? {
            id: subCategoryId,
            name: notebookName,
            division: notebookDivision,
            gatheringType: toInt(subCategoryRow.get("GatheringType")),
          }
        : null;
    // The open-world "重建伊修加爾德" nodes are gone from the game; only the
    // 雲冠群島 (Diadem) versions are still valid.
    if (
      (notebookName.startsWith("重建伊修加爾德") || notebookDivision === 2006) &&
      territoryName !== "雲冠群島"
    ) {
      continue;
    }

    const windows: GatheringWindow[] = [];
    const transient = sheets.GatheringPointTransient.row(point.key);
    if (transient !== undefined) {
      const rarePop = sheets.GatheringRarePopTimeTable.row(
        toInt(transient.get("GatheringRarePopTimeTable")),
      );
      if (rarePop !== undefined) {
        for (let i = 0; i < 3; i += 1) {
          const start = toInt(rarePop.get(`StartTime[${i}]`));
          const duration = toInt(rarePop.get(`Duration[${i}]`));
          if (start === 65535 || duration === 0) continue;
          // 160 -> 2 h, 300 -> 3 h (the sheet packs HHMM, so 160 is 1:60).
          const hours = duration === 160 ? 2 : duration === 300 ? 3 : duration / 60;
          windows.push({
            start: start / TIME_SCALE,
            end: start / TIME_SCALE + hours,
            ephemeral: false,
          });
        }
      }

      const ephemeralStart = toInt(transient.get("EphemeralStartTime"));
      const ephemeralEnd = toInt(transient.get("EphemeralEndTime"));
      if (
        ephemeralStart !== 65535 &&
        ephemeralEnd !== 65535 &&
        ephemeralEnd > ephemeralStart
      ) {
        windows.push({
          start: ephemeralStart / TIME_SCALE,
          end: ephemeralEnd / TIME_SCALE,
          ephemeral: true,
        });
      }
    }

    const rawPlace = toInt(point.get("PlaceName"));
    const place = rawPlace > 0 ? rawPlace : territoryPlace > 0 ? territoryPlace : null;
    const placeName = placeNameOf(place ?? 0) || territoryName;

    const gatheringType = toInt(baseRow.get("GatheringType"));
    const level = toInt(baseRow.get("GatheringLevel"));

    const mapSource = mapFor(territory, territoryName);
    const exported = sheets.ExportedGatheringPoint.row(baseRow.key);
    let map: GatheringMapRecord | null = null;
    if (mapSource !== undefined && exported !== undefined && mapSource.size > 0) {
      const worldX = Number(exported.get("X"));
      const worldY = Number(exported.get("Y"));
      if (Number.isFinite(worldX) && Number.isFinite(worldY) && (worldX !== 0 || worldY !== 0)) {
        // xivapi MapCoordinates.md: the 2048×2048 texture pixel is
        //   (world + offset) / 100 * sizeFactor + 1024
        // and the in-game coordinate is pixel / sizeFactor * 2 + 1.
        // The marker must use the pixel percentage of the image, not the
        // in-game 0–100 coordinate (they are not the same scale).
        const pixel = (world: number, offset: number): number =>
          ((world + offset) / 100) * mapSource.size + 1024;
        const pixelX = pixel(worldX, mapSource.offsetX);
        const pixelY = pixel(worldY, mapSource.offsetY);
        map = {
          id: mapSource.id,
          name: mapSource.name === "" ? territoryName : mapSource.name,
          x: (pixelX / mapSource.size) * 2 + 1,
          y: (pixelY / mapSource.size) * 2 + 1,
          imageX: (pixelX / 2048) * 100,
          imageY: (pixelY / 2048) * 100,
          radius:
            (Math.max(0, toInt(exported.get("Radius"))) * mapSource.size) / 2048,
        };
      }
    }

    points[String(point.key)] = {
      gatheringType,
      gatheringTypeName: sheets.GatheringType.row(gatheringType)?.get("Name") ?? "",
      level,
      territory,
      territoryName,
      parentName,
      place,
      placeName,
      notebook,
      map,
      windows,
    };

    for (const item of pointItems) {
      const itemRow = sheets.Item.require(item);
      let record = meta.get(item);
      if (record === undefined) {
        record = {
          name: itemRow.get("Name"),
          icon: toInt(itemRow.get("Icon")),
          itemLevel: toInt(itemRow.get("LevelItem")),
          canHq: itemRow.get("CanBeHq") === "True",
          minLevel: level,
          maxLevel: level,
          types: new Set(),
          timed: false,
          ephemeral: false,
          untimed: false,
          pointCount: 0,
          territories: new Map(),
          notebooks: new Map(),
        };
        meta.set(item, record);
      }
      record.minLevel = Math.min(record.minLevel, level);
      record.maxLevel = Math.max(record.maxLevel, level);
      record.types.add(gatheringType);
      record.pointCount += 1;
      record.territories.set(territory, { name: territoryName, parent: parentName });
      if (notebook !== null) {
        record.notebooks.set(`${notebook.division}|${notebook.name}`, notebook);
      }
      if (windows.length === 0) {
        record.untimed = true;
      } else {
        record.timed = true;
        if (windows.some((window) => window.ephemeral)) record.ephemeral = true;
      }
    }

    for (const item of pointItems) {
      const key = String(item);
      if (items[key] === undefined) items[key] = [];
      items[key].push(point.key);
    }
  }

  const metaOut: Record<string, GatheringItemRecord> = {};
  for (const [item, record] of meta) {
    metaOut[String(item)] = {
      name: record.name,
      icon: record.icon,
      itemLevel: record.itemLevel,
      canHq: record.canHq,
      minLevel: record.minLevel,
      maxLevel: record.maxLevel,
      types: [...record.types].sort((a, b) => a - b),
      timed: record.timed,
      ephemeral: record.ephemeral,
      untimed: record.untimed,
      pointCount: record.pointCount,
      territories: [...record.territories]
        .map(([id, territory]) => ({
          id,
          name: territory.name,
          parent: territory.parent,
        }))
        .sort(
          (a, b) =>
            a.parent.localeCompare(b.parent, "zh-Hant") ||
            a.name.localeCompare(b.name, "zh-Hant") ||
            a.id - b.id,
        ),
      notebooks: [...record.notebooks.values()].sort(
        (a, b) =>
          a.division - b.division ||
          a.gatheringType - b.gatheringType ||
          a.id - b.id ||
          a.name.localeCompare(b.name, "zh-Hant"),
      ),
    };
  }

  for (const ids of Object.values(items)) ids.sort((a, b) => a - b);

  return { points, items, meta: metaOut };
}

export function buildWks(
  sheets: SheetBundle,
  recipes: Readonly<Record<string, RecipeRecord>>,
): Record<string, WksMissionRecord> {
  const missions: Record<string, WksMissionRecord> = {};

  for (const row of sheets.WKSMissionUnit.rows) {
    const recipeSheet = sheets.WKSMissionRecipe.row(toInt(row.get("WKSMissionRecipe")));
    const recipeIds: number[] = [];
    if (recipeSheet !== undefined) {
      for (let i = 0; i < 5; i += 1) {
        const id = toInt(recipeSheet.get(`Recipe[${i}]`));
        if (id > 0 && recipes[String(id)] !== undefined) recipeIds.push(id);
      }
    }
    if (recipeIds.length === 0) continue;

    const jobCategories: number[] = [];
    for (let i = 0; i < 2; i += 1) {
      const id = toInt(row.get(`ClassJobCategory[${i}]`));
      if (id > 0) jobCategories.push(id);
    }

    const craftTypes = new Set<number>();
    const items = new Set<number>();
    for (const id of recipeIds) {
      const recipe = recipes[String(id)];
      if (recipe === undefined) continue;
      craftTypes.add(recipe.job);
      items.add(recipe.item);
    }

    const conditionId = toInt(row.get("WKSMissionLotterySpecialCond"));
    const conditionRow = sheets.WKSMissionLotterySpecialCond.row(conditionId);
    const weather = toInt(conditionRow?.get("WeatherRequired"));
    const windowStart = toInt(conditionRow?.get("StartTimeHour"));
    const windowEnd = toInt(conditionRow?.get("EndTimeHour"));

    missions[String(row.key)] = {
      name: row.get("Name"),
      jobCategories,
      craftTypes: [...craftTypes].sort((a, b) => a - b),
      items: [...items].sort((a, b) => a - b),
      recipes: recipeIds,
      levelGroup: toInt(row.get("LevelGroup")),
      grade: GRADES[toInt(row.get("LevelGroup"))] ?? "",
      condition: conditionId,
      weather: weather > 0 ? weather : null,
      window: windowEnd > windowStart ? { start: windowStart, end: windowEnd } : null,
      lockedBehind: toInt(row.get("LockedBehind")),
      isSpecialQuest: row.get("IsSpecialQuest") === "True",
      missionTime: toInt(row.get("MissionTime")),
    };
  }

  return missions;
}

export function buildDataset(sheets: SheetBundle): Dataset {
  const itemIds = buildItemIds(sheets);
  const items = buildItems(sheets, itemIds);
  const notebook = buildNotebookDivisions(sheets);
  const recipes = buildRecipes(sheets, itemIds, notebook.rowToDivision);
  const actions = buildActions(sheets);
  const gear = buildGear(sheets);
  const gearItems = buildGearItems(sheets, items, gear);
  const materia = buildMateria(sheets);
  const food = buildFood(sheets, itemIds);
  const medicine = buildMedicine(sheets, itemIds);
  const gathering = buildGathering(sheets);
  const wks = buildWks(sheets, recipes);

  return {
    manifest: {
      version: 2,
      generatedAt: new Date().toISOString(),
      counts: {
        items: Object.keys(items).length,
        recipes: Object.keys(recipes).length,
        actions: Object.keys(actions).length,
        gearItems: Object.keys(gearItems).length,
        materia: Object.keys(materia).length,
        food: Object.keys(food).length,
        medicine: Object.keys(medicine).length,
        gatheringPoints: Object.keys(gathering.points).length,
        gatheringItems: Object.keys(gathering.items).length,
        wksMissions: Object.keys(wks).length,
      },
    },
    items,
    recipes,
    rlvls: buildRecipeLevels(sheets),
    craftTypes: buildCraftTypes(sheets),
    actions,
    materia,
    gear,
    gearItems,
    levelSync: buildLevelSync(sheets),
    food,
    medicine,
    gathering,
    wks,
    notebookDivisions: notebook.list,
  };
}
