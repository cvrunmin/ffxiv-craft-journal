import { useEffect, useState } from "react";

import type { GatheringPointEntry } from "../gathering/data.ts";
import { mapAssetUrl } from "../gathering/map.ts";
import type { GatheringSearchItem } from "../types.ts";

interface GatheringMapPopupProps {
  readonly item: GatheringSearchItem;
  readonly entry: GatheringPointEntry;
  readonly onClose: () => void;
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function GatheringMapPopup({
  item,
  entry,
  onClose,
}: GatheringMapPopupProps) {
  const map = entry.point.map;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (map === null) return null;

  const x = clampPercent(map.imageX);
  const y = clampPercent(map.imageY);
  const radius = Math.min(50, Math.max(0, map.radius));
  const point = entry.point;

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="overlay__panel gathering-map-popup"
        role="dialog"
        aria-modal="true"
        aria-label={`${item.name} 的採集地圖`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="gathering-map-popup__header">
          <div>
            <h3>{item.name}</h3>
            <p>
              {point.territoryName} · {point.placeName} · X:{map.x.toFixed(1)} Y:
              {map.y.toFixed(1)}
            </p>
          </div>
          <button
            type="button"
            className="picker__close"
            onClick={onClose}
            aria-label="關閉地圖"
          >
            ×
          </button>
        </div>

        <div className="gathering-map">
          {failed ? (
            <p className="notice notice--error">地圖載入失敗。</p>
          ) : (
            <>
              <img
                src={mapAssetUrl(map.id)}
                alt={`${map.name} 地圖`}
                loading="lazy"
                decoding="async"
                onError={() => setFailed(true)}
              />
              {radius > 0 ? (
                <span
                  className="gathering-map__ring"
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    width: `${radius * 2}%`,
                  }}
                />
              ) : null}
              <span
                className="gathering-map__dot"
                style={{ left: `${x}%`, top: `${y}%` }}
              />
            </>
          )}
        </div>

        <p className="gathering-map-popup__hint">
          標記依遊戲內座標換算到地圖圖片；不是導航路徑。
        </p>
      </div>
    </div>
  );
}
