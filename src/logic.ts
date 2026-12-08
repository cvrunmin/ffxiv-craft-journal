/** Pure filtering/pagination helpers, kept separate so they can be unit tested. */
import type { RecipeSearchItem, WksSearchMission } from "./types.ts";

export interface RecipeFilters {
  readonly query: string;
  /** CraftType id as a string, or "" for all jobs. */
  readonly job: string;
  /** One of `LEVEL_RANGES` ids, or "all". */
  readonly levelRange: string;
  /** NotebookDivision id as a string, or "all". */
  readonly notebook: string;
}

/** 1–10, 11–20 … 91–100 (the level shown in the recipe list). */
export const LEVEL_RANGES: ReadonlyArray<{
  readonly id: string;
  readonly min: number;
  readonly max: number;
}> = Array.from({ length: 10 }, (_, index) => {
  const min = index * 10 + 1;
  const max = index * 10 + 10;
  return { id: `${min}-${max}`, min, max };
});

/** Divisions whose in-game order follows `Recipe.DisplayPriority`. */
const DISPLAY_PRIORITY_DIVISIONS: ReadonlySet<string> = new Set(["重建伊修加爾德"]);

/**
 * Applies the in-game ordering of a division. Most divisions keep the list's
 * default order (level, then stars); 重建伊修加爾德 sorts by DisplayPriority
 * first so that the fourth phase comes first, exactly like the game.
 */
export function sortRecipes(
  recipes: readonly RecipeSearchItem[],
  divisionName: string | undefined,
): RecipeSearchItem[] {
  if (divisionName === undefined || !DISPLAY_PRIORITY_DIVISIONS.has(divisionName)) {
    return [...recipes];
  }
  return [...recipes].sort(
    (a, b) =>
      a.displayPriority - b.displayPriority ||
      a.jobLevel - b.jobLevel ||
      a.stars - b.stars ||
      a.id - b.id,
  );
}

export function filterRecipes(
  recipes: readonly RecipeSearchItem[],
  filters: RecipeFilters,
): RecipeSearchItem[] {
  const needle = filters.query.trim().toLowerCase();
  const range = LEVEL_RANGES.find((entry) => entry.id === filters.levelRange);

  return recipes.filter((recipe) => {
    if (filters.job !== "" && String(recipe.job) !== filters.job) return false;
    if (
      range !== undefined &&
      (recipe.jobLevel < range.min || recipe.jobLevel > range.max)
    ) {
      return false;
    }
    if (filters.notebook !== "all" && String(recipe.notebook) !== filters.notebook) {
      return false;
    }
    if (needle === "") return true;
    return recipe.name.toLowerCase().includes(needle);
  });
}

export interface Page<T> {
  readonly items: readonly T[];
  /** Clamped 1-based page number. */
  readonly page: number;
  readonly pageCount: number;
}

export function paginate<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
): Page<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    items: items.slice((current - 1) * pageSize, current * pageSize),
    page: current,
    pageCount,
  };
}

export const MISSION_TYPES = [
  "全部",
  "D",
  "C",
  "B",
  "A",
  "高難",
  "高難+",
  "時間限定",
  "天氣限定",
  "連續任務",
  "緊急任務",
] as const;

export function matchesType(mission: WksSearchMission, type: string): boolean {
  switch (type) {
    case "全部":
      return true;
    case "時間限定":
      return mission.window !== null;
    case "天氣限定":
      return mission.weather !== null;
    case "連續任務":
      return mission.lockedBehind !== 0;
    case "緊急任務":
      return mission.isSpecialQuest;
    default:
      return mission.grade === type;
  }
}

export function filterMissions(
  missions: readonly WksSearchMission[],
  planet: number,
  job: number,
  type: string,
): WksSearchMission[] {
  return missions.filter(
    (mission) =>
      mission.planet === planet &&
      mission.craftTypes.includes(job) &&
      matchesType(mission, type),
  );
}

/** Eorzea hour as HH:MM. */
export function formatHour(hour: number): string {
  const whole = Math.floor(hour);
  const minutes = Math.round((hour - whole) * 60);
  return `${String(whole).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Item icons come from the xivapi asset endpoint, keyed by the game icon id. */
export function iconUrl(icon: number): string {
  const folder = String(Math.floor(icon / 1000) * 1000).padStart(6, "0");
  const file = `${String(icon).padStart(6, "0")}_hr1.tex`;
  const path = encodeURIComponent(`ui/icon/${folder}/${file}`);
  return `https://v2.xivapi.com/api/asset?path=${path}&format=png`;
}
