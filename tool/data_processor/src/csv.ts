import { parse } from "csv-parse/sync";

import { SheetError } from "./errors.ts";

/** One data record. Quoted fields may span several physical lines. */
export interface CsvRecord {
  /** 1-based line number in the source at which the record ends. */
  readonly line: number;
  readonly cells: readonly string[];
}

export interface CsvTable {
  /** Header cells exactly as exported, including the index column. */
  readonly header: readonly string[];
  readonly records: readonly CsvRecord[];
}

/** Shape produced by `csv-parse` when `info: true` is set. */
interface RecordWithInfo {
  record: string[];
  info: { lines: number };
}

const PARSER_OPTIONS = {
  bom: true,
  info: true,
  skip_empty_lines: true,
  relax_column_count: false,
} as const;

/**
 * Parses a whole CSV export from memory.
 *
 * FFXIV sheet exports are RFC 4180 CSV with a header row; `Item.csv` alone
 * contains ~17k fields with embedded newlines, so a hand written splitter is
 * not an option. `csv-parse` handles quoting, BOM and CRLF for us.
 *
 * @param source Label used in error messages (file name or path).
 */
export function parseCsv(text: string, source = "<csv>"): CsvTable {
  let rows: RecordWithInfo[];
  try {
    rows = parse(text, PARSER_OPTIONS) as unknown as RecordWithInfo[];
  } catch (error) {
    throw new SheetError(
      source,
      error instanceof Error ? error.message : String(error),
    );
  }

  const [headerRow, ...dataRows] = rows;
  if (headerRow === undefined) {
    throw new SheetError(source, "the file is empty (no header row)");
  }
  if (headerRow.record.length === 0) {
    throw new SheetError(source, "the header row is empty");
  }

  return {
    header: headerRow.record,
    records: dataRows.map(({ record, info }) => ({
      line: info.lines,
      cells: record,
    })),
  };
}
