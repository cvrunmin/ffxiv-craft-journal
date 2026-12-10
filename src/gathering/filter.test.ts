import assert from "node:assert/strict";
import { test } from "node:test";

import type { GatheringSearchItem } from "../types.ts";
import {
  filterGatheringItems,
  GATHERING_TYPE_NAMES,
  gatheringNotebookOptions,
  gatheringTerritoryOptions,
} from "./filter.ts";

function item(overrides: Partial<GatheringSearchItem> & { id: number }): GatheringSearchItem {
  return {
    name: "素材",
    icon: 1,
    itemLevel: 1,
    canHq: false,
    minLevel: 1,
    maxLevel: 1,
    types: [0],
    timed: false,
    ephemeral: false,
    untimed: true,
    pointCount: 1,
    territories: [{ id: 1, name: "地圖", parent: "地區" }],
    notebooks: [],
    ...overrides,
  };
}

const items: GatheringSearchItem[] = [
  item({
    id: 1,
    name: "火之碎晶",
    minLevel: 5,
    maxLevel: 50,
    types: [0, 1, 2, 3],
    territories: [
      { id: 134, name: "中拉諾西亞", parent: "拉諾西亞" },
      { id: 140, name: "西薩納蘭", parent: "薩納蘭" },
    ],
  }),
  item({
    id: 2,
    name: "靈砂",
    minLevel: 80,
    maxLevel: 80,
    types: [0],
    timed: true,
    untimed: false,
    territories: [{ id: 397, name: "庫爾札斯西部高地", parent: "庫爾札斯" }],
    notebooks: [{ id: 2000, name: "礦物傳承錄・庫爾札斯篇", division: 2000, gatheringType: 1 }],
  }),
  item({
    id: 3,
    name: "傳說草",
    minLevel: 90,
    maxLevel: 90,
    types: [3],
    timed: true,
    ephemeral: true,
    untimed: false,
    territories: [{ id: 1187, name: "奧闊帕恰山", parent: "尤卡圖拉爾" }],
    notebooks: [{ id: 2200, name: "重建伊修加爾德・礦物資源", division: 2006, gatheringType: 1 }],
  }),
  item({
    id: 4,
    name: "常時草",
    minLevel: 50,
    maxLevel: 60,
    types: [3],
    timed: false,
    untimed: true,
    territories: [{ id: 397, name: "庫爾札斯西部高地", parent: "庫爾札斯" }],
  }),
];

function filters(overrides: Partial<Parameters<typeof filterGatheringItems>[1]> = {}) {
  return {
    query: "",
    type: "",
    levelRange: "all",
    territory: "all",
    notebook: "all",
    timed: "all" as const,
    ...overrides,
  };
}

test("filters gathering items by name", () => {
  assert.deepEqual(
    filterGatheringItems(items, filters({ query: "草" })).map((entry) => entry.id),
    [3, 4],
  );
});

test("type filters keep items available to that gathering job", () => {
  assert.deepEqual(
    filterGatheringItems(items, filters({ type: "2" })).map((entry) => entry.id),
    [1],
  );
  assert.equal(GATHERING_TYPE_NAMES[2], "採伐");
});

test("level ranges overlap an item's whole level span", () => {
  // 火之碎晶 is 5-50, so it overlaps 41-50 but not 51-60.
  assert.deepEqual(
    filterGatheringItems(items, filters({ levelRange: "41-50" })).map((entry) => entry.id),
    [1, 4],
  );
  assert.deepEqual(
    filterGatheringItems(items, filters({ levelRange: "51-60" })).map((entry) => entry.id),
    [4],
  );
});

test("map and timed filters compose", () => {
  assert.deepEqual(
    filterGatheringItems(items, filters({ territory: "庫爾札斯西部高地" })).map((entry) => entry.id),
    [2, 4],
  );
  assert.deepEqual(
    filterGatheringItems(items, filters({ timed: "timed" })).map((entry) => entry.id),
    [2],
  );
  assert.deepEqual(
    filterGatheringItems(items, filters({ timed: "ephemeral" })).map((entry) => entry.id),
    [3],
  );
  assert.deepEqual(
    filterGatheringItems(
      items,
      filters({ timed: "untimed", territory: "庫爾札斯西部高地", type: "3" }),
    ).map((entry) => entry.id),
    [4],
  );
});

test("notebook filters match the category name and general items", () => {
  assert.deepEqual(
    filterGatheringItems(
      items,
      filters({ notebook: "礦物傳承錄・庫爾札斯篇" }),
    ).map((entry) => entry.id),
    [2],
  );
  assert.deepEqual(
    filterGatheringItems(
      items,
      filters({ notebook: "重建伊修加爾德・礦物資源" }),
    ).map((entry) => entry.id),
    [3],
  );
  assert.deepEqual(
    filterGatheringItems(items, filters({ notebook: "general" })).map(
      (entry) => entry.id,
    ),
    [1, 4],
  );
});

test("notebook options keep divisions and derive group labels", () => {
  const options = gatheringNotebookOptions(items);
  assert.deepEqual(
    options.map((option) => [option.division, option.name, option.group]),
    [
      [2000, "礦物傳承錄・庫爾札斯篇", "庫爾札斯篇"],
      [2006, "重建伊修加爾德・礦物資源", "重建伊修加爾德"],
    ],
  );
});

test("territory options are deduplicated and keep their parent", () => {
  const options = gatheringTerritoryOptions(items);
  assert.equal(options.length, 4);
  assert.deepEqual(
    new Set(options.map((option) => option.id)),
    new Set([134, 140, 397, 1187]),
  );
  assert.equal(
    options.find((option) => option.id === 397)?.parent,
    "庫爾札斯",
  );
});
