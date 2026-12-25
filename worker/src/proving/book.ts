/**
 * THE PAPER BOOK: what each way buys and sells at a look, what the coin-flippers would have made of the same moments, and
 * where every way stands at the end of a day. Pure: rows and a look go in, new rows and facts come out.
 *
 * WRITTEN SO THAT NOTHING IS COUNTED TWICE. A purchase is a row with a number of its own. What becomes of it is a `Fact`,
 * and each fact is written once: the store takes it only where nothing stands yet (store.ts), and so does `learn` here.
 * All of it follows from rows that are saved, so a process that is stopped anywhere takes up where the rows end.
 */
import { askedOn, flippersBehind, flipped, verdict, type Done } from "./gate";
import { brought, ETHER_LEG, leaves, unitOf, type Coin, type History, type Left } from "./market";
import { dayOf, FLIPPERS, LOOK_SEC, START, type Rule } from "./rules";
import { pick, type Scene } from "./ways";

export interface Trade {
  way: string;
  /** Its place among the purchases of its way, from 0. */
  no: number;
  /** The look and the block it was bought at. */
  look: number;
  block: number;
  coin: number;
  token: string;
  /** Dollars, and the same as cash in its smallest unit. */
  stake: number;
  paid: string;
  /** Every coin that could have been bought at that look. */
  could: number[];
  /** The coins it would have got. Null: not asked yet. */
  got: string | null;
  /** Nobody would have filled the purchase: it never was one. */
  gone: boolean;
  /** Sold: at which look and block, why, and what the smallest unit of cash was worth then, dollars. */
  out: number | null;
  outBlock: number | null;
  why: Left | null;
  unit: number | null;
  /** Dollars the network takes, for the purchase, and once it is sold for both. */
  gas: number;
  /** The cash it would have brought, and what remains of it after every cost, a share of the stake. */
  back: string | null;
  result: number | null;
  /** The same by our own arithmetic, for this coin and for each that could have been bought. */
  calc: number | null;
  others: number[] | null;
}

export type Fact = { way: string; no: number } & (
  | { gone: true }
  | { got: string }
  | { out: number; outBlock: number; why: Left; unit: number; gas: number }
  | { back: string; result: number }
  | { calc: number; others: number[] }
);

/** Write a fact into its trade, unless it is there already. */
export function learn(t: Trade, f: Fact): void {
  if ("gone" in f) { if (t.got === null) t.gone = true; }
  else if ("got" in f) { if (t.got === null && !t.gone) t.got = f.got; }
  else if ("outBlock" in f) { if (t.out === null) Object.assign(t, { out: f.out, outBlock: f.outBlock, why: f.why, unit: f.unit, gas: f.gas }); }
  else if ("back" in f) { if (t.result === null) Object.assign(t, { back: f.back, result: f.result }); }
  else if (t.calc === null) Object.assign(t, { calc: f.calc, others: f.others });
}

/** Looks a comparison waits for a coin whose looks were missed, after the longest time a coin is held: two hours. */
const PATIENCE = 30;
const A_DAY = 86_400 / LOOK_SEC;
const share = (x: number) => Number(x.toPrecision(6));

/** What a way does at one look. `trades`: all of its own, as they stand. */
export function atLook(rule: Rule, way: string, trades: readonly Trade[], scene: Scene): { bought: Trade | null; facts: Fact[] } {
  const { look, history } = scene, { n } = look, coins = new Map(scene.coins.map((c) => [c.id, c])), facts: Fact[] = [], real = trades.filter((t) => !t.gone);
  const held: Trade[] = [];
  for (const t of real) {
    const c = coins.get(t.coin);
    if (t.out === null) {
      const left = c && leaves(history, c, t.look, rule.out, n), at = left && history.at(left.look);
      if (left && at) facts.push({ way, no: t.no, out: left.look, outBlock: at.block, why: left.why, unit: unitOf(at, c) * (c.weth ? 1 - ETHER_LEG : 1), gas: t.gas + at.gas });
      else held.push(t);
    }
    if (t.calc === null && c && n >= t.look + rule.out.looks) {
      const f = compared(rule, t, c, coins, history, n);
      if (f) facts.push(f);
    }
  }
  if (n % rule.every !== 0 || held.length >= rule.atOnce) return { bought: null, facts };
  const lately = real.filter((t) => t.look > n - A_DAY).length;
  // What a sale brought is known half a minute after its look: until then its stake is still out.
  const purse = real.reduce((a, t) => a + (t.result === null ? -t.stake : t.stake * t.result), START);
  if (lately >= rule.inADay || purse < rule.stake) return { bought: null, facts };
  const p = pick(rule, scene, new Set(held.map((t) => t.token)), lately);
  if (!p) return { bought: null, facts };
  const { coin } = p, paid = BigInt(Math.floor((rule.stake * (coin.weth ? 1 - ETHER_LEG : 1)) / unitOf(look, coin)));
  return {
    facts,
    bought: {
      way, no: trades.reduce((a, t) => Math.max(a, t.no + 1), 0), look: n, block: look.block, coin: coin.id, token: coin.token, stake: rule.stake, paid: paid.toString(), could: p.could.map((c) => c.id).sort((a, b) => a - b),
      got: null, gone: false, out: null, outBlock: null, why: null, unit: null, gas: look.gas, back: null, result: null, calc: null, others: null,
    },
  };
}

/** This coin and all that could have been bought instead, each followed to its own way out. Null: some are still on their way. */
function compared(rule: Rule, t: Trade, own: Coin, coins: ReadonlyMap<number, Coin>, history: History, n: number): Fact | null {
  const brings = (c: Coin | undefined) => { const left = c && leaves(history, c, t.look, rule.out, n); return left ? brought(history, c, t.look, left.look, t.stake) : null; };
  const calc = brings(own), all = t.could.map((id) => brings(coins.get(id)));
  if (calc === null || (all.includes(null) && n < t.look + rule.out.looks + PATIENCE)) return null;
  return { way: t.way, no: t.no, calc: share(calc), others: all.filter((x) => x !== null).map(share) };
}

/** What a sale brought, a share of the stake, every cost taken off. */
export const resultOf = (t: Pick<Trade, "stake" | "gas" | "unit">, back: bigint): number => share((Number(back) * t.unit! - t.gas) / t.stake - 1);

/** The gate's four answers as the page gets them. */
export interface GateSaid {
  asked: string;
  may: boolean;
  long: { ok: boolean; days: number; trades: number };
  luck: { ok: boolean; low: number };
  flips: { ok: boolean; ahead: number };
  rest: { ok: boolean; dollars: number };
}
/** Where a way stood at the end of a day. */
export interface DayRow {
  way: string;
  /** Days since 1970. */
  day: number;
  trades: number;
  open: number;
  stake: number;
  /** What the first hundred dollars are now, by the trades that are over. */
  dollars: number;
  middle: number | null;
  /** How many of the 1,000 coin-flippers did worse. Null while there is no purchase to compare: nobody is ahead of anybody then. */
  ahead: number | null;
  /** What 50, 500 and 950 of the 1,000 coin-flippers have at most. */
  low: number;
  mid: number;
  high: number;
  gate: GateSaid | null;
}

const cents = (x: number) => Math.round(Math.max(0, x) * 100) / 100;
export const isoDay = (day: number): string => new Date(day * 86_400_000).toISOString().slice(0, 10);

/** The rows of one way for some days. `started`: its first day. `tries`: how many ways were ever entered. */
export function dayRows(rule: Rule, way: string, trades: readonly Trade[], days: readonly number[], started: number, tries: number): DayRow[] {
  const real = trades.filter((t) => !t.gone).sort((a, b) => a.no - b.no);
  const over = real.filter((t) => t.result !== null).map((t): Done & { look: number; out: number } => ({ no: t.no, day: dayOf(t.out!), result: t.result!, calc: t.calc ?? 0, others: t.others ?? [], look: t.look, out: t.out! }));
  const flips = flippers(over.filter((t) => t.others.length > 0), rule.stake, days);
  return days.map((day, i) => {
    const till = over.filter((t) => t.day <= day), all = till.map((t) => t.result).sort((a, b) => a - b), f = flips[i]!;
    const v = askedOn(day, started) ? verdict({ trades: over, started, today: day, tries }) : null;
    return {
      way, day, stake: rule.stake, trades: till.length, open: real.filter((t) => dayOf(t.look) <= day && (t.out === null || dayOf(t.out) > day)).length,
      dollars: cents(START + rule.stake * all.reduce((a, x) => a + x, 0)), middle: all.length ? Number(all[all.length >> 1]!.toFixed(4)) : null, ahead: till.some((t) => t.others.length) ? flippersBehind(till) : null,
      low: cents(f[FLIPPERS * 0.05]!), mid: cents(f[FLIPPERS * 0.5]!), high: cents(f[FLIPPERS * 0.95 - 1]!),
      gate: v && {
        asked: isoDay(day), may: v.may, long: { ok: v.long, days: v.days, trades: v.trades }, luck: { ok: v.luck, low: Number(v.low.toFixed(4)) },
        flips: { ok: v.flips, ahead: v.behind }, rest: { ok: v.still, dollars: Math.round(rule.stake * v.rest * 100) / 100 },
      },
    };
  });
}

/** What the flippers have at the end of each of these days, the poorest first. Each began with the same money, and buys no more once less than one stake is left. */
function flippers(over: readonly (Done & { look: number; out: number })[], stake: number, days: readonly number[]): Float64Array[] {
  const ends = days.map(() => new Float64Array(FLIPPERS).fill(START)), byOut = [...over].sort((a, b) => a.out - b.out), at = new Map(over.map((t, i) => [t, i])), did = new Float64Array(over.length);
  for (let f = 0; f < FLIPPERS; f++) {
    let free = START, k = 0;
    did.fill(Number.NaN);
    over.forEach((t, i) => {
      for (; k < byOut.length && byOut[k]!.out <= t.look; k++) { const got = did[at.get(byOut[k]!)!]!; if (got === got) free += stake * (1 + got); }
      if (free >= stake) { free -= stake; did[i] = flipped(f, t.no, t.others); }
    });
    over.forEach((t, i) => { if (did[i] === did[i]) days.forEach((day, d) => { if (t.day <= day) ends[d]![f]! += stake * did[i]!; }); });
  }
  return ends.map((e) => e.sort());
}
