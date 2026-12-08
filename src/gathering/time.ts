/**
 * Eorzea clock and gathering-window helpers.
 *
 * One Eorzea hour is 175 real seconds, so a full ET day is 70 real minutes and
 * every timed node repeats on that 70-minute cycle. Windows in the game data
 * are ET hours (9.5 = 09:30) and never use the local time zone.
 */
import type { GatheringWindow } from "../types.ts";
import type { GatheringPointEntry } from "./data.ts";

export const ET_HOUR_MS = 175_000;
export const ET_DAY_MS = 24 * ET_HOUR_MS;
/** The in-page alarm fires this long before a window opens. */
export const ALARM_LEAD_MS = 3 * 60_000;
/** Reminder minutes passed to the in-game `/alarm` command. */
export const GAME_ALARM_REMINDER_MINUTES = 3;
const GAME_ALARM_NAME_LENGTH = 10;

export interface WindowTiming {
  readonly open: boolean;
  /** Epoch ms for the start of the current or next window. */
  readonly startAt: number;
  /** Epoch ms for the end of the current or next window. */
  readonly endAt: number;
  /** 0 while the window is open. */
  readonly msUntilStart: number;
  /** 0 while the window is closed. */
  readonly msUntilEnd: number;
}

/** Current Eorzea hour as a float in [0, 24). Unix epoch is ET 00:00. */
export function eorzeaHours(nowMs: number): number {
  const hours = (nowMs / ET_HOUR_MS) % 24;
  return hours < 0 ? hours + 24 : hours;
}

export function windowTiming(window: GatheringWindow, nowMs: number): WindowTiming {
  const now = eorzeaHours(nowMs);
  const { start, end } = window;
  // The game data uses start < end, but keep the wrap-around branch so a
  // future data set with a 23:00-01:00 window still works.
  const duration = end >= start ? end - start : end + 24 - start;
  const open =
    end >= start
      ? now >= start && now < end
      : now >= start || now < end;

  if (open) {
    const elapsed = (now - start + 24) % 24;
    const startAt = nowMs - elapsed * ET_HOUR_MS;
    const endAt = startAt + duration * ET_HOUR_MS;
    return {
      open: true,
      startAt,
      endAt,
      msUntilStart: 0,
      msUntilEnd: Math.max(0, endAt - nowMs),
    };
  }

  const delta = (start - now + 24) % 24;
  const startAt = nowMs + delta * ET_HOUR_MS;
  return {
    open: false,
    startAt,
    endAt: startAt + duration * ET_HOUR_MS,
    msUntilStart: Math.max(0, startAt - nowMs),
    msUntilEnd: 0,
  };
}

export interface WindowAtPoint {
  readonly point: GatheringPointEntry;
  readonly window: GatheringWindow;
  readonly timing: WindowTiming;
}

function windowAtPoint(
  point: GatheringPointEntry,
  window: GatheringWindow,
  nowMs: number,
): WindowAtPoint {
  return { point, window, timing: windowTiming(window, nowMs) };
}

function earlier(a: WindowAtPoint, b: WindowAtPoint): WindowAtPoint {
  // An open window always beats a closed one; otherwise the closest start wins.
  if (a.timing.open !== b.timing.open) return a.timing.open ? a : b;
  return a.timing.startAt <= b.timing.startAt ? a : b;
}

export function nextWindowAtPoint(
  point: GatheringPointEntry,
  nowMs: number,
): WindowAtPoint | undefined {
  let best: WindowAtPoint | undefined;
  for (const window of point.point.windows) {
    const candidate = windowAtPoint(point, window, nowMs);
    best = best === undefined ? candidate : earlier(best, candidate);
  }
  return best;
}

/** Earliest window across an item's points (open windows win). */
export function nextWindowAtPoints(
  points: readonly GatheringPointEntry[],
  nowMs: number,
): WindowAtPoint | undefined {
  let best: WindowAtPoint | undefined;
  for (const point of points) {
    for (const window of point.point.windows) {
      const candidate = windowAtPoint(point, window, nowMs);
      best = best === undefined ? candidate : earlier(best, candidate);
    }
  }
  return best;
}

/** `9.5` -> `"09:30"`; 24 -> `"24:00"` (window ends). */
export function formatEtClock(hour: number): string {
  const totalMinutes = Math.round(hour * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Current ET clock, wrapping 24:00 to 00:00. */
export function formatEtNow(hour: number): string {
  const hhmm = formatEtHhmm(hour);
  return `${hhmm.slice(0, 2)}:${hhmm.slice(2)}`;
}

/** `9.5` -> `"0930"` for `/alarm`; wraps 24 to 0000. */
export function formatEtHhmm(hour: number): string {
  const totalMinutes = ((Math.round(hour * 60) % (24 * 60)) + 24 * 60) % (24 * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}${String(minutes).padStart(2, "0")}`;
}

/** Real local clock time for an epoch ms value. */
export function formatLocalClock(ms: number, timeZone?: string): string {
  const formatter = new Intl.DateTimeFormat("zh-TW", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...(timeZone === undefined ? {} : { timeZone }),
  });
  return formatter.format(new Date(ms));
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "現在";
  const totalSeconds = Math.max(1, Math.ceil(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} 秒`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (totalMinutes < 60) {
    return seconds === 0 ? `${totalMinutes} 分` : `${totalMinutes} 分 ${seconds} 秒`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours} 小時` : `${hours} 小時 ${minutes} 分`;
}

/** `"09:00–12:00 ET"` for a window. */
export function formatWindow(window: GatheringWindow): string {
  return `${formatEtClock(window.start)}–${formatEtClock(window.end)} ET`;
}

function truncateAlarmName(value: string): string {
  const characters = Array.from(value.replaceAll('"', "'"));
  if (characters.length <= GAME_ALARM_NAME_LENGTH) return characters.join("");
  return characters.slice(0, GAME_ALARM_NAME_LENGTH).join("");
}

function gameAlarmName(itemName: string, index: number, total: number): string {
  const suffix = total > 1 ? ` ${index + 1}` : "";
  const base = truncateAlarmName(`採集 ${itemName}`)
    .slice(0, GAME_ALARM_NAME_LENGTH - suffix.length)
    .trimEnd();
  return `${base}${suffix}`;
}

/**
 * In-game `/alarm` commands for every window of one point.
 *
 * `rp` repeats at the same Eorzea time on every ET day (the Lodestone text says
 * "hourly", but the in-game behaviour is once per ET day). A point with three
 * windows therefore needs three commands.
 */
export function inGameAlarmCommands(
  itemName: string,
  point: GatheringPointEntry,
): string[] {
  const windows = point.point.windows;
  return windows.map((window, index) => {
    const name = gameAlarmName(itemName, index, windows.length);
    return `/alarm "${name}" et rp ${formatEtHhmm(window.start)} ${GAME_ALARM_REMINDER_MINUTES} se04`;
  });
}
