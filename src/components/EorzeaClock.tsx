import { eorzeaHours, formatEtNow } from "../gathering/time.ts";

/** Current Eorzea time, prefixed with the Lodestone ET glyph (U+E0DB). */
export function EorzeaClock({ now }: { readonly now: number }) {
  const time = formatEtNow(eorzeaHours(now));
  return (
    <span
      className="et-clock"
      title="艾歐澤亞時間"
      aria-label={`艾歐澤亞時間 ${time}`}
    >
      <span className="et-clock__glyph" aria-hidden="true">
        {"\uE0DB"}
      </span>
      <span aria-hidden="true">{time}</span>
    </span>
  );
}
