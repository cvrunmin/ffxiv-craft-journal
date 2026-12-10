import { useCallback, useEffect, useState } from "react";

import {
  GATHERING_LIST_EVENT,
  loadTrackedItems,
  type TrackedGatheringItem,
} from "./storage.ts";

export interface TrackedGatheringItems {
  readonly tracked: TrackedGatheringItem[];
  readonly setTracked: (items: TrackedGatheringItem[]) => void;
}

/** 採集清單 state, kept in sync through the storage event. */
export function useTrackedGatheringItems(): TrackedGatheringItems {
  const [tracked, setTracked] = useState<TrackedGatheringItem[]>(loadTrackedItems);

  useEffect(() => {
    const sync = () => setTracked(loadTrackedItems());
    window.addEventListener(GATHERING_LIST_EVENT, sync);
    return () => window.removeEventListener(GATHERING_LIST_EVENT, sync);
  }, []);

  const update = useCallback((items: TrackedGatheringItem[]) => {
    setTracked(items);
  }, []);

  return { tracked, setTracked: update };
}
