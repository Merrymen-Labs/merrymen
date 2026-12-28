/**
 * WHAT THE RECORD OF THE FUTURES EXCHANGE ANSWERED, read once and checked. Each record is one way of trading whose rules
 * were fixed before its first trade, on pretend money, beside the same money in SPY, in Bitcoin and at rest. A figure that
 * is none stays unread and never becomes nought. One that ended, or that a newer number took over from, stays in it. Pure.
 */
import { bag, num, some, whole } from "./yard-read";

export const RECORDS = ["patient", "results", "day"] as const;
export type RecordKey = (typeof RECORDS)[number];
/** Until luck is out of the question, in months, at the earliest. Out of the studies that came before the record. */
export const NEEDS: Record<RecordKey, number> = { patient: 40, results: 72, day: 216 };
/** `fall`: the deepest one from its highest point, as a share. `cost`: what its orders lost beside the exchange's own price. `funding`: what was paid for holding. Both may be less than nought. */
export interface Account { start: number; worth: number | null; fall: number | null; trades: number | null; cost: number | null; funding: number | null }
export interface Held { name: string; side: "long" | "short"; usd: number }
export interface Point { at: number; big: number; spy: number | null; btc: number | null }
export interface Rec {
  id: string; key: RecordKey; number: number; since: number | null; at: number | null; big: Account; small: Account | null; spy: Account | null; btc: Account | null; /** What a dollar at rest brought in the same time, as a share. */ rest: number | null;
  rounds: number | null; missed: number | null; jumps: number | null; dead: { why: "fall" | "too-little" | null; at: number | null } | null; /** The number that took over from it. */ next: number | null; /** Null: that was not told. */ holds: Held[] | null; curve: Point[]; rules: string | null; last: { n: number; hash: string } | null;
}
/** `at`: the last sign of life of whoever keeps it. */
export interface Book { at: number | null; records: Rec[] }
export type RecordRead = { state: "off" } | { state: "unread" } | { state: "on"; book: Book };

const time = (x: unknown): number | null => { const ms = typeof x === "string" && /^\d{4}-\d\d-\d\dT/.test(x) ? Date.parse(x) : NaN; return Number.isFinite(ms) ? ms : null; };
const print = (x: unknown): string | null => (typeof x === "string" && /^[0-9a-f]{12,128}$/i.test(x) ? x : null);
const above = (x: unknown): number | null => { const n = num(x); return n !== null && n > 0 ? n : null; };
function account(raw: unknown): Account | null { const a = bag(raw), start = above(a.start); return start === null ? null : { start, worth: some(a.worth), fall: some(a.fall), trades: whole(a.trades), cost: num(a.cost), funding: num(a.funding) }; }
function holdsOf(raw: unknown): Held[] | null {
  if (!Array.isArray(raw)) return null; const out = raw.flatMap((x): Held[] => { const h = bag(x), usd = some(h.usd); return typeof h.name === "string" && /^[\w.$-]{1,20}$/.test(h.name) && (h.side === "long" || h.side === "short") && usd !== null ? [{ name: h.name, side: h.side, usd }] : []; });
  // Half a list would say that the rest is not held.
  return out.length === raw.length ? out.sort((a, b) => b.usd - a.usd) : null;
}
function curveOf(raw: unknown, since: number | null, big: Account, spy: Account | null, btc: Account | null): Point[] {
  const all = (Array.isArray(raw) ? raw : []).flatMap((x): Point[] => { const p = bag(x), at = time(p.at), worth = some(p.big); return at === null || worth === null ? [] : [{ at, big: worth, spy: some(p.spy), btc: some(p.btc) }]; }).sort((a, b) => a.at - b.at).filter((p, i, a) => i === 0 || p.at !== a[i - 1]!.at);
  return all.length && since !== null && all[0]!.at > since ? [{ at: since, big: big.start, spy: spy && spy.start, btc: btc && btc.start }, ...all] : all;
}
export function readRecord(raw: unknown): RecordRead {
  const b = bag(raw); if (b.on === false) return { state: "off" }; if (b.on !== true || !Array.isArray(b.records)) return { state: "unread" };
  const records: Rec[] = []; for (const x of b.records) {
    const r = bag(x), key = RECORDS.find((k) => k === r.key), number = whole(r.number), of = bag(r.accounts), big = account(of.big); if (!key || number === null || !big || records.some((o) => o.key === key && o.number === number)) continue;
    const since = time(r.since), spy = account(of.spy), btc = account(of.btc), last = bag(r.last), n = whole(last.n), hash = print(last.hash), dead = r.dead && typeof r.dead === "object" ? bag(r.dead) : null;
    records.push({ id: `${key}.${number}`, key, number, since, at: time(r.at), big, small: account(of.small), spy, btc, rest: num(r.rest), rounds: whole(r.rounds), missed: whole(r.missed), jumps: whole(r.jumps), dead: dead && { why: dead.why === "fall" || dead.why === "too-little" ? dead.why : null, at: time(dead.at) }, next: null, holds: holdsOf(r.holds), curve: curveOf(r.curve, since, big, spy, btc), rules: print(r.rules), last: n !== null && hash ? { n, hash } : null });
  }
  // Something was told, and nothing of it is known here: that is not an empty record.
  if (b.records.length && !records.length) return { state: "unread" };
  for (const r of records) { const later = records.filter((o) => o.key === r.key && o.number > r.number).map((o) => o.number); r.next = later.length ? Math.max(...later) : null; }
  records.sort((x, y) => RECORDS.indexOf(x.key) - RECORDS.indexOf(y.key) || y.number - x.number); return { state: "on", book: { at: time(b.at), records } };
}

const DAY = 86_400_000, MONTH = (365.25 / 12) * DAY;
/** Which day of the record it is, and how much of the time it needs is over: nought at its beginning, one when luck could be out of the question. */
export function wayOf(r: Rec, now: number): { day: number; done: number } | null { if (r.since === null) return null; const ms = Math.max(0, (r.dead?.at ?? now) - r.since); return { day: Math.floor(ms / DAY) + 1, done: Math.min(1, ms / (NEEDS[r.key] * MONTH)) }; }
/** It writes down what it has every hour. After this long without a sign of life its figures are not of now. */
export const OLD_MS = 2 * 3_600_000;
