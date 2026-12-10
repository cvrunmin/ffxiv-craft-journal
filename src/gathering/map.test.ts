import assert from "node:assert/strict";
import { test } from "node:test";

import { mapAssetUrl } from "./map.ts";

test("mapAssetUrl keeps the Map.Id slash", () => {
  assert.equal(
    mapAssetUrl("s1f1/00"),
    "https://v2.xivapi.com/api/asset/map/s1f1/00",
  );
  assert.equal(
    mapAssetUrl("a2fx/00"),
    "https://v2.xivapi.com/api/asset/map/a2fx/00",
  );
});
