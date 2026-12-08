import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  GEAR_SLOT_BY_ID,
  GEAR_SLOT_COLUMNS,
  defaultIlvlRange,
  gearMaxMeldSlots,
  materiaTiersForGear,
  type GearSlotDefinition,
  type IlvlRange,
} from "../gear.ts";
import { iconUrl } from "../logic.ts";
import type {
  GearItem,
  GearMeld,
  GearSelection,
  GearSelectionMap,
  GearSlotId,
  MateriaRecord,
} from "../types.ts";

/** Crafting stats shown in the builder: 作業精度 / 加工精度 / CP. */
const CRAFT_STATS = [70, 71, 11] as const;

const STAT_LABELS: Readonly<Record<number, string>> = {
  70: "作業精度",
  71: "加工精度",
  11: "CP",
};

type Melds = readonly (GearMeld | null)[];

/**
 * Item -> meld history for this browse session. Keyed by slot as well, so the
 * same ring can hold different melds on the left and right hand.
 */
const meldCache = new Map<string, Melds>();

const meldKey = (slotId: GearSlotId, itemId: number): string => `${slotId}:${itemId}`;

const emptyMelds = (): Melds => Array.from({ length: 5 }, () => null);

function overCap(value: number, cap: number | undefined): boolean {
  return cap !== undefined && value > cap;
}

function atCap(value: number, cap: number | undefined): boolean {
  return cap !== undefined && value >= cap;
}

interface GearBuilderProps {
  readonly items: readonly GearItem[];
  readonly materia: Readonly<Record<string, MateriaRecord>>;
  readonly job: number;
  readonly level: number;
  readonly value: GearSelectionMap;
  readonly onChange: (next: GearSelectionMap) => void;
  readonly disabled?: boolean;
  readonly compact?: boolean;
}

export function GearBuilder({
  items,
  materia,
  job,
  level,
  value,
  onChange,
  disabled = false,
  compact = false,
}: GearBuilderProps) {
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const [pickingSlot, setPickingSlot] = useState<GearSlotId | null>(null);
  const [detailSlot, setDetailSlot] = useState<GearSlotId | null>(null);

  // Seed the session cache with whatever was restored from localStorage.
  useEffect(() => {
    for (const [slotId, selection] of Object.entries(value)) {
      if (selection !== undefined) {
        meldCache.set(meldKey(slotId as GearSlotId, selection.itemId), selection.melds);
      }
    }
  }, [value]);

  const slotOf = (slotId: GearSlotId): GearSlotDefinition | undefined =>
    GEAR_SLOT_BY_ID.get(slotId);

  const clearSlot = (slotId: GearSlotId) => {
    const next = { ...value };
    delete next[slotId];
    onChange(next);
    if (detailSlot === slotId) setDetailSlot(null);
  };

  const pickItem = (slotId: GearSlotId, item: GearItem, hq: boolean) => {
    const melds = meldCache.get(meldKey(slotId, item.id)) ?? emptyMelds();
    onChange({
      ...value,
      [slotId]: { itemId: item.id, hq: item.canHq && hq, melds },
    });
    setPickingSlot(null);
    setDetailSlot(slotId);
  };

  const detailSelection = detailSlot === null ? undefined : value[detailSlot];
  const detailItem =
    detailSelection === undefined ? undefined : itemsById.get(detailSelection.itemId);

  return (
    <div
      className={`gear-builder${compact ? " gear-builder--compact" : ""}${
        disabled ? " gear-builder--disabled" : ""
      }`}
    >
      <div className="gear-builder__columns">
        {GEAR_SLOT_COLUMNS.map((column, columnIndex) => (
          <div className="gear-builder__column" key={columnIndex}>
            {column.map((slotId) => {
              const slot = slotOf(slotId);
              if (slot === undefined) return null;
              const selection = value[slotId];
              const item = selection === undefined ? undefined : itemsById.get(selection.itemId);
              return (
                <GearSlotCard
                  key={slotId}
                  slot={slot}
                  item={item}
                  selection={selection}
                  level={level}
                  job={job}
                  disabled={disabled}
                  onOpen={() => {
                    if (disabled) return;
                    if (item === undefined) setPickingSlot(slotId);
                    else setDetailSlot(slotId);
                  }}
                  onChange={() => {
                    if (!disabled) setPickingSlot(slotId);
                  }}
                  onClear={() => {
                    if (!disabled) clearSlot(slotId);
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>

      {!disabled && detailSlot !== null && detailItem !== undefined && detailSelection !== undefined
        ? (() => {
            const detail = (
              <GearItemDetail
                key={`${detailSlot}:${detailItem.id}`}
                item={detailItem}
                selection={detailSelection}
                materia={materia}
                level={level}
                onChange={(next) => {
                  meldCache.set(meldKey(detailSlot, next.itemId), next.melds);
                  onChange({ ...value, [detailSlot]: next });
                }}
                onChangeItem={() => setPickingSlot(detailSlot)}
                onClose={() => setDetailSlot(null)}
              />
            );
            return compact ? <Overlay onClose={() => setDetailSlot(null)}>{detail}</Overlay> : detail;
          })()
        : null}

      {!disabled && pickingSlot !== null ? (
        <ItemPicker
          key={pickingSlot}
          slot={slotOf(pickingSlot)}
          job={job}
          level={level}
          items={items}
          current={value[pickingSlot]}
          onSelect={(item, hq) => pickItem(pickingSlot, item, hq)}
          onClear={() => clearSlot(pickingSlot)}
          onClose={() => setPickingSlot(null)}
        />
      ) : null}
    </div>
  );
}

function HqMark() {
  return <span className="hq-mark" role="img" aria-label="HQ" />;
}

function MeldDots({ item, selection }: { readonly item: GearItem; readonly selection: GearSelection }) {
  const maxMelds = gearMaxMeldSlots(item);
  if (maxMelds === 0) return null;
  const filled = Array.from({ length: maxMelds }, (_, index) => selection.melds[index] != null).filter(
    Boolean,
  ).length;

  return (
    <span className="meld-dots" role="img" aria-label={`${maxMelds} 個鑲嵌位，已鑲嵌 ${filled} 個`}>
      {Array.from({ length: maxMelds }, (_, index) => {
        const advanced = index >= item.materiaSlots;
        const isFilled = selection.melds[index] != null;
        return (
          <span
            key={index}
            className={`meld-dot ${advanced ? "meld-dot--advanced" : "meld-dot--normal"}${
              isFilled ? " meld-dot--filled" : ""
            }`}
            aria-hidden="true"
          />
        );
      })}
    </span>
  );
}

interface GearSlotCardProps {
  readonly slot: GearSlotDefinition;
  readonly item: GearItem | undefined;
  readonly selection: GearSelection | undefined;
  readonly level: number;
  readonly job: number;
  readonly disabled: boolean;
  readonly onOpen: () => void;
  readonly onChange: () => void;
  readonly onClear: () => void;
}

function GearSlotCard({
  slot,
  item,
  selection,
  level,
  job,
  disabled,
  onOpen,
  onChange,
  onClear,
}: GearSlotCardProps) {
  if (item === undefined) {
    return (
      <button
        type="button"
        className="gear-slot gear-slot--empty"
        onClick={onOpen}
        disabled={disabled}
        title={slot.label}
        aria-label={`${slot.label}：未選擇`}
      >
        <span className="gear-slot__plus" aria-hidden="true">
          ＋
        </span>
        <span className="gear-slot__label">{slot.label}</span>
        <span className="gear-slot__hint">未選擇</span>
      </button>
    );
  }

  const levelShort = item.level > level;
  const jobShort = !item.jobs.includes(job);

  return (
    <div className="gear-slot">
      <button
        type="button"
        className="gear-slot__main"
        onClick={onOpen}
        disabled={disabled}
        aria-label={`${slot.label}：${item.name}，查看詳情`}
      >
        <img
          className="gear-slot__icon"
          src={iconUrl(item.icon)}
          alt=""
          width={40}
          height={40}
          loading="lazy"
        />
        <span className="gear-slot__body">
          <span className="gear-slot__label">{slot.label}</span>
          <span className="gear-slot__name">
            {item.name}
            {selection?.hq ? <HqMark /> : null}
          </span>
          <span className="gear-slot__meta">
            iLv {item.itemLevel} · {item.level}級以上
            {levelShort || jobShort ? (
              <span className="gear-slot__warning">
                {" "}
                · {jobShort ? "職業不符" : "等級不足"}
              </span>
            ) : null}
          </span>
        </span>
        {selection !== undefined ? <MeldDots item={item} selection={selection} /> : null}
      </button>
      <span className="gear-slot__actions">
        <button type="button" className="text-button" onClick={onChange} disabled={disabled}>
          更換
        </button>
        <button type="button" className="text-button" onClick={onClear} disabled={disabled}>
          清除
        </button>
      </span>
    </div>
  );
}

interface ItemPickerProps {
  readonly slot: GearSlotDefinition | undefined;
  readonly job: number;
  readonly level: number;
  readonly items: readonly GearItem[];
  readonly current: GearSelection | undefined;
  readonly onSelect: (item: GearItem, hq: boolean) => void;
  readonly onClear: () => void;
  readonly onClose: () => void;
}

function ItemPicker({
  slot,
  job,
  level,
  items,
  current,
  onSelect,
  onClear,
  onClose,
}: ItemPickerProps) {
  const [query, setQuery] = useState("");
  const [range, setRange] = useState<IlvlRange>(() => defaultIlvlRange(items, job, level));
  // HQ is the default for every HQ-able item; the checkbox only opts out.
  const [hq, setHq] = useState(true);

  const candidates = useMemo(() => {
    if (slot === undefined) return [];
    const needle = query.trim().toLowerCase();
    return items
      .filter(
        (item) =>
          item.slot === slot.itemSlot &&
          item.jobs.includes(job) &&
          item.level <= level &&
          item.itemLevel >= range.min &&
          item.itemLevel <= range.max &&
          (needle === "" || item.name.toLowerCase().includes(needle)),
      )
      .sort((a, b) => b.itemLevel - a.itemLevel || a.name.localeCompare(b.name))
      .slice(0, 100);
  }, [items, job, level, query, range.max, range.min, slot]);

  const clampIlvl = (value: number): number =>
    Math.min(999, Math.max(1, Math.round(value)));

  const setMinIlvl = (value: number) => {
    const next = clampIlvl(value);
    setRange((previous) => ({ min: next, max: Math.max(next, previous.max) }));
  };

  const setMaxIlvl = (value: number) => {
    const next = clampIlvl(value);
    setRange((previous) => ({ min: Math.min(previous.min, next), max: next }));
  };

  if (slot === undefined) return null;

  return (
    <Overlay onClose={onClose}>
      <div className="picker" role="dialog" aria-modal="true" aria-label={`選擇${slot.label}`}>
        <header className="picker__header">
          <h3>選擇{slot.label}</h3>
          <button type="button" className="picker__close" onClick={onClose} aria-label="關閉">
            ×
          </button>
        </header>

        <div className="picker__filters">
          <input
            className="picker__search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜尋裝備名稱"
            aria-label="搜尋裝備名稱"
            autoFocus
          />
          <label className="picker__hq">
            <input
              type="checkbox"
              checked={hq}
              onChange={(event) => setHq(event.target.checked)}
            />
            預設 HQ
          </label>
          <span className="picker__count">顯示 {candidates.length} 件</span>
        </div>

        <div className="picker__range-row">
          <span className="picker__range-label">iLvl</span>
          <input
            className="picker__range-input"
            type="number"
            min={1}
            max={999}
            value={range.min}
            aria-label="最低 iLvl"
            onChange={(event) => setMinIlvl(Number(event.target.value))}
          />
          <span aria-hidden="true">–</span>
          <input
            className="picker__range-input"
            type="number"
            min={1}
            max={999}
            value={range.max}
            aria-label="最高 iLvl"
            onChange={(event) => setMaxIlvl(Number(event.target.value))}
          />
          <button
            type="button"
            className="text-button"
            onClick={() => setRange(defaultIlvlRange(items, job, level))}
          >
            預設範圍
          </button>
        </div>

        <ul className="picker__list">
          {candidates.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={
                  current?.itemId === item.id ? "picker__row picker__row--active" : "picker__row"
                }
                onClick={() => onSelect(item, hq)}
              >
                <img src={iconUrl(item.icon)} alt="" width={28} height={28} loading="lazy" />
                <span className="picker__name">
                  {item.name}
                  {item.canHq ? <HqMark /> : null}
                </span>
                <span className="picker__meta">
                  iLv {item.itemLevel} · {item.level}級以上
                </span>
              </button>
            </li>
          ))}
        </ul>

        {candidates.length === 0 ? <p className="picker__empty">找不到符合的裝備。</p> : null}

        <footer className="picker__footer">
          <button type="button" className="text-button" onClick={onClear}>
            清除此部位
          </button>
        </footer>
      </div>
    </Overlay>
  );
}

interface GearItemDetailProps {
  readonly item: GearItem;
  readonly selection: GearSelection;
  readonly materia: Readonly<Record<string, MateriaRecord>>;
  readonly level: number;
  readonly onChange: (next: GearSelection) => void;
  readonly onChangeItem: () => void;
  readonly onClose: () => void;
}

function GearItemDetail({
  item,
  selection,
  materia,
  level,
  onChange,
  onChangeItem,
  onClose,
}: GearItemDetailProps) {
  const [meldIndex, setMeldIndex] = useState<number | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  const native = selection.hq && item.statsHq !== undefined ? item.statsHq : item.stats;
  const maxMelds = gearMaxMeldSlots(item);

  const totals = useMemo(() => {
    const result: Record<string, number> = {};
    for (const stat of CRAFT_STATS) result[String(stat)] = native[String(stat)] ?? 0;
    for (const meld of selection.melds) {
      if (meld === null) continue;
      const record = materia[String(meld.stat)];
      const tier = record?.tiers.find((candidate) => candidate.grade === meld.grade);
      if (tier === undefined) continue;
      const key = String(meld.stat);
      result[key] = (result[key] ?? 0) + tier.value;
    }
    return result;
  }, [materia, native, selection.melds]);

  useEffect(() => {
    detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [item.id]);

  const setMeld = (index: number, meld: GearMeld | null) => {
    const next = Array.from({ length: maxMelds }, (_, position) => selection.melds[position] ?? null);
    next[index] = meld;
    onChange({ ...selection, melds: next });
    setMeldIndex(null);
  };

  return (
    <section ref={detailRef} className="gear-detail" aria-label={`${item.name} 詳細資料`}>
      <header className="gear-detail__header">
        <img src={iconUrl(item.icon)} alt="" width={48} height={48} />
        <div>
          <h3>
            {item.name}
            {selection.hq ? <HqMark /> : null}
          </h3>
          <p className="gear-detail__meta">
            iLv {item.itemLevel} · {item.level}級以上
            {item.canHq ? " · 可HQ" : ""}
            {item.level > level ? " · 等級不足" : ""}
          </p>
        </div>
        <div className="gear-detail__actions">
          <label className="picker__hq">
            <input
              type="checkbox"
              checked={selection.hq}
              disabled={!item.canHq}
              onChange={(event) => onChange({ ...selection, hq: event.target.checked })}
            />
            HQ
          </label>
          <button type="button" className="text-button" onClick={onChangeItem}>
            更換
          </button>
          <button type="button" className="picker__close" onClick={onClose} aria-label="關閉">
            ×
          </button>
        </div>
      </header>

      <dl className="gear-detail__stats">
        {CRAFT_STATS.map((stat) => (
          <div key={stat}>
            <dt>{STAT_LABELS[stat]}</dt>
            <dd className={overCap(totals[String(stat)] ?? 0, item.caps[String(stat)]) ? "gear-detail__over" : undefined}>
              {totals[String(stat)] ?? 0}
              <span className="gear-detail__cap"> / 上限 {item.caps[String(stat)] ?? "—"}</span>
            </dd>
          </div>
        ))}
      </dl>

      <h4 className="gear-detail__heading">魔晶石</h4>
      {maxMelds === 0 ? (
        <p className="gear-detail__empty">此裝備沒有鑲嵌位。</p>
      ) : (
        <div className="meld-slots">
          {Array.from({ length: maxMelds }, (_, index) => {
            const meld = selection.melds[index] ?? null;
            const advanced = index >= item.materiaSlots;
            const record = meld === null ? undefined : materia[String(meld.stat)];
            const tier =
              record === undefined || meld === null
                ? undefined
                : record.tiers.find((candidate) => candidate.grade === meld.grade);
            return (
              <button
                key={index}
                type="button"
                className={`meld-slot${advanced ? " meld-slot--advanced" : ""}${
                  meld === null ? " meld-slot--empty" : ""
                }`}
                onClick={() => setMeldIndex(index)}
                title={
                  meld === null
                    ? "未鑲嵌"
                    : `${record?.name ?? ""} ${tier?.gradeLabel ?? ""} +${tier?.value ?? 0}`
                }
              >
                <span className="meld-slot__head">
                  <span
                    className={`meld-dot ${advanced ? "meld-dot--advanced" : "meld-dot--normal"}${
                      meld === null ? "" : " meld-dot--filled"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="meld-slot__label">
                    {index < item.materiaSlots
                      ? `鑲嵌 ${index + 1}`
                      : `禁忌 ${index - item.materiaSlots + 1}`}
                  </span>
                </span>
                <span className="meld-slot__value">
                  {meld === null
                    ? "未鑲嵌"
                    : `${record?.shortName ?? ""} ${tier?.gradeLabel ?? ""} +${tier?.value ?? 0}`}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {meldIndex !== null ? (
        <MateriaPicker
          item={item}
          selection={selection}
          materia={materia}
          slotIndex={meldIndex}
          current={selection.melds[meldIndex] ?? null}
          onPick={(meld) => setMeld(meldIndex, meld)}
          onClose={() => setMeldIndex(null)}
        />
      ) : null}
    </section>
  );
}

interface MateriaPickerProps {
  readonly item: GearItem;
  readonly selection: GearSelection;
  readonly materia: Readonly<Record<string, MateriaRecord>>;
  readonly slotIndex: number;
  readonly current: GearMeld | null;
  readonly onPick: (meld: GearMeld | null) => void;
  readonly onClose: () => void;
}

function MateriaPicker({
  item,
  selection,
  materia,
  slotIndex,
  current,
  onPick,
  onClose,
}: MateriaPickerProps) {
  const [filterGrades, setFilterGrades] = useState(true);
  const native = selection.hq && item.statsHq !== undefined ? item.statsHq : item.stats;

  const totals = useMemo(() => {
    const result: Record<string, number> = {};
    for (const stat of CRAFT_STATS) {
      result[String(stat)] = native[String(stat)] ?? 0;
    }
    selection.melds.forEach((meld) => {
      if (meld === null) return;
      const record = materia[String(meld.stat)];
      const tier = record?.tiers.find((candidate) => candidate.grade === meld.grade);
      if (tier === undefined) return;
      const key = String(meld.stat);
      result[key] = (result[key] ?? 0) + tier.value;
    });
    return result;
  }, [item, materia, native, selection.melds, slotIndex]);

  const grades = useMemo(() => {
    const labels = new Map<number, string>();
    for (const stat of CRAFT_STATS) {
      const record = materia[String(stat)];
      if (record === undefined) continue;
      const eligible = record.tiers.filter((tier) => tier.itemLevel <= item.itemLevel);
      const tiers = filterGrades
        ? materiaTiersForGear(record.tiers, slotIndex, item.materiaSlots, item.itemLevel)
        : eligible;
      for (const tier of tiers) {
        if (!labels.has(tier.grade)) labels.set(tier.grade, tier.gradeLabel);
      }
    }
    // Large to small: 拾貳型 first, 壹型 last.
    return [...labels.entries()].sort(([a], [b]) => b - a);
  }, [filterGrades, item.itemLevel, item.materiaSlots, materia, slotIndex]);

  const rows = CRAFT_STATS.flatMap((stat) => {
    const record = materia[String(stat)];
    if (record === undefined) return [];
    if (!record.tiers.some((tier) => tier.itemLevel <= item.itemLevel)) return [];
    const value = totals[String(stat)] ?? 0;
    const cap = item.caps[String(stat)];
    return [{ record, value, cap, capped: atCap(value, cap) }];
  });

  const currentTier =
    current === null
      ? undefined
      : materia[String(current.stat)]?.tiers.find((tier) => tier.grade === current.grade);

  return (
    <Overlay onClose={onClose}>
      <div className="materia-picker" role="dialog" aria-modal="true" aria-label="選擇魔晶石">
        <header className="picker__header">
          <h3>
            {slotIndex < item.materiaSlots
              ? `鑲嵌 ${slotIndex + 1}`
              : `禁忌 ${slotIndex - item.materiaSlots + 1}`}
          </h3>
          <button type="button" className="picker__close" onClick={onClose} aria-label="關閉">
            ×
          </button>
        </header>

        <div className="materia-picker__filters">
          <label className="picker__hq">
            <input
              type="checkbox"
              checked={filterGrades}
              onChange={(event) => setFilterGrades(event.target.checked)}
            />
            依鑲嵌位過濾型號
          </label>
          <span className="materia-picker__hint">
            {filterGrades ? "普通位與第一個禁忌位雙數；其餘單數＋貳／肆型" : "顯示所有型號"}
          </span>
        </div>

        {grades.length === 0 ? (
          <p className="picker__empty">這件裝備的 iLvl 不足，沒有可鑲嵌的魔晶石。</p>
        ) : (
        <table className="materia-table materia-table--grid">
          <thead>
            <tr>
              <th>屬性</th>
              {grades.map(([grade, label]) => (
                <th key={grade}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ record, value, cap, capped }) => (
              <tr key={record.stat} className={capped ? "materia-row--capped" : undefined}>
                <th scope="row">
                  <span>
                    {record.shortName} {record.name}
                  </span>
                  <span className="materia-table__value">
                    {value}
                    {cap !== undefined ? ` / ${cap}` : ""}
                  </span>
                </th>
                {grades.map(([grade]) => {
                  const tier = record.tiers.find(
                    (candidate) =>
                      candidate.grade === grade && candidate.itemLevel <= item.itemLevel,
                  );
                  if (tier === undefined) return <td key={grade}>—</td>;
                  const selected = current?.stat === record.stat && current.grade === grade;
                  return (
                    <td key={grade}>
                      <button
                        type="button"
                        className={selected ? "materia-cell materia-cell--active" : "materia-cell"}
                        disabled={capped}
                        onClick={() => onPick({ stat: record.stat, grade })}
                        title={`${record.shortName} ${tier.gradeLabel} ${record.name} +${tier.value}${
                          capped ? "（已達上限）" : ""
                        }`}
                      >
                        +{tier.value}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        )}

        <footer className="materia-picker__footer">
          <span className="materia-picker__hint">
            {current === null
              ? "目前未鑲嵌"
              : `目前：${materia[String(current.stat)]?.shortName ?? ""} ${currentTier?.gradeLabel ?? ""} +${currentTier?.value ?? 0}`}
          </span>
          <button type="button" className="text-button" onClick={() => onPick(null)}>
            不鑲嵌魔晶石
          </button>
        </footer>
      </div>
    </Overlay>
  );
}

function Overlay({ children, onClose }: { readonly children: ReactNode; readonly onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="overlay__panel" onClick={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
