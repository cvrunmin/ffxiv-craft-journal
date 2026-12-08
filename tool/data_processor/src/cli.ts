import { existsSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { SheetError } from "./errors.ts";
import { loadSheet, type Sheet } from "./sheet.ts";

const DEFAULT_SHEET_DIR = fileURLToPath(
  new URL("../sheets/", import.meta.url),
);

const HELP = `Usage: node src/cli.ts [path ...] [options]

  path               A sheet .csv file, or a directory containing sheet exports.
                     Defaults to tool/data_processor/sheets/.

Options:
  -c, --columns      List every column of each sheet.
  -r, --row <key>    Print the row(s) with this key as JSON.
  -s, --sample <n>   Print the first n rows of each sheet as JSON.
  -h, --help         Show this message.
`;

interface CliOptions {
  readonly inputs: string[];
  readonly columns: boolean;
  readonly row: number | undefined;
  readonly sample: number | undefined;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv: readonly string[]): CliOptions {
  const inputs: string[] = [];
  let columns = false;
  let row: number | undefined;
  let sample: number | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? "";
    switch (arg) {
      case "-h":
      case "--help":
        console.log(HELP);
        process.exit(0);
      case "-c":
      case "--columns":
        columns = true;
        break;
      case "-r":
      case "--row": {
        const value = argv[i + 1];
        if (value === undefined) fail("--row needs a key");
        row = Number(value);
        if (!Number.isInteger(row)) fail(`--row expects an integer, got ${value}`);
        i += 1;
        break;
      }
      case "-s":
      case "--sample": {
        const value = argv[i + 1];
        if (value === undefined) fail("--sample needs a count");
        sample = Number(value);
        if (!Number.isInteger(sample) || sample < 0) {
          fail(`--sample expects a non-negative integer, got ${value}`);
        }
        i += 1;
        break;
      }
      default:
        if (arg.startsWith("-")) fail(`unknown option ${arg}`);
        inputs.push(arg);
    }
  }

  return { inputs, columns, row, sample };
}

/**
 * Accepts an existing path, or the bare name of a sheet in sheets/
 * (`data:inspect Recipe` is short for `data:inspect sheets/Recipe.csv`).
 */
function resolveInput(input: string): string {
  const direct = resolve(input);
  if (existsSync(direct)) {
    return direct;
  }

  const inSheets = join(
    DEFAULT_SHEET_DIR,
    input.toLowerCase().endsWith(".csv") ? input : `${input}.csv`,
  );
  if (existsSync(inSheets)) {
    return inSheets;
  }

  return fail(`no such file or directory: ${input}`);
}

function collectFiles(inputs: readonly string[]): string[] {
  const paths = inputs.length > 0 ? inputs.map(resolveInput) : [DEFAULT_SHEET_DIR];
  const files: string[] = [];

  for (const path of paths) {
    if (statSync(path).isDirectory()) {
      for (const entry of readdirSync(path).sort()) {
        if (extname(entry).toLowerCase() === ".csv") {
          files.push(join(path, entry));
        }
      }
    } else {
      files.push(path);
    }
  }

  return files;
}

function printSheet(sheet: Sheet, options: CliOptions): void {
  const location = relative(process.cwd(), sheet.source) || sheet.source;
  console.log(`${sheet.name}  (${location})`);
  console.log(`  index column  ${sheet.indexColumn}`);
  console.log(`  columns       ${sheet.columns.length}`);
  console.log(`  keys          ${sheet.keyCount.toLocaleString("en-US")}`);
  console.log(
    `  rows          ${sheet.rowCount.toLocaleString("en-US")}` +
      (sheet.subRowCount > 0
        ? ` (${sheet.subRowCount.toLocaleString("en-US")} sub-rows)`
        : ""),
  );

  const first = sheet.rows[0];
  const last = sheet.rows.at(-1);
  if (first !== undefined && last !== undefined) {
    console.log(`  key range     ${first.key} .. ${last.key}`);
  }

  if (options.columns) {
    for (const [position, column] of sheet.columns.entries()) {
      console.log(`    ${String(position + 1).padStart(3)}  ${column}`);
    }
  }

  if (options.row !== undefined) {
    const group = sheet.group(options.row);
    if (group === undefined) {
      throw new SheetError(sheet.source, `no row with key ${options.row}`);
    }
    console.log(JSON.stringify(group.map((row) => row.toJSON()), null, 2));
  }

  if (options.sample !== undefined && options.sample > 0) {
    console.log(
      JSON.stringify(
        sheet.rows.slice(0, options.sample).map((row) => row.toJSON()),
        null,
        2,
      ),
    );
  }
}

try {
  const options = parseArgs(process.argv.slice(2));
  const files = collectFiles(options.inputs);
  if (files.length === 0) {
    fail("no .csv files found");
  }

  let failed = false;
  for (const file of files) {
    try {
      printSheet(loadSheet(file), options);
    } catch (error) {
      failed = true;
      console.error(error instanceof Error ? error.message : String(error));
    }
  }
  process.exitCode = failed ? 1 : 0;
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
