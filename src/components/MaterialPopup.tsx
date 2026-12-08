import { useEffect, useState } from "react";

import { addTrackedItem, isTrackedItem } from "../gathering/storage.ts";
import { unlockAlarmAudio } from "../gathering/useGatheringAlarms.ts";
import { iconUrl } from "../logic.ts";
import { marketItemUrl } from "../market.ts";
import type {
  GatheringPointRecord,
  MaterialSource,
  SimIngredientItem,
  SimRecipe,
} from "../types.ts";

interface MaterialPopupProps {
  readonly item: SimIngredientItem & { readonly id: number };
  readonly recipes: readonly SimRecipe[];
  readonly gatheringPoints: readonly GatheringPointRecord[];
  readonly gatheringLoaded: boolean;
  readonly craftTypes: Readonly<Record<string, string>>;
  readonly source: MaterialSource | undefined;
  readonly onClose: () => void;
}

export function MaterialPopup({
  item,
  recipes,
  gatheringPoints,
  gatheringLoaded,
  craftTypes,
  source,
  onClose,
}: MaterialPopupProps) {
  const [tracked, setTracked] = useState(() => isTrackedItem(item.id));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const hasCraft = recipes.length > 0;
  const hasGather = gatheringPoints.length > 0;
  const hasMarket = !item.isUntradable;
  const ruleSource = source?.kind === "remaining" ? undefined : source?.kind;
  const hasAnySource = hasCraft || hasGather || hasMarket || ruleSource !== undefined;

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="overlay__panel material-popup"
        role="dialog"
        aria-modal="true"
        aria-label={`${item.name} 的來源`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="material-popup__header">
          <img src={iconUrl(item.icon)} alt="" width={32} height={32} />
          <h3>{item.name}</h3>
          <button type="button" className="picker__close" onClick={onClose} aria-label="關閉">
            ×
          </button>
        </div>

        {ruleSource !== undefined ? (
          <section className="material-popup__section">
            <h4>來源</h4>
            <p className={`material-popup__source material-popup__source--${ruleSource}`}>
              {ruleSource === "friendly"
                ? "由友好部族任務提供"
                : ruleSource === "fishing"
                  ? "由釣魚獲得"
                  : ruleSource === "wks"
                    ? "在宇宙探索任務過程中採集獲得"
                    : ruleSource === "quest"
                      ? "由任務提供"
                      : ruleSource === "scrips"
                        ? "工票兌換"
                        : ruleSource === "fate"
                          ? "FATE 任務怪物掉落"
                          : ruleSource === "seals"
                            ? "軍票／同盟徽章兌換"
                            : ruleSource === "tribeMerchant"
                              ? "鯰魚精族商人兌換"
                              : "由同地圖的雜貨商人購買"}
              {ruleSource === "wks" ? (
                <>
                  {" "}
                  <a href="#/craft/wks">查看宇宙探索</a>
                </>
              ) : null}
            </p>
          </section>
        ) : null}

        {hasCraft ? (
          <section className="material-popup__section">
            <h4>製作</h4>
            <div className="material-popup__links">
              {recipes.map((recipe) => (
                <a
                  className="material-popup__link"
                  key={recipe.id}
                  href={`#/craft/sim/${recipe.id}`}
                >
                  模擬配方{" "}
                  <span className="sim-muted">
                    {craftTypes[String(recipe.job)] ?? `職業 ${recipe.job}`} · Lv.
                    {recipe.jobLevel}／rlvl {recipe.rlvl}
                  </span>
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {hasGather ? (
          <section className="material-popup__section">
            <h4>採集</h4>
            <div className="material-popup__links">
              <a
                className="material-popup__link"
                href={`#/gathering?item=${item.id}&name=${encodeURIComponent(item.name)}`}
              >
                查看 {gatheringPoints.length} 個採集點
              </a>
              <button
                type="button"
                className="gathering-add gathering-add--sm"
                disabled={tracked}
                title={tracked ? "已在採集清單" : "加入採集清單，預設開啟鬧鐘"}
                onClick={() => {
                  unlockAlarmAudio();
                  addTrackedItem(item.id);
                  setTracked(true);
                }}
              >
                {tracked ? "已加入採集清單" : "加入採集清單"}
              </button>
              {tracked ? (
                <a className="material-popup__link" href="#/gathering/list">
                  查看採集清單
                </a>
              ) : null}
            </div>
          </section>
        ) : null}

        {hasMarket ? (
          <section className="material-popup__section">
            <h4>市場</h4>
            <div className="material-popup__links">
              <a
                className="material-popup__link"
                href={marketItemUrl(item.id, item.name)}
                target="_blank"
                rel="noopener noreferrer"
              >
                繁中市場工具 ↗
              </a>
            </div>
          </section>
        ) : null}

        {!hasAnySource ? (
          <section className="material-popup__suggestions">
            {!gatheringLoaded ? (
              <p>採集資料載入中…</p>
            ) : (
              <>
                <p>找不到一般製作、採集或市場來源。建議：</p>
                <ul>
                  <li>
                    若是宇宙探索素材，請到 <a href="#/craft/wks">宇宙探索</a> 任務確認來源。
                  </li>
                  <li>可能是任務、商店或兌換獎勵；目前尚未接入這類來源資料。</li>
                  <li>後續可補 ItemSource（商店／任務／兌換）資料，讓這類素材也能自動判斷。</li>
                </ul>
              </>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
