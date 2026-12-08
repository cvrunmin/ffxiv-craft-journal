import { useEffect, useMemo, useState } from "react";

import { loadCraftTypes, loadWks } from "../data.ts";
import { filterMissions, formatHour, iconUrl, MISSION_TYPES } from "../logic.ts";
import type { CraftTypes, WksSearchMission } from "../types.ts";

/** Planets 3 and 4 are not released on this server yet, so they stay hidden. */
const PLANETS = [
  { id: 0, name: "渴望灣" },
  { id: 1, name: "行星法恩娜" },
] as const;

function typeTags(mission: WksSearchMission): string[] {
  return [
    mission.window !== null
      ? `時間限定 ${formatHour(mission.window.start)}–${formatHour(mission.window.end)}`
      : null,
    mission.weather !== null ? "天氣限定" : null,
    mission.lockedBehind !== 0 ? "連續任務" : null,
    mission.isSpecialQuest ? "緊急任務" : null,
  ].filter((tag): tag is string => tag !== null);
}

export function WksPage() {
  const [missions, setMissions] = useState<WksSearchMission[]>();
  const [craftTypes, setCraftTypes] = useState<CraftTypes>({});
  const [error, setError] = useState<string>();

  // Defaults: 渴望灣 (planet 0) and 木工 (CraftType 0).
  const [planet, setPlanet] = useState(0);
  const [job, setJob] = useState(0);
  const [type, setType] = useState<string>("全部");
  const [expanded, setExpanded] = useState<number | null>(null);

  const toggleMission = (id: number) => {
    setExpanded((current) => (current === id ? null : id));
  };

  useEffect(() => {
    loadWks()
      .then(setMissions)
      .catch((cause: unknown) => setError(String(cause)));
    loadCraftTypes()
      .then(setCraftTypes)
      .catch(() => undefined);
  }, []);

  const filtered = useMemo(
    () => filterMissions(missions ?? [], planet, job, type),
    [missions, planet, job, type],
  );

  return (
    <section className="page">
      <div className="filters">
        <div className="filter-group">
          <span className="filter-group__label">星球</span>
          <div className="chips">
            {PLANETS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={planet === option.id ? "chip chip--active" : "chip"}
                onClick={() => setPlanet(option.id)}
              >
                {option.name}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group">
          <span className="filter-group__label">職業</span>
          <div className="chips">
            {Object.entries(craftTypes).map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={job === Number(id) ? "chip chip--active" : "chip"}
                onClick={() => setJob(Number(id))}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group">
          <span className="filter-group__label">任務類型</span>
          <div className="chips">
            {MISSION_TYPES.map((option) => (
              <button
                key={option}
                type="button"
                className={type === option ? "chip chip--active" : "chip"}
                onClick={() => setType(option)}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error !== undefined ? (
        <p className="notice notice--error">資料載入失敗：{error}</p>
      ) : missions === undefined ? (
        <p className="notice">載入宇宙探索資料中…</p>
      ) : filtered.length === 0 ? (
        <p className="notice">找不到符合的任務。</p>
      ) : (
        <>
          <p className="result-count">共 {filtered.length.toLocaleString()} 個任務</p>
          <ul className="mission-list">
            {filtered.map((mission) => {
              const isOpen = expanded === mission.id;
              return (
                <li key={mission.id} className={isOpen ? "mission-row mission-row--open" : "mission-row"}>
                  <div
                    className="mission-row__summary"
                    role="button"
                    tabIndex={0}
                    aria-expanded={isOpen}
                    onClick={() => toggleMission(mission.id)}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      toggleMission(mission.id);
                    }}
                  >
                    <div className="mission-row__head">
                      <span className="mission-row__name">{mission.name}</span>
                      <span className="mission-row__grade">{mission.grade}</span>
                      {typeTags(mission).map((tag) => (
                        <span key={tag} className="badge">
                          {tag}
                        </span>
                      ))}
                      <span className="mission-row__chevron" aria-hidden="true">
                        {isOpen ? "▾" : "▸"}
                      </span>
                    </div>
                    <div className="mission-row__body">
                      <span className="mission-row__job">
                        {craftTypes[String(mission.craftTypes[0])] ?? ""}
                      </span>
                      <ul className="item-chips">
                        {mission.items.map((item) => (
                          <li key={item.id} className="item-chip">
                            <img
                              src={iconUrl(item.icon)}
                              alt=""
                              width={24}
                              height={24}
                              loading="lazy"
                            />
                            {item.name}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="mission-recipes">
                      {mission.recipes.length === 0 ? (
                        <p className="mission-recipes__empty">此任務沒有可模擬的配方。</p>
                      ) : (
                        <ul>
                          {mission.recipes.map((recipe) => (
                            <li key={recipe.id}>
                              <a className="mission-recipe" href={`#/craft/sim/${recipe.id}`}>
                                <img
                                  src={iconUrl(recipe.icon)}
                                  alt=""
                                  width={28}
                                  height={28}
                                  loading="lazy"
                                />
                                <span className="mission-recipe__name">{recipe.name}</span>
                                <span className="mission-recipe__meta">
                                  Lv.{recipe.jobLevel}
                                  {recipe.stars > 0 ? ` ${"★".repeat(recipe.stars)}` : ""} ·{" "}
                                  {craftTypes[String(recipe.job)] ?? `職業 ${recipe.job}`}
                                </span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
