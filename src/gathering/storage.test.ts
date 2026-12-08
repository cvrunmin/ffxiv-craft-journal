import assert from "node:assert/strict";
import { test } from "node:test";

import { parseTrackedItems } from "./storage.ts";

test("parseTrackedItems reads valid entries and defaults alarms on", () => {
  assert.deepEqual(
    parseTrackedItems(JSON.stringify({ items: [{ id: 2 }, { id: 10, alarm: false }] })),
    [
      { id: 2, alarm: true },
      { id: 10, alarm: false },
    ],
  );
});

test("parseTrackedItems ignores malformed entries", () => {
  assert.deepEqual(parseTrackedItems(null), []);
  assert.deepEqual(parseTrackedItems(""), []);
  assert.deepEqual(parseTrackedItems("not json"), []);
  assert.deepEqual(parseTrackedItems("{}"), []);
  assert.deepEqual(
    parseTrackedItems(
      JSON.stringify({
        items: [
          { id: 0 },
          { id: -1 },
          { id: 1.5 },
          { id: "2" },
          null,
          { id: 3, alarm: false },
          { id: 3, alarm: true },
        ],
      }),
    ),
    [{ id: 3, alarm: false }],
  );
});
