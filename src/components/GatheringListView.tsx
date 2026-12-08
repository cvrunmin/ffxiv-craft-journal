import { useMemo } from "react";

import { findGatheringItem, pointsForItem, type GatheringPointEntry } from "../gathering/data.ts";
import {
  removeTrackedItem,
  setTrackedAlarm,
  type TrackedGatheringItem,
} from "../gathering/storage.ts";
import {
  formatCountdown,
  formatEtClock,
  formatLocalClock,
  inGameAlarmCommands,
  nextWindowAtPoints,
  type WindowAtPoint,
} from "../gathering/time.ts";
import { playAlarmSound, unlockAlarmAudio } from "../gathering/useGatheringAlarms.ts";
import { iconUrl } from "../logic.ts";
import type { GatheringData, GatheringSearchItem } from "../types.ts";
import { CopyButton } from "./CopyButton.tsx";

interface GatheringListViewProps {
  readonly items: readonly GatheringSearchItem[];
  readonly data: GatheringData;
  readonly tracked: readonly TrackedGatheringItem[];
  readonly now: number;
  readonly onTrackedChange: (items: TrackedGatheringItem[]) => void;
}

interface ListRow {
  readonly entry: TrackedGatheringItem;
  readonly item: GatheringSearchItem;
  readonly points: readonly GatheringPointEntry[];
  readonly next: WindowAtPoint | undefined;
}

function locationText(row: ListRow): string {
  const point = row.next?.point ?? row.points[0];
  if (point === undefined) return "沒有採集點";
  return `${point.point.territoryName} · ${point.point.placeName}`;
}

function statusText(row: ListRow): string {
  if (row.next === undefined) {
    return row.item.untimed ? "常時可採" : "目前沒有時窗";
  }
  const weather = row.next.window.ephemeral ? " · 天氣需確認" : "";
  if (row.next.timing.open) {
    return `現在可採（剩 ${formatCountdown(row.next.timing.msUntilEnd)}）${weather}`;
  }
  return `下次 ${formatLocalClock(row.next.timing.startAt)}（${formatCountdown(
    row.next.timing.msUntilStart,
  )}後）· ET ${formatEtClock(row.next.window.start)}${weather}`;
}

export function GatheringListView({
  items,
  data,
  tracked,
  now,
  onTrackedChange,
}: GatheringListViewProps) {
  const rows = useMemo(() => {
    const result: ListRow[] = [];
    for (const entry of tracked) {
      const item = findGatheringItem(items, entry.id);
      if (item === undefined) continue;
      const points = pointsForItem(data, entry.id);
      result.push({ entry, item, points, next: nextWindowAtPoints(points, now) });
    }
    result.sort((a, b) => {
      const aOpen = a.next?.timing.open === true ? 0 : 1;
      const bOpen = b.next?.timing.open === true ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      const aStart = a.next?.timing.startAt ?? Number.POSITIVE_INFINITY;
      const bStart = b.next?.timing.startAt ?? Number.POSITIVE_INFINITY;
      if (aStart !== bStart) return aStart - bStart;
      return a.item.name.localeCompare(b.item.name, "zh-Hant");
    });
    return result;
  }, [items, data, tracked, now]);

  return (
    <>
      <div className="gathering-list-header">
        <div>
          <h2>採集清單</h2>
          <p className="gathering-list-header__hint">
            鬧鐘只在採集筆記頁面開著時運作（切到其他頁面就不會響）；開窗前 3 分鐘會有頁內提示與音效。
            遊戲內指令使用 <code>/alarm ... et rp</code>，會在每個 ET 日重複。
          </p>
        </div>
        <button
          type="button"
          className="text-button"
          title="第一次使用時點一下，讓瀏覽器允許鬧鐘音效"
          onClick={() => {
            unlockAlarmAudio();
            window.setTimeout(playAlarmSound, 150);
          }}
        >
          測試音效
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="notice">
          採集清單是空的。到 <a href="#/gathering/search">素材搜尋</a> 加入素材。
        </p>
      ) : (
        <ul className="gathering-list">
          {rows.map((row) => {
            const open = row.next?.timing.open === true;
            return (
              <li
                className={open ? "gathering-list-row gathering-list-row--open" : "gathering-list-row"}
                key={row.item.id}
              >
                <img
                  className="gathering-list-row__icon"
                  src={iconUrl(row.item.icon)}
                  alt=""
                  width={40}
                  height={40}
                  loading="lazy"
                />
                <div className="gathering-list-row__text">
                  <div className="gathering-list-row__name">
                    {row.item.name}
                    {row.item.timed && row.entry.alarm ? (
                      <span className="gathering-badge gathering-badge--alarm">鬧鐘</span>
                    ) : null}
                  </div>
                  <div className="gathering-list-row__place">{locationText(row)}</div>
                  <div
                    className={
                      open
                        ? "gathering-list-row__status gathering-list-row__status--open"
                        : "gathering-list-row__status"
                    }
                  >
                    {statusText(row)}
                  </div>
                </div>
                <div className="gathering-list-row__actions">
                  <button
                    type="button"
                    className={
                      row.entry.alarm
                        ? "gathering-toggle gathering-toggle--active"
                        : "gathering-toggle"
                    }
                    disabled={!row.item.timed}
                    aria-pressed={row.entry.alarm}
                    title={
                      row.item.timed
                        ? "開啟／關閉這個素材的頁內鬧鐘"
                        : "常時素材不需要鬧鐘"
                    }
                    onClick={() => {
                      unlockAlarmAudio();
                      onTrackedChange(
                        setTrackedAlarm(row.item.id, !row.entry.alarm),
                      );
                    }}
                  >
                    {row.item.timed ? (row.entry.alarm ? "鬧鐘開" : "鬧鐘關") : "不需鬧鐘"}
                  </button>
                  {row.next === undefined ? null : (
                    <CopyButton
                      text={inGameAlarmCommands(row.item.name, row.next.point).join("\n")}
                      label="複製遊戲鬧鐘"
                      className="gathering-copy"
                      title="複製下一組時窗的 /alarm 指令；每一行一個時窗"
                    />
                  )}
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => onTrackedChange(removeTrackedItem(row.item.id))}
                  >
                    移除
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
