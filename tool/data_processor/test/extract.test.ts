import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { buildDataset, STAT_PARAMS, type SheetBundle } from "../src/extract.ts";
import {
  buildGatheringSearchList,
  buildRecipeSearchList,
  planetOf,
} from "../src/search-index.ts";
import { loadSheet } from "../src/sheet.ts";

const SHEETS_DIR = fileURLToPath(new URL("../sheets/", import.meta.url));

const SHEET_NAMES = [
  "Action",
  "BaseParam",
  "ClassJobCategory",
  "CraftAction",
  "CraftType",
  "EquipSlotCategory",
  "ExportedGatheringPoint",
  "GathererCrafterLvAdjustTable",
  "GatheringItem",
  "GatheringPoint",
  "GatheringPointBase",
  "GatheringPointTransient",
  "GatheringRarePopTimeTable",
  "GatheringSubCategory",
  "GatheringType",
  "Item",
  "ItemAction",
  "ItemFood",
  "ItemLevel",
  "ItemUICategory",
  "Map",
  "Materia",
  "NotebookDivision",
  "NotebookDivisionCategory",
  "PlaceName",
  "Recipe",
  "RecipeLevelTable",
  "TerritoryType",
  "WKSMissionLotterySpecialCond",
  "WKSMissionRecipe",
  "WKSMissionUnit",
] as const;

const sheets = Object.fromEntries(
  SHEET_NAMES.map((name) => [name, loadSheet(join(SHEETS_DIR, `${name}.csv`))]),
) as unknown as SheetBundle;

const dataset = buildDataset(sheets);
const itemIds = new Set(Object.keys(dataset.items).map(Number));
const recipeIds = new Set(Object.keys(dataset.recipes).map(Number));

test("keeps the expected amount of crafting data", () => {
  assert.ok(dataset.manifest.counts.items > 14_000);
  assert.ok(dataset.manifest.counts.recipes > 12_000);
  assert.equal(dataset.manifest.counts.actions, 36);
  assert.equal(dataset.manifest.counts.materia, 6);
  assert.ok(dataset.manifest.counts.food > 90);
  assert.ok(dataset.manifest.counts.medicine > 5);
  assert.ok(dataset.manifest.counts.gatheringPoints > 1_800);
  assert.equal(dataset.manifest.counts.wksMissions, 760);
});

test("every recipe and ingredient points at a known item", () => {
  for (const [id, recipe] of Object.entries(dataset.recipes)) {
    assert.ok(itemIds.has(recipe.item), `recipe ${id} result ${recipe.item}`);
    assert.ok(dataset.rlvls[String(recipe.rlvl)] !== undefined, `recipe ${id} rlvl`);
    assert.ok(recipe.progressFactor > 0, `recipe ${id} progress factor`);
    assert.ok(recipe.qualityFactor > 0, `recipe ${id} quality factor`);
    assert.ok(recipe.durabilityFactor > 0, `recipe ${id} durability factor`);
    assert.ok(recipe.job >= 0 && recipe.job <= 7, `recipe ${id} job ${recipe.job}`);
    for (const ingredient of recipe.ingredients) {
      assert.ok(itemIds.has(ingredient.item), `recipe ${id} ingredient ${ingredient.item}`);
      assert.ok(ingredient.amount > 0, `recipe ${id} ingredient amount`);
    }
  }
});

test("recipes always have a produced item", () => {
  assert.ok(Object.values(dataset.recipes).every((recipe) => recipe.item > 0));
  // The sheet has ~1.3k rows with ItemResult 0; they must not leak through.
  assert.ok(Object.keys(dataset.recipes).length < 14_000);
});

test("recipes keep their factors instead of precomputed values", () => {
  const sample = sheets.Recipe.row(36183) ?? sheets.Recipe.rows.find((row) => row.get("ItemResult") !== "0");
  assert.ok(sample !== undefined);
  const recipe = dataset.recipes[String(sample.key)];
  if (recipe === undefined) return;

  assert.equal(recipe.progressFactor, Number(sample.get("DifficultyFactor")));
  assert.equal(recipe.qualityFactor, Number(sample.get("QualityFactor")));
  assert.equal(recipe.durabilityFactor, Number(sample.get("DurabilityFactor")));
  assert.equal(recipe.rlvl, Number(sample.get("RecipeLevelTable")));
  assert.equal(recipe.job, Number(sample.get("CraftType")));

  const level = dataset.rlvls[String(recipe.rlvl)];
  assert.ok(level !== undefined);
  const sheetLevel = sheets.RecipeLevelTable.require(recipe.rlvl);
  assert.equal(level.maxProgress, Number(sheetLevel.get("Difficulty")));
  assert.equal(level.maxQuality, Number(sheetLevel.get("Quality")));
  assert.equal(level.maxDurability, Number(sheetLevel.get("Durability")));
});

test("level-scaled recipes resolve through the level sync table", () => {
  const scaled = Object.values(dataset.recipes).filter((recipe) => recipe.maxLevelScaling !== 0);
  assert.ok(scaled.length > 0);
  for (const recipe of scaled.slice(0, 100)) {
    const level = Math.min(recipe.maxLevelScaling, 90);
    const rlvl = dataset.levelSync[String(level)];
    assert.ok(rlvl !== undefined, `no sync for level ${level}`);
    assert.ok(dataset.rlvls[String(rlvl)] !== undefined);
  }
  assert.ok(scaled.every((recipe) => recipe.maxLevelScaling === 100));
});

test("craft types are named", () => {
  assert.equal(Object.keys(dataset.craftTypes).length, 8);
  assert.equal(dataset.craftTypes["0"], "木工");
  assert.equal(dataset.craftTypes["7"], "烹調");
});

test("items only carry the tracked stats", () => {
  for (const item of Object.values(dataset.items)) {
    for (const stats of [item.stats, item.statsHq ?? {}]) {
      for (const stat of Object.keys(stats)) {
        assert.ok(STAT_PARAMS.includes(Number(stat) as (typeof STAT_PARAMS)[number]));
        assert.ok(stats[stat] !== 0);
      }
    }
    assert.ok(item.name.length > 0);
    assert.ok(item.icon >= 0);
  }
});

test("HQ stats add BaseParamValueSpecial through BaseParamSpecial", () => {
  let withHq = 0;
  for (const [id, item] of Object.entries(dataset.items)) {
    if (item.statsHq === undefined) continue;
    withHq += 1;

    const row = sheets.Item.require(Number(id));
    const expected: Record<string, number> = { ...item.stats };
    for (let i = 0; i < 6; i += 1) {
      const param = Number(row.get(`BaseParamSpecial[${i}]`) ?? 0);
      if (!(STAT_PARAMS as readonly number[]).includes(param)) continue;
      const value = Number(row.get(`BaseParamValueSpecial[${i}]`) ?? 0);
      if (value === 0) continue;
      expected[String(param)] = (expected[String(param)] ?? 0) + value;
    }
    assert.deepEqual(item.statsHq, expected, `item ${id} ${item.name}`);
  }

  assert.ok(withHq > 100, `expected HQ gear, got ${withHq}`);
  // Tool stats use BaseParamSpecial [12, 13, 70, 71]; a naive BaseParam index
  // sum would miss the 70/71 bonus.
  assert.deepEqual(dataset.items["43263"]?.statsHq, { "70": 1473, "71": 782 });
});

test("actions cover progress, quality and buffs without deprecated rows", () => {
  const actions = Object.values(dataset.actions);
  assert.equal(actions.length, 36);
  assert.equal(new Set(actions.map((action) => action.name)).size, actions.length);

  const byName = new Map(actions.map((action) => [action.name, action]));
  assert.equal(byName.get("製作")?.level, 1);
  assert.equal(byName.get("製作")?.cost, 0);
  assert.equal(byName.get("加工")?.cost, 18);
  assert.equal(byName.get("掌握")?.cost, 96);
  assert.equal(byName.get("工匠的神速技巧")?.cost, 250);
  assert.equal(byName.get("專心致志")?.specialist, true);
  assert.equal(byName.get("快速改革")?.specialist, true);
  assert.equal(byName.get("設計變動")?.specialist, true);
  assert.equal(byName.get("儉約")?.level, 15);
  assert.equal(byName.get("儉約")?.cost, 56);

  for (const action of actions) {
    assert.ok(action.id > 0);
    assert.ok(action.name.length > 0);
    assert.ok(action.level > 0);
    assert.ok(action.cost >= 0);
    assert.ok(action.icon > 0);
    assert.equal(action.icons["0"], action.icon, `${action.name} default icon`);

    const row =
      sheets.CraftAction.row(action.id) ?? sheets.Action.row(action.id);
    assert.ok(row !== undefined, `action ${action.id} ${action.name}`);
    assert.notEqual(row.get("ClassJob"), "-1", `deprecated action ${action.name}`);
  }

  // Deprecated-only names (e.g. 精修II) must not appear.
  assert.equal(byName.has("精修II"), false);
});

test("materia tiers reference known items and carry grades", () => {
  for (const [stat, record] of Object.entries(dataset.materia)) {
    assert.ok(record.tiers.length > 0, `materia ${stat}`);
    assert.ok(record.shortName.length > 0, `materia ${stat} short name`);
    for (const [index, tier] of record.tiers.entries()) {
      assert.ok(itemIds.has(tier.item), `materia ${stat} item ${tier.item}`);
      assert.ok(tier.value > 0);
      assert.equal(tier.grade, index + 1);
      assert.ok(tier.gradeLabel.endsWith("型"));
      assert.ok(tier.itemLevel > 0);
    }
  }

  assert.equal(dataset.materia["70"]?.shortName, "名匠");
  assert.equal(dataset.materia["71"]?.shortName, "巨匠");
  assert.equal(dataset.materia["11"]?.shortName, "魔匠");
  assert.equal(dataset.materia["70"]?.tiers[0]?.gradeLabel, "壹型");
  assert.equal(dataset.materia["70"]?.tiers[11]?.grade, 12);
  assert.equal(dataset.materia["70"]?.tiers[11]?.gradeLabel, "拾貳型");
  assert.equal(dataset.materia["70"]?.tiers[0]?.itemLevel, 15);
  assert.equal(dataset.materia["70"]?.tiers[1]?.itemLevel, 30);
  assert.equal(dataset.materia["70"]?.tiers[11]?.itemLevel, 690);
});

test("food and medicine are separate and only use tracked stats", () => {
  assert.equal(
    Object.keys(dataset.food).length + Object.keys(dataset.medicine).length,
    115,
  );
  for (const itemId of Object.keys(dataset.food)) {
    assert.ok(itemIds.has(Number(itemId)));
    assert.equal(dataset.medicine[itemId], undefined);
  }
  for (const record of [...Object.values(dataset.food), ...Object.values(dataset.medicine)]) {
    assert.ok(record.effects.length > 0);
    assert.ok(record.effects.every((effect) => STAT_PARAMS.includes(effect.stat)));
  }
});

test("gathering data covers open-world and Diadem points", () => {
  const metaIds = new Set(Object.keys(dataset.gathering.meta).map(Number));
  assert.ok(metaIds.size > 850);
  assert.equal(metaIds.size, Object.keys(dataset.gathering.items).length);

  for (const [itemId, points] of Object.entries(dataset.gathering.items)) {
    const meta = dataset.gathering.meta[itemId];
    assert.ok(meta !== undefined, `gathering item ${itemId}`);
    assert.ok(meta.name.length > 0, `item ${itemId} name`);
    assert.ok(meta.icon > 0, `item ${itemId} icon`);
    assert.ok(meta.minLevel <= meta.maxLevel, `item ${itemId} level range`);
    assert.ok(meta.types.length > 0, `item ${itemId} types`);
    assert.ok(meta.territories.length > 0, `item ${itemId} territories`);
    assert.ok(
      meta.territories.every((territory) => territory.parent.length > 0),
      `item ${itemId} parent map`,
    );
    assert.ok(
      meta.notebooks.every((notebook) => notebook.name.length > 0),
      `item ${itemId} notebooks`,
    );
    assert.ok(meta.pointCount === new Set(points).size, `item ${itemId} point count`);
    for (const pointId of points) {
      assert.ok(dataset.gathering.points[String(pointId)] !== undefined, `point ${pointId}`);
    }
  }

  for (const [pointId, point] of Object.entries(dataset.gathering.points)) {
    assert.notEqual(point.territory, 1, `point ${pointId} uses generic Eorzea`);
    assert.ok(point.gatheringType >= 0 && point.gatheringType <= 4, `point ${pointId} type`);
    assert.ok(point.gatheringTypeName.length > 0, `point ${pointId} type name`);
    assert.ok(point.territory > 0, `point ${pointId} territory`);
    assert.ok(point.territoryName.length > 0, `point ${pointId} map name`);
    assert.ok(point.parentName.length > 0, `point ${pointId} parent map`);
    assert.ok(point.placeName.length > 0, `point ${pointId} place name`);
    assert.ok(point.map !== null, `point ${pointId} map`);
    assert.ok((point.map?.id ?? "").includes("/"), `point ${pointId} map id`);
    assert.ok(
      point.map !== null &&
        point.map.x >= 0 &&
        point.map.x <= 100 &&
        point.map.y >= 0 &&
        point.map.y <= 100,
      `point ${pointId} map coordinates`,
    );
    assert.ok(
      point.map !== null &&
        point.map.imageX >= 0 &&
        point.map.imageX <= 100 &&
        point.map.imageY >= 0 &&
        point.map.imageY <= 100,
      `point ${pointId} map image coordinates`,
    );
    if (point.notebook?.name.startsWith("重建伊修加爾德")) {
      assert.equal(
        point.territoryName,
        "雲冠群島",
        `point ${pointId} obsolete restoration node`,
      );
    }
    for (const window of point.windows) {
      assert.equal(typeof window.ephemeral, "boolean", `point ${pointId} window kind`);
      assert.ok(window.start >= 0 && window.start <= 24, `point ${pointId} window start`);
      assert.ok(window.end > window.start, `point ${pointId} window end`);
      assert.ok(window.end <= 24, `point ${pointId} window end`);
    }
  }

  // Territory 1 items are quest / WKS-only nodes and must not leak into the
  // notebook; Diadem (雲冠群島) points stay.
  assert.equal(dataset.gathering.meta["12534"], undefined, "靈銀礦 is a generic-Eorzea node");
  assert.equal(dataset.gathering.meta["47354"], undefined, "法恩娜地層斷片 is a WKS task node");
  assert.ok(dataset.gathering.meta["29910"] !== undefined, "第二期重建用素材 is in the Diadem");
  // Items that have both normal and generic points keep the normal ones.
  assert.ok(dataset.gathering.meta["2"] !== undefined, "火之碎晶 has normal points");

  // Dalamud's map formula: 0.02 * offset + 2048 / size + 0.02 * world + 1.
  const morDhona = dataset.gathering.points["31003"]?.map;
  assert.equal(morDhona?.id, "l1f1/01");
  assert.ok((morDhona?.x ?? 0) > 31 && (morDhona?.x ?? 0) < 33, "Mor Dhona map X");
  assert.ok((morDhona?.y ?? 0) > 13 && (morDhona?.y ?? 0) < 15, "Mor Dhona map Y");
  assert.ok(
    (morDhona?.imageX ?? 0) > 70 && (morDhona?.imageX ?? 0) < 80,
    "Mor Dhona image X",
  );
  assert.ok(
    (morDhona?.imageY ?? 0) > 25 && (morDhona?.imageY ?? 0) < 35,
    "Mor Dhona image Y",
  );

  // 929/939 have no Map row of their own; they fall back to 901's a2fx/00.
  const diadem = Object.values(dataset.gathering.points).find(
    (point) => point.territory === 929,
  );
  assert.equal(diadem?.map?.id, "a2fx/00");
});

test("gathering search list follows notebook order after general items", () => {
  const list = buildGatheringSearchList(dataset);
  assert.equal(list.length, Object.keys(dataset.gathering.meta).length);

  let seenNotebook = false;
  let previousGeneral: (typeof list)[number] | undefined;
  let previousBook: (typeof list)[number]["notebooks"][number] | undefined;
  for (const [index, item] of list.entries()) {
    const book = item.notebooks[0];
    if (book === undefined) {
      assert.equal(seenNotebook, false, `general item ${index} must come first`);
      if (previousGeneral !== undefined) {
        assert.ok(
          previousGeneral.minLevel <= item.minLevel,
          `general level order at ${index}`,
        );
      }
      previousGeneral = item;
    } else {
      seenNotebook = true;
      if (previousBook !== undefined) {
        const order =
          previousBook.division - book.division ||
          previousBook.gatheringType - book.gatheringType ||
          previousBook.id - book.id;
        assert.ok(order <= 0, `notebook order at ${index}`);
      }
      previousBook = book;
    }
    assert.ok(item.id > 0);
    assert.ok(item.name.length > 0);
    assert.ok(item.territories.length > 0);
    assert.ok(item.types.length > 0);
  }
  assert.ok(seenNotebook, "the special notebook categories must be present");
});

test("gear caps are defined for every slot and stat", () => {
  for (const slot of ["mainHand", "head", "body", "hands", "legs", "feet", "neck", "ring"]) {
    const percent = dataset.gear.slotPercent[slot];
    assert.ok(percent !== undefined, `slot ${slot}`);
    for (const stat of STAT_PARAMS) {
      assert.ok(Number(percent[String(stat)] ?? 0) > 0, `slot ${slot} stat ${stat}`);
    }
  }
  const ilvl710 = dataset.gear.ilvlBudget["710"];
  assert.ok(ilvl710 !== undefined);
  assert.ok(Number(ilvl710["11"]) > 0);
});

test("gear builder catalog has jobs and materia caps", () => {
  const gearItems = Object.values(dataset.gearItems);
  assert.ok(gearItems.length > 2_000);
  assert.equal(dataset.manifest.counts.gearItems, gearItems.length);

  for (const item of gearItems) {
    assert.ok(item.slot !== null);
    assert.ok(item.jobs.length > 0);
    assert.ok(item.jobs.every((job) => job >= 0 && job <= 7));
    assert.ok(Object.keys(item.stats).length > 0);
    assert.ok(Object.keys(item.caps).length > 0);
    assert.ok(item.caps["70"] === undefined || item.caps["70"] > 0);
  }

  const saw = dataset.gearItems["43263"];
  assert.ok(saw !== undefined);
  assert.deepEqual(saw.jobs, [0]); // 木工師
  assert.equal(saw.slot, "mainHand");
  assert.equal(saw.caps["70"], 1732);
  assert.equal(saw.caps["71"], 920);
  assert.deepEqual(saw.statsHq, { "70": 1473, "71": 782 });
});

test("level sync maps player levels to recipe levels", () => {
  assert.equal(dataset.levelSync["90"], 560);
  assert.equal(dataset.levelSync["100"], 690);
});

test("wks special conditions split into time windows and weather", () => {
  let timed = 0;
  let weather = 0;

  for (const [id, mission] of Object.entries(dataset.wks)) {
    if (mission.condition === 0) {
      assert.equal(mission.weather, null, `mission ${id} weather`);
      assert.equal(mission.window, null, `mission ${id} window`);
      continue;
    }
    if (mission.weather !== null) {
      weather += 1;
      assert.equal(mission.window, null, `mission ${id} has both weather and window`);
      continue;
    }
    assert.ok(mission.window !== null, `mission ${id} condition ${mission.condition}`);
    const length = mission.window.end - mission.window.start;
    assert.ok(length === 2 || length === 4, `mission ${id} window ${length}h`);
    timed += 1;
  }

  assert.ok(timed > 0, "expected time-restricted missions");
  assert.ok(weather > 0, "expected weather-restricted missions");
});

test("wks missions reference known recipes and items", () => {
  for (const [id, mission] of Object.entries(dataset.wks)) {
    assert.ok(mission.name.length > 0, `mission ${id}`);
    assert.ok(mission.levelGroup >= 1 && mission.levelGroup <= 6, `mission ${id} group`);
    assert.ok(["D", "C", "B", "A", "高難", "高難+"].includes(mission.grade), `mission ${id} grade`);
    assert.ok(mission.craftTypes.length > 0, `mission ${id} craft types`);
    assert.ok(mission.items.length > 0, `mission ${id} items`);
    for (const recipe of mission.recipes) {
      assert.ok(recipeIds.has(recipe), `mission ${id} recipe ${recipe}`);
    }
    for (const item of mission.items) {
      assert.ok(itemIds.has(item), `mission ${id} item ${item}`);
    }
  }
});

test("recipe search list is sorted by job level and stars", () => {
  const list = buildRecipeSearchList(dataset);
  assert.ok(list.length > 12_000);

  for (let index = 1; index < list.length; index += 1) {
    const previous = list[index - 1]!;
    const current = list[index]!;
    assert.ok(previous.jobLevel <= current.jobLevel, "job level must ascend");
    if (previous.jobLevel === current.jobLevel) {
      assert.ok(previous.stars <= current.stars, "stars must ascend within a level");
    }
  }

  assert.equal(list[0]?.jobLevel, 1);
  assert.equal(list.at(-1)?.jobLevel, 100);
});

test("recipe search list maps recipes to notebook divisions", () => {
  const list = buildRecipeSearchList(dataset);
  const counts = new Map<number, number>();
  for (const entry of list) {
    counts.set(entry.notebook, (counts.get(entry.notebook) ?? 0) + 1);
  }

  // 0 = normal levelling recipes, the rest are NotebookDivision ids >= 1000.
  assert.ok((counts.get(0) ?? 0) > 0);
  const divisions = new Set(dataset.notebookDivisions.map((division) => division.id));
  for (const id of counts.keys()) {
    if (id === 0) continue;
    assert.ok(id >= 1000, `unexpected notebook id ${id}`);
  }
  assert.ok(divisions.size > 0);
  assert.equal(
    [...counts.values()].reduce((sum, value) => sum + value, 0),
    list.length,
  );
});

test("notebook divisions merge duplicate names and put 其他 last", () => {
  const keys = dataset.notebookDivisions.map(
    (division) => `${division.category}\u0000${division.name}`,
  );
  assert.equal(new Set(keys).size, keys.length, "division names must be unique per category");

  // 中庸工藝館交易 / 魔法大學交易 / 珠串萬貨街交易 were split into three each.
  assert.equal(
    dataset.notebookDivisions.filter((division) => division.name === "中庸工藝館交易").length,
    1,
  );

  const secret = dataset.notebookDivisions.filter((division) => division.category === "秘笈");
  assert.equal(secret.at(-1)?.name, "秘笈：其他");
  assert.equal(dataset.notebookDivisions.at(-1)?.category, "其他");
});

test("重建伊修加爾德 recipes carry DisplayPriority", () => {
  const ishgard = Object.values(dataset.recipes).filter((recipe) => recipe.notebook === 1025);
  assert.ok(ishgard.length > 0);
  assert.ok(ishgard.every((recipe) => recipe.displayPriority >= 1));
  assert.ok(ishgard.every((recipe) => recipe.displayPriority <= 4));
});

test("notebook divisions follow the eight-row blocks", () => {
  const first = dataset.notebookDivisions.find((division) => division.id === 1000);
  assert.ok(first !== undefined);
  assert.equal(first.name, "秘笈：第1卷");
  assert.equal(first.category, "秘笈");

  const second = dataset.notebookDivisions.find((division) => division.id === 1001);
  assert.ok(second !== undefined);
  assert.equal(second.name, "秘笈：第2卷");

  // Divisions with CraftOpeningLevel 255 are counted but not offered.
  assert.ok(dataset.notebookDivisions.every((division) => division.openingLevel !== 255));
  assert.ok(
    dataset.notebookDivisions.every((division) => division.name !== ""),
    "every offered division has a name",
  );

  // 秘笈：第11卷 sits in rows 1488-1495 and only has level 100 recipes.
  const volume11 = Object.values(dataset.recipes).filter((recipe) => recipe.notebook === 1061);
  assert.ok(volume11.length > 0);
  assert.ok(volume11.every((recipe) => recipe.jobLevel === 100));
});

test("recipes in hidden notebook divisions are still addressable", () => {
  // Recipes whose division is not offered keep their division id (>= 1000) so
  // the list can still show them under 全部 without a filter.
  const hidden = Object.values(dataset.recipes).filter(
    (recipe) =>
      recipe.notebook !== 0 &&
      !dataset.notebookDivisions.some((division) => division.id === recipe.notebook),
  );
  assert.ok(hidden.length > 0);
  assert.ok(hidden.every((recipe) => recipe.notebook >= 1000));
});

test("stellar missions are split across the two released planets", () => {
  assert.equal(planetOf(1), 0);
  assert.equal(planetOf(544), 0);
  assert.equal(planetOf(545), 1);
  assert.equal(planetOf(1039), 1);
  assert.equal(planetOf(1040), 2);
  assert.equal(planetOf(1370), 3);
});
