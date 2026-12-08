import { useEffect, useMemo, useRef, useState } from "react";

import { findGatheringItem, pointsForItem } from "../gathering/data.ts";
import {
  filterGatheringItems,
  GATHERING_TIMED_OPTIONS,
  GATHERING_TYPE_NAMES,
  gatheringNotebookOptions,
  gatheringTerritoryOptions,
  type GatheringNotebookOption,
} from "../gathering/filter.ts";
import {
  addTrackedItem,
  removeTrackedItem,
  type TrackedGatheringItem,
} from "../gathering/storage.ts";
import { unlockAlarmAudio } from "../gathering/useGatheringAlarms.ts";
import { iconUrl, LEVEL_RANGES, paginate } from "../logic.ts";
import type {
  GatheringData,
  GatheringSearchItem,
  GatheringSearchTerritory,
} from "../types.ts";
import { GatheringItemDetail } from "./GatheringItemDetail.tsx";

const PAGE_SIZES = [10, 20, 50] as const;

interface GatheringSearchViewProps {
  readonly items: readonly GatheringSearchItem[];
  readonly data: GatheringData;
  readonly tracked: readonly TrackedGatheringItem[];
  readonly now: number;
  readonly initialItemId?: number | undefined;
  readonly onTrackedChange: (items: TrackedGatheringItem[]) => void;
}

function typeNames(item: GatheringSearchItem): string {
  return item.types
    .map((type) => GATHERING_TYPE_NAMES[type] ?? String(type))
    .join("／");
}

function mapNames(item: GatheringSearchItem): string {
  const all = [...new Set(item.territories.map((territory) => territory.name))];
  const text = all.slice(0, 2).join("、");
  return all.length > 2 ? `${text} 等 ${all.length} 張地圖` : text;
}

export function GatheringSearchView({
  items,
  data,
  tracked,
  now,
  initialItemId,
  onTrackedChange,
}: GatheringSearchViewProps) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [levelRange, setLevelRange] = useState("all");
  const [territory, setTerritory] = useState("all");
  const [notebook, setNotebook] = useState("all");
  const [timed, setTimed] = useState<(typeof GATHERING_TIMED_OPTIONS)[number]["id"]>("all");
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | undefined>(initialItemId);

  const detailRef = useRef<HTMLDivElement>(null);
  const didMount = useRef(false);

  const territoryOptions = useMemo(() => gatheringTerritoryOptions(items), [items]);
  const territoryGroups = useMemo(() => {
    const groups = new Map<string, GatheringSearchTerritory[]>();
    for (const option of territoryOptions) {
      const group = groups.get(option.parent);
      if (group === undefined) groups.set(option.parent, [option]);
      else group.push(option);
    }
    return [...groups.entries()];
  }, [territoryOptions]);
  const notebookOptions = useMemo(() => gatheringNotebookOptions(items), [items]);
  const notebookGroups = useMemo(() => {
    const groups = new Map<string, GatheringNotebookOption[]>();
    for (const option of notebookOptions) {
      const group = groups.get(option.group);
      if (group === undefined) groups.set(option.group, [option]);
      else group.push(option);
    }
    return [...groups.entries()];
  }, [notebookOptions]);
  const filtered = useMemo(
    () =>
      filterGatheringItems(items, {
        query,
        type,
        levelRange,
        territory,
        notebook,
        timed,
      }),
    [items, query, type, levelRange, territory, notebook, timed],
  );
  const pager = useMemo(() => paginate(filtered, page, pageSize), [filtered, page, pageSize]);
  const selectedItem = findGatheringItem(items, selectedId);
  const selectedPoints = useMemo(
    () => (selectedItem === undefined ? [] : pointsForItem(data, selectedItem.id)),
    [data, selectedItem],
  );

  useEffect(() => {
    setPage(1);
  }, [query, type, levelRange, territory, notebook, timed]);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedId]);

  const toggleTracked = (item: GatheringSearchItem) => {
    const isTracked = tracked.some((entry) => entry.id === item.id);
    if (isTracked) {
      onTrackedChange(removeTrackedItem(item.id));
      return;
    }
    unlockAlarmAudio();
    onTrackedChange(addTrackedItem(item.id, true));
  };

  return (
    <>
      <div className="toolbar">
        <input
          className="toolbar__search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋素材名稱"
          aria-label="搜尋素材名稱"
        />
        <label className="toolbar__field">
          <span>採集類型</span>
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">全部類型</option>
            {Object.entries(GATHERING_TYPE_NAMES).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="toolbar__field">
          <span>筆記</span>
          <select value={notebook} onChange={(event) => setNotebook(event.target.value)}>
            <option value="all">全部筆記</option>
            <option value="general">一般（未分類）</option>
            {notebookGroups.map(([group, options]) => (
              <optgroup key={group} label={group}>
                {options.map((option) => (
                  <option key={`${option.division}-${option.name}`} value={option.name}>
                    {option.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="toolbar__field">
          <span>地圖</span>
          <select value={territory} onChange={(event) => setTerritory(event.target.value)}>
            <option value="all">全部地圖</option>
            {territoryGroups.map(([parent, options]) => (
              <optgroup key={parent} label={parent}>
                {options.map((option) => (
                  <option key={`${option.parent}-${option.name}`} value={option.name}>
                    {option.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="toolbar__field">
          <span>每頁</span>
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} 項
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="filter-group">
        <span className="filter-group__label">等級</span>
        <div className="chips">
          <button
            type="button"
            className={levelRange === "all" ? "chip chip--active" : "chip"}
            onClick={() => setLevelRange("all")}
          >
            全部
          </button>
          {LEVEL_RANGES.map((range) => (
            <button
              key={range.id}
              type="button"
              className={levelRange === range.id ? "chip chip--active" : "chip"}
              onClick={() => setLevelRange(range.id)}
            >
              {range.min}–{range.max}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <span className="filter-group__label">時限</span>
        <div className="chips">
          {GATHERING_TIMED_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={timed === option.id ? "chip chip--active" : "chip"}
              onClick={() => setTimed(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {selectedItem !== undefined ? (
        <div ref={detailRef}>
          <GatheringItemDetail
            item={selectedItem}
            points={selectedPoints}
            now={now}
            tracked={tracked}
            onTrackedChange={onTrackedChange}
            onClose={() => setSelectedId(undefined)}
          />
        </div>
      ) : selectedId !== undefined ? (
        <p className="notice">
          這個素材沒有一般採集點（可能是宇宙探索、特殊任務或活動素材）。
        </p>
      ) : null}

      {filtered.length === 0 ? (
        <p className="notice">找不到符合的素材。</p>
      ) : (
        <>
          <p className="result-count">共 {filtered.length.toLocaleString()} 個素材</p>
          <ul className="gathering-result-list">
            {pager.items.map((item) => {
              const isTracked = tracked.some((entry) => entry.id === item.id);
              return (
                <li className="gathering-result" key={item.id}>
                  <button
                    type="button"
                    className={
                      selectedId === item.id
                        ? "gathering-result__select gathering-result__select--active"
                        : "gathering-result__select"
                    }
                    onClick={() =>
                      setSelectedId((current) => (current === item.id ? undefined : item.id))
                    }
                  >
                    <img
                      className="gathering-result__icon"
                      src={iconUrl(item.icon)}
                      alt=""
                      width={40}
                      height={40}
                      loading="lazy"
                    />
                    <span className="gathering-result__text">
                      <span className="gathering-result__name">{item.name}</span>
                      <span className="gathering-result__meta">
                        Lv.{item.minLevel}
                        {item.maxLevel !== item.minLevel ? `–${item.maxLevel}` : ""} ·{" "}
                        {typeNames(item)} · {mapNames(item)} · {item.pointCount} 個點
                      </span>
                    </span>
                    <span className="gathering-result__badges">
                      {item.ephemeral ? (
                        <span className="gathering-badge gathering-badge--ephemeral">傳說</span>
                      ) : null}
                      {item.timed && !item.ephemeral ? (
                        <span className="gathering-badge gathering-badge--timed">限時</span>
                      ) : null}
                      {item.untimed ? <span className="gathering-badge">常時</span> : null}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={
                      isTracked
                        ? "gathering-add gathering-add--sm gathering-add--active"
                        : "gathering-add gathering-add--sm"
                    }
                    aria-pressed={isTracked}
                    title={isTracked ? "從採集清單移除" : "加入採集清單（預設開啟鬧鐘）"}
                    onClick={() => toggleTracked(item)}
                  >
                    {isTracked ? "已加入" : "加入"}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="pager">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, pager.page - 1))}
              disabled={pager.page <= 1}
            >
              上一頁
            </button>
            <span className="pager__status">
              第 {pager.page} / {pager.pageCount} 頁
            </span>
            <button
              type="button"
              onClick={() => setPage(Math.min(pager.pageCount, pager.page + 1))}
              disabled={pager.page >= pager.pageCount}
            >
              下一頁
            </button>
          </div>
        </>
      )}
    </>
  );
}
