import { useEffect, useState } from "react";

import { GEAR_SLOT_BY_ID, gearTotals } from "./gear.ts";
import type {
  ConsumableRecord,
  GearItem,
  GearMeld,
  GearSelectionMap,
  MateriaRecord,
} from "./types.ts";

export type CharacterMode = "gear" | "manual";

export interface ManualStats {
  readonly craftsmanship: number;
  readonly control: number;
  readonly cp: number;
}

export interface ConsumableChoice {
  readonly itemId: number;
  readonly hq: boolean;
}

export interface CharacterConfig {
  readonly level: number;
  readonly mode: CharacterMode;
  readonly gear: GearSelectionMap;
  readonly manual: ManualStats;
  readonly specialist: boolean;
  readonly food: ConsumableChoice | null;
  readonly medicine: ConsumableChoice | null;
}

export interface CharacterStore {
  readonly version: 1;
  readonly currentJob: number;
  readonly configs: Readonly<Record<string, CharacterConfig>>;
}

export const CHARACTER_STORAGE_KEY = "ffxiv-craft-journal.character.v1";
export const DEFAULT_LEVEL = 100;
export const DEFAULT_MANUAL: ManualStats = {
  craftsmanship: 4000,
  control: 4000,
  cp: 700,
};
export const SPECIALIST_BONUS: Readonly<Record<string, number>> = {
  "70": 20,
  "71": 20,
  "11": 15,
};

const LEGACY_GEAR_KEY = "ffxiv-craft-journal.gear.v1";

export function defaultCharacterConfig(): CharacterConfig {
  return {
    level: DEFAULT_LEVEL,
    mode: "gear",
    gear: {},
    manual: DEFAULT_MANUAL,
    specialist: false,
    food: null,
    medicine: null,
  };
}

export function clampLevel(value: number): number {
  return Math.min(100, Math.max(1, Math.round(value)));
}

export function clampJob(value: number): number {
  return Math.min(7, Math.max(0, Math.round(value)));
}

function sanitizeGear(raw: unknown): GearSelectionMap {
  if (typeof raw !== "object" || raw === null) return {};
  const result: GearSelectionMap = {};

  for (const [slotId, value] of Object.entries(raw)) {
    if (!GEAR_SLOT_BY_ID.has(slotId as Parameters<typeof GEAR_SLOT_BY_ID.has>[0])) continue;
    if (typeof value !== "object" || value === null) continue;
    const candidate = value as { itemId?: unknown; hq?: unknown; melds?: unknown };
    if (typeof candidate.itemId !== "number") continue;

    const melds = Array.from({ length: 5 }, (_, index): GearMeld | null => {
      if (!Array.isArray(candidate.melds)) return null;
      const meld = candidate.melds[index];
      if (typeof meld !== "object" || meld === null) return null;
      const record = meld as { stat?: unknown; grade?: unknown };
      if (typeof record.stat !== "number" || typeof record.grade !== "number") return null;
      return { stat: record.stat, grade: record.grade };
    });

    result[slotId as keyof GearSelectionMap] = {
      itemId: candidate.itemId,
      hq: candidate.hq === true,
      melds,
    };
  }

  return result;
}

function sanitizeConsumable(raw: unknown): ConsumableChoice | null {
  if (typeof raw !== "object" || raw === null) return null;
  const candidate = raw as { itemId?: unknown; hq?: unknown };
  if (typeof candidate.itemId !== "number") return null;
  return { itemId: candidate.itemId, hq: candidate.hq === true };
}

function sanitizeManual(raw: unknown): ManualStats {
  if (typeof raw !== "object" || raw === null) return DEFAULT_MANUAL;
  const candidate = raw as Record<string, unknown>;
  return {
    craftsmanship:
      typeof candidate.craftsmanship === "number"
        ? Math.max(0, Math.round(candidate.craftsmanship))
        : DEFAULT_MANUAL.craftsmanship,
    control:
      typeof candidate.control === "number"
        ? Math.max(0, Math.round(candidate.control))
        : DEFAULT_MANUAL.control,
    cp: typeof candidate.cp === "number" ? Math.max(0, Math.round(candidate.cp)) : DEFAULT_MANUAL.cp,
  };
}

function sanitizeConfig(raw: unknown): CharacterConfig {
  const fallback = defaultCharacterConfig();
  if (typeof raw !== "object" || raw === null) return fallback;
  const candidate = raw as Record<string, unknown>;
  return {
    level: typeof candidate.level === "number" ? clampLevel(candidate.level) : fallback.level,
    mode: candidate.mode === "manual" ? "manual" : "gear",
    gear: sanitizeGear(candidate.gear),
    manual: sanitizeManual(candidate.manual),
    specialist: candidate.specialist === true,
    food: sanitizeConsumable(candidate.food),
    medicine: sanitizeConsumable(candidate.medicine),
  };
}

export function loadCharacterStore(): CharacterStore {
  try {
    const raw = localStorage.getItem(CHARACTER_STORAGE_KEY);
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null) {
        const stored = parsed as { version?: unknown; currentJob?: unknown; configs?: unknown };
        if (
          stored.version === 1 &&
          typeof stored.currentJob === "number" &&
          typeof stored.configs === "object" &&
          stored.configs !== null
        ) {
          const configs: Record<string, CharacterConfig> = {};
          for (const [job, value] of Object.entries(stored.configs as Record<string, unknown>)) {
            configs[job] = sanitizeConfig(value);
          }
          return { version: 1, currentJob: clampJob(stored.currentJob), configs };
        }
      }
    }

    // Migrate the old gear-only store, if present.
    const legacy = localStorage.getItem(LEGACY_GEAR_KEY);
    if (legacy !== null) {
      const parsed: unknown = JSON.parse(legacy);
      if (typeof parsed === "object" && parsed !== null) {
        const stored = parsed as { currentJob?: unknown; configs?: unknown };
        const configs: Record<string, CharacterConfig> = {};
        if (typeof stored.configs === "object" && stored.configs !== null) {
          for (const [job, value] of Object.entries(stored.configs as Record<string, unknown>)) {
            if (typeof value !== "object" || value === null) continue;
            const candidate = value as { level?: unknown; selection?: unknown };
            configs[job] = {
              ...defaultCharacterConfig(),
              level: typeof candidate.level === "number" ? clampLevel(candidate.level) : DEFAULT_LEVEL,
              gear: sanitizeGear(candidate.selection),
            };
          }
        }
        return {
          version: 1,
          currentJob:
            typeof stored.currentJob === "number" ? clampJob(stored.currentJob) : 0,
          configs,
        };
      }
    }
  } catch {
    // Ignore malformed storage and fall back to defaults.
  }

  return { version: 1, currentJob: 0, configs: {} };
}

export function saveCharacterStore(store: CharacterStore): void {
  try {
    localStorage.setItem(CHARACTER_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // A full/disabled localStorage must not break the app.
  }
}

const DEFAULT_CHARACTER_CONFIG = defaultCharacterConfig();

export function configForJob(store: CharacterStore, job: number): CharacterConfig {
  // Keep a stable identity for a missing job. Returning a fresh default object
  // on every render would retrigger the simulator effect indefinitely.
  return store.configs[String(job)] ?? DEFAULT_CHARACTER_CONFIG;
}

export function useCharacterStore(): {
  readonly store: CharacterStore;
  readonly setCurrentJob: (job: number) => void;
  readonly updateConfig: (job: number, patch: Partial<CharacterConfig>) => void;
} {
  const [store, setStore] = useState(loadCharacterStore);

  useEffect(() => {
    saveCharacterStore(store);
  }, [store]);

  const setCurrentJob = (job: number) => {
    setStore((previous) => ({ ...previous, currentJob: clampJob(job) }));
  };

  const updateConfig = (job: number, patch: Partial<CharacterConfig>) => {
    setStore((previous) => {
      const key = String(job);
      return {
        ...previous,
        configs: {
          ...previous.configs,
          [key]: { ...configForJob(previous, job), ...patch },
        },
      };
    });
  };

  return { store, setCurrentJob, updateConfig };
}

export interface CharacterStats {
  /** Gear/manual + specialist; before food/medicine. */
  readonly base: Readonly<Record<string, number>>;
  /** base + food + medicine. */
  readonly final: Readonly<Record<string, number>>;
  readonly foodBonus: Readonly<Record<string, number>>;
  readonly medicineBonus: Readonly<Record<string, number>>;
}

function addBonus(target: Record<string, number>, bonus: Readonly<Record<string, number>>): void {
  for (const [stat, value] of Object.entries(bonus)) {
    target[stat] = (target[stat] ?? 0) + value;
  }
}

function consumableBonus(
  choice: ConsumableChoice | null,
  records: Readonly<Record<string, ConsumableRecord>>,
  base: Readonly<Record<string, number>>,
): Record<string, number> {
  if (choice === null) return {};
  const record = records[String(choice.itemId)];
  if (record === undefined) return {};

  const bonus: Record<string, number> = {};
  for (const effect of record.effects) {
    if (effect.stat !== 70 && effect.stat !== 71 && effect.stat !== 11) continue;
    const value = choice.hq ? effect.valueHq : effect.value;
    const max = choice.hq ? effect.maxHq : effect.max;
    const gain = effect.relative
      ? Math.min(Math.floor(((base[String(effect.stat)] ?? 0) * value) / 100), max)
      : value;
    const key = String(effect.stat);
    bonus[key] = (bonus[key] ?? 0) + gain;
  }
  return bonus;
}

export function computeCharacterStats(
  config: CharacterConfig,
  job: number,
  items: readonly GearItem[],
  materia: Readonly<Record<string, MateriaRecord>>,
  food: Readonly<Record<string, ConsumableRecord>>,
  medicine: Readonly<Record<string, ConsumableRecord>>,
): CharacterStats {
  const base: Record<string, number> =
    config.mode === "gear"
      ? { ...gearTotals(items, config.gear, materia, { job, level: config.level }) }
      : {
          "70": config.manual.craftsmanship,
          "71": config.manual.control,
          "11": config.manual.cp,
        };

  // Manual stats are copied from the game's character sheet, which already
  // includes the specialist bonus. Only gear mode adds it here.
  if (config.specialist && config.mode === "gear") addBonus(base, SPECIALIST_BONUS);

  const foodBonus = consumableBonus(config.food, food, base);
  const medicineBonus = consumableBonus(config.medicine, medicine, base);
  const final: Record<string, number> = { ...base };
  addBonus(final, foodBonus);
  addBonus(final, medicineBonus);

  return { base, final, foodBonus, medicineBonus };
}
