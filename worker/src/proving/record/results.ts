/** RESULTS: a share of the fixed list files its results (8-K, item 2.02). On the first close after that it has moved at least three usual days against the index: go with it from the next opening for three sessions, the index on the other side. */
import { at, DAY, isOpen, minutesOf, MINUTE, newYork, OPEN, opening, session, shift } from "./calendar";
import type { Desk, Done, Want } from "./desk";
import { OWN, type Ledger, type Signal } from "./lines";
import type { Round, Rule } from "./run";
import { RULES, SHARED } from "./rules";
import { page, type World } from "./venue";

const R = RULES.results;

/** The first session that closes after the filing. */
export function sessionOf(filed: string): string {
  const x = newYork(Date.parse(filed));
  return !isOpen(x.day) ? session(x.day, 0) : x.minute >= OPEN + minutesOf(x.day) ? session(x.day, 1) : x.day;
}
/** From filings to sessions: a second one soon after belongs to the first. */
export function events(filed: readonly string[]): { e: string; filed: string }[] {
  const out: { e: string; filed: string }[] = [];
  for (const f of [...filed].sort()) { const e = sessionOf(f), last = out.at(-1)?.e; if (!last || e > session(last, R.again)) out.push({ e, filed: f }); }
  return out;
}
async function filings(w: World, cik: number): Promise<string[]> {
  const r = (await page(w, `https://data.sec.gov/submissions/CIK${String(cik).padStart(10, "0")}.json`, { agent: "research client" })).filings.recent as { form: string[]; items: string[]; acceptanceDateTime: string[] };
  return r.acceptanceDateTime.filter((_, i) => r.form[i]!.startsWith("8-K") && /(^|,)2\.02(,|$)/.test(r.items[i]!));
}
/** Daily closes of a share, splits taken out: the days, the gain of the price, and the gain with dividends. */
export interface Closes { days: string[]; price: number[]; whole: number[]; splits: [day: string, ratio: number][] }
export function closesOf(chart: any): Closes {
  const r = chart.chart.result[0], close = r.indicators.quote[0].close as (number | null)[], paid = new Map((Object.values(r.events?.dividends ?? {}) as any[]).map((x) => [newYork(x.date * 1_000).day, x.amount as number]));
  const out: Closes = { days: [], price: [], whole: [], splits: (Object.values(r.events?.splits ?? {}) as any[]).map((x) => [newYork(x.date * 1_000).day, x.numerator / x.denominator]) };
  let before = NaN;
  (r.timestamp as number[]).forEach((t, i) => {
    const day = newYork(t * 1_000).day, c = close[i] ?? 0, y = paid.get(day) ?? 0;
    if (!(c > 0) || !isOpen(day) || out.days.at(-1) === day) return;
    out.days.push(day);
    out.price.push((c + (y >= R.largeDividend * before ? y : 0)) / before - 1);
    out.whole.push((c + y) / before - 1);
    before = c;
  });
  return out;
}
export const yahoo = (w: World, name: string, from: number, until: number): Promise<any> =>
  page(w, `https://query1.finance.yahoo.com/v8/finance/chart/${name}?period1=${Math.floor(from / 1_000)}&period2=${Math.floor(until / 1_000)}&interval=1d&events=div%2Csplit`);

/** The jump on session e in usual days, against the index. NaN when a price is missing. */
export function jump(s: Closes, index: Closes, e: string): number {
  const i = s.days.indexOf(e), q = index.days.indexOf(e), before = session(e, -1);
  if (i < 1 || q < 1 || s.days[i - 1] !== before || index.days[q - 1] !== before) return NaN;
  const usual = s.whole.slice(Math.max(0, i - R.usual), i).filter((x) => !Number.isNaN(x));
  if (usual.length < R.known * R.usual) return NaN;
  const middle = usual.reduce((a, b) => a + b, 0) / usual.length;
  return (s.price[i]! - index.price[q]!) / Math.sqrt(usual.reduce((a, b) => a + (b - middle) ** 2, 0) / usual.length);
}
/** A quarter of the money a share, less with more than two on one side, and the index against the rest. */
export function weights(l: readonly Pick<Signal, "market" | "dir">[]): Record<number, number> {
  const W: Record<number, number> = {}, long = l.filter((s) => s.dir > 0).length, short = l.length - long, w = Math.min(R.part, 1 / (2 * Math.max(long, short)));
  for (const s of l) W[s.market] = (W[s.market] ?? 0) + s.dir * w;
  if (l.length) W[SHARED.spy] = (W[SHARED.spy] ?? 0) - (long - short) * w;
  return W;
}

interface Prepared { e: string; found: Omit<Signal, "go" | "dir" | "first">[]; silent: string[]; splits: { market: number; ratio: number }[] }

export class Results implements Rule<Prepared> {
  readonly early = 95 * MINUTE;
  constructor(private readonly desk: Desk) {}

  rounds(from: number, to: number): Round[] {
    const out: Round[] = [];
    for (let d = newYork(from - DAY).day; at(d, 0) <= to; d = shift(d, 1)) if (isOpen(d)) { const t = opening(d); if (t >= from && t <= to) out.push({ id: `${d} opening`, kind: "opening", day: d, for: d, at: t, until: t + R.openMinutes * MINUTE }); }
    return out;
  }

  /** Before the opening: who has filed for yesterday's close, and how far did he jump? */
  async prepare(r: Round, l: Ledger): Promise<Prepared> {
    const { w } = this.desk, e = session(r.day, -1), found: Prepared["found"] = [], silent: string[] = [], splits: Prepared["splits"] = [];
    await w.sleep(Math.max(0, at(r.day, 8 * 60) - w.now()));
    const closes = async (name: string) => closesOf(await yahoo(w, name, Date.parse(e) - 150 * DAY, at(r.day, 9 * 60)));
    let index: Closes | null = null;
    for (const [name, market, cik] of R.shares) {
      const event = events(await filings(w, cik)).find((x) => x.e === e);
      await w.sleep(400);
      if (!event) continue;
      index ??= await closes("SPY");
      const own = await closes(name);
      if (!index.days.includes(e)) throw new Error(`SPY has no close of ${e} yet`);
      if (!own.days.includes(e)) {
        if (w.now() >= opening(r.day) - 15 * MINUTE) { silent.push(name); continue; }
        await w.sleep(5 * MINUTE);
        throw new Error(`${name} has no close of ${e} yet`);
      }
      found.push({ name, market, e, filed: event.filed, x: Number(jump(own, index, e).toFixed(4)) });
    }
    for (const [name, market] of R.shares) {
      if (!OWN.some((k) => l.s.accounts[k].units[market])) continue;
      const x = closesOf(await yahoo(w, name, Date.parse(r.day) - 10 * DAY, Date.parse(r.day) + DAY));
      for (const [day, ratio] of x.splits) if (day === r.day) splits.push({ market, ratio });
    }
    return { e, found, silent, splits };
  }

  /** Was the entry made at its own opening? One that was not is missed for good: neither the share nor its hedge is bought a day later. */
  private inside(l: Ledger, s: Signal): boolean { return l.s.done.has(`${s.first} opening|${s.market}`); }
  /** The jumps that count on that day. `sure`: only those that were entered. */
  private alive(l: Ledger, day: string, sure = false): Signal[] {
    return l.s.signals.filter((s) => s.go && s.first <= day && day <= session(s.first, R.sessions - 1) && ((day === s.first && !sure) || this.inside(l, s)));
  }
  private async pass(l: Ledger, id: string, day: string, until: number, { sure = false, onlyOut = false, splits = [] as Prepared["splits"] } = {}): Promise<Done> {
    await this.desk.look({ rank: 0, until });
    for (const { market, ratio } of splits) {
      const was = l.s.px[market], now = this.desk.by.get(market)?.mark;
      if (was && now && !l.s.splits.has(`${market} ${day}`) && Math.abs((now / was) * ratio - 1) < 0.25) l.add({ kind: "split", market, day, ratio, was, now });
    }
    const decided = this.desk.w.now(), W = weights(this.alive(l, day, sure)), px = this.desk.prices(l), wants = new Map<number, Want>();
    for (const k of OWN) {
      const { units } = l.s.accounts[k], worth = l.s.worthAt(k, px);
      for (const m of new Set([...Object.keys(W), ...Object.keys(units)].map(Number))) {
        const w = W[m] ?? 0;
        if (onlyOut && w) continue;
        if (!wants.has(m)) wants.set(m, { id: m, mark: px[m]!, units: {} });
        wants.get(m)!.units[k] = w ? (w * worth) / px[m]! : 0;
      }
    }
    return this.desk.orders(l, id, [...wants.values()], onlyOut ? "too late, but out" : "the jump on results", { rank: 0, until, decided });
  }

  async round(l: Ledger, r: Round, x: Prepared | null, coming: Promise<Prepared>): Promise<void> {
    const { w } = this.desk, all: Done = { wanted: 0, filled: 0 };
    const pass = async (...a: Parameters<Results["pass"]>) => { const d = await this.pass(...a); all.wanted += d.wanted; all.filled += d.filled; };
    const write = (p: Prepared) => {
      for (const s of p.found) if (!l.s.signals.some((q) => q.name === s.name && q.e === s.e)) l.add({ kind: "signal", ...s, go: Math.abs(s.x) >= R.far, dir: Math.sign(s.x) || 0, first: r.day });
      for (const n of p.silent) l.add({ kind: "note", say: `${n} filed for ${p.e}, but there is no close of that day: not traded` });
    };
    if (x) write(x);
    if (this.alive(l, r.day).length || l.s.holds()) await pass(l, r.id, r.day, r.until, { splits: x?.splits ?? [] });
    if (!x) {
      // Who has jumped may still become known while the opening lasts.
      x = await Promise.race([coming, w.sleep(Math.max(0, r.until - MINUTE - w.now())).then(() => null)]).catch(() => null);
      if (x) { write(x); if (this.alive(l, r.day).some((s) => s.first === r.day)) await pass(l, r.id, r.day, r.until); }
    }
    const waiting = () => this.alive(l, r.day).filter((s) => s.first === r.day && !this.inside(l, s));
    for (let k = 0; k < 6 && waiting().length && w.now() < r.until - 90_000; k++) { await w.sleep(20_000); await pass(l, r.id, r.day, r.until - MINUTE); }
    const lost = waiting();
    if (lost.length) {
      for (const s of lost) l.add({ kind: "note", say: `the entry in ${s.name} could not be made at the opening: missed for good` });
      await pass(l, r.id, r.day, r.at + R.exitMinutes * MINUTE, { sure: true }); // The hedge that was bought for it goes.
    }
    l.add({ kind: "round", round: r.id, late: Math.round((w.now() - r.at) / 1_000), ...all, filings: x ? x.found.map((s) => `${s.name} ${s.x}`) : "not known in time: entries of this day are missed for good" });
  }

  /** What should have been closed at an opening that nobody heard is closed now. */
  async catchUp(l: Ledger): Promise<void> {
    if (!l.s.holds()) return;
    const now = this.desk.w.now(), today = newYork(now).day, day = isOpen(today) && now >= opening(today) ? today : session(today, -1), sure = now > opening(day) + R.openMinutes * MINUTE;
    const W = weights(this.alive(l, day, sure));
    if (OWN.some((k) => Object.keys(l.s.accounts[k].units).some((m) => !W[Number(m)]))) await this.pass(l, `after a pause ${day}`, day, now + 10 * MINUTE, { sure, onlyOut: true });
  }
}
