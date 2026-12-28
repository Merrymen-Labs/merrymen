/**
 * WHAT THE YARD ANSWERED, read once and checked. Ways of trading stand there with the same first hundred dollars each, on
 * paper, beside a crowd of coin-flippers. A figure that is none stays unread and never becomes nought, and a way that is
 * not known here is left out, because it could not be called by a name. Which of the four questions holds, and which
 * sentence says where a way stands, is decided here and nowhere else. Pure.
 */
export const WAYS = ["trencher", "trencher-thrift", "sharp-fall", "learner", "coin-flip"] as const;
export type WayKey = (typeof WAYS)[number];
/** One day of a way: what it had, and between which two figures nine in ten coin-flippers stood, with the middle one. All three of those are there, or none is. */
export interface Then { at: number; way: number; flips: { low: number; mid: number; high: number } | null }
export type Holds = boolean | null;
export interface Asked { at: number | null; may: boolean; long: { ok: Holds; days: number | null; trades: number | null }; luck: { ok: Holds }; flips: { ok: Holds; ahead: number | null }; rest: { ok: Holds; dollars: number | null } }
export interface Way { key: WayKey; days: number | null; trades: number | null; open: number | null; stake: number | null; dollars: number | null; ahead: number | null; asked: Asked | null; curve: Then[] }
export interface Yard { at: number | null; start: number; flippers: number | null; coins: number | null; need: { days: number | null; trades: number | null; ahead: number | null; sure: number | null; every: number | null }; /** The best first, and whoever has no figure last. */ ways: Way[] }
export type Read = { state: "off" } | { state: "unread" } | { state: "on"; yard: Yard };

export type Bag = Record<string, unknown>;
export const bag = (x: unknown): Bag => (x && typeof x === "object" && !Array.isArray(x) ? (x as Bag) : {});
export const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
export const some = (x: unknown): number | null => { const n = num(x); return n !== null && n >= 0 ? n : null; };
export const whole = (x: unknown): number | null => { const n = some(x); return n !== null && Number.isInteger(n) ? n : null; };
const holds = (x: unknown): Holds => (typeof x === "boolean" ? x : null);
/** "2026-09-01" as the noon of that day: whoever reads it west or east of here reads the same day. */
export function dayMs(x: unknown): number | null { const m = typeof x === "string" ? /^(\d{4})-(\d\d)-(\d\d)$/.exec(x) : null; if (!m) return null; const ms = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, 12); return new Date(ms).toISOString().slice(0, 10) === x ? ms : null; }

function curveOf(raw: unknown, since: number | null, start: number): Then[] {
  const all = (Array.isArray(raw) ? raw : []).flatMap((x): Then[] => {
    const p = bag(x), at = dayMs(p.day), way = some(p.way), low = some(p.low), mid = some(p.mid), high = some(p.high); if (at === null || way === null) return [];
    return [{ at, way, flips: low !== null && mid !== null && high !== null && low <= mid && mid <= high ? { low, mid, high } : null }];
  }).sort((a, b) => a.at - b.at).filter((p, i, a) => i === 0 || p.at !== a[i - 1]!.at);
  // Everybody began with the same money: the first day that was written down is already one on which something had happened.
  return all.length && since !== null && all[0]!.at > since ? [{ at: since, way: start, flips: all[0]!.flips && { low: start, mid: start, high: start } }, ...all] : all;
}
function askedOf(raw: unknown): Asked | null {
  if (!raw || typeof raw !== "object") return null; const g = bag(raw), long = bag(g.long), luck = bag(g.luck), flips = bag(g.flips), rest = bag(g.rest);
  const a: Asked = { at: dayMs(g.asked), may: false, long: { ok: holds(long.ok), days: whole(long.days), trades: whole(long.trades) }, luck: { ok: holds(luck.ok) }, flips: { ok: holds(flips.ok), ahead: whole(flips.ahead) }, rest: { ok: holds(rest.ok), dollars: num(rest.dollars) } };
  // It may ask for real money only when that was said and all four hold: one that is missing or broken is not one that holds.
  return { ...a, may: g.may === true && holdsOf(a).every((h) => h === true) };
}
export function readYard(raw: unknown): Read {
  const b = bag(raw); if (b.on === false) return { state: "off" }; const start = num(b.start), need = bag(b.gate); if (b.on !== true || start === null || start <= 0 || !Array.isArray(b.ways)) return { state: "unread" };
  const ways: Way[] = []; for (const x of b.ways) {
    const w = bag(x), key = WAYS.find((k) => k === w.key); if (!key || ways.some((o) => o.key === key)) continue;
    ways.push({ key, days: whole(w.days), trades: whole(w.trades), open: whole(w.open), stake: some(w.stake), dollars: some(w.dollars), ahead: whole(w.ahead), asked: askedOf(w.gate), curve: curveOf(w.curve, dayMs(w.since) ?? dayMs(b.since), start) });
  }
  if (!ways.length) return { state: "unread" }; const at = some(b.at);
  ways.sort((x, y) => (y.dollars ?? -1) - (x.dollars ?? -1) || WAYS.indexOf(x.key) - WAYS.indexOf(y.key));
  return { state: "on", yard: { at: at !== null && at > 1e9 && at < 1e11 ? at * 1000 : null, start, flippers: whole(b.flippers), coins: whole(b.coins), need: { days: whole(need.days), trades: whole(need.trades), ahead: whole(need.ahead), sure: some(need.sure), every: whole(need.every) }, ways } };
}

/** The four questions, in the order in which they are asked: long enough, more than luck, ahead of the coins, and still a gain without its three best trades. */
export const holdsOf = (a: Asked): [Holds, Holds, Holds, Holds] => [a.long.ok, a.luck.ok, a.flips.ok, a.rest.ok];
/** Through how many hoops the arrow flies. It falls before the first one that does not hold, whatever the others do. */
export const through = (a: Asked): number => { const i = holdsOf(a).findIndex((h) => h !== true); return i < 0 ? 4 : i; };

/** One sentence, and the figures in it. */
export type Stand =
  | { key: "sNew" | "sAgain"; n: number | null } | { key: "sMay" | "sLost" | "sFlat" | "sUnread" | "sLong" | "sLuck" | "sFlips" | "sRestGone" }
  | { key: "sDays" | "sTrades"; n: number; of: number } | { key: "sBoth"; days: number; trades: number } | { key: "sAhead"; n: number; need: number; of: number } | { key: "sRest"; usd: number };
/**
 * Where a way stands. Whoever has less than at the start is told that first: that a few trades are still missing would
 * sound as if only they were in the way. For everybody else it is the question before which the arrow fell.
 */
export function standOf(w: Way, y: Yard): Stand {
  const a = w.asked; if (w.dollars !== null && w.dollars < y.start) return { key: "sLost" }; if (!a) return { key: "sNew", n: y.need.every };
  const at = through(a); if (at === 4) return a.may ? { key: "sMay" } : { key: "sAgain", n: y.need.every }; if (holdsOf(a)[at] === null) return { key: "sUnread" };
  if (at === 0) {
    const { days, trades } = a.long, d = days !== null && y.need.days !== null && days < y.need.days, t = trades !== null && y.need.trades !== null && trades < y.need.trades;
    return d && t ? { key: "sBoth", days: y.need.days!, trades: y.need.trades! } : d ? { key: "sDays", n: days!, of: y.need.days! } : t ? { key: "sTrades", n: trades!, of: y.need.trades! } : { key: "sLong" };
  }
  if (at === 1) return w.dollars === null ? { key: "sUnread" } : w.dollars === y.start ? { key: "sFlat" } : { key: "sLuck" };
  if (at === 2) return a.flips.ahead !== null && y.need.ahead !== null && y.flippers !== null && a.flips.ahead < y.need.ahead ? { key: "sAhead", n: a.flips.ahead, need: y.need.ahead, of: y.flippers } : { key: "sFlips" };
  return a.rest.dollars !== null && a.rest.dollars < 0 ? { key: "sRest", usd: -a.rest.dollars } : { key: "sRestGone" };
}
