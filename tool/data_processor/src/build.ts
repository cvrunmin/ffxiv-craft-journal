/**
 * Data build entry point: reads `tool/data_processor/sheets/*.csv` and writes
 * the JSON assets into `public/data/`, which Vite copies into the site as-is.
 *
 *   pnpm data:build
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDataset, type SheetBundle } from "./extract.ts";
import {
  buildGatheringSearchList,
  buildRecipeSearchList,
  buildSimIngredientItems,
  buildSimRecipeList,
  buildWksSearchList,
} from "./search-index.ts";
import { loadSheet } from "./sheet.ts";

const SHEETS_DIR = fileURLToPath(new URL("../sheets/", import.meta.url));
const OUTPUT_DIR = fileURLToPath(new URL("../../../public/data/", import.meta.url));

const SHEET_NAMES = [
  "Action",
  "BaseParam",
  "ClassJobCategory",
  "CraftAction",
  "CraftType",
  "EquipSlotCategory",
  "ExportedGatheringPoint",
  "GathererCrafterLvAdjustTable",
  "GatheringItem",
  "GatheringPoint",
  "GatheringPointBase",
  "GatheringPointTransient",
  "GatheringRarePopTimeTable",
  "GatheringSubCategory",
  "GatheringType",
  "Item",
  "ItemAction",
  "ItemFood",
  "ItemLevel",
  "ItemUICategory",
  "Map",
  "Materia",
  "NotebookDivision",
  "NotebookDivisionCategory",
  "PlaceName",
  "Recipe",
  "RecipeLevelTable",
  "TerritoryType",
  "WKSMissionLotterySpecialCond",
  "WKSMissionRecipe",
  "WKSMissionUnit",
] as const;

function loadSheets(): SheetBundle {
  const sheets = Object.fromEntries(
    SHEET_NAMES.map((name) => [name, loadSheet(join(SHEETS_DIR, `${name}.csv`))]),
  );
  return sheets as unknown as SheetBundle;
}

function writeJson(name: string, value: unknown): number {
  const path = join(OUTPUT_DIR, `${name}.json`);
  const text = `${JSON.stringify(value)}\n`;
  writeFileSync(path, text);
  return Buffer.byteLength(text);
}

const startedAt = performance.now();
const sheets = loadSheets();
const dataset = buildDataset(sheets);

mkdirSync(OUTPUT_DIR, { recursive: true });

const files: Array<[string, unknown]> = [
  ["manifest", dataset.manifest],
  ["items", dataset.items],
  ["recipes", dataset.recipes],
  ["rlvls", dataset.rlvls],
  ["craft-types", dataset.craftTypes],
  ["actions", dataset.actions],
  ["materia", dataset.materia],
  ["gear", dataset.gear],
  ["gear-items", dataset.gearItems],
  ["level-sync", dataset.levelSync],
  ["food", dataset.food],
  ["medicine", dataset.medicine],
  ["gathering", { points: dataset.gathering.points, items: dataset.gathering.items }],
  ["gathering-items", buildGatheringSearchList(dataset)],
  ["wks", dataset.wks],
  ["notebook-divisions", dataset.notebookDivisions],
  ["search-recipes", buildRecipeSearchList(dataset)],
  ["sim-recipes", buildSimRecipeList(dataset)],
  ["sim-ingredient-items", buildSimIngredientItems(dataset)],
  ["search-wks", buildWksSearchList(dataset)],
];

let totalBytes = 0;
for (const [name, value] of files) {
  const bytes = writeJson(name, value);
  totalBytes += bytes;
  console.log(`  ${name.padEnd(12)} ${(bytes / 1024).toFixed(0).padStart(6)} KiB`);
}

const counts = dataset.manifest.counts;
console.log(
  `\nitems ${counts.items}, recipes ${counts.recipes}, actions ${counts.actions}, gear items ${counts.gearItems}, ` +
    `materia ${counts.materia}, food ${counts.food}, medicine ${counts.medicine}, ` +
    `gathering points ${counts.gatheringPoints}, gathering items ${counts.gatheringItems}, wks ${counts.wksMissions}`,
);
console.log(
  `wrote ${files.length} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB ` +
    `in ${(performance.now() - startedAt).toFixed(0)} ms`,
);
