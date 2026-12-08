import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { SheetError } from "../src/errors.ts";
import { loadSheet, parseSheet } from "../src/sheet.ts";

const SHEETS_DIR = fileURLToPath(new URL("../sheets/", import.meta.url));

test("uses the first column as the index and the rest as columns", () => {
  const sheet = parseSheet(
    "Test",
    "#,Name,Level\n1,Potion,5\n2,Ether,10\n",
  );

  assert.equal(sheet.indexColumn, "#");
  assert.deepEqual(sheet.columns, ["Name", "Level"]);
  assert.equal(sheet.keyCount, 2);
  assert.equal(sheet.rowCount, 2);
  assert.equal(sheet.subRowCount, 0);

  assert.equal(sheet.require(1).get("Name"), "Potion");
  assert.equal(sheet.row(2)?.get("Level"), "10");
  assert.equal(sheet.row(3), undefined);
  assert.deepEqual(sheet.require(1).toJSON(), {
    key: 1,
    subRow: 0,
    values: { Name: "Potion", Level: "5" },
  });
});

test("does not depend on the index column being called '#'", () => {
  const sheet = parseSheet("Test", "Key,Name\n7,Hi\n");

  assert.equal(sheet.indexColumn, "Key");
  assert.deepEqual(sheet.columns, ["Name"]);
  assert.equal(sheet.require(7).get("Name"), "Hi");
});

test("reads sub-rows written as key.subRow", () => {
  const sheet = parseSheet("Test", "#,Item\n1.0,10\n1.1,11\n1.2,12\n2.0,20\n");

  assert.equal(sheet.keyCount, 2);
  assert.equal(sheet.rowCount, 4);
  assert.equal(sheet.subRowCount, 2);

  assert.deepEqual(
    sheet.group(1)?.map((row) => row.subRow),
    [0, 1, 2],
  );
  assert.equal(sheet.require(1, 2).get("Item"), "12");
  assert.equal(sheet.require(2).get("Item"), "20");
});

test("treats an empty index cell as the next sub-row of the previous key", () => {
  const sheet = parseSheet("Test", "#,Item\n1,10\n,11\n,12\n2,20\n");

  assert.equal(sheet.keyCount, 2);
  assert.equal(sheet.subRowCount, 2);
  assert.equal(sheet.require(1, 1).get("Item"), "11");
  assert.equal(sheet.require(1, 2).get("Item"), "12");
});

test("rejects an empty index cell before any key", () => {
  assert.throws(
    () => parseSheet("Test", "#,Item\n,10\n", { source: "t.csv" }),
    (error: unknown) =>
      error instanceof SheetError && /empty index cell/.test(error.message),
  );
});

test("rejects keys that go backwards", () => {
  assert.throws(
    () => parseSheet("Test", "#,Item\n2,20\n1,10\n"),
    (error: unknown) =>
      error instanceof SheetError && /out of order/.test(error.message),
  );
});

test("rejects a gap in the sub-row sequence", () => {
  assert.throws(
    () => parseSheet("Test", "#,Item\n1.0,10\n1.2,12\n"),
    (error: unknown) =>
      error instanceof SheetError && /expected 1/.test(error.message),
  );
});

test("rejects a first sub-row that is not 0", () => {
  assert.throws(
    () => parseSheet("Test", "#,Item\n1.1,10\n"),
    (error: unknown) =>
      error instanceof SheetError && /must be 0/.test(error.message),
  );
});

test("rejects a non-numeric index", () => {
  assert.throws(
    () => parseSheet("Test", "#,Item\nfoo,10\n"),
    (error: unknown) =>
      error instanceof SheetError && /invalid index/.test(error.message),
  );
});

test("rejects duplicate column headers", () => {
  assert.throws(
    () => parseSheet("Test", "#,Name,Name\n1,a,b\n"),
    (error: unknown) =>
      error instanceof SheetError && /duplicate column header/.test(error.message),
  );
});

test("reports unknown columns with the row address", () => {
  const sheet = parseSheet("Test", "#,Name\n3,Potion\n");

  assert.throws(
    () => sheet.require(3).get("Level"),
    (error: unknown) =>
      error instanceof SheetError && /row 3\.0: unknown column/.test(error.message),
  );
});

test("reports missing keys", () => {
  const sheet = parseSheet("Test", "#,Name\n1,Potion\n");

  assert.throws(
    () => sheet.require(42),
    (error: unknown) =>
      error instanceof SheetError && /no row 42\.0/.test(error.message),
  );
});

const itemSheet = join(SHEETS_DIR, "Item.csv");
test(
  "parses the real Item sheet",
  { skip: !existsSync(itemSheet) },
  () => {
    const sheet = loadSheet(itemSheet);

    assert.ok(sheet.rowCount > 40_000, `expected many items, got ${sheet.rowCount}`);
    assert.ok(sheet.columns.length >= 90);
    assert.equal(sheet.subRowCount, 0);
    assert.ok(
      sheet.rows.every((row) => row.cells.length === sheet.columns.length),
      "every row should have one cell per column",
    );

    let previousKey = -1;
    for (const row of sheet.rows) {
      assert.ok(row.key > previousKey, `keys must ascend, saw ${row.key}`);
      previousKey = row.key;
    }
  },
);

const gatheringItemPoint = join(SHEETS_DIR, "GatheringItemPoint.csv");
test(
  "parses sub-rows from the real GatheringItemPoint sheet",
  { skip: !existsSync(gatheringItemPoint) },
  () => {
    const sheet = loadSheet(gatheringItemPoint);

    assert.ok(sheet.subRowCount > 0, "this sheet is expected to have sub-rows");
    assert.ok(sheet.keyCount < sheet.rowCount);

    for (const key of sheet.keys()) {
      const group = sheet.group(key);
      assert.ok(group !== undefined);
      group.forEach((row, subRow) => {
        assert.equal(row.key, key);
        assert.equal(row.subRow, subRow);
      });
    }
  },
);
