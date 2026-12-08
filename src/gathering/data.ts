import type { GatheringData, GatheringPointRecord, GatheringSearchItem } from "../types.ts";

/** A point from `gathering.json`, paired with its id. */
export interface GatheringPointEntry {
  readonly id: number;
  readonly point: GatheringPointRecord;
}

export function pointsForItem(
  data: GatheringData,
  itemId: number,
): GatheringPointEntry[] {
  const result: GatheringPointEntry[] = [];
  for (const id of data.items[String(itemId)] ?? []) {
    const point = data.points[String(id)];
    if (point !== undefined) result.push({ id, point });
  }
  result.sort(
    (a, b) =>
      a.point.territoryName.localeCompare(b.point.territoryName, "zh-Hant") ||
      a.point.placeName.localeCompare(b.point.placeName, "zh-Hant") ||
      a.point.level - b.point.level ||
      a.point.gatheringType - b.point.gatheringType ||
      a.id - b.id,
  );

  // The game data repeats the same physical node under several point ids
  // (several GatheringPointBase rows share one place/level/window). Collapse
  // those so the notebook does not show three identical rows or fire three
  // alarms for one node.
  const seen = new Set<string>();
  return result.filter((entry) => {
    const windows = entry.point.windows
      .map((window) => `${window.start}-${window.end}-${window.ephemeral ? 1 : 0}`)
      .join(",");
    const key = [
      entry.point.territoryName,
      entry.point.placeName,
      entry.point.level,
      entry.point.gatheringType,
      windows,
    ].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function findGatheringItem(
  items: readonly GatheringSearchItem[],
  itemId: number | undefined,
): GatheringSearchItem | undefined {
  if (itemId === undefined) return undefined;
  return items.find((item) => item.id === itemId);
}

export interface TerritoryGroup {
  readonly name: string;
  readonly points: readonly GatheringPointEntry[];
}

export function groupPointsByTerritory(
  points: readonly GatheringPointEntry[],
): TerritoryGroup[] {
  const groups = new Map<string, GatheringPointEntry[]>();
  for (const point of points) {
    const group = groups.get(point.point.territoryName);
    if (group === undefined) groups.set(point.point.territoryName, [point]);
    else group.push(point);
  }
  return [...groups.entries()]
    .map(([name, entries]) => ({ name, points: entries }))
    .sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
}
