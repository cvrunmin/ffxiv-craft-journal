/** Persisted 採集清單 (gathering list). */
export const GATHERING_STORAGE_KEY = "ffxiv-craft-journal.gathering.v1";
export const GATHERING_LIST_EVENT = "gathering-list-change";

export interface TrackedGatheringItem {
  readonly id: number;
  readonly alarm: boolean;
}

export function parseTrackedItems(raw: string | null): TrackedGatheringItem[] {
  if (raw === null || raw === "") return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (typeof parsed !== "object" || parsed === null) return [];
  const candidates = (parsed as { items?: unknown }).items;
  if (!Array.isArray(candidates)) return [];

  const seen = new Set<number>();
  const result: TrackedGatheringItem[] = [];
  for (const candidate of candidates) {
    if (typeof candidate !== "object" || candidate === null) continue;
    const id = (candidate as { id?: unknown }).id;
    const alarm = (candidate as { alarm?: unknown }).alarm;
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    result.push({ id, alarm: alarm !== false });
  }
  return result;
}

function storageAvailable(): boolean {
  return typeof localStorage !== "undefined";
}

export function loadTrackedItems(): TrackedGatheringItem[] {
  if (!storageAvailable()) return [];
  try {
    return parseTrackedItems(localStorage.getItem(GATHERING_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveTrackedItems(items: readonly TrackedGatheringItem[]): void {
  if (!storageAvailable()) return;
  try {
    localStorage.setItem(GATHERING_STORAGE_KEY, JSON.stringify({ items }));
    window.dispatchEvent(new Event(GATHERING_LIST_EVENT));
  } catch {
    // A full or disabled localStorage must not break the page.
  }
}

export function isTrackedItem(id: number): boolean {
  return loadTrackedItems().some((item) => item.id === id);
}

export function addTrackedItem(id: number, alarm = true): TrackedGatheringItem[] {
  const items = loadTrackedItems();
  if (items.some((item) => item.id === id)) return items;
  const next = [...items, { id, alarm }];
  saveTrackedItems(next);
  return next;
}

export function removeTrackedItem(id: number): TrackedGatheringItem[] {
  const next = loadTrackedItems().filter((item) => item.id !== id);
  saveTrackedItems(next);
  return next;
}

export function setTrackedAlarm(id: number, alarm: boolean): TrackedGatheringItem[] {
  const next = loadTrackedItems().map((item) =>
    item.id === id ? { id: item.id, alarm } : item,
  );
  saveTrackedItems(next);
  return next;
}
