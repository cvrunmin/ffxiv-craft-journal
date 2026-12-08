import { LEVEL_RANGES } from "../logic.ts";
import type {
  GatheringNotebook,
  GatheringSearchItem,
  GatheringSearchTerritory,
} from "../types.ts";

export const GATHERING_TYPE_NAMES: Readonly<Record<number, string>> = {
  0: "採掘",
  1: "碎石",
  2: "採伐",
  3: "割草",
};

export interface GatheringTimedOption {
  readonly id: "all" | "untimed" | "timed" | "ephemeral";
  readonly label: string;
}

export const GATHERING_TIMED_OPTIONS: readonly GatheringTimedOption[] = [
  { id: "all", label: "全部" },
  { id: "untimed", label: "常時" },
  { id: "timed", label: "限時" },
  { id: "ephemeral", label: "傳說" },
];

export interface GatheringFilters {
  readonly query: string;
  /** GatheringType id as a string, or "" for all. */
  readonly type: string;
  /** One of `LEVEL_RANGES` ids, or "all". */
  readonly levelRange: string;
  /** Territory id as a string, or "all". */
  readonly territory: string;
  /** Notebook category name, "general" for uncategorised items, or "all". */
  readonly notebook: string;
  readonly timed: GatheringTimedOption["id"];
}

export function filterGatheringItems(
  items: readonly GatheringSearchItem[],
  filters: GatheringFilters,
): GatheringSearchItem[] {
  const needle = filters.query.trim().toLowerCase();
  const range = LEVEL_RANGES.find((entry) => entry.id === filters.levelRange);

  return items.filter((item) => {
    if (needle !== "" && !item.name.toLowerCase().includes(needle)) return false;
    if (filters.type !== "" && !item.types.includes(Number(filters.type))) return false;
    // An item can live at several levels (crystals, for example), so a level
    // range overlaps when any of its points falls inside the range.
    if (range !== undefined && (item.maxLevel < range.min || item.minLevel > range.max)) {
      return false;
    }
    if (
      filters.territory !== "all" &&
      !item.territories.some((territory) => territory.name === filters.territory)
    ) {
      return false;
    }
    if (filters.notebook === "general" && item.notebooks.length > 0) return false;
    if (
      filters.notebook !== "all" &&
      filters.notebook !== "general" &&
      !item.notebooks.some((notebook) => notebook.name === filters.notebook)
    ) {
      return false;
    }
    if (filters.timed === "timed" && (!item.timed || item.ephemeral)) return false;
    if (filters.timed === "ephemeral" && !item.ephemeral) return false;
    if (filters.timed === "untimed" && !item.untimed) return false;
    return true;
  });
}

/** Union of every item's maps, for the grouped "地圖" dropdown. */
export function gatheringTerritoryOptions(
  items: readonly GatheringSearchItem[],
): GatheringSearchTerritory[] {
  // Group by parent + map name: the three Diadem instances share the displayed
  // name 雲冠群島 and should be one option.
  const maps = new Map<string, GatheringSearchTerritory>();
  for (const item of items) {
    for (const territory of item.territories) {
      const key = `${territory.parent}|${territory.name}`;
      if (!maps.has(key)) maps.set(key, territory);
    }
  }
  return [...maps.values()].sort(
    (a, b) =>
      a.parent.localeCompare(b.parent, "zh-Hant") ||
      a.name.localeCompare(b.name, "zh-Hant") ||
      a.id - b.id,
  );
}

export interface GatheringNotebookOption {
  readonly name: string;
  readonly division: number;
  /** Label for the `<optgroup>` (region / tool / level range). */
  readonly group: string;
}

function notebookGroupLabel(notebook: GatheringNotebook): string {
  if (
    notebook.name.startsWith("礦物傳承錄・") ||
    notebook.name.startsWith("草木傳承錄・")
  ) {
    return notebook.name.slice(notebook.name.indexOf("・") + 1);
  }
  const separator = notebook.name.indexOf("・");
  if (separator >= 0) return notebook.name.slice(0, separator);
  return notebook.name;
}

/** Union of every item's notebook categories, grouped for the dropdown. */
export function gatheringNotebookOptions(
  items: readonly GatheringSearchItem[],
): GatheringNotebookOption[] {
  const byDivision = new Map<number, GatheringNotebook[]>();
  for (const item of items) {
    for (const notebook of item.notebooks) {
      const list = byDivision.get(notebook.division);
      if (list === undefined) byDivision.set(notebook.division, [notebook]);
      else if (!list.some((entry) => entry.name === notebook.name)) list.push(notebook);
    }
  }

  const options: GatheringNotebookOption[] = [];
  for (const [division, notebooks] of byDivision) {
    const sorted = [...notebooks].sort((a, b) =>
      a.name.localeCompare(b.name, "zh-Hant"),
    );
    const group = notebookGroupLabel(sorted[0]!);
    for (const notebook of sorted) {
      options.push({ name: notebook.name, division, group });
    }
  }
  return options.sort(
    (a, b) =>
      a.division - b.division || a.name.localeCompare(b.name, "zh-Hant"),
  );
}
