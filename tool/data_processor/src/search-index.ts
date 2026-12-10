/**
 * Compact lists that the search pages load instead of the full datasets:
 * `recipes.json` + `items.json` together are ~8 MB, while the two lists below
 * only carry what a result row renders.
 */
import type { Dataset, GatheringItemRecord } from "./extract.ts";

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

export function buildRecipeSearchList(dataset: Dataset): RecipeSearchItem[] {
  const items: RecipeSearchItem[] = [];

  for (const [id, recipe] of Object.entries(dataset.recipes)) {
    const item = dataset.items[String(recipe.item)];
    if (item === undefined) continue;
    items.push({
      id: Number(id),
      item: recipe.item,
      name: item.name,
      icon: item.icon,
      rlvl: recipe.rlvl,
      job: recipe.job,
      jobLevel: recipe.jobLevel,
      stars: recipe.stars,
      notebook: recipe.notebook,
      displayPriority: recipe.displayPriority,
    });
  }

  // Lowest level first (the list shows jobLevel + stars), then rlvl and id
  // keep the order stable.
  items.sort(
    (a, b) =>
      a.jobLevel - b.jobLevel ||
      a.stars - b.stars ||
      a.rlvl - b.rlvl ||
      a.id - b.id,
  );
  return items;
}


/** One row of `gathering-items.json`, loaded by the gathering notebook. */
export interface GatheringSearchItem extends GatheringItemRecord {
  readonly id: number;
}

export function buildGatheringSearchList(dataset: Dataset): GatheringSearchItem[] {
  return Object.entries(dataset.gathering.meta)
    .map(([id, meta]) => ({ id: Number(id), ...meta }))
    .sort((a, b) => {
      // General items first, by level; then the special notebook categories in
      // GatheringSubCategory order (Division → GatheringType 0–3 → row id).
      const aBook = a.notebooks[0];
      const bBook = b.notebooks[0];
      if (aBook === undefined && bBook !== undefined) return -1;
      if (aBook !== undefined && bBook === undefined) return 1;
      if (aBook !== undefined && bBook !== undefined) {
        const notebookOrder =
          aBook.division - bBook.division ||
          aBook.gatheringType - bBook.gatheringType ||
          aBook.id - bBook.id;
        if (notebookOrder !== 0) return notebookOrder;
      }
      return (
        a.minLevel - b.minLevel ||
        a.name.localeCompare(b.name, "zh-Hant") ||
        a.id - b.id
      );
    });
}

/** Recipe data needed by the simulator; kept out of the search-page payload. */
export interface SimIngredientRecord {
  readonly item: number;
  readonly amount: number;
}

export interface SimIngredientItemRecord {
  readonly name: string;
  readonly icon: number;
  readonly itemLevel: number;
  readonly canHq: boolean;
  readonly isCrystal: boolean;
  readonly isUntradable: boolean;
}

export interface SimRecipeRecord {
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
  readonly ingredients: readonly SimIngredientRecord[];
}

export function buildSimRecipeList(dataset: Dataset): SimRecipeRecord[] {
  const recipes: SimRecipeRecord[] = [];
  for (const [id, recipe] of Object.entries(dataset.recipes)) {
    const item = dataset.items[String(recipe.item)];
    if (item === undefined) continue;
    const ingredients: SimIngredientRecord[] = recipe.ingredients
      .filter((ingredient) => dataset.items[String(ingredient.item)] !== undefined)
      .map((ingredient) => ({ item: ingredient.item, amount: ingredient.amount }));
    recipes.push({
      id: Number(id),
      item: recipe.item,
      name: item.name,
      icon: item.icon,
      job: recipe.job,
      jobLevel: recipe.jobLevel,
      stars: recipe.stars,
      rlvl: recipe.rlvl,
      requiredQuality: recipe.requiredQuality,
      expert: recipe.expert,
      conditions: recipe.conditions,
      progressFactor: recipe.progressFactor,
      qualityFactor: recipe.qualityFactor,
      durabilityFactor: recipe.durabilityFactor,
      materialFactor: recipe.materialFactor,
      maxLevelScaling: recipe.maxLevelScaling,
      reqCraftsmanship: recipe.reqCraftsmanship,
      reqControl: recipe.reqControl,
      isUntradable: item.isUntradable,
      ingredients,
    });
  }
  recipes.sort((a, b) => a.id - b.id);
  return recipes;
}

/** Metadata for every item that appears as a recipe ingredient. */
export function buildSimIngredientItems(
  dataset: Dataset,
): Record<string, SimIngredientItemRecord> {
  const result: Record<string, SimIngredientItemRecord> = {};
  for (const recipe of Object.values(dataset.recipes)) {
    for (const ingredient of recipe.ingredients) {
      const key = String(ingredient.item);
      if (result[key] !== undefined) continue;
      const item = dataset.items[key];
      if (item === undefined) continue;
      result[key] = {
        name: item.name,
        icon: item.icon,
        itemLevel: item.itemLevel,
        canHq: item.canHq,
        // ItemUICategory 59 = crystals/shards/clusters.
        isCrystal: item.category === 59,
        isUntradable: item.isUntradable,
      };
    }
  }
  return result;
}

/** Planet id for a stellar mission: 0 渴望灣, 1 法恩娜, 2/3 not released yet. */
export function planetOf(missionId: number): number {
  if (missionId < 545) return 0;
  if (missionId < 1040) return 1;
  if (missionId < 1370) return 2;
  return 3;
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

export function buildWksSearchList(dataset: Dataset): WksSearchMission[] {
  const missions: WksSearchMission[] = [];

  for (const [id, mission] of Object.entries(dataset.wks)) {
    const items: WksSearchItem[] = [];
    for (const itemId of mission.items) {
      const item = dataset.items[String(itemId)];
      if (item === undefined) continue;
      items.push({ id: itemId, name: item.name, icon: item.icon });
    }

    const recipes: WksSearchRecipe[] = [];
    for (const recipeId of mission.recipes) {
      const recipe = dataset.recipes[String(recipeId)];
      if (recipe === undefined) continue;
      const item = dataset.items[String(recipe.item)];
      if (item === undefined) continue;
      recipes.push({
        id: recipeId,
        name: item.name,
        icon: item.icon,
        job: recipe.job,
        jobLevel: recipe.jobLevel,
        stars: recipe.stars,
      });
    }

    missions.push({
      id: Number(id),
      name: mission.name,
      planet: planetOf(Number(id)),
      grade: mission.grade,
      craftTypes: mission.craftTypes,
      recipes,
      items,
      window: mission.window,
      weather: mission.weather,
      lockedBehind: mission.lockedBehind,
      isSpecialQuest: mission.isSpecialQuest,
    });
  }

  missions.sort((a, b) => a.id - b.id);
  return missions;
}
