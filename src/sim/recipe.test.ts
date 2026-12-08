import assert from "node:assert/strict";
import { test } from "node:test";

import { buildSimConfig, computeInitialQuality } from "./recipe.ts";
import type { RecipeLevelRecord } from "./types.ts";
import type { SimRecipe } from "../types.ts";

const recipe: SimRecipe = {
  id: 1,
  item: 1,
  name: "測試配方",
  icon: 0,
  job: 0,
  jobLevel: 100,
  stars: 0,
  rlvl: 690,
  requiredQuality: 3000,
  expert: false,
  conditions: 15,
  progressFactor: 100,
  qualityFactor: 100,
  durabilityFactor: 100,
  materialFactor: 0,
  maxLevelScaling: 0,
  reqCraftsmanship: 0,
  reqControl: 0,
  isUntradable: false,
  ingredients: [],
};

const rlvls: Record<string, RecipeLevelRecord> = {
  "690": {
    jobLevel: 100,
    maxProgress: 2838,
    maxQuality: 3000,
    maxDurability: 80,
    progressDiv: 130,
    qualityDiv: 115,
    progressMod: 100,
    qualityMod: 100,
    conditions: 15,
    stars: 0,
  },
};

test("buildSimConfig follows the recipe and level", () => {
  const result = buildSimConfig(
    recipe,
    { jobLevel: 100, craftsmanship: 4000, control: 4000, cp: 700, specialist: false },
    rlvls,
    {},
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.deepEqual(result.target, {
    effectiveRlvl: 690,
    levelSynced: false,
    maxProgress: 2838,
    maxQuality: 3000,
    maxDurability: 80,
    requiredQuality: 3000,
  });
  assert.equal(result.settings.baseProgress, 309);
  assert.equal(result.settings.baseQuality, 382);
  assert.equal(result.settings.maxCp, 700);
});

test("level-synced recipes use the sync table and 80 durability", () => {
  const result = buildSimConfig(
    { ...recipe, maxLevelScaling: 100, durabilityFactor: 100 },
    { jobLevel: 100, craftsmanship: 4000, control: 4000, cp: 700, specialist: false },
    rlvls,
    { "100": 690 },
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.target.effectiveRlvl, 690);
  assert.equal(result.target.levelSynced, true);
  assert.equal(result.target.maxDurability, 80);
});

test("expert recipes are rejected until conditions are modelled", () => {
  const result = buildSimConfig(
    { ...recipe, expert: true },
    { jobLevel: 100, craftsmanship: 4000, control: 4000, cp: 700, specialist: false },
    rlvls,
    {},
  );
  assert.equal(result.ok, false);
});

test("computeInitialQuality uses material factor and HQ item levels", () => {
  const ingredientRecipe: SimRecipe = {
    ...recipe,
    materialFactor: 50,
    ingredients: [
      { item: 10, amount: 2 },
      { item: 11, amount: 1 },
      { item: 12, amount: 1 },
    ],
  };
  const ingredientItems = {
    "10": { name: "A", icon: 0, itemLevel: 100, canHq: true, isCrystal: false, isUntradable: false },
    "11": { name: "B", icon: 0, itemLevel: 50, canHq: true, isCrystal: false, isUntradable: false },
    "12": { name: "C", icon: 0, itemLevel: 1, canHq: false, isCrystal: true, isUntradable: true },
  };
  // max ilvl = 2*100 + 1*50 + 1*1 = 251
  // one HQ A = 100 / 251 * 50% * 3000 = 597.6 -> 597
  assert.equal(computeInitialQuality(ingredientRecipe, 3000, [1, 0, 0], ingredientItems), 597);
  // all possible HQ = 250 / 251 * 50% * 3000 = 1494.0 -> 1494
  assert.equal(computeInitialQuality(ingredientRecipe, 3000, [2, 1, 1], ingredientItems), 1494);
});
