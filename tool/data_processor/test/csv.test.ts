import assert from "node:assert/strict";
import { test } from "node:test";

import { parseCsv } from "../src/csv.ts";
import { SheetError } from "../src/errors.ts";

test("splits the header from the records", () => {
  const table = parseCsv("#,Name,Amount\n1,Potion,3\n2,Ether,5\n");

  assert.deepEqual(table.header, ["#", "Name", "Amount"]);
  assert.equal(table.records.length, 2);
  assert.deepEqual(table.records[0]?.cells, ["1", "Potion", "3"]);
  assert.deepEqual(table.records[1]?.cells, ["2", "Ether", "5"]);
});

test("strips a UTF-8 BOM", () => {
  const table = parseCsv("\uFEFF#,Name\n1,Potion\n");

  assert.deepEqual(table.header, ["#", "Name"]);
  assert.equal(table.records[0]?.cells[0], "1");
});

test("accepts CRLF line endings", () => {
  const table = parseCsv("#,Name\r\n1,Potion\r\n");

  assert.deepEqual(table.header, ["#", "Name"]);
  assert.deepEqual(table.records[0]?.cells, ["1", "Potion"]);
});

test("keeps commas inside quoted fields", () => {
  const table = parseCsv('#,Name\n1,"Potion, Hi"\n');

  assert.equal(table.records[0]?.cells[1], "Potion, Hi");
});

test("keeps newlines inside quoted fields and tracks line numbers", () => {
  // This is the shape of Item.csv descriptions; ~17k of them span lines.
  const table = parseCsv(
    '#,Description\n1,"first line\nsecond line"\n2,plain\n',
  );

  assert.equal(table.records[0]?.cells[1], "first line\nsecond line");
  assert.equal(table.records[0]?.line, 3);
  assert.equal(table.records[1]?.line, 4);
});

test("rejects rows whose cell count differs from the header", () => {
  assert.throws(
    () => parseCsv("#,Name,Amount\n1,Potion\n", "broken.csv"),
    (error: unknown) =>
      error instanceof SheetError &&
      error.source === "broken.csv" &&
      /Invalid Record Length/i.test(error.message),
  );
});

test("rejects a file without a header row", () => {
  assert.throws(
    () => parseCsv("", "empty.csv"),
    (error: unknown) =>
      error instanceof SheetError && /no header row/.test(error.message),
  );
});
