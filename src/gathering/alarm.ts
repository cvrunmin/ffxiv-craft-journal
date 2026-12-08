import type { GatheringSearchItem, GatheringWindow } from "../types.ts";
import type { GatheringPointEntry } from "./data.ts";
import { ALARM_LEAD_MS, windowTiming, type WindowTiming } from "./time.ts";

/** A tracked item together with the points it can be gathered at. */
export interface AlarmEntry {
  readonly item: GatheringSearchItem;
  readonly points: readonly GatheringPointEntry[];
  readonly alarm: boolean;
}

export interface DueAlarm {
  readonly key: string;
  readonly item: GatheringSearchItem;
  readonly point: GatheringPointEntry;
  readonly window: GatheringWindow;
  readonly timing: WindowTiming;
  /** Epoch ms when the in-page reminder should fire. */
  readonly dueAt: number;
}

/** Late ticks (background tabs) may still fire within this window. */
export const ALARM_CATCH_UP_MS = 60_000;

export function alarmKey(
  itemId: number,
  pointId: number,
  startAt: number,
): string {
  return `${itemId}:${pointId}:${startAt}`;
}

/**
 * Alarms that should fire at `nowMs`. A window fires once when the 3-minute
 * lead is reached, and a delayed tick still fires up to a minute after the
 * window opened (background tabs are throttled).
 */
export function findDueAlarms(
  entries: readonly AlarmEntry[],
  nowMs: number,
  fired: ReadonlySet<string>,
): DueAlarm[] {
  const due: DueAlarm[] = [];
  for (const entry of entries) {
    if (!entry.alarm) continue;
    for (const point of entry.points) {
      for (const window of point.point.windows) {
        const timing = windowTiming(window, nowMs);
        const dueAt = timing.startAt - ALARM_LEAD_MS;
        if (nowMs < dueAt) continue;
        if (nowMs >= timing.startAt + ALARM_CATCH_UP_MS) continue;
        const key = alarmKey(entry.item.id, point.id, timing.startAt);
        if (fired.has(key)) continue;
        due.push({
          key,
          item: entry.item,
          point,
          window,
          timing,
          dueAt,
        });
      }
    }
  }
  due.sort((a, b) => a.timing.startAt - b.timing.startAt || a.key.localeCompare(b.key));
  return due;
}
