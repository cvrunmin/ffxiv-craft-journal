import assert from "node:assert/strict";
import { test } from "node:test";

import type { GatheringPointRecord, GatheringWindow } from "../types.ts";
import type { GatheringPointEntry } from "./data.ts";
import {
  ALARM_LEAD_MS,
  ET_DAY_MS,
  ET_HOUR_MS,
  eorzeaHours,
  formatCountdown,
  formatEtClock,
  formatEtHhmm,
  formatEtNow,
  formatLocalClock,
  formatWindow,
  inGameAlarmCommands,
  nextWindowAtPoint,
  nextWindowAtPoints,
  windowTiming,
} from "./time.ts";

function makePoint(windows: GatheringWindow[]): GatheringPointRecord {
  return {
    gatheringType: 0,
    gatheringTypeName: "採掘",
    level: 50,
    territory: 155,
    territoryName: "庫爾札斯中央高地",
    parentName: "庫爾札斯",
    place: 381,
    placeName: "神意之地",
    notebook: null,
    map: null,
    windows,
  };
}

function entry(id: number, windows: GatheringWindow[]): GatheringPointEntry {
  return { id, point: makePoint(windows) };
}

const window9to12: GatheringWindow = { start: 9, end: 12, ephemeral: false };

test("Eorzea time advances 175 real seconds per hour", () => {
  assert.equal(ET_HOUR_MS, 175_000);
  assert.equal(ET_DAY_MS, 24 * 175_000);
  assert.equal(eorzeaHours(0), 0);
  assert.equal(eorzeaHours(ET_HOUR_MS * 9), 9);
  assert.equal(eorzeaHours(ET_HOUR_MS * 9.5), 9.5);
  assert.equal(eorzeaHours(ET_DAY_MS + ET_HOUR_MS), 1);
});

test("windowTiming reports before, during and after a window", () => {
  const before = windowTiming(window9to12, ET_HOUR_MS * 8);
  assert.equal(before.open, false);
  assert.equal(before.msUntilStart, ET_HOUR_MS);
  assert.equal(before.startAt, ET_HOUR_MS * 9);
  assert.equal(before.endAt, ET_HOUR_MS * 12);

  const during = windowTiming(window9to12, ET_HOUR_MS * 10);
  assert.equal(during.open, true);
  assert.equal(during.msUntilStart, 0);
  assert.equal(during.msUntilEnd, ET_HOUR_MS * 2);
  assert.equal(during.startAt, ET_HOUR_MS * 9);
  assert.equal(during.endAt, ET_HOUR_MS * 12);

  const after = windowTiming(window9to12, ET_HOUR_MS * 12);
  assert.equal(after.open, false);
  assert.equal(after.msUntilStart, ET_HOUR_MS * 21);
  assert.equal(after.startAt, ET_HOUR_MS * 33);
});

test("windowTiming supports windows that cross ET midnight", () => {
  const midnight: GatheringWindow = { start: 23, end: 1, ephemeral: true };
  const open = windowTiming(midnight, ET_HOUR_MS * 0.5);
  assert.equal(open.open, true);
  assert.equal(open.msUntilEnd, ET_HOUR_MS * 0.5);

  const closed = windowTiming(midnight, ET_HOUR_MS * 22.5);
  assert.equal(closed.open, false);
  assert.equal(closed.msUntilStart, ET_HOUR_MS * 0.5);
});

test("nextWindowAtPoint picks the earliest window and prefers open ones", () => {
  const point = entry(1, [
    { start: 13, end: 16, ephemeral: false },
    { start: 9, end: 12, ephemeral: false },
  ]);

  const next = nextWindowAtPoint(point, ET_HOUR_MS * 8);
  assert.equal(next?.window.start, 9);
  assert.equal(next?.timing.msUntilStart, ET_HOUR_MS);

  const open = nextWindowAtPoint(point, ET_HOUR_MS * 10);
  assert.equal(open?.window.start, 9);
  assert.equal(open?.timing.open, true);

  const later = nextWindowAtPoint(point, ET_HOUR_MS * 12.5);
  assert.equal(later?.window.start, 13);
  assert.equal(later?.timing.msUntilStart, ET_HOUR_MS * 0.5);
});

test("nextWindowAtPoints compares every point of an item", () => {
  const points = [
    entry(1, [{ start: 15, end: 18, ephemeral: false }]),
    entry(2, [{ start: 9, end: 12, ephemeral: false }]),
  ];
  const next = nextWindowAtPoints(points, ET_HOUR_MS * 8);
  assert.equal(next?.point.id, 2);
  assert.equal(next?.window.start, 9);

  const open = nextWindowAtPoints(points, ET_HOUR_MS * 16);
  assert.equal(open?.point.id, 1);
  assert.equal(open?.timing.open, true);
});

test("ET formatting keeps window ends and /alarm times distinct", () => {
  assert.equal(formatEtClock(9), "09:00");
  assert.equal(formatEtClock(9.5), "09:30");
  assert.equal(formatEtClock(24), "24:00");
  assert.equal(formatWindow(window9to12), "09:00–12:00 ET");
  assert.equal(formatEtHhmm(9), "0900");
  assert.equal(formatEtHhmm(9.5), "0930");
  assert.equal(formatEtHhmm(0), "0000");
  assert.equal(formatEtHhmm(24), "0000");
  assert.equal(formatEtNow(17.15), "17:09");
  assert.equal(formatEtNow(23.999), "00:00");
});

test("local clock uses the browser's time zone", () => {
  assert.equal(formatLocalClock(Date.UTC(2026, 0, 1, 0, 0, 0), "Asia/Hong_Kong"), "08:00");
});

test("countdowns stay readable at every scale", () => {
  assert.equal(ALARM_LEAD_MS, 180_000);
  assert.equal(formatCountdown(0), "現在");
  assert.equal(formatCountdown(130_000), "2 分 10 秒");
  assert.equal(formatCountdown(90_000), "1 分 30 秒");
  assert.equal(formatCountdown(3_600_000), "1 小時");
  assert.equal(formatCountdown(3_900_000), "1 小時 5 分");
});

test("in-game alarm commands repeat each window's ET time", () => {
  const commands = inGameAlarmCommands(
    "火之水晶",
    entry(1, [
      { start: 9, end: 12, ephemeral: false },
      { start: 13, end: 16, ephemeral: false },
    ]),
  );
  assert.equal(commands.length, 2);
  assert.match(commands[0] ?? "", /^\/alarm ".*" et rp 0900 3 se04$/);
  assert.match(commands[1] ?? "", /^\/alarm ".*" et rp 1300 3 se04$/);
  assert.match(commands[0] ?? "", /採集 火之水晶 1/);
});

test("in-game alarm names stay within the short in-game limit", () => {
  const commands = inGameAlarmCommands(
    "一個非常非常長的採集素材名稱",
    entry(1, [window9to12]),
  );
  const name = /^\/alarm "([^"]*)"/.exec(commands[0] ?? "")?.[1] ?? "";
  assert.ok(name.length > 0);
  assert.ok(Array.from(name).length <= 10, name);
});
