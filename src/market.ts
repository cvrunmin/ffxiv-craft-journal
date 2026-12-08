/** Traditional-Chinese FFXIV market board helper site. */
export const TRADE_MARKET_ITEM_BASE = "https://beherw.github.io/FFXIV_Market/item";

export function marketItemUrl(itemId: number, itemName: string): string {
  return `${TRADE_MARKET_ITEM_BASE}/${itemId}/${encodeURIComponent(itemName)}`;
}
