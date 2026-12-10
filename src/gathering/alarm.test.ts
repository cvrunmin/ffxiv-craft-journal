import assert from "node:assert/strict";
import { test } from "node:test";

import type { GatheringPointRecord, GatheringSearchItem } from "../types.ts";
import { alarmKey, findDueAlarms, type AlarmEntry } from "./alarm.ts";
import { ET_HOUR_MS, ALARM_LEAD_MS } from "./time.ts";

function point(windows: { start: number; end: number; ephemeral?: boolean }[]): GatheringPointRecord {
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
    windows: windows.map((window) => ({ ephemeral: false, ...window })),
  };
}

function item(id: number): GatheringSearchItem {
  return {
    id,
    name: `素材 ${id}`,
    icon: 1,
    itemLevel: 1,
    canHq: false,
    minLevel: 50,
    maxLevel: 50,
    types: [0],
    timed: true,
    ephemeral: false,
    untimed: false,
    pointCount: 1,
    territories: [{ id: 155, name: "庫爾札斯中央高地", parent: "庫爾札斯" }],
    notebooks: [],
  };
}

function entry(
  id: number,
  windows: { start: number; end: number; ephemeral?: boolean }[],
  alarm = true,
): AlarmEntry {
  return {
    item: item(id),
    points: [{ id: id * 10, point: point(windows) }],
    alarm,
  };
}

test("alarms fire three minutes before the window", () => {
  const target = entry(1, [{ start: 9, end: 12 }]);
  const fourMinutesBefore = ET_HOUR_MS * 9 - ALARM_LEAD_MS - 60_000;
  const threeMinutesBefore = ET_HOUR_MS * 9 - ALARM_LEAD_MS;

  assert.equal(findDueAlarms([target], fourMinutesBefore, new Set()).length, 0);
  assert.equal(findDueAlarms([target], threeMinutesBefore, new Set()).length, 1);
});

test("alarms do not repeat after they were fired", () => {
  const target = entry(1, [{ start: 9, end: 12 }]);
  const now = ET_HOUR_MS * 9 - ALARM_LEAD_MS;
  const key = alarmKey(1, 10, ET_HOUR_MS * 9);
  assert.equal(findDueAlarms([target], now, new Set([key])).length, 0);
});

test("alarms catch up within a minute after the window opens", () => {
  const target = entry(1, [{ start: 9, end: 12 }]);
  const late = ET_HOUR_MS * 9 + 30_000;
  const tooLate = ET_HOUR_MS * 9 + 2 * 60_000;
  assert.equal(findDueAlarms([target], late, new Set()).length, 1);
  assert.equal(findDueAlarms([target], tooLate, new Set()).length, 0);
});

test("alarms respect the per-item toggle and multiple windows", () => {
  const off = entry(1, [{ start: 9, end: 12 }], false);
  assert.equal(findDueAlarms([off], ET_HOUR_MS * 9 - 1_000, new Set()).length, 0);

  const twoWindows = entry(2, [
    { start: 9, end: 12 },
    { start: 10, end: 13 },
  ]);
  const atNine = ET_HOUR_MS * 9 - 2 * 60_000;
  const first = findDueAlarms([twoWindows], atNine, new Set());
  assert.equal(first.length, 1);
  assert.equal(first[0]?.window.start, 9);

  const fired = new Set([first[0]!.key]);
  const atTen = ET_HOUR_MS * 10 - 2 * 60_000;
  const second = findDueAlarms([twoWindows], atTen, fired);
  assert.equal(second.length, 1);
  assert.equal(second[0]?.window.start, 10);
});
