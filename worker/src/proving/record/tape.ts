/**
 * WHAT THE 600 LOOK AT: the last nine months by the hour, one column for each coin and each of the six, made anew at every
 * round from what is remembered (memory.ts) and the hours that have come since.
 *
 * Hours are counted from the first one of the study, midnight UTC of 17 August 2017; row h is the price at that moment, the
 * close of the hour that ends there. A coin's prices are the venue's own since it lists the coin, brought to Binance's level
 * by the ratio of the first hour, and Binance's before that.
 */
import { DAY, HOUR, isOpen, utc } from "./calendar";
import { RULES } from "./rules";

const P = RULES.patient;
export const START = Date.UTC(2017, 7, 17);
export const hourOf = (ms: number): number => Math.floor((ms - START) / HOUR);
export const msOf = (hour: number): number => START + hour * HOUR;
export const dayOf = (hour: number): number => Math.floor(hour / 24);
/** 0 is Sunday; day 0 was a Thursday. */
export const weekday = (day: number): number => (((day + 4) % 7) + 7) % 7;
/** Rows that are kept: the longest look-back is 250 days, and a day's high and low want one more. */
export const WINDOW = 255 * 24;
/** Of the six only the last hours, and of funding the last 28 days and a little. */
export const SHORT = 48, FUNDS = 29 * 24;

/** From when to when the venue did not trade it (null: still). Milliseconds. */
type Off = [from: number, to: number | null][];
type Prices = (number | null)[];
export interface CoinMemory {
  /** The first hour with a price at all; the first with the venue's own; and Binance's price then, by the venue's. */
  debut: number; first: number; ratio: number;
  /** One entry an hour, the last one being the hour of the memory. As they came: the ratio is not in them. */
  high: Prices; low: Prices; close: Prices;
  /** Hours since `first` in which only Binance had a price. */
  own: number[];
  /** Dollars traded at Binance, day by day; the last day is not over. The first entry belongs to day `since`. */
  since: number; dollars: number[];
  /** What a dollar long paid in each of the last hours, a share. */
  funding: number[];
  off: Off;
}
export interface SixMemory { first: number; ratio: number; close: Prices; funding: number[]; off: Off; /** Its closes at 22:00 UTC since 2010: the day, and the price. */ days: number[]; closes: number[] }

/** What was read since: the venue's hours [the hour's end, high, low, close], its funding [hour, share], and Binance's hours with their dollars. */
export interface News { candles: Map<number, [high: number, low: number, close: number]>; funding: Map<number, number>; spot: Map<number, [high: number, low: number, close: number, dollars: number]> }

/** The same coin some hours later. */
export function grownCoin(m: CoinMemory, news: News, from: number, to: number): CoinMemory {
  const n: CoinMemory = { ...m, high: [...m.high], low: [...m.low], close: [...m.close], own: [...m.own], dollars: [...m.dollars], funding: [...m.funding] };
  for (let h = from + 1; h <= to; h++) {
    const venue = news.candles.get(h), spot = news.spot.get(h), x = venue ?? spot;
    n.high.push(x?.[0] ?? null); n.low.push(x?.[1] ?? null); n.close.push(x?.[2] ?? null);
    if (!venue && spot) n.own.push(h);
    const d = Math.ceil(h / 24) - n.since;
    while (n.dollars.length <= d) n.dollars.push(0);
    n.dollars[d]! += spot?.[3] ?? 0;
    n.funding.push(news.funding.get(h) ?? 0);
  }
  return n;
}
/** The price at an hour, or the last one of the five before. */
const near = (close: Prices, last: number, h: number): number => { for (let q = h; q > h - 6; q--) { const x = close[close.length - 1 - (last - q)]; if (x) return x; } return NaN; };
export function grownSix(m: SixMemory, news: News, from: number, to: number): SixMemory {
  const n: SixMemory = { ...m, close: [...m.close], funding: [...m.funding], days: [...m.days], closes: [...m.closes] };
  for (let h = from + 1; h <= to; h++) { n.close.push(news.candles.get(h)?.[2] ?? null); n.funding.push(news.funding.get(h) ?? 0); }
  for (const d of sessions(n.days.at(-1)!, to)) { const x = near(n.close, to, d * 24 + P.sixHour) * n.ratio; n.days.push(d); n.closes.push(x > 0 ? x : n.closes.at(-1)!); }
  return n;
}
/** The days after this one on which the exchange is open and whose 22:00 has come. */
function sessions(after: number, hour: number): number[] {
  const out: number[] = [];
  for (let d = after + 1; d * 24 + P.sixHour <= hour; d++) if (isOpen(utc(START + d * DAY).slice(0, 10))) out.push(d);
  return out;
}
export const cut = <T>(list: T[], most: number): T[] => list.slice(-most);

export interface Tape {
  from: number; last: number;
  /** Coins, and coins and the six. */
  C: number; J: number;
  /** By row and column (`at(hour) + j`): the price, the highest and lowest of the hour, what a dollar long pays, whether the venue trades it, and the last hour that had a price. */
  p: Float64Array; hi: Float64Array; lo: Float64Array; pay: Float64Array; on: Uint8Array; seen: Int32Array;
  at: (hour: number) => number;
  cost: number[]; debut: number[];
  /** Dollars traded in a coin on the `days` days before midnight of `day`. */
  traded: (j: number, day: number, days: number) => number;
  /** Funding by the hour, for the sums. */
  funding: (j: number, hour: number) => number;
  six: { days: number[]; closes: number[] }[];
  /** Worked out once, for all ways that ask for the same. */
  once: <T>(key: string, make: () => T) => T;
}

/** `hour`: the round's own hour. It is not over: its prices are the last ones of the hour before, `hour - 1`, the end of the memories. */
export function makeTape(coins: readonly CoinMemory[], six: readonly SixMemory[], hour: number): Tape {
  const seen = hour - 1, C = coins.length, J = C + six.length, rows = Math.max(...coins.map((c) => c.close.length)), from = seen - rows + 1, size = (rows + 1) * J, kept = new Map<string, unknown>();
  const nan = () => new Float64Array(size).fill(NaN), t = { p: nan(), hi: nan(), lo: nan(), pay: new Float64Array(size), on: new Uint8Array(size), seen: new Int32Array(size).fill(-1) };
  const at = (h: number) => (h - from) * J;
  const both = (m: { first: number; funding: number[]; off: Off }, j: number) => {
    m.funding.forEach((f, k) => { const h = seen - m.funding.length + 1 + k; if (h >= from) t.pay[at(h) + j] = f; });
    for (let h = Math.max(from, m.first); h <= hour; h++) t.on[at(h) + j] = 1;
    for (const [a, b] of m.off) for (let h = Math.max(from, m.first, Math.ceil((a - START) / HOUR)); h <= hour && (b === null || msOf(h) < b); h++) t.on[at(h) + j] = 0;
  };
  coins.forEach((m, j) => {
    const own = new Set(m.own);
    let last = -1;
    m.close.forEach((c, k) => {
      const h = seen - m.close.length + 1 + k, o = at(h) + j, x = h >= m.first && !own.has(h) ? m.ratio : 1;
      if (c !== null && c > 0) { t.p[o] = c * x; t.hi[o] = m.high[k]! * x; t.lo[o] = m.low[k]! * x; last = h; }
      t.seen[o] = last;
    });
    const o = at(hour) + j;
    t.p[o] = t.p[o - J]!;
    t.seen[o] = t.p[o]! > 0 ? hour : last;
    both(m, j);
  });
  const all = six.map((m, z) => {
    const days = [...m.days], closes = [...m.closes];
    for (const d of sessions(days.at(-1)!, hour)) { const x = near(m.close, seen, seen) * m.ratio; days.push(d); closes.push(x > 0 ? x : closes.at(-1)!); }
    days.forEach((d, q) => { const h = d * 24 + P.sixHour; if (h >= from && h <= hour) t.p[at(h) + C + z] = closes[q]!; });
    both(m, C + z);
    return { days, closes };
  });
  return {
    ...t, from, last: hour, C, J, at, six: all, debut: coins.map((m) => m.debut), cost: [...P.coins.map((c) => c[3]), ...P.six.map((c) => c[2])].map((c) => 1e-4 * c),
    traded: (j, day, days) => { const m = coins[j]!; let sum = 0; for (let d = day - days + 1; d <= day; d++) sum += m.dollars[d - m.since] ?? 0; return sum; },
    funding: (j, h) => { const f = coins[j]!.funding; return f[f.length - 1 - (seen - h)] ?? 0; },
    once: <T>(key: string, make: () => T): T => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key) as T; },
  };
}
