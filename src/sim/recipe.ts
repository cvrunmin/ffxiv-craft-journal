import type { SimIngredientItem, SimRecipe } from "../types.ts";
import type {
  RecipeLevelRecord,
  SimSettingsInput,
  SimStats,
} from "./types.ts";

export interface SimTarget {
  readonly effectiveRlvl: number;
  readonly levelSynced: boolean;
  readonly maxProgress: number;
  readonly maxQuality: number;
  readonly maxDurability: number;
  readonly requiredQuality: number;
}

export type SimConfigResult =
  | {
      readonly ok: true;
      readonly settings: SimSettingsInput;
      readonly target: SimTarget;
    }
  | { readonly ok: false; readonly error: string };

/**
 * Mirrors raphael's `get_game_settings`:
 * - level-scaled recipes use `GathererCrafterLvAdjustTable` and base durability 80;
 * - base progress/quality use the recipe level's dividers and level modifiers.
 */
export function buildSimConfig(
  recipe: SimRecipe,
  stats: SimStats,
  rlvls: Readonly<Record<string, RecipeLevelRecord>>,
  levelSync: Readonly<Record<string, number>>,
): SimConfigResult {
  if (recipe.expert) {
    return { ok: false, error: "專家配方暫不支援（條件隨機）" };
  }

  const levelSynced = recipe.maxLevelScaling !== 0;
  const effectiveRlvl = levelSynced
    ? (levelSync[String(Math.min(recipe.maxLevelScaling, stats.jobLevel))] ?? recipe.rlvl)
    : recipe.rlvl;
  const rlvl = rlvls[String(effectiveRlvl)];
  if (rlvl === undefined) {
    return { ok: false, error: `找不到 rlvl ${effectiveRlvl} 的資料` };
  }

  const durabilityBase = levelSynced ? 80 : rlvl.maxDurability;
  const maxProgress = Math.floor((rlvl.maxProgress * recipe.progressFactor) / 100);
  const maxQuality = Math.floor((rlvl.maxQuality * recipe.qualityFactor) / 100);
  const maxDurability = Math.floor((durabilityBase * recipe.durabilityFactor) / 100);

  let baseProgress = (stats.craftsmanship * 10) / rlvl.progressDiv + 2;
  let baseQuality = (stats.control * 10) / rlvl.qualityDiv + 35;
  if (stats.jobLevel <= rlvl.jobLevel) {
    baseProgress = (baseProgress * rlvl.progressMod) / 100;
    baseQuality = (baseQuality * rlvl.qualityMod) / 100;
  }

  return {
    ok: true,
    target: {
      effectiveRlvl,
      levelSynced,
      maxProgress,
      maxQuality,
      maxDurability,
      requiredQuality: recipe.requiredQuality,
    },
    settings: {
      maxCp: Math.max(0, Math.round(stats.cp)),
      maxDurability,
      maxProgress,
      maxQuality,
      baseProgress: Math.max(0, Math.floor(baseProgress)),
      baseQuality: Math.max(0, Math.floor(baseQuality)),
      jobLevel: stats.jobLevel,
      specialist: stats.specialist,
      stellarSteadyHandCharges: 0,
    },
  };
}

/**
 * HQ material initial quality, mirroring raphael's `get_initial_quality`.
 * `materialFactor` is Recipe.MaterialQualityFactor; item levels of HQ ingredients
 * contribute proportionally to the total ingredient item level.
 */
export function computeInitialQuality(
  recipe: SimRecipe,
  maxQuality: number,
  hqAmounts: readonly number[],
  ingredientItems: Readonly<Record<string, SimIngredientItem>>,
): number {
  if (recipe.materialFactor <= 0 || recipe.ingredients.length === 0) return 0;

  let maxIlvl = 0;
  let providedIlvl = 0;
  recipe.ingredients.forEach((ingredient, index) => {
    const item = ingredientItems[String(ingredient.item)];
    if (item === undefined) return;
    maxIlvl += ingredient.amount * item.itemLevel;
    if (!item.canHq) return;
    const hq = Math.min(ingredient.amount, Math.max(0, Math.round(hqAmounts[index] ?? 0)));
    providedIlvl += hq * item.itemLevel;
  });
  if (maxIlvl <= 0) return 0;

  return Math.min(
    maxQuality,
    Math.floor((maxQuality * recipe.materialFactor * providedIlvl) / maxIlvl / 100),
  );
}
