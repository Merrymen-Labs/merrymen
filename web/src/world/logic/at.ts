/**
 * A TIME, AS A PERSON SAYS IT: "14:10", "yesterday, 14:10", "23 January, 14:10".
 * In the reader's own language and hours. Everything is in milliseconds.
 */
import { displayLocale } from "@/lib/format";

const made = new Map<string, Intl.DateTimeFormat>();
function written(ms: number, o: Intl.DateTimeFormatOptions): string {
  const l = displayLocale(), key = l + JSON.stringify(o); let f = made.get(key); if (!f) made.set(key, (f = new Intl.DateTimeFormat(l === "en" ? "en-GB" : l, { numberingSystem: "latn", ...o }))); return yearBare(f.format(ms));
}
/** Russian writes "6 января 2027 г.", and at the end of a sentence there would be two full stops. The year stands well without its letter. */
export const yearBare = (s: string): string => s.replace(/(\d{4})\s?г\./g, "$1");
/** Nights between two times, by the reader's own midnight. */
export function nights(from: number, to: number): number { const day = (ms: number) => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }; return Math.round((day(to) - day(from)) / 86_400_000); }

/** Nights from a time to now. A clock that runs a few minutes slow does not turn what has just happened into something to come. */
const ago = (ms: number, nowMs: number): number => (ms > nowMs && ms - nowMs < 15 * 60_000 ? 0 : nights(ms, nowMs));

/** "14:10" */
export const clock = (ms: number): string => written(ms, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** "23 January", and the year when it is another one. */
export const day = (ms: number, nowMs: number): string => written(ms, { day: "numeric", month: "long", ...(new Date(ms).getFullYear() === new Date(nowMs).getFullYear() ? {} : { year: "numeric" }) });
/** "23 Jan" */
export const shortDay = (ms: number): string => written(ms, { day: "numeric", month: "short" });
/** "14:10" today, "yesterday, 14:10", "tomorrow, 01:00", "23 January, 14:10". */
export function when(ms: number, nowMs: number): string {
  const n = ago(ms, nowMs); if (n === 0) return clock(ms); const d = Math.abs(n) === 1 ? new Intl.RelativeTimeFormat(displayLocale(), { numeric: "auto" }).format(-n, "day") : day(ms, nowMs), l = displayLocale(); return `${l.startsWith("vi") ? d[0]!.toLowerCase() + d.slice(1) : d}${/^(ja|zh|ko)/.test(l) ? " " : ", "}${clock(ms)}`;
}
/** How long a permission still lasts, as a person counts it: its last day is today, the one before it tomorrow. Core counts whole days and rounds up, which is right for saying when it is soon, and never lets a last day be today. */
export const byNight = <A extends { expiresSoon: { days: number } | null }>(a: A, endMs: number | null, nowMs: number): A => (a.expiresSoon === null || endMs === null ? a : { ...a, expiresSoon: { ...a.expiresSoon, days: Math.max(0, nights(nowMs, endMs)) } });
/** Is it today, by the reader's own midnight? */
export const isToday = (ms: number, nowMs: number): boolean => ago(ms, nowMs) === 0;
/** With seconds and the year: the time of a trade as its record has it. */
export const exactly = (ms: number): string => written(ms, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
