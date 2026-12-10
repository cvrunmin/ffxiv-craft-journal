/** Composed map image from xivapi; `mapId` is `Map.Id` (e.g. `s1f1/00`). */
export const XIVAPI_MAP_BASE = "https://v2.xivapi.com/api/asset/map";

export function mapAssetUrl(mapId: string): string {
  const [territory = "", index = ""] = mapId.split("/");
  return `${XIVAPI_MAP_BASE}/${encodeURIComponent(territory)}/${encodeURIComponent(index)}`;
}
