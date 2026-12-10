import { useEffect, useState } from "react";

import { iconUrl } from "../logic.ts";
import { groupPointsByTerritory, type GatheringPointEntry } from "../gathering/data.ts";
import {
  addTrackedItem,
  removeTrackedItem,
  type TrackedGatheringItem,
} from "../gathering/storage.ts";
import {
  formatCountdown,
  formatLocalClock,
  formatWindow,
  inGameAlarmCommands,
  windowTiming,
} from "../gathering/time.ts";
import { unlockAlarmAudio } from "../gathering/useGatheringAlarms.ts";
import type { GatheringSearchItem } from "../types.ts";
import { CopyButton } from "./CopyButton.tsx";
import { GatheringMapPopup } from "./GatheringMapPopup.tsx";

interface GatheringItemDetailProps {
  readonly item: GatheringSearchItem;
  readonly points: readonly GatheringPointEntry[];
  readonly now: number;
  readonly tracked: readonly TrackedGatheringItem[];
  readonly onTrackedChange: (items: TrackedGatheringItem[]) => void;
  readonly onClose?: () => void;
}

function PointRow({
  item,
  entry,
  now,
  onShowMap,
}: {
  readonly item: GatheringSearchItem;
  readonly entry: GatheringPointEntry;
  readonly now: number;
  readonly onShowMap: (entry: GatheringPointEntry) => void;
}) {
  const { point } = entry;
  const commands = inGameAlarmCommands(item.name, entry);
  const ephemeral = point.windows.some((window) => window.ephemeral);

  return (
    <li className="gathering-point">
      <div className="gathering-point__head">
        <span className="gathering-point__level">Lv.{point.level}</span>
        <span className="gathering-point__type">{point.gatheringTypeName}</span>
        {point.map !== null ? (
          <button
            type="button"
            className="gathering-point__place gathering-point__place--button"
            title="查看地圖"
            onClick={() => onShowMap(entry)}
          >
            {point.placeName}
          </button>
        ) : (
          <span className="gathering-point__place">{point.placeName}</span>
        )}
        {ephemeral ? (
          <span className="gathering-badge gathering-badge--ephemeral">傳說</span>
        ) : point.windows.length > 0 ? (
          <span className="gathering-badge gathering-badge--timed">限時</span>
        ) : (
          <span className="gathering-badge">常時</span>
        )}
      </div>

      <div className="gathering-point__windows">
        {point.windows.length === 0 ? (
          <span className="gathering-window">任何時候</span>
        ) : (
          point.windows.map((window) => {
            const timing = windowTiming(window, now);
            return (
              <span
                className={
                  timing.open
                    ? "gathering-window gathering-window--open"
                    : "gathering-window"
                }
                key={`${window.start}-${window.end}`}
              >
                <span className="gathering-window__et">{formatWindow(window)}</span>
                <span className="gathering-window__status">
                  {timing.open
                    ? `現在可採（剩 ${formatCountdown(timing.msUntilEnd)}）`
                    : `下次 ${formatLocalClock(timing.startAt)}（${formatCountdown(
                        timing.msUntilStart,
                      )}後）`}
                </span>
              </span>
            );
          })
        )}
      </div>

      <div className="gathering-point__actions">
        {point.map !== null ? (
          <button
            type="button"
            className="gathering-copy"
            onClick={() => onShowMap(entry)}
          >
            查看地圖
          </button>
        ) : null}
        {commands.length > 0 ? (
          <CopyButton
            text={commands.join("\n")}
            label="複製遊戲鬧鐘"
            className="gathering-copy"
            title="複製 /alarm 指令；每一行一個時窗，rp 會依 ET 時間重複"
          />
        ) : null}
      </div>

      {commands.length > 0 ? (
        <details className="gathering-command">
          <summary>遊戲鬧鐘指令（{commands.length} 行）</summary>
          <pre>{commands.join("\n")}</pre>
        </details>
      ) : null}
    </li>
  );
}

export function GatheringItemDetail({
  item,
  points,
  now,
  tracked,
  onTrackedChange,
  onClose,
}: GatheringItemDetailProps) {
  const [mapEntry, setMapEntry] = useState<GatheringPointEntry | null>(null);
  useEffect(() => {
    setMapEntry(null);
  }, [item.id]);
  const isTracked = tracked.some((entry) => entry.id === item.id);
  const groups = groupPointsByTerritory(points);
  const timedCount = points.filter((entry) => entry.point.windows.length > 0).length;

  return (
    <section className="gathering-detail" aria-label={`${item.name} 的採集點`}>
      <div className="gathering-detail__header">
        <img
          className="gathering-detail__icon"
          src={iconUrl(item.icon)}
          alt=""
          width={48}
          height={48}
          loading="lazy"
        />
        <div className="gathering-detail__title">
          <h3>{item.name}</h3>
          <p>
            iLvl {item.itemLevel} · {points.length} 個採集地點
            {timedCount > 0 ? `（${timedCount} 個限時）` : ""}
          </p>
          {item.notebooks.length > 0 ? (
            <p>筆記：{[...new Set(item.notebooks.map((notebook) => notebook.name))].join("、")}</p>
          ) : null}
        </div>
        <button
          type="button"
          className={isTracked ? "gathering-add gathering-add--active" : "gathering-add"}
          aria-pressed={isTracked}
          onClick={() => {
            if (isTracked) {
              onTrackedChange(removeTrackedItem(item.id));
              return;
            }
            unlockAlarmAudio();
            onTrackedChange(addTrackedItem(item.id, true));
          }}
        >
          {isTracked ? "已加入清單" : "加入採集清單"}
        </button>
        {onClose === undefined ? null : (
          <button
            type="button"
            className="gathering-detail__close"
            aria-label="收起採集點"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </div>

      <p className="gathering-detail__hint">
        遊戲內鬧鐘指令使用 ET 時間；<code>rp</code> 會在每個 ET 日重複。每個時窗一行，
        可直接貼到聊天室或設成巨集。
      </p>

      {points.length === 0 ? (
        <p className="notice">這個素材沒有一般採集點。</p>
      ) : (
        <div className="gathering-detail__groups">
          {groups.map((group) => (
            <section className="gathering-group" key={group.name}>
              <h4 className="gathering-group__title">
                {group.name}
                <span>{group.points.length} 個點</span>
              </h4>
              <ul className="gathering-point-list">
                {group.points.map((entry) => (
                  <PointRow
                    item={item}
                    entry={entry}
                    now={now}
                    key={entry.id}
                    onShowMap={setMapEntry}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {mapEntry !== null ? (
        <GatheringMapPopup
          item={item}
          entry={mapEntry}
          onClose={() => setMapEntry(null)}
        />
      ) : null}
    </section>
  );
}
