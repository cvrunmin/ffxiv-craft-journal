import assert from "node:assert/strict";
import { test } from "node:test";

import { marketItemUrl } from "./market.ts";

test("marketItemUrl keeps the item id and encodes the item name", () => {
  assert.equal(
    marketItemUrl(5056, "青銅錠"),
    "https://beherw.github.io/FFXIV_Market/item/5056/%E9%9D%92%E9%8A%85%E9%8C%A0",
  );
  assert.equal(
    marketItemUrl(1, "A/B & C"),
    "https://beherw.github.io/FFXIV_Market/item/1/A%2FB%20%26%20C",
  );
});
