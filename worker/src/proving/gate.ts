/**
 * THE GATE: may a way of trading ask for real money? Four questions, asked once a week, and all four have to hold.
 *
 *   long   at least 30 days and 100 trades
 *   luck   its gain is above nothing with 99.9 % certainty, counted by whole days, and the bar rises with every way
 *          that was ever entered
 *   flips  ahead of at least 990 of 1,000 coin-flippers, who bought at the same moments with the same money
 *   rest   it still gained without its three best trades
 *
 * BUILT SO THAT LUCK RARELY GETS THROUGH. 2,000 invented gamblers without skill and without costs, five trades a day
 * for 90 days, came through 0.5 % of the time; one that truly gains 2 % a trade came through 78 % of the time, in the
 * middle on day 49, and one that gains 4 % always did. Passing gives nobody the right to anything: it says that an
 * owner may be asked.
 *
 * Pure: no clock, no network.
 */
import { FLIPPERS } from "./rules";

export const GATE = { days: 30, trades: 100, sure: 3.09, ahead: 990, everyDays: 7 } as const;
/** What `sure` means in words: 99.9 of 100. */
export const SURE_PERCENT = 99.9;

/**
 * THE COINS ARE SEEDED. Flipper `f` flips for the `k`-th purchase of a way, and it is the same flip whenever it is asked:
 * nobody can run the yard again until it says something nicer, and a purchase that ends late changes no other flip.
 */
export function flip(seed: number, k: number): number {
  const a = (seed + Math.imul(k + 1, 0x6d2b79f5)) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
}
const seedOf = (flipper: number) => 4_663 + flipper * 7_919;
/** What flipper `f` made of the `no`-th purchase: one of the coins that could have been bought then, sold in the same way. */
export const flipped = (f: number, no: number, others: readonly number[]): number => others[Math.floor(flip(seedOf(f), no) * others.length)]!;

/** One purchase that is over, results as shares of the stake with every cost taken off. */
export interface Done {
  /** Its place among the way's purchases, from 0. */
  no: number;
  /** The day it was sold, days since 1970. */
  day: number;
  /** What it brought at the prices the chain's own quoting contract named. */
  result: number;
  /** The same by our own arithmetic, which is how the others were reckoned too. */
  calc: number;
  /** What every coin brought that could have been bought at that look, sold in the same way. Empty: nobody to compare with. */
  others: readonly number[];
}

/** How many of the flippers did worse. */
export function flippersBehind(trades: readonly Done[], n = FLIPPERS): number {
  const met = trades.filter((t) => t.others.length > 0), mine = met.reduce((a, t) => a + t.calc, 0);
  if (!met.length) return 0;
  let behind = 0;
  for (let f = 0; f < n; f++) {
    let sum = 0;
    for (const t of met) sum += flipped(f, t.no, t.others);
    if (sum < mine) behind++;
  }
  return behind;
}

export interface Verdict {
  days: number;
  trades: number;
  /** The least its mean result can be and still fit what happened, a share of a stake. Above nothing: more than luck. */
  low: number;
  /** All results without the three best, in stakes. */
  rest: number;
  behind: number;
  long: boolean;
  luck: boolean;
  flips: boolean;
  still: boolean;
  may: boolean;
}

/** `started` and `today` are days since 1970, today not counted. `tries`: how many ways were ever entered. */
export function verdict(args: { trades: readonly Done[]; started: number; today: number; tries: number }, g: { days: number; trades: number; sure: number; ahead: number } = GATE): Verdict {
  const { started, today } = args, trades = args.trades.filter((t) => t.day < today), days = Math.max(0, today - started), n = trades.length;
  const sum = trades.reduce((a, t) => a + t.result, 0);
  // By whole days: trades of one day rise and fall together, and a day without a trade is a day.
  const perDay = new Map<number, number>();
  for (let d = started; d < today; d++) perDay.set(d, 0);
  for (const t of trades) perDay.set(t.day, (perDay.get(t.day) ?? 0) + t.result);
  const all = [...perDay.values()], k = Math.max(1, all.length), mean = all.reduce((a, x) => a + x, 0) / k;
  const se = Math.sqrt(all.reduce((a, x) => a + (x - mean) ** 2, 0) / Math.max(1, all.length - 1) / k);
  const sure = g.sure + Math.log10(Math.max(1, args.tries)) * 0.55;
  const low = n ? ((mean - sure * se) * all.length) / n : 0;
  const best = trades.map((t) => t.result).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0), rest = sum - best, behind = flippersBehind(trades);
  const long = days >= g.days && n >= g.trades, luck = low > 0, flips = behind >= g.ahead, still = rest > 0;
  return { days, trades: n, low, rest, behind, long, luck, flips, still, may: long && luck && flips && still };
}

/** Is this one of the days on which the way that started then is asked? */
export const askedOn = (day: number, started: number): boolean => day > started && (day - started) % GATE.everyDays === 0;
