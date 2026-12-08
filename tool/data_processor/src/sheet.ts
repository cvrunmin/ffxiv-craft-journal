import { readFileSync } from "node:fs";
import { basename, extname } from "node:path";

import { parseCsv } from "./csv.ts";
import { SheetError } from "./errors.ts";

/**
 * Sheet indices are written as `123` (sub-row 0) or `123.4` (sub-row 4).
 * `GatheringItemPoint.csv` is the sheet in the current export where sub-rows
 * actually occur.
 */
const INDEX_PATTERN = /^(\d+)(?:\.(\d+))?$/;

/** One data row, addressed by `key` and `subRow`. */
export class SheetRow {
  /** Value of the index column, i.e. the part before the dot. */
  readonly key: number;
  /** Sub-row index, i.e. the part after the dot. `0` for sheets without sub-rows. */
  readonly subRow: number;
  /** 1-based line number in the source file where this row ends. */
  readonly line: number;
  /** Cell values, aligned with `Sheet.columns` (the index column is not included). */
  readonly cells: readonly string[];

  #source: string;
  #columnIndex: ReadonlyMap<string, number>;

  constructor(
    source: string,
    key: number,
    subRow: number,
    line: number,
    cells: readonly string[],
    columnIndex: ReadonlyMap<string, number>,
  ) {
    this.#source = source;
    this.#columnIndex = columnIndex;
    this.key = key;
    this.subRow = subRow;
    this.line = line;
    this.cells = cells;
  }

  has(column: string): boolean {
    return this.#columnIndex.has(column);
  }

  /** Raw cell value; the export stores everything as text. */
  get(column: string): string {
    const position = this.#columnIndex.get(column);
    if (position === undefined) {
      throw new SheetError(
        this.#source,
        `row ${this.key}.${this.subRow}: unknown column ${JSON.stringify(column)}`,
      );
    }
    return this.cells[position] ?? "";
  }

  toJSON(): { key: number; subRow: number; values: Record<string, string> } {
    const values: Record<string, string> = {};
    for (const [column, position] of this.#columnIndex) {
      values[column] = this.cells[position] ?? "";
    }
    return { key: this.key, subRow: this.subRow, values };
  }
}

export interface ParseSheetOptions {
  /** Label used in diagnostics. Defaults to `name`. */
  readonly source?: string;
  /**
   * Accept an empty index cell as "next sub-row of the previous key".
   * Some exporters use that instead of the `key.subRow` notation.
   * Defaults to `true`.
   */
  readonly emptyIndexContinuesPrevious?: boolean;
}

/** A parsed sheet: header, rows, and a lookup by key. */
export class Sheet {
  /** Sheet name derived from the file name, e.g. `Item`. */
  readonly name: string;
  /** File path or label the sheet was read from. */
  readonly source: string;
  /** Header cells as exported, including the index column. */
  readonly header: readonly string[];
  /** Header cells without the index column. */
  readonly columns: readonly string[];
  /** Every row in file order, sub-rows included. */
  readonly rows: readonly SheetRow[];

  #groups: ReadonlyMap<number, readonly SheetRow[]>;

  constructor(
    name: string,
    source: string,
    header: readonly string[],
    columns: readonly string[],
    rows: readonly SheetRow[],
    groups: ReadonlyMap<number, readonly SheetRow[]>,
  ) {
    this.name = name;
    this.source = source;
    this.header = header;
    this.columns = columns;
    this.rows = rows;
    this.#groups = groups;
  }

  get indexColumn(): string {
    return this.header[0] ?? "";
  }

  /** Number of distinct keys. */
  get keyCount(): number {
    return this.#groups.size;
  }

  get rowCount(): number {
    return this.rows.length;
  }

  /** Number of rows that are not the first sub-row of their key. */
  get subRowCount(): number {
    return this.rows.length - this.#groups.size;
  }

  keys(): IterableIterator<number> {
    return this.#groups.keys();
  }

  /** All rows sharing `key`, in sub-row order. */
  group(key: number): readonly SheetRow[] | undefined {
    return this.#groups.get(key);
  }

  row(key: number, subRow = 0): SheetRow | undefined {
    return this.#groups.get(key)?.[subRow];
  }

  require(key: number, subRow = 0): SheetRow {
    const row = this.row(key, subRow);
    if (row === undefined) {
      throw new SheetError(
        this.source,
        `no row ${key}.${subRow} in sheet ${this.name}`,
      );
    }
    return row;
  }
}

/**
 * Parses a sheet export.
 *
 * The first column is always the index column; the remaining columns become
 * `Sheet.columns`. Rows must be sorted by key, and sub-rows of one key must be
 * numbered `0, 1, 2, ...` without gaps — this catches truncated or reordered
 * exports before they reach the app.
 */
export function parseSheet(
  name: string,
  text: string,
  options: ParseSheetOptions = {},
): Sheet {
  const source = options.source ?? name;
  const emptyIndexContinuesPrevious =
    options.emptyIndexContinuesPrevious ?? true;
  const table = parseCsv(text, source);

  const [indexColumn, ...columns] = table.header;
  if (indexColumn === undefined) {
    throw new SheetError(source, "the header does not have an index column");
  }

  const columnIndex = new Map<string, number>();
  for (const [position, column] of columns.entries()) {
    if (column === "") {
      throw new SheetError(
        source,
        `column ${position + 2} has an empty header`,
      );
    }
    if (columnIndex.has(column)) {
      throw new SheetError(
        source,
        `duplicate column header ${JSON.stringify(column)}`,
      );
    }
    columnIndex.set(column, position);
  }

  const rows: SheetRow[] = [];
  const groups = new Map<number, SheetRow[]>();
  let currentKey = -1;
  let currentSubRow = -1;
  let currentGroup: SheetRow[] | undefined;

  for (const record of table.records) {
    const rawIndex = record.cells[0] ?? "";
    let key: number;
    let subRow: number;

    if (rawIndex === "") {
      if (!emptyIndexContinuesPrevious || currentGroup === undefined) {
        throw new SheetError(
          source,
          `line ${record.line}: empty index cell`,
        );
      }
      key = currentKey;
      subRow = currentSubRow + 1;
    } else {
      const match = INDEX_PATTERN.exec(rawIndex);
      if (match === null) {
        throw new SheetError(
          source,
          `line ${record.line}: invalid index ${JSON.stringify(rawIndex)}, expected "<key>" or "<key>.<subRow>"`,
        );
      }
      key = Number(match[1]);
      subRow = match[2] === undefined ? 0 : Number(match[2]);
    }

    if (key < currentKey) {
      throw new SheetError(
        source,
        `line ${record.line}: index ${JSON.stringify(rawIndex)} is out of order, key ${key} follows key ${currentKey}`,
      );
    }
    if (key === currentKey) {
      const expected = currentSubRow + 1;
      if (subRow !== expected) {
        throw new SheetError(
          source,
          `line ${record.line}: sub-row ${subRow} of key ${key} is out of order, expected ${expected}`,
        );
      }
    } else if (subRow !== 0) {
      throw new SheetError(
        source,
        `line ${record.line}: the first sub-row of key ${key} must be 0, got ${subRow}`,
      );
    }

    const cells = record.cells.slice(1);
    if (cells.length !== columns.length) {
      throw new SheetError(
        source,
        `line ${record.line}: expected ${columns.length} cells after the index, got ${cells.length}`,
      );
    }

    const row = new SheetRow(
      source,
      key,
      subRow,
      record.line,
      cells,
      columnIndex,
    );
    rows.push(row);

    if (key === currentKey && currentGroup !== undefined) {
      currentGroup.push(row);
    } else {
      currentGroup = [row];
      groups.set(key, currentGroup);
      currentKey = key;
    }
    currentSubRow = subRow;
  }

  return new Sheet(name, source, table.header, columns, rows, groups);
}

/** Reads and parses a sheet CSV from disk. */
export function loadSheet(path: string): Sheet {
  const text = readFileSync(path, "utf8");
  return parseSheet(basename(path, extname(path)), text, { source: path });
}
