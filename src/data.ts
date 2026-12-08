import type {
  ActionRecord,
  ConsumableRecord,
  CraftTypes,
  GatheringData,
  GatheringSearchItem,
  GearItem,
  MateriaRecord,
  MaterialSource,
  NotebookDivision,
  RecipeSearchItem,
  SimIngredientItem,
  SimRecipe,
  WksSearchMission,
} from "./types.ts";
import type { RecipeLevelRecord } from "./sim/types.ts";

export type {
  CraftTypes,
  GearItem,
  MateriaRecord,
  MaterialSource,
  NotebookDivision,
  RecipeSearchItem,
  WksSearchItem,
  WksSearchMission,
} from "./types.ts";
const DATA_BASE = new URL(import.meta.env.BASE_URL, document.baseURI);

async function fetchJson<T>(name: string): Promise<T> {
  const response = await fetch(new URL(`data/${name}`, DATA_BASE));
  if (!response.ok) {
    throw new Error(`${name}: HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

let recipesPromise: Promise<RecipeSearchItem[]> | undefined;
let wksPromise: Promise<WksSearchMission[]> | undefined;
let craftTypesPromise: Promise<CraftTypes> | undefined;
let notebookDivisionsPromise: Promise<NotebookDivision[]> | undefined;
let gearItemsPromise: Promise<GearItem[]> | undefined;
let materiaPromise: Promise<Record<string, MateriaRecord>> | undefined;
let actionsPromise: Promise<ActionRecord[]> | undefined;
let simRecipesPromise: Promise<SimRecipe[]> | undefined;
let simIngredientItemsPromise: Promise<Record<string, SimIngredientItem>> | undefined;
let rlvlsPromise: Promise<Record<string, RecipeLevelRecord>> | undefined;
let levelSyncPromise: Promise<Record<string, number>> | undefined;
let foodPromise: Promise<Record<string, ConsumableRecord>> | undefined;
let gatheringPromise: Promise<GatheringData> | undefined;
let gatheringItemsPromise: Promise<GatheringSearchItem[]> | undefined;
let materialSourcesPromise: Promise<Record<string, MaterialSource>> | undefined;
let medicinePromise: Promise<Record<string, ConsumableRecord>> | undefined;

export function loadRecipes(): Promise<RecipeSearchItem[]> {
  recipesPromise ??= fetchJson<RecipeSearchItem[]>("search-recipes.json");
  return recipesPromise;
}

export function loadWks(): Promise<WksSearchMission[]> {
  wksPromise ??= fetchJson<WksSearchMission[]>("search-wks.json");
  return wksPromise;
}

export function loadCraftTypes(): Promise<CraftTypes> {
  craftTypesPromise ??= fetchJson<CraftTypes>("craft-types.json");
  return craftTypesPromise;
}

export function loadNotebookDivisions(): Promise<NotebookDivision[]> {
  notebookDivisionsPromise ??= fetchJson<NotebookDivision[]>("notebook-divisions.json");
  return notebookDivisionsPromise;
}

export function loadGearItems(): Promise<GearItem[]> {
  gearItemsPromise ??= fetchJson<Record<string, Omit<GearItem, "id">>>(
    "gear-items.json",
  ).then((raw) =>
    Object.entries(raw).map(([id, item]) => ({ id: Number(id), ...item })),
  );
  return gearItemsPromise;
}

export function loadMateria(): Promise<Record<string, MateriaRecord>> {
  materiaPromise ??= fetchJson<Record<string, MateriaRecord>>("materia.json");
  return materiaPromise;
}

export function loadActions(): Promise<ActionRecord[]> {
  actionsPromise ??= fetchJson<Record<string, Omit<ActionRecord, "id">>>(
    "actions.json",
  ).then((raw) =>
    Object.entries(raw).map(([id, action]) => ({ id: Number(id), ...action })),
  );
  return actionsPromise;
}

export function loadRlvls(): Promise<Record<string, RecipeLevelRecord>> {
  rlvlsPromise ??= fetchJson<Record<string, RecipeLevelRecord>>("rlvls.json");
  return rlvlsPromise;
}

export function loadLevelSync(): Promise<Record<string, number>> {
  levelSyncPromise ??= fetchJson<Record<string, number>>("level-sync.json");
  return levelSyncPromise;
}

export function loadSimRecipes(): Promise<SimRecipe[]> {
  simRecipesPromise ??= fetchJson<SimRecipe[]>("sim-recipes.json");
  return simRecipesPromise;
}

export function loadFood(): Promise<Record<string, ConsumableRecord>> {
  foodPromise ??= fetchJson<Record<string, ConsumableRecord>>("food.json");
  return foodPromise;
}

export function loadMedicine(): Promise<Record<string, ConsumableRecord>> {
  medicinePromise ??= fetchJson<Record<string, ConsumableRecord>>("medicine.json");
  return medicinePromise;
}

export function loadSimIngredientItems(): Promise<Record<string, SimIngredientItem>> {
  simIngredientItemsPromise ??=
    fetchJson<Record<string, SimIngredientItem>>("sim-ingredient-items.json");
  return simIngredientItemsPromise;
}

export function loadGathering(): Promise<GatheringData> {
  gatheringPromise ??= fetchJson<GatheringData>("gathering.json");
  return gatheringPromise;
}

export function loadGatheringItems(): Promise<GatheringSearchItem[]> {
  gatheringItemsPromise ??= fetchJson<GatheringSearchItem[]>("gathering-items.json");
  return gatheringItemsPromise;
}

export function loadMaterialSources(): Promise<Record<string, MaterialSource>> {
  materialSourcesPromise ??= fetchJson<Record<string, MaterialSource>>("material-sources.json");
  return materialSourcesPromise;
}
