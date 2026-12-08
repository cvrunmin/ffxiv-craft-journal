import assert from "node:assert/strict";
import { test } from "node:test";

import { computeCharacterStats, defaultCharacterConfig } from "./character.ts";
import type { ConsumableRecord, GearItem } from "./types.ts";

const food: Record<string, ConsumableRecord> = {
  "1": {
    name: "測試食物",
    icon: 0,
    itemLevel: 710,
    canHq: true,
    effects: [
      { stat: 70, relative: true, value: 2, max: 34, valueHq: 3, maxHq: 41 },
      { stat: 11, relative: true, value: 2, max: 20, valueHq: 3, maxHq: 25 },
    ],
  },
};

const item: GearItem = {
  id: 1,
  name: "測試裝備",
  icon: 0,
  slot: "head",
  itemLevel: 690,
  level: 100,
  canHq: true,
  materiaSlots: 0,
  advancedMelding: false,
  jobs: [0],
  stats: { "70": 100, "71": 50, "11": 5 },
  statsHq: { "70": 110, "71": 55, "11": 6 },
  caps: { "70": 200, "71": 100, "11": 10 },
};

test("manual stats ignore specialist and add consumable bonuses", () => {
  const config = {
    ...defaultCharacterConfig(),
    mode: "manual" as const,
    specialist: true,
    manual: { craftsmanship: 4000, control: 4000, cp: 700 },
    food: { itemId: 1, hq: false },
  };
  const stats = computeCharacterStats(config, 0, [], {}, food, {});
  assert.equal(stats.base["70"], 4000);
  assert.equal(stats.base["71"], 4000);
  assert.equal(stats.base["11"], 700);
  assert.equal(stats.foodBonus["70"], 34);
  assert.equal(stats.foodBonus["11"], 14);
  assert.equal(stats.final["70"], 4034);
  assert.equal(stats.final["11"], 714);
});

test("HQ consumables use the HQ values and cap", () => {
  const config = {
    ...defaultCharacterConfig(),
    mode: "manual" as const,
    specialist: false,
    manual: { craftsmanship: 4000, control: 4000, cp: 700 },
    food: { itemId: 1, hq: true },
  };
  const stats = computeCharacterStats(config, 0, [], {}, food, {});
  assert.equal(stats.foodBonus["70"], 41);
  assert.equal(stats.final["70"], 4041);
});

test("gear mode starts from base stats and gear totals", () => {
  const config = {
    ...defaultCharacterConfig(),
    mode: "gear" as const,
    specialist: true,
    gear: { head: { itemId: 1, hq: true, melds: [] } },
  };
  const stats = computeCharacterStats(config, 0, [item], {}, {}, {});
  assert.equal(stats.base["70"], 130); // base 0 + HQ 110 + specialist 20
  assert.equal(stats.base["71"], 75);
  assert.equal(stats.base["11"], 201); // base 180 + HQ 6 + specialist 15
});
