import { useEffect, useMemo, useState } from "react";

import {
  clampJob,
  computeCharacterStats,
  configForJob,
  useCharacterStore,
} from "../character.ts";
import { CharacterSettings } from "../components/CharacterSettings.tsx";
import { GearBuilder } from "../components/GearBuilder.tsx";
import { loadCraftTypes, loadGearItems, loadMateria } from "../data.ts";
import type { CraftTypes, GearItem, MateriaRecord } from "../types.ts";

const SUMMARY_STATS = [70, 71, 11] as const;
const STAT_LABELS: Readonly<Record<number, string>> = {
  70: "作業精度",
  71: "加工精度",
  11: "CP",
};

export function GearPage() {
  const [items, setItems] = useState<GearItem[]>();
  const [materia, setMateria] = useState<Readonly<Record<string, MateriaRecord>>>({});
  const [craftTypes, setCraftTypes] = useState<CraftTypes>({});
  const [error, setError] = useState<string>();
  const { store, setCurrentJob, updateConfig } = useCharacterStore();

  const job = store.currentJob;
  const config = configForJob(store, job);

  useEffect(() => {
    loadGearItems()
      .then(setItems)
      .catch((cause: unknown) => setError(String(cause)));
    loadMateria()
      .then(setMateria)
      .catch((cause: unknown) => setError(String(cause)));
    loadCraftTypes()
      .then(setCraftTypes)
      .catch(() => undefined);
  }, []);

  const stats = useMemo(
    () => computeCharacterStats(config, job, items ?? [], materia, {}, {}),
    [config, items, job, materia],
  );
  const selectedCount = Object.keys(config.gear).length;

  return (
    <section className="page">
      <div className="toolbar">
        <label className="toolbar__field">
          <span>製作職業</span>
          <select
            value={job}
            onChange={(event) => setCurrentJob(clampJob(Number(event.target.value)))}
          >
            {Object.entries(craftTypes).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="chip"
          disabled={config.mode !== "gear"}
          onClick={() => updateConfig(job, { gear: {} })}
        >
          清空配裝
        </button>
      </div>

      <CharacterSettings
        config={config}
        onChange={(patch) => updateConfig(job, patch)}
        food={{}}
        medicine={{}}
        showConsumables={false}
        baseStats={stats.base}
        compact
      />

      <div className="gear-summary" aria-label="配裝屬性">
        {SUMMARY_STATS.map((stat) => (
          <span className="gear-summary__stat" key={stat}>
            <span>{STAT_LABELS[stat]}</span>
            <strong>{stats.base[String(stat)] ?? 0}</strong>
          </span>
        ))}
        <span className="gear-summary__count">
          {config.mode === "gear" ? `已選 ${selectedCount} / 12 件` : "手動數值模式"}
        </span>
      </div>

      {error !== undefined ? <p className="notice">{error}</p> : null}
      {items === undefined ? <p className="notice">載入裝備資料中…</p> : null}

      {items !== undefined ? (
        <GearBuilder
          items={items}
          materia={materia}
          job={job}
          level={config.level}
          value={config.gear}
          onChange={(gear) => updateConfig(job, { gear })}
          disabled={config.mode === "manual"}
        />
      ) : null}
    </section>
  );
}
