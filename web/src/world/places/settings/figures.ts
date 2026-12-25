/** Figures as people write them, and back. What the server keeps in hundredths of a per cent or in seconds is shown in per cent and in hours. */
import type { Say } from "../../words";
import type { SETTINGS } from "./words";
import type { Figure } from "./table";

export type Speak = Say<typeof SETTINGS>;
const plain = (n: number, most = 2) => n.toLocaleString("en-US", { maximumFractionDigits: most });
/** "$10", "$2.50", "$25,000". Cents only where there are any, and then both. */
export const money = (n: number, say: Speak): string => say("usd", { n: Number.isInteger(n) ? plain(n) : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) });
/** "$25,000", "$1M", "$2.5M": for sizes of pools and whole coins. */
export const big = (n: number, say: Speak): string => say("usd", { n: n >= 1e9 ? `${plain(n / 1e9)}B` : n >= 1e6 ? `${plain(n / 1e6)}M` : plain(n) });
export const percent = (n: number, say: Speak): string => say("pct", { n: plain(n) });
/** Whole hours and days where the seconds make them; "60 seconds" stays seconds, because that is how often he looks. */
export function long(seconds: number, say: Speak): string {
  const of = (n: number, one: "min1" | "hour1" | "day1", many: "min" | "hour" | "days") => (n === 1 ? say(one) : say(many, { n: plain(n, 1) }));
  if (seconds >= 172_800 && seconds % 86_400 === 0) return of(seconds / 86_400, "day1", "days"); if (seconds >= 3600 && seconds % 1800 === 0) return of(seconds / 3600, "hour1", "hour"); if (seconds >= 120 && seconds % 30 === 0) return of(seconds / 60, "min1", "min"); return say("sec", { n: plain(seconds) });
}
/** The server's number for a shown one, and the shown one for the server's. */
export const shownOf = (f: Figure, kept: number): number => kept / f.per;
export const keptOf = (f: Figure, shown: number): number => Math.round(shown * f.per * 1e6) / 1e6;
export function figureText(f: Figure, kept: number, say: Speak): string {
  if (kept === 0 && f.zero) return say(f.zero);
  switch (f.unit) { case "usd": return money(kept, say); case "big": return big(kept, say); case "pct": return percent(shownOf(f, kept), say); case "min": return long(shownOf(f, kept) * 60, say); case "sec": return long(kept, say); default: return plain(kept); }
}
/** The same for a figure that somebody pulls just now, in shown units. */
export const pulledText = (f: Figure, shown: number, say: Speak): string => figureText(f, keptOf(f, shown), say);
/** The same as short as it can be said, for the notches of an arrow, where six of them stand side by side: "$25K", "15 s", "6 h". */
export function notchText(f: Figure, shown: number, say: Speak): string {
  if (f.unit === "sec" || f.unit === "min") { const s = f.unit === "min" ? shown * 60 : shown, short = (n: number, word: "s" | "m" | "h" | "d") => say(`${word}Short`, { n: plain(n, 1) }); return s >= 86_400 && s % 43_200 === 0 ? short(s / 86_400, "d") : s >= 3600 && s % 1800 === 0 ? short(s / 3600, "h") : s >= 120 && s % 30 === 0 ? short(s / 60, "m") : short(s, "s"); }
  if ((f.unit === "usd" || f.unit === "big") && shown >= 10_000) return say("usd", { n: shown >= 1e9 ? `${plain(shown / 1e9)}B` : shown >= 1e6 ? `${plain(shown / 1e6)}M` : `${plain(shown / 1e3)}K` });
  return pulledText(f, shown, say);
}

/** "QQQ, NVDA and TSLA". */
export function list(names: readonly string[], say: Speak): string { return names.length < 2 ? names[0] ?? "" : say("and", { a: names.slice(0, -1).join(say("comma")), b: names.at(-1)! }); }
/** Zoned hours: which hour of the reader's day the server's hour is, and the other way round. Half-hour zones round to the hour that began. */
export const hereHour = (utc: number, offsetMin: number): number => (((utc * 60 - offsetMin) % 1440) + 1440) % 1440 / 60;
export const utcHour = (here: number, offsetMin: number): number => Math.round(((((here * 60 + offsetMin) % 1440) + 1440) % 1440) / 60) % 24;
export const hourText = (h: number): string => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
