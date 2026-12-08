import { useEffect, useMemo, useState } from "react";

import { EorzeaClock } from "../components/EorzeaClock.tsx";
import { GatheringAlarmBanners } from "../components/GatheringAlarmBanners.tsx";
import { GatheringListView } from "../components/GatheringListView.tsx";
import { GatheringSearchView } from "../components/GatheringSearchView.tsx";
import { loadGathering, loadGatheringItems } from "../data.ts";
import type { AlarmEntry } from "../gathering/alarm.ts";
import { pointsForItem } from "../gathering/data.ts";
import {
  GATHERING_LIST_EVENT,
  loadTrackedItems,
  type TrackedGatheringItem,
} from "../gathering/storage.ts";
import { useGatheringAlarms } from "../gathering/useGatheringAlarms.ts";
import type { GatheringData, GatheringSearchItem } from "../types.ts";

export type GatheringView = "search" | "list";

function parseItemId(): number | undefined {
  const [, query = ""] = window.location.hash.split("?");
  const value = new URLSearchParams(query).get("item");
  if (value === null) return undefined;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

interface GatheringPageProps {
  readonly view: GatheringView;
}

export function GatheringPage({ view }: GatheringPageProps) {
  const [items, setItems] = useState<GatheringSearchItem[]>();
  const [data, setData] = useState<GatheringData>();
  const [tracked, setTracked] = useState<TrackedGatheringItem[]>(loadTrackedItems);
  const [error, setError] = useState<string>();
  const now = useNow();

  useEffect(() => {
    Promise.all([loadGatheringItems(), loadGathering()])
      .then(([index, gathering]) => {
        setItems(index);
        setData(gathering);
      })
      .catch((cause: unknown) => setError(String(cause)));
  }, []);

  useEffect(() => {
    const sync = () => setTracked(loadTrackedItems());
    window.addEventListener(GATHERING_LIST_EVENT, sync);
    return () => window.removeEventListener(GATHERING_LIST_EVENT, sync);
  }, []);

  const alarmEntries = useMemo<AlarmEntry[]>(() => {
    if (items === undefined || data === undefined) return [];
    const result: AlarmEntry[] = [];
    for (const entry of tracked) {
      const item = items.find((candidate) => candidate.id === entry.id);
      if (item === undefined) continue;
      result.push({
        item,
        points: pointsForItem(data, entry.id),
        alarm: entry.alarm,
      });
    }
    return result;
  }, [items, data, tracked]);

  const { alarms, dismiss } = useGatheringAlarms(alarmEntries, now);

  if (error !== undefined) {
    return (
      <section className="page">
        <p className="notice notice--error">採集資料載入失敗：{error}</p>
      </section>
    );
  }

  if (items === undefined || data === undefined) {
    return (
      <section className="page">
        <p className="notice">載入採集資料中…</p>
      </section>
    );
  }

  return (
    <section className="page">
      <div className="gathering-clock-row">
        <EorzeaClock now={now} />
      </div>
      <GatheringAlarmBanners alarms={alarms} now={now} onDismiss={dismiss} />
      {view === "list" ? (
        <GatheringListView
          items={items}
          data={data}
          tracked={tracked}
          now={now}
          onTrackedChange={setTracked}
        />
      ) : (
        <GatheringSearchView
          items={items}
          data={data}
          tracked={tracked}
          now={now}
          initialItemId={parseItemId()}
          onTrackedChange={setTracked}
        />
      )}
    </section>
  );
}
