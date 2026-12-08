import {
  formatCountdown,
  formatLocalClock,
  formatWindow,
  windowTiming,
} from "../gathering/time.ts";
import type { ActiveGatheringAlarm } from "../gathering/useGatheringAlarms.ts";

interface GatheringAlarmBannersProps {
  readonly alarms: readonly ActiveGatheringAlarm[];
  readonly now: number;
  readonly onDismiss: (key: string) => void;
}

export function GatheringAlarmBanners({
  alarms,
  now,
  onDismiss,
}: GatheringAlarmBannersProps) {
  if (alarms.length === 0) return null;

  return (
    <div className="alarm-banners" role="status" aria-live="polite">
      {alarms.map((alarm) => {
        const timing = windowTiming(alarm.window, now);
        return (
          <div className="alarm-banner" key={alarm.key}>
            <div className="alarm-banner__text">
              <strong>{alarm.item.name}</strong>
              <span className="alarm-banner__place">
                {alarm.point.point.territoryName} · {alarm.point.point.placeName}
              </span>
              <span className="alarm-banner__window">
                {alarm.window.ephemeral ? "傳說採集點（天氣需自行確認）" : "限時採集點"} ·{" "}
                {formatWindow(alarm.window)}
              </span>
              <span className="alarm-banner__time">
                {timing.open
                  ? "現在可採"
                  : `${formatLocalClock(timing.startAt)} 開始（${formatCountdown(
                      timing.msUntilStart,
                    )}後）`}
              </span>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() => onDismiss(alarm.key)}
            >
              知道了
            </button>
          </div>
        );
      })}
    </div>
  );
}
