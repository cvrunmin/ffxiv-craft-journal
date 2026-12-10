import { useEffect, useMemo, useState } from "react";

import { loadGathering, loadGatheringItems } from "../data.ts";
import type { AlarmEntry } from "../gathering/alarm.ts";
import { pointsForItem } from "../gathering/data.ts";
import { useGatheringAlarms } from "../gathering/useGatheringAlarms.ts";
import { useNow } from "../gathering/useNow.ts";
import { useTrackedGatheringItems } from "../gathering/useTrackedGatheringItems.ts";
import type { GatheringData, GatheringSearchItem } from "../types.ts";
import { GatheringAlarmBanners } from "./GatheringAlarmBanners.tsx";

/**
 * App-level alarm engine. It lives outside `GatheringPage` so a tracked window
 * still rings while the user is on the recipe, simulator or gear page.
 */
export function GatheringAlarmHost() {
  const { tracked } = useTrackedGatheringItems();
  const [items, setItems] = useState<GatheringSearchItem[]>();
  const [data, setData] = useState<GatheringData>();
  const enabled = tracked.some((entry) => entry.alarm);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    Promise.all([loadGatheringItems(), loadGathering()])
      .then(([index, gathering]) => {
        if (cancelled) return;
        setItems(index);
        setData(gathering);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const now = useNow();
  const entries = useMemo<AlarmEntry[]>(() => {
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

  const { alarms, dismiss } = useGatheringAlarms(entries, now);
  return <GatheringAlarmBanners alarms={alarms} now={now} onDismiss={dismiss} />;
}
