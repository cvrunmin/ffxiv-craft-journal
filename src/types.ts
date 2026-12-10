/** Shapes produced by `tool/data_processor` (`src/search-index.ts`). */

/** One `NotebookDivision` row offered in the recipe list filter. */
export interface NotebookDivision {
  readonly id: number;
  readonly name: string;
  readonly category: string;
  readonly openingLevel: number;
}

export interface RecipeSearchItem {
  readonly id: number;
  readonly item: number;
  readonly name: string;
  readonly icon: number;
  readonly rlvl: number;
  readonly job: number;
  readonly jobLevel: number;
  readonly stars: number;
  readonly notebook: number;
  /** Recipe.DisplayPriority (game order for divisions like 重建伊修加爾德). */
  readonly displayPriority: number;
}

/** Recipe fields used by the simulator; loaded separately from search-recipes. */
export interface SimIngredient {
  readonly item: number;
  readonly amount: number;
}

export interface SimIngredientItem {
  readonly name: string;
  readonly icon: number;
  readonly itemLevel: number;
  readonly canHq: boolean;
  readonly isCrystal: boolean;
  readonly isUntradable: boolean;
}

export interface SimRecipe {
  readonly id: number;
  readonly item: number;
  readonly name: string;
  readonly icon: number;
  readonly job: number;
  readonly jobLevel: number;
  readonly stars: number;
  readonly rlvl: number;
  readonly requiredQuality: number;
  readonly expert: boolean;
  readonly conditions: number;
  readonly progressFactor: number;
  readonly qualityFactor: number;
  readonly durabilityFactor: number;
  readonly materialFactor: number;
  readonly maxLevelScaling: number;
  readonly reqCraftsmanship: number;
  readonly reqControl: number;
  readonly isUntradable: boolean;
  readonly ingredients: readonly SimIngredient[];
}

export interface WksSearchItem {
  readonly id: number;
  readonly name: string;
  readonly icon: number;
}

export interface WksSearchRecipe {
  readonly id: number;
  readonly name: string;
  readonly icon: number;
  readonly job: number;
  readonly jobLevel: number;
  readonly stars: number;
}

export interface WksSearchMission {
  readonly id: number;
  readonly name: string;
  /** 0 = 渴望灣, 1 = 行星法恩娜, 2/3 = not released yet. */
  readonly planet: number;
  readonly grade: string;
  readonly craftTypes: readonly number[];
  readonly recipes: readonly WksSearchRecipe[];
  readonly items: readonly WksSearchItem[];
  readonly window: { readonly start: number; readonly end: number } | null;
  readonly weather: number | null;
  readonly lockedBehind: number;
  readonly isSpecialQuest: boolean;
}

export type CraftTypes = Readonly<Record<string, string>>;

/** One materia grade (`materia.json`). */
export interface MateriaTier {
  readonly item: number;
  readonly value: number;
  /** 1 = 壹型 … 12 = 拾貳型. */
  readonly grade: number;
  readonly gradeLabel: string;
  /** Materia item level; the gear must be at least this iLvl. */
  readonly itemLevel: number;
}

export interface MateriaRecord {
  readonly stat: number;
  readonly name: string;
  /** 魔晶石簡稱, e.g. 名匠 / 巨匠 / 魔匠. */
  readonly shortName: string;
  readonly tiers: readonly MateriaTier[];
}

/** `gear-items.json.slot`; `ring` covers both ring slots. */
export type GearItemSlot =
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

export type GearSlotId =
  | "mainHand"
  | "offHand"
  | "head"
  | "body"
  | "hands"
  | "legs"
  | "feet"
  | "ears"
  | "neck"
  | "wrist"
  | "ringR"
  | "ringL";

export interface GearItem {
  readonly id: number;
  readonly name: string;
  readonly icon: number;
  readonly slot: GearItemSlot;
  readonly itemLevel: number;
  readonly level: number;
  readonly canHq: boolean;
  readonly materiaSlots: number;
  readonly advancedMelding: boolean;
  readonly jobs: readonly number[];
  readonly stats: Readonly<Record<string, number>>;
  readonly statsHq?: Readonly<Record<string, number>>;
  readonly caps: Readonly<Record<string, number>>;
}

export interface GearMeld {
  readonly stat: number;
  readonly grade: number;
}

export interface GearSelection {
  readonly itemId: number;
  readonly hq: boolean;
  readonly melds: readonly (GearMeld | null)[];
}

export type GearSelectionMap = Partial<Record<GearSlotId, GearSelection>>;

export interface ActionRecord {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly icon: number;
  readonly icons: Readonly<Record<string, number>>;
  readonly level: number;
  readonly cost: number;
  readonly specialist: boolean;
}

export interface ConsumableEffect {
  readonly stat: number;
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

export interface GatheringWindow {
  readonly start: number;
  readonly end: number;
  /** Weather-gated ephemeral node (傳說採集點). */
  readonly ephemeral: boolean;
}

/** A `GatheringSubCategory` row used by the notebook filter. */
export interface GatheringNotebook {
  readonly id: number;
  readonly name: string;
  readonly division: number;
  /** `GatheringSubCategory.GatheringType` (0–3). */
  readonly gatheringType: number;
}

export interface GatheringMapRecord {
  readonly id: string;
  readonly name: string;
  /** In-game map coordinates in 0–100. */
  readonly x: number;
  readonly y: number;
  /** Marker position in percent of the 2048×2048 map image. */
  readonly imageX: number;
  readonly imageY: number;
  /** Marker radius in percent of the map image. */
  readonly radius: number;
}

export interface GatheringPointRecord {
  readonly gatheringType: number;
  readonly gatheringTypeName: string;
  readonly level: number;
  readonly territory: number;
  readonly territoryName: string;
  /** Parent region used to group the map filter. */
  readonly parentName: string;
  readonly place: number | null;
  readonly placeName: string;
  readonly notebook: GatheringNotebook | null;
  readonly map: GatheringMapRecord | null;
  readonly windows: readonly GatheringWindow[];
}

export interface GatheringData {
  readonly points: Readonly<Record<string, GatheringPointRecord>>;
  readonly items: Readonly<Record<string, readonly number[]>>;
}

export interface GatheringSearchTerritory {
  readonly id: number;
  readonly name: string;
  /** Parent region for `<optgroup>` grouping. */
  readonly parent: string;
}

/** One row of `gathering-items.json`: the search list payload. */
export interface GatheringSearchItem {
  readonly id: number;
  readonly name: string;
  readonly icon: number;
  readonly itemLevel: number;
  readonly canHq: boolean;
  readonly minLevel: number;
  readonly maxLevel: number;
  /** GatheringType ids (0 採掘, 1 碎石, 2 採伐, 3 割草). */
  readonly types: readonly number[];
  readonly timed: boolean;
  readonly ephemeral: boolean;
  readonly untimed: boolean;
  readonly pointCount: number;
  readonly territories: readonly GatheringSearchTerritory[];
  readonly notebooks: readonly GatheringNotebook[];
}

export type MaterialSourceKind =
  | "fishing"
  | "wks"
  | "friendly"
  | "merchant"
  | "quest"
  | "scrips"
  | "fate"
  | "seals"
  | "tribeMerchant"
  | "remaining";

export interface MaterialSource {
  readonly kind: MaterialSourceKind;
}
