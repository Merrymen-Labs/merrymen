/**
 * WHEN, IN A FEW WORDS.
 *
 * The servers write some times in seconds and some in milliseconds, and a
 * mix-up once made every post on the feed 56 years old. So the readers in this
 * folder turn a time into milliseconds the moment they take it in, and its name
 * then ends in `Ms`. Everything below takes milliseconds and nothing else.
 *
 * In English as it always stood here. In another language as that language
 * says it (Intl), with the same whole units and the same rounding down.
 */
import { displayLocale } from "@/lib/format";

const MINUTE = 60_000, HOUR = 3_600_000, DAY = 86_400_000;

/** A server's seconds, in milliseconds. Null for anything that is not a time. */
export const msOf = (seconds: unknown): number | null => (typeof seconds === "number" && Number.isFinite(seconds) ? seconds * 1000 : null);

type Unit = "minute" | "hour" | "day" | "month" | "year";
/** Whole units, never rounded up: 119 minutes are 1 h. */
function units(ms: number): [number, Unit] {
  if (ms < HOUR) return [Math.floor(ms / MINUTE), "minute"];
  if (ms < 2 * DAY) return [Math.floor(ms / HOUR), "hour"];
  if (ms < 60 * DAY) return [Math.floor(ms / DAY), "day"];
  return ms < 730 * DAY ? [Math.floor(ms / (30 * DAY)), "month"] : [Math.floor(ms / (365 * DAY)), "year"];
}
const SHORT: Record<Unit, string> = { minute: "min", hour: "h", day: "days", month: "months", year: "years" };
/** Null in English, which has its words here. */
const other = (): string | null => { const l = displayLocale(); return /^en\b/.test(l) ? null : l; };
/** Where the word for "now" would say that it is happening, not that it has just happened. */
const JUST: Record<string, string> = { zh: "刚刚", th: "เมื่อสักครู่", ja: "たった今", ko: "방금" };
const back = (l: string, style: "short" | "long", atMs: number, nowMs: number): string => {
  if (nowMs - atMs < MINUTE) return JUST[l.slice(0, 2)] ?? new Intl.RelativeTimeFormat(l, { numeric: "auto" }).format(0, "second");
  const [n, unit] = units(nowMs - atMs); return new Intl.RelativeTimeFormat(l, { numeric: "always", style, numberingSystem: "latn" } as Intl.RelativeTimeFormatOptions).format(-n, unit);
};

/** "4 min", "3 h", "2 days". */
export function lasted(ms: number): string {
  const [n, unit] = units(ms), l = other();
  return l ? new Intl.NumberFormat(l, { style: "unit", unit, unitDisplay: unit === "minute" || unit === "hour" ? "short" : "long", numberingSystem: "latn" }).format(n) : `${n} ${SHORT[unit]}`;
}

/** "just now", "4 min ago", "3 h ago", "2 days ago". A clock that runs slow never makes a time to come. */
export function agoWords(atMs: number, nowMs: number): string {
  const l = other(); if (l) return back(l, "short", atMs, nowMs);
  return nowMs - atMs < MINUTE ? "just now" : `${lasted(nowMs - atMs)} ago`;
}

/** The same with whole words, for a sentence that somebody says: "14 minutes ago", "1 hour ago". */
export function agoInFull(atMs: number, nowMs: number): string {
  const l = other(); if (l) return back(l, "long", atMs, nowMs);
  return agoWords(atMs, nowMs).replace(/^(\d+) (min|h)\b/, (_, n: string, unit: string) => `${n} ${unit === "h" ? "hour" : "minute"}${n === "1" ? "" : "s"}`);
}

/** "under a minute old", "3 h old", "2 years old", and only the age itself in another language. Null when nobody knows when it began. */
export function ageWords(bornAtMs: number | null, nowMs: number): string | null {
  if (bornAtMs === null) return null;
  const ms = nowMs - bornAtMs; if (other()) return ms < MINUTE ? `<\u00a0${lasted(MINUTE)}` : lasted(ms);
  return ms < MINUTE ? "under a minute old" : `${lasted(ms)} old`;
}
