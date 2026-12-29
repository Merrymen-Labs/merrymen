/** New York's clock (summer time from the computer's own zone tables) and the exchange's calendar, written down in rules.ts. */
import { SHARED } from "./rules";

export const MINUTE = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
/** Minutes after midnight at which the exchange opens. */
export const OPEN = 570;
const CLOSED = new Set(SHARED.closed), HALF = new Set(SHARED.half);

const clock = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
/** New York's date, the minutes since its midnight, and its clock as text. */
export function newYork(ms: number): { day: string; minute: number; time: string } {
  const p: Record<string, string> = {};
  for (const x of clock.formatToParts(ms)) p[x.type] = x.value;
  return { day: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute), time: `${p.hour}:${p.minute}` };
}
export const utc = (ms: number): string => new Date(ms).toISOString();
/** The moment at which New York's clock shows this day and minute. */
export function at(day: string, minute: number): number {
  for (const behind of [4, 5]) {
    const t = Date.parse(`${day}T00:00:00Z`) + minute * MINUTE + behind * HOUR, x = newYork(t);
    if (x.day === day && x.minute === Math.floor(minute)) return t;
  }
  throw new Error(`no such moment: ${day} ${minute}`);
}
export const shift = (day: string, days: number): string => utc(Date.parse(`${day}T12:00:00Z`) + days * DAY).slice(0, 10);
/** Is the exchange open that day? */
export function isOpen(day: string): boolean {
  if (day > SHARED.lastDay) throw new Error(`the calendar ends on ${SHARED.lastDay}`);
  const w = new Date(`${day}T12:00:00Z`).getUTCDay();
  return w > 0 && w < 6 && !CLOSED.has(day);
}
/** The n-th session after (n > 0) or before (n < 0) that day; with 0 the day itself, or the next session. */
export function session(day: string, n: number): string {
  let d = day;
  if (n === 0) { while (!isOpen(d)) d = shift(d, 1); return d; }
  for (let k = 0; k < Math.abs(n); ) { d = shift(d, Math.sign(n)); if (isOpen(d)) k++; }
  return d;
}
/** Minutes a session lasts. */
export const minutesOf = (day: string): number => (HALF.has(day) ? 210 : 390);
export const opening = (day: string): number => at(day, OPEN);
export const closing = (day: string): number => at(day, OPEN + minutesOf(day));
