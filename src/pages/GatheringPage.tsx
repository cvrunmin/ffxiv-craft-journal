import { useEffect, useState } from "react";

import { EorzeaClock } from "../components/EorzeaClock.tsx";
import { GatheringListView } from "../components/GatheringListView.tsx";
import { GatheringSearchView } from "../components/GatheringSearchView.tsx";
import { loadGathering, loadGatheringItems } from "../data.ts";
import { useNow } from "../gathering/useNow.ts";
import { useTrackedGatheringItems } from "../gathering/useTrackedGatheringItems.ts";
import type { GatheringData, GatheringSearchItem } from "../types.ts";

export type GatheringView = "search" | "list";

function parseItemId(): number | undefined {
  const [, query = ""] = window.location.hash.split("?");
  const value = new URLSearchParams(query).get("item");
  if (value === null) return undefined;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

interface GatheringPageProps {
  readonly view: GatheringView;
}

export function GatheringPage({ view }: GatheringPageProps) {
  const [items, setItems] = useState<GatheringSearchItem[]>();
  const [data, setData] = useState<GatheringData>();
  const [error, setError] = useState<string>();
  const { tracked, setTracked } = useTrackedGatheringItems();
  const now = useNow();

  useEffect(() => {
    Promise.all([loadGatheringItems(), loadGathering()])
      .then(([index, gathering]) => {
        setItems(index);
        setData(gathering);
      })
      .catch((cause: unknown) => setError(String(cause)));
  }, []);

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
