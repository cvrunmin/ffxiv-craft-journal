import assert from "node:assert/strict";
import { test } from "node:test";

import {
  GEAR_SLOT_COLUMNS,
  GEAR_SLOTS,
  defaultIlvlRange,
  gearMaxMeldSlots,
  gearTotals,
  materiaTiersForGear,
  materiaTiersForSlot,
} from "./gear.ts";
import type { GearItem, MateriaRecord, MateriaTier } from "./types.ts";

const tiers: MateriaTier[] = Array.from({ length: 12 }, (_, index) => ({
  item: index + 1,
  value: index + 1,
  grade: index + 1,
  gradeLabel: `${index + 1}型`,
  itemLevel: 690,
}));

test("gear slots use the agreed labels and order", () => {
  assert.deepEqual(
    GEAR_SLOTS.map((slot) => slot.label),
    [
      "主手",
      "副手",
      "頭部",
      "身體",
      "手臂",
      "腿部",
      "腳部",
      "耳部",
      "頸部",
      "腕部",
      "右指",
      "左指",
    ],
  );
  assert.equal(GEAR_SLOTS.filter((slot) => slot.itemSlot === "ring").length, 2);
});

test("normal slots and the first advanced slot use even grades", () => {
  // Two normal slots: 0, 1 are normal; 2 is the first advanced slot; 3+ are the rest.
  assert.deepEqual(
    materiaTiersForSlot(tiers, 0, 2).map((tier) => tier.grade),
    [2, 4, 6, 8, 10, 12],
  );
  assert.deepEqual(
    materiaTiersForSlot(tiers, 1, 2).map((tier) => tier.grade),
    [2, 4, 6, 8, 10, 12],
  );
  assert.deepEqual(
    materiaTiersForSlot(tiers, 2, 2).map((tier) => tier.grade),
    [2, 4, 6, 8, 10, 12],
  );
  assert.deepEqual(
    materiaTiersForSlot(tiers, 3, 2).map((tier) => tier.grade),
    [1, 2, 3, 4, 5, 7, 9, 11],
  );
});

test("with no normal slots the first advanced slot is still even", () => {
  assert.deepEqual(
    materiaTiersForSlot(tiers, 0, 0).map((tier) => tier.grade),
    [2, 4, 6, 8, 10, 12],
  );
  assert.deepEqual(
    materiaTiersForSlot(tiers, 1, 0).map((tier) => tier.grade),
    [1, 2, 3, 4, 5, 7, 9, 11],
  );
});

test("columns follow the character-sheet layout", () => {
  assert.deepEqual(GEAR_SLOT_COLUMNS, [
    ["mainHand", "head", "body", "hands", "legs", "feet"],
    ["offHand", "ears", "neck", "wrist", "ringR", "ringL"],
  ]);
});

test("gear totals use HQ stats and melded materia", () => {
  const item: GearItem = {
    id: 1,
    name: "測試頭部",
    icon: 0,
    slot: "head",
    itemLevel: 690,
    level: 100,
    canHq: true,
    materiaSlots: 2,
    advancedMelding: true,
    jobs: [0],
    stats: { "70": 100, "71": 50, "11": 5 },
    statsHq: { "70": 110, "71": 55, "11": 6 },
    caps: { "70": 200, "71": 100, "11": 10 },
  };
  const materia: Record<string, MateriaRecord> = {
    "70": {
      stat: 70,
      name: "作業精度",
      shortName: "名匠",
      tiers: [{ item: 1, value: 10, grade: 1, gradeLabel: "壹型", itemLevel: 690 }],
    },
  };

  assert.deepEqual(
    gearTotals([item], { head: { itemId: 1, hq: true, melds: [{ stat: 70, grade: 1 }] } }, materia),
    { "10": 400, "11": 186, "70": 120, "71": 55 },
  );
  assert.equal(gearMaxMeldSlots(item), 5);
  assert.equal(gearMaxMeldSlots({ ...item, advancedMelding: false }), 2);
  assert.deepEqual(
    gearTotals([item], { head: { itemId: 1, hq: true, melds: [] } }, materia, {
      job: 1,
      level: 100,
    }),
    { "10": 400, "11": 180 },
  );
  assert.deepEqual(
    gearTotals([item], { head: { itemId: 1, hq: true, melds: [] } }, materia, {
      job: 0,
      level: 99,
    }),
    { "10": 400, "11": 180 },
  );
});

test("default ilvl range spans the previous ten-level band", () => {
  const items = [
    { jobs: [0], level: 90, itemLevel: 560 },
    { jobs: [0], level: 90, itemLevel: 1 },
    { jobs: [0], level: 95, itemLevel: 650 },
    { jobs: [0], level: 100, itemLevel: 750 },
    { jobs: [1], level: 100, itemLevel: 700 },
  ];
  assert.deepEqual(defaultIlvlRange(items, 0, 100), { min: 560, max: 750 });
  assert.deepEqual(defaultIlvlRange(items, 0, 90), { min: 560, max: 560 });
  assert.deepEqual(defaultIlvlRange(items, 1, 100), { min: 700, max: 700 });
});

test("materia cannot exceed the gear item level", () => {
  const levels = [15, 30, 45, 55, 160, 290, 430, 430, 560, 560, 690, 690];
  const withLevels = tiers.map((tier, index) => ({
    ...tier,
    itemLevel: levels[index] ?? 0,
  }));

  // iLvl 610 gear: IX/X (560) still fit, XI/XII (690) do not.
  assert.deepEqual(
    materiaTiersForGear(withLevels, 0, 2, 610).map((tier) => tier.grade),
    [2, 4, 6, 8, 10],
  );
  // Advanced slot 3 also allows II/IV; XI is still excluded.
  assert.deepEqual(
    materiaTiersForGear(withLevels, 3, 2, 610).map((tier) => tier.grade),
    [1, 2, 3, 4, 5, 7, 9],
  );
  assert.deepEqual(
    materiaTiersForGear(withLevels, 0, 2, 690).map((tier) => tier.grade),
    [2, 4, 6, 8, 10, 12],
  );
});
