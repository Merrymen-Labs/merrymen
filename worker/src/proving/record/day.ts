/** DAY: from 10:00 to 15:30 New York time a look every half hour at five markets. Above the upper line and above the day's average price: long. Below the lower line and below that average: short. Else nothing; and nothing overnight. */
import { at, closing, DAY as A_DAY, isOpen, minutesOf, MINUTE, newYork, opening, session, shift } from "./calendar";
import type { Desk, Done } from "./desk";
import { OWN, type Ledger, type Units } from "./lines";
import { yahoo } from "./results";
import type { Round, Rule, Store } from "./run";
import { RULES } from "./rules";
import type { Candle } from "./venue";

const D = RULES.day, WHOLE = 390, KEPT = 60;
type Minute = [open: number, high: number, low: number, close: number, dollars: number];
/** What is kept of a day that is over: its first and last price, its length, and how far the price was from the first one at every look. */
export interface Digest { o: number; c: number; L: number; move: Record<number, number> }
export type Past = Record<string, Digest>;

/** The minutes of a day. One without a trade carries the last price and no money; before the first trade the first price counts. */
export function grid(rows: readonly Candle[], day: string, upto = WHOLE): Minute[] | null {
  const begin = opening(day), had: (Minute | undefined)[] = new Array(upto).fill(undefined), out: Minute[] = [];
  for (const r of rows) { const m = Math.round((r[0] - begin) / MINUTE); if (m >= 0 && m < upto) had[m] = [r[1], r[2], r[3], r[4], r[5]]; }
  let last = NaN;
  for (const x of had) {
    if (x && x[3] > 0) last = x[3];
    out.push(x && x[3] > 0 && x[4] > 0 ? x : [last, last, last, last, 0]);
  }
  const first = out.find((x) => x[0] > 0)?.[0];
  return first === undefined ? null : out.map((x): Minute => (x[0] > 0 ? x : [first, first, first, first, 0]));
}
export function digest(g: readonly Minute[], day: string): Digest {
  const L = minutesOf(day), o = g[0]![0], move: Record<number, number> = {};
  for (let k = D.first; k <= D.last; k += D.every) move[k] = Math.abs(g[k - 1]![3] / o - 1);
  return { o, c: g[L - 1]![3], L, move };
}

export interface Today { split: number; div: number }
export interface Lines { dir: -1 | 0 | 1; price: number; upper: number; lower: number; average: number; first: number; lever: number }
/** What the rule wants at minute k, from the days before and the minutes of today so far; or why it says nothing. */
export function decide(past: Past, g: readonly Minute[], day: string, k: number, { split, div }: Today = { split: 1, div: 0 }): Lines | { why: string } {
  const days = Object.keys(past).filter((x) => x < day).sort(), need = days.slice(-D.days - 1), yesterday = days.at(-1);
  if (!yesterday || yesterday !== session(day, -1)) return { why: "yesterday is missing" };
  if (need.some((x, i) => i > 0 && session(x, -1) !== need[i - 1])) return { why: "a day of the last fifteen is missing" };
  if (need.length < D.days + 1) return { why: "too few days" };
  const daily = need.slice(1).map((x, i) => past[x]!.c / past[need[i]!]!.c - 1), middle = daily.reduce((a, b) => a + b, 0) / daily.length;
  const swing = Math.sqrt(daily.reduce((a, b) => a + (b - middle) ** 2, 0) / (daily.length - 1));
  // After one o'clock half days have nothing to say.
  const like = (k - 1 < 210 ? days : days.filter((x) => past[x]!.L === WHOLE)).slice(-D.days), usual = like.length === D.days ? like.reduce((a, x) => a + past[x]!.move[k]!, 0) / D.days : NaN;
  if (!(usual >= 0) || !(swing > 0)) return { why: "the lines cannot be drawn" };
  const first = g[0]![0];
  let close = past[yesterday]!.c;
  if (split !== 1 && Math.abs(first / close - 1 / split) < 0.25 / split) close /= split;
  close -= div;
  const upper = Math.max(first, close) * (1 + usual), lower = Math.min(first, close) * (1 - usual), price = g[k - 1]![3];
  let paid = 0, dollars = 0;
  for (const [, h, l, c, q] of g.slice(0, k)) { paid += ((h + l + c) / 3) * q; dollars += q; }
  const average = dollars > 0 ? paid / dollars : price;
  return { dir: price > upper && price > average ? 1 : price < lower && price < average ? -1 : 0, price, upper, lower, average, first, lever: Math.min(D.most, D.aim / swing) };
}

type Prepared = Record<string, Today>;
const MEMORY = "day";

export class Day implements Rule<Prepared> {
  readonly early = 80 * MINUTE;
  private past: Record<string, Past> | null = null;
  constructor(private readonly desk: Desk, private readonly store: Store) {}

  rounds(from: number, to: number): Round[] {
    const out: Round[] = [];
    for (let d = newYork(from - A_DAY).day; at(d, 0) <= to; d = shift(d, 1)) {
      if (!isOpen(d)) continue;
      const begin = opening(d), L = minutesOf(d), add = (r: Omit<Round, "day" | "for">) => { if (r.at >= from && r.at <= to) out.push({ ...r, day: d, for: d }); };
      for (let k = D.first; k < L && k <= D.last; k += D.every) { const t = begin + k * MINUTE; add({ id: `${d} ${newYork(t).time}`, kind: "look", at: t + D.lookAfterMs, until: t + D.lookMinutes * MINUTE, minute: k }); }
      add({ id: `${d} close`, kind: "close", at: begin + L * MINUTE - D.closeEarlyMs, until: begin + L * MINUTE + D.closeMinutes * MINUTE });
    }
    return out;
  }
  private minutes(id: number, day: string, until: number, how: object): Promise<Candle[]> { return this.desk.venue.candles(id, "1m", opening(day), Math.min(until, opening(day) + WHOLE * MINUTE) - 1, how); }

  /** Before the opening: the days that are not kept yet, and today's dividends and splits. */
  async prepare(r: Round): Promise<Prepared> {
    const { w } = this.desk;
    await w.sleep(Math.max(0, at(r.day, 8 * 60 + 15) - w.now()));
    const all = (this.past ??= (await this.store.load<Record<string, Past>>(MEMORY)) ?? {});
    // First every day of all five: a silent Yahoo must not cost the other markets their yesterday.
    for (const [name, id] of D.five) {
      const past = (all[name] ??= {});
      let d = r.day, changed = false;
      for (let i = 0; i < 32; i++) {
        d = session(d, -1);
        if (past[d]) continue;
        const g = grid(await this.minutes(id, d, Infinity, { rank: 2 }), d);
        if (g) { past[d] = digest(g, d); changed = true; }
      }
      for (const x of Object.keys(past).sort().slice(0, -KEPT)) delete past[x];
      if (changed) await this.store.save(MEMORY, all);
    }
    const today: Prepared = {};
    for (const [name, , share] of D.five) {
      const t = (today[name] = { split: 1, div: 0 });
      if (share) try {
        const from = Date.parse(r.day), { events = {} } = (await yahoo(w, share, from - 5 * A_DAY, from + A_DAY)).chart.result[0], now = (x: { date: number }) => newYork(x.date * 1_000).day === r.day;
        for (const x of Object.values(events.dividends ?? {}) as any[]) if (now(x)) t.div = x.amount;
        for (const x of Object.values(events.splits ?? {}) as any[]) if (now(x)) t.split = x.numerator / x.denominator;
      } catch (e) { if (w.now() < opening(r.day)) throw e; } // After the opening it trades as if there were none.
    }
    return today;
  }

  async round(l: Ledger, r: Round, today: Prepared | null): Promise<void> {
    const { w } = this.desk, late = () => Math.round((w.now() - r.at) / 1_000);
    if (r.kind === "close") {
      const done = await this.out(l, r.id, r.until, "the close");
      return l.add({ kind: "round", round: r.id, late: late(), ...done });
    }
    if (l.s.day?.day !== r.day) { const px = this.desk.prices(l), worth: Units = {}; for (const k of OWN) worth[k] = l.s.worthAt(k, px); l.add({ kind: "day", day: r.day, worth }); }
    const money = l.s.day!.worth, k = r.minute!, until = opening(r.day) + k * MINUTE, all: Done = { wanted: 0, filled: 0 }, said: Record<string, unknown> = {};
    const answers = await Promise.all(D.five.map(async ([name, id]) => {
      try {
        if (!this.desk.by.get(id)?.live) return "the market is closed";
        const t = today?.[name] ?? { split: 1, div: 0 };
        if (t.split !== 1) return "a split today: not traded";
        const rows = await this.minutes(id, r.day, until, { rank: 0, tries: 2, until: r.until }), g = grid(rows, r.day, k);
        if (!g) return "no trade yet today";
        const x = decide(this.past?.[name] ?? {}, g, r.day, k, t);
        if ("why" in x) return x.why;
        const units: Units = {};
        for (const a of OWN) if (Math.sign(l.s.accounts[a].units[id] ?? 0) !== x.dir) units[a] = (x.dir * x.lever * money[a]!) / D.five.length / x.first;
        if (Object.keys(units).length) {
          const done = await this.desk.orders(l, r.id, [{ id, mark: x.price, units }], x.dir > 0 ? "above the band" : x.dir < 0 ? "below the band" : "back inside", { rank: 0, until: r.until });
          all.wanted += done.wanted;
          all.filled += done.filled;
        }
        return [x.dir, x.price, ...[x.upper, x.lower, x.average].map((n) => Number(n.toPrecision(8))), Number(x.lever.toFixed(4))];
      } catch (e) { return e as Error; }
    }));
    // Nobody answered for any of the five: it is tried again until the look is over, and then missed.
    if (answers.every((x) => x instanceof Error)) throw answers[0];
    D.five.forEach(([name], i) => { const x = answers[i]!; said[name] = x instanceof Error ? x.message.slice(0, 160) : x; });
    l.add({ kind: "round", round: r.id, late: late(), ...all, said });
  }

  private async out(l: Ledger, id: string, until: number, why: string): Promise<Done> {
    const all: Done = { wanted: 0, filled: 0 };
    for (let k = 0; k < 4 && l.s.holds(); k++) {
      const d = await this.desk.closeAll(l, id, why, { rank: 0, until });
      all.wanted += d.wanted;
      all.filled += d.filled;
      if (!d.wanted) break;
    }
    return all;
  }
  /** Nothing is held overnight: what is still there outside the hours is closed now. */
  async catchUp(l: Ledger): Promise<void> {
    if (!l.s.holds()) return;
    const now = this.desk.w.now(), x = newYork(now), open = isOpen(x.day) && now >= opening(x.day) && now < closing(x.day) - D.closeEarlyMs;
    if (!open || (l.s.day && l.s.day.day !== x.day)) await this.out(l, `after a pause ${x.day} ${x.time}`, now + 10 * MINUTE, "too late, but out");
  }
}
