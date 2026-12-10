import assert from "node:assert/strict";
import { test } from "node:test";

import type { GatheringData, GatheringPointRecord, GatheringSearchItem } from "../types.ts";
import { findGatheringItem, groupPointsByTerritory, pointsForItem } from "./data.ts";

function point(overrides: Partial<GatheringPointRecord> = {}): GatheringPointRecord {
  return {
    gatheringType: 0,
    gatheringTypeName: "採掘",
    level: 50,
    territory: 155,
    territoryName: "庫爾札斯中央高地",
    parentName: "庫爾札斯",
    place: 381,
    placeName: "神意之地",
    notebook: null,
    map: null,
    windows: [],
    ...overrides,
  };
}

const data: GatheringData = {
  points: {
    "1": point(),
    "2": point(),
    "3": point({
      place: 382,
      placeName: "白雲崖",
      windows: [{ start: 9, end: 12, ephemeral: false }],
    }),
    "4": point({
      place: 382,
      placeName: "白雲崖",
      windows: [{ start: 9, end: 12, ephemeral: false }],
    }),
    "5": point({
      place: 382,
      placeName: "白雲崖",
      windows: [{ start: 13, end: 16, ephemeral: false }],
    }),
  },
  items: { "10": [1, 2, 3, 4, 5] },
};

test("pointsForItem collapses identical physical nodes", () => {
  const points = pointsForItem(data, 10);
  assert.deepEqual(
    new Set(points.map((entry) => entry.id)),
    new Set([1, 3, 5]),
  );
});

test("pointsForItem keeps distinct windows at the same place", () => {
  const points = pointsForItem(data, 10);
  assert.equal(points.filter((entry) => entry.point.placeName === "白雲崖").length, 2);
});

test("groupPointsByTerritory groups by map name", () => {
  const groups = groupPointsByTerritory(pointsForItem(data, 10));
  assert.equal(groups.length, 1);
  assert.equal(groups[0]?.name, "庫爾札斯中央高地");
  assert.equal(groups[0]?.points.length, 3);
});

test("findGatheringItem matches by id", () => {
  const item: GatheringSearchItem = {
    id: 10,
    name: "素材",
    icon: 1,
    itemLevel: 1,
    canHq: false,
    minLevel: 50,
    maxLevel: 50,
    types: [0],
    timed: true,
    ephemeral: false,
    untimed: true,
    pointCount: 5,
    territories: [{ id: 155, name: "庫爾札斯中央高地", parent: "庫爾札斯" }],
    notebooks: [],
  };
  assert.equal(findGatheringItem([item], 10), item);
  assert.equal(findGatheringItem([item], 11), undefined);
  assert.equal(findGatheringItem([item], undefined), undefined);
});
