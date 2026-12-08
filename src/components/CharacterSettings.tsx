import { clampLevel, type CharacterConfig } from "../character.ts";
import type { ConsumableRecord } from "../types.ts";

const CRAFT_STATS = [70, 71, 11] as const;
const STAT_LABELS: Readonly<Record<number, string>> = {
  70: "作業精度",
  71: "加工精度",
  11: "CP",
};

function hasCraftEffect(record: ConsumableRecord): boolean {
  return record.effects.some((effect) => (CRAFT_STATS as readonly number[]).includes(effect.stat));
}

function clampStat(value: number): number {
  return Math.min(99999, Math.max(0, Math.round(value)));
}

function formatEffects(
  record: ConsumableRecord,
  hq: boolean,
  baseStats: Readonly<Record<string, number>>,
): string {
  const parts: string[] = [];
  for (const effect of record.effects) {
    if (!(CRAFT_STATS as readonly number[]).includes(effect.stat)) continue;
    const value = hq ? effect.valueHq : effect.value;
    const max = hq ? effect.maxHq : effect.max;
    const actual = effect.relative
      ? Math.min(Math.floor(((baseStats[String(effect.stat)] ?? 0) * value) / 100), max)
      : value;
    const detail = effect.relative ? `（${value}%／上限 ${max}）` : "";
    parts.push(`${STAT_LABELS[effect.stat]} +${actual}${detail}`);
  }
  return parts.join("、");
}

interface CharacterSettingsProps {
  readonly config: CharacterConfig;
  readonly onChange: (patch: Partial<CharacterConfig>) => void;
  readonly food: Readonly<Record<string, ConsumableRecord>>;
  readonly medicine: Readonly<Record<string, ConsumableRecord>>;
  readonly showConsumables: boolean;
  readonly baseStats: Readonly<Record<string, number>>;
  readonly compact?: boolean;
}

export function CharacterSettings({
  config,
  onChange,
  food,
  medicine,
  showConsumables,
  baseStats,
  compact = false,
}: CharacterSettingsProps) {
  const foodEntries = Object.entries(food)
    .filter(([, record]) => hasCraftEffect(record))
    .sort(([, a], [, b]) => b.itemLevel - a.itemLevel || a.name.localeCompare(b.name));
  const medicineEntries = Object.entries(medicine)
    .filter(([, record]) => hasCraftEffect(record))
    .sort(([, a], [, b]) => b.itemLevel - a.itemLevel || a.name.localeCompare(b.name));

  const selectedFood = config.food === null ? undefined : food[String(config.food.itemId)];
  const selectedMedicine =
    config.medicine === null ? undefined : medicine[String(config.medicine.itemId)];

  return (
    <div className={compact ? "character-settings character-settings--compact" : "character-settings"}>
      <div className="character-settings__mode" role="group" aria-label="數值來源">
        <button
          type="button"
          className={config.mode === "gear" ? "chip chip--active" : "chip"}
          onClick={() => onChange({ mode: "gear" })}
        >
          配裝
        </button>
        <button
          type="button"
          className={config.mode === "manual" ? "chip chip--active" : "chip"}
          onClick={() => onChange({ mode: "manual" })}
        >
          手動輸入
        </button>
      </div>

      <div className="character-settings__grid">
        <label>
          <span>職業等級</span>
          <input
            type="number"
            min={1}
            max={100}
            value={config.level}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (Number.isFinite(next)) onChange({ level: clampLevel(next) });
            }}
          />
        </label>

        {config.mode === "manual" ? (
          CRAFT_STATS.map((stat) => {
            const key =
              stat === 70 ? "craftsmanship" : stat === 71 ? "control" : "cp";
            return (
              <label key={stat}>
                <span>{STAT_LABELS[stat]}</span>
                <input
                  type="number"
                  min={0}
                  max={99999}
                  value={config.manual[key]}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (!Number.isFinite(next)) return;
                    onChange({
                      manual: { ...config.manual, [key]: clampStat(next) },
                    });
                  }}
                />
              </label>
            );
          })
        ) : null}
      </div>

      <label
        className="sim-check"
        title={
          config.mode === "gear"
            ? "作業精度 +20、加工精度 +20、CP +15"
            : "手動模式不另加屬性，只解鎖專家動作"
        }
      >
        <input
          type="checkbox"
          checked={config.specialist}
          onChange={(event) => onChange({ specialist: event.target.checked })}
        />
        {config.mode === "gear" ? "專家之證（+20／+20／+15）" : "專家之證（只解鎖動作）"}
      </label>

      {config.mode === "manual" ? (
        <p className="character-settings__note">
          手動數值直接視為角色數值（可含專家之證）；專家之證只解鎖動作，不再加屬性；
          食物／藥水仍會加在最終數值上。
        </p>
      ) : null}

      {showConsumables ? (
        <>
          <div className="character-settings__consumable">
            <label>
              <span>食物</span>
              <select
                value={config.food === null ? "" : String(config.food.itemId)}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "") {
                    onChange({ food: null });
                    return;
                  }
                  const itemId = Number(value);
                  const record = food[String(itemId)];
                  onChange({ food: { itemId, hq: record?.canHq ?? false } });
                }}
              >
                <option value="">無</option>
                {foodEntries.map(([id, record]) => (
                  <option key={id} value={id}>
                    iLvl {record.itemLevel}｜{record.name}（{formatEffects(record, false, baseStats)}）
                  </option>
                ))}
              </select>
            </label>
            <label className="character-settings__hq">
              <input
                type="checkbox"
                checked={config.food?.hq ?? false}
                disabled={selectedFood?.canHq !== true}
                onChange={(event) => {
                  if (config.food === null) return;
                  onChange({ food: { ...config.food, hq: event.target.checked } });
                }}
              />
              HQ
            </label>
          </div>
          <p className="character-settings__effect">
            {selectedFood === undefined
              ? "—"
              : formatEffects(selectedFood, config.food?.hq ?? false, baseStats)}
          </p>

          <div className="character-settings__consumable">
            <label>
              <span>藥水</span>
              <select
                value={config.medicine === null ? "" : String(config.medicine.itemId)}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "") {
                    onChange({ medicine: null });
                    return;
                  }
                  const itemId = Number(value);
                  const record = medicine[String(itemId)];
                  onChange({ medicine: { itemId, hq: record?.canHq ?? false } });
                }}
              >
                <option value="">無</option>
                {medicineEntries.map(([id, record]) => (
                  <option key={id} value={id}>
                    iLvl {record.itemLevel}｜{record.name}（{formatEffects(record, false, baseStats)}）
                  </option>
                ))}
              </select>
            </label>
            <label className="character-settings__hq">
              <input
                type="checkbox"
                checked={config.medicine?.hq ?? false}
                disabled={selectedMedicine?.canHq !== true}
                onChange={(event) => {
                  if (config.medicine === null) return;
                  onChange({ medicine: { ...config.medicine, hq: event.target.checked } });
                }}
              />
              HQ
            </label>
          </div>
          <p className="character-settings__effect">
            {selectedMedicine === undefined
              ? "—"
              : formatEffects(selectedMedicine, config.medicine?.hq ?? false, baseStats)}
          </p>
        </>
      ) : null}
    </div>
  );
}
