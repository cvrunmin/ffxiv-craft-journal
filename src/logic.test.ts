import assert from "node:assert/strict";
import { test } from "node:test";

import {
  filterMissions,
  filterRecipes,
  formatHour,
  matchesType,
  paginate,
  sortRecipes,
} from "./logic.ts";
import type { RecipeSearchItem, WksSearchMission } from "./types.ts";

function recipe(
  id: number,
  name: string,
  job: number,
  rlvl: number,
  jobLevel = 90,
  notebook: RecipeSearchItem["notebook"] = 0,
  displayPriority = 0,
): RecipeSearchItem {
  return {
    id,
    item: id,
    name,
    icon: 0,
    rlvl,
    job,
    jobLevel,
    stars: 0,
    notebook,
    displayPriority,
  };
}

function mission(overrides: Partial<WksSearchMission> = {}): WksSearchMission {
  return {
    id: 1,
    name: "測試任務",
    planet: 0,
    grade: "C",
    craftTypes: [0],
    recipes: [],
    items: [],
    window: null,
    weather: null,
    lockedBehind: 0,
    isSpecialQuest: false,
    ...overrides,
  };
}

const RECIPES = [
  recipe(1, "鋼筋", 1, 690, 81),
  recipe(2, "鋼製鎧甲", 2, 710, 95),
  recipe(3, "木製盾", 0, 560, 10),
];

test("filterRecipes returns everything for an empty query", () => {
  const all = { query: "", job: "", levelRange: "all", notebook: "all" };
  assert.equal(filterRecipes(RECIPES, all).length, 3);
  assert.equal(filterRecipes(RECIPES, { ...all, query: "   " }).length, 3);
});

test("filterRecipes matches part of the name", () => {
  const hits = filterRecipes(RECIPES, {
    query: "鋼",
    job: "",
    levelRange: "all",
    notebook: "all",
  });
  assert.deepEqual(hits.map((r) => r.id), [1, 2]);
});

test("filterRecipes narrows by job", () => {
  const base = { query: "", levelRange: "all", notebook: "all" } as const;
  assert.deepEqual(filterRecipes(RECIPES, { ...base, job: "1" }).map((r) => r.id), [1]);
  assert.deepEqual(
    filterRecipes(RECIPES, { ...base, query: "鋼", job: "2" }).map((r) => r.id),
    [2],
  );
  assert.deepEqual(filterRecipes(RECIPES, { ...base, query: "鋼", job: "0" }), []);
});

test("filterRecipes narrows by level range", () => {
  const base = { query: "", job: "", notebook: "all" } as const;
  assert.deepEqual(
    filterRecipes(RECIPES, { ...base, levelRange: "81-90" }).map((r) => r.id),
    [1],
  );
  assert.deepEqual(
    filterRecipes(RECIPES, { ...base, levelRange: "91-100" }).map((r) => r.id),
    [2],
  );
  assert.deepEqual(
    filterRecipes(RECIPES, { ...base, levelRange: "1-10" }).map((r) => r.id),
    [3],
  );
});

test("filterRecipes narrows by notebook division", () => {
  const recipes = [
    recipe(1, "一般", 0, 690, 100, 0),
    recipe(2, "秘笈", 0, 690, 100, 1000),
    recipe(3, "老主顧", 0, 690, 100, 1020),
  ];
  const base = { query: "", job: "", levelRange: "all" } as const;
  assert.deepEqual(filterRecipes(recipes, { ...base, notebook: "1000" }).map((r) => r.id), [2]);
  assert.deepEqual(filterRecipes(recipes, { ...base, notebook: "1020" }).map((r) => r.id), [3]);
  assert.deepEqual(filterRecipes(recipes, { ...base, notebook: "0" }).map((r) => r.id), [1]);
  assert.equal(filterRecipes(recipes, { ...base, notebook: "all" }).length, 3);
});

test("sortRecipes uses DisplayPriority for 重建伊修加爾德", () => {
  const recipes = [
    recipe(1, "第四期", 0, 690, 90, 1025, 4),
    recipe(2, "第一期", 0, 690, 90, 1025, 1),
    recipe(3, "第一期b", 0, 690, 90, 1025, 1),
  ];

  const sorted = sortRecipes(recipes, "重建伊修加爾德");
  assert.deepEqual(sorted.map((r) => r.id), [2, 3, 1]);

  // Other divisions keep the default (level) ordering.
  assert.deepEqual(sortRecipes(recipes, "秘笈：第1卷").map((r) => r.id), [1, 2, 3]);
  assert.deepEqual(sortRecipes(recipes, undefined).map((r) => r.id), [1, 2, 3]);
});

test("paginate clamps the page and slices the list", () => {
  const items = Array.from({ length: 25 }, (_, index) => index);

  const first = paginate(items, 1, 10);
  assert.equal(first.page, 1);
  assert.equal(first.pageCount, 3);
  assert.deepEqual(first.items, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

  const clampedLow = paginate(items, 0, 10);
  assert.equal(clampedLow.page, 1);

  const clampedHigh = paginate(items, 99, 10);
  assert.equal(clampedHigh.page, 3);
  assert.deepEqual(clampedHigh.items, [20, 21, 22, 23, 24]);
});

test("paginate handles an empty result", () => {
  const empty = paginate([], 1, 10);
  assert.equal(empty.pageCount, 1);
  assert.equal(empty.page, 1);
  assert.deepEqual(empty.items, []);
});

test("matchesType understands grades and special tags", () => {
  assert.equal(matchesType(mission(), "全部"), true);
  assert.equal(matchesType(mission(), "C"), true);
  assert.equal(matchesType(mission(), "A"), false);

  const timed = mission({ window: { start: 12, end: 14 } });
  assert.equal(matchesType(timed, "時間限定"), true);
  assert.equal(matchesType(timed, "C"), true);

  const weather = mission({ weather: 49 });
  assert.equal(matchesType(weather, "天氣限定"), true);

  assert.equal(matchesType(mission({ lockedBehind: 5 }), "連續任務"), true);
  assert.equal(matchesType(mission({ isSpecialQuest: true }), "緊急任務"), true);
});

test("filterMissions requires planet and job", () => {
  const missions = [
    mission({ id: 1, planet: 0, craftTypes: [0] }),
    mission({ id: 2, planet: 0, craftTypes: [3] }),
    mission({ id: 3, planet: 1, craftTypes: [0] }),
  ];

  assert.deepEqual(
    filterMissions(missions, 0, 0, "全部").map((m) => m.id),
    [1],
  );
  assert.deepEqual(
    filterMissions(missions, 1, 0, "全部").map((m) => m.id),
    [3],
  );
  assert.deepEqual(
    filterMissions(missions, 0, 0, "緊急任務").map((m) => m.id),
    [],
  );
});

test("formatHour renders Eorzea hours", () => {
  assert.equal(formatHour(0), "00:00");
  assert.equal(formatHour(9), "09:00");
  assert.equal(formatHour(12.5), "12:30");
  assert.equal(formatHour(24), "24:00");
});
