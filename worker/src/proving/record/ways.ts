/**
 * THE 600 WAYS OF THE PATIENT MIX, hour by hour. A way holds four parts in coins and one in the six:
 *
 *   A  goes with a coin that stands at its highest price of so many days, until it falls out again
 *   B  long what has risen over the last weeks, short what has fallen
 *   C  long the coins that rose most, short those that rose least
 *   D  long the coins that are paid for being held, short those that cost
 *   E  the same as A, in two indexes, two metals, oil and gas, once a day at 22:00 UTC
 *
 * Every part is sized so that it swings alike, from the days before only. What is wanted at one hour is traded at the next.
 * How each way does it was drawn once (rules.ts options). The sums and their order are the study's.
 */
import { DAY } from "./calendar";
import { RULES } from "./rules";
import { dayOf, weekday, type Tape } from "./tape";

const P = RULES.patient, LOOKS = P.looks as { break: Record<string, number[]>; rise: Record<string, number[]>; rank: Record<string, number[]> };
const COIN_PARTS = ["A", "B", "C", "D"] as const;
type CoinPart = (typeof COIN_PARTS)[number];
type Part = CoinPart | "E";

export interface Draw {
  lookA: string; lookE: string; entry: "close" | "high"; exit: "middle" | "low" | "half"; lookB: string; formB: "sign" | "strength"; lookC: string; formC: "plain" | "swing"; ends: "third" | "fifth" | "rank";
  fundDays: number; fundHow: "sum" | "newest"; top: number; pickDays: number; pickWhen: "month" | "week"; age: number; size: "equal" | "swing"; swing: string; paceA: Pace; paceO: Pace; hour: number; weekday: number;
  gap: "last" | "none" | "keep"; noFund: "nought" | "out"; wA: number; wB: number; wC: number; wD: number; wE: number; past: "all" | "365" | "180" | "newest"; band: number; basket: string;
}
type Pace = "4h" | "day" | "week";
export function draws(): Draw[] {
  let s = P.draw >>> 0;
  const chance = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Array.from({ length: P.ways }, () => Object.fromEntries(Object.entries(P.options).map(([k, o]) => [k, o[Math.floor(chance() * o.length)]])) as unknown as Draw);
}

/** A list of daily results, kept as the sums its swing is made of: of all of them, of the last so many, or the newest counting most. */
export interface Series { how: Draw["past"]; first: boolean; s: number; q: number; m: number; e: number; w: number; c: number; list: number[] }
const fresh = (how: Draw["past"]): Series => ({ how, first: false, s: 0, q: 0, m: 0, e: 0, w: 0, c: 0, list: [] });
function push(x: Series, r: number): void {
  if (!x.first && r === 0) return;
  x.first = true;
  x.m++;
  if (x.how === "newest") { const a = Math.exp(Math.log(0.5) / 90); x.e = a * x.e + r * r; x.w = a * x.w + 1; return; }
  x.s += r; x.q += r * r; x.c++;
  if (x.how === "all") return;
  x.list.push(r);
  if (x.list.length > Number(x.how)) { const y = x.list.shift()!; x.s -= y; x.q -= y * y; x.c--; }
}
/** The swing a year; NaN before there were enough days. */
const swingOf = (x: Series, days: number): number => (x.m < days ? NaN : x.how === "newest" ? Math.sqrt((x.e / x.w) * 365) : Math.sqrt(Math.max(1e-12, x.q / x.c - (x.s / x.c) ** 2) * 365));

/** What a way remembers from hour to hour. */
export interface Way {
  /** For each coin and look-back: is it in, and where it gets out. */
  bo: Record<string, [inside: number, stop: number]>[];
  /** For each coin the swing of its bars, when the newest count most: the mean of the squares, and how many. Bars of part A, and of the others where theirs are not the same. */
  hlA: ([mean: number, bars: number] | null)[]; hlO: ([mean: number, bars: number] | null)[] | null;
  /** The last hour at which the parts' results were counted. */
  pi: number;
  /** What each part wants, before it is sized; its results by the day; and the sizes. */
  W: Record<CoinPart, number[]>; past: Record<CoinPart, Series>; mix: Series; today: Record<CoinPart, number>; day: number; S: Record<Part, number>;
  /** Wanted, and traded at the next hour; of the six at the next session. */
  wait: number[] | null; waitE: { z: number; w: number }[];
  /** Units held, the price they were last counted at, and the money. */
  u: number[]; last: number[]; E: number;
}

/** Swing by the bar for the six: every bar counts, no gaps. */
function barSwing(k: readonly number[], how: string): Float64Array {
  const n = k.length, out = new Float64Array(n).fill(NaN), N = Number(how.slice(2));
  if (how[0] === "h") {
    const a = Math.exp(Math.log(0.5) / N);
    let e = NaN;
    for (let i = 1; i < n; i++) { const r = Math.log(k[i]! / k[i - 1]!); e = e === e ? a * e + (1 - a) * r * r : r * r; if (i >= P.swingDays) out[i] = Math.sqrt(e * 252); }
    return out;
  }
  const r = new Float64Array(n);
  let s = 0, q = 0;
  for (let i = 1; i < n; i++) {
    const x = (r[i] = Math.log(k[i]! / k[i - 1]!) || 0);
    s += x; q += x * x;
    if (i > N) { const y = r[i - N]!; s -= y; q -= y * y; }
    const m = Math.min(i, N);
    if (m >= P.swingDays) out[i] = Math.sqrt(Math.max(0, q / m - (s / m) ** 2) * 252);
  }
  return out;
}
/** The highest (dir 1) or lowest (-1) of the L bars before each one. */
function furthest(k: readonly number[], L: number, dir: 1 | -1): Float64Array {
  const n = k.length, out = new Float64Array(n), q = new Int32Array(n);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    while (b > a && q[a]! < i - L) a++;
    out[i] = b > a ? k[q[a]!]! : NaN;
    while (b > a && k[q[b - 1]!]! * dir <= k[i]! * dir) b--;
    q[b++] = i;
  }
  return out;
}
/** Over several look-backs: the share of them that are in. In at a new high, out by the exit's rule. */
function breakouts(k: readonly number[], looks: readonly number[], exit: Draw["exit"]): Float64Array {
  const n = k.length, out = new Float64Array(n), count = new Uint8Array(n);
  for (const L of looks) {
    if (L >= n) continue;
    const high = furthest(k, L, 1), low = furthest(k, exit === "half" ? Math.max(2, L >> 1) : L, -1);
    let inside = 0, stop = 0;
    for (let i = L; i < n; i++) {
      const x = k[i]!, middle = (high[i]! + low[i]!) / 2;
      if (inside) { stop = Math.max(stop, middle); if (exit === "middle" ? x < stop : x < low[i]!) inside = 0; }
      if (!inside && x >= high[i]!) { inside = 1; stop = middle; }
      out[i]! += inside;
      count[i]!++;
    }
  }
  for (let i = 0; i < n; i++) if (count[i]) out[i]! /= count[i]!;
  return out;
}

/** Part E is made from its daily closes since 2010 every time: what it wanted at each session, and its result by the day. */
interface PartE { wants: Float64Array[]; first: number; results: Float64Array }
const decidesE = (v: Draw, day: number): boolean => v.paceO !== "week" || weekday(day) === (((v.weekday + 6) % 7) % 5) + 1;
function partE(t: Tape, v: Draw): PartE {
  const basket = P.baskets[v.basket]!, results = new Map<number, number>();
  const wants = t.six.map((s, z) => {
    const want = new Float64Array(s.closes.length);
    if (!basket.includes(z)) return want;
    const inside = t.once(`in ${z} ${v.lookE} ${v.exit}`, () => breakouts(s.closes, LOOKS.break[v.lookE]!, v.exit)), swing = t.once(`swing ${z} ${v.swing}`, () => barSwing(s.closes, v.swing));
    let have = 0;
    for (let q = 0; q < want.length; q++) {
      if (decidesE(v, s.days[q]!)) have = (v.size === "swing" ? (swing[q]! > 0 ? inside[q]! * Math.min(P.sixAim / Math.max(swing[q]!, P.sixLeast), P.sizeMost) : 0) : inside[q]!) / basket.length;
      want[q] = have;
    }
    return want;
  });
  t.six.forEach((s, z) => {
    for (let q = 2; q < s.closes.length; q++) {
      const d = s.days[q]!, carry = (P.carry * ((d - s.days[q - 1]!) * DAY)) / DAY / 365;
      results.set(d, (results.get(d) ?? 0) + wants[z]![q - 2]! * (s.closes[q]! / s.closes[q - 1]! - 1 - carry));
    }
  });
  const first = Math.min(...results.keys()), list = new Float64Array(Math.max(...results.keys()) - first + 1);
  for (const [d, x] of results) list[d - first] = x;
  return { wants, first, results: list };
}

/** The coins that may be held: of those old enough the ones most money went through, chosen on the first of the month or on Mondays, from whole days. */
function chosen(t: Tape, v: Draw, day: number): number[] {
  let e = day;
  while (v.pickWhen === "month" ? new Date(Date.UTC(2017, 7, 17 + e)).getUTCDate() !== 1 : weekday(e) !== 1) e--;
  return t.once(`chosen ${e} ${v.pickDays} ${v.top} ${v.age}`, () => {
    const o = t.at(e * 24), list: [dollars: number, j: number][] = [];
    for (let j = 0; j < t.C; j++) {
      if (t.debut[j]! > e * 24 - v.age * 24 || !t.on[o + j] || e * 24 - t.seen[o + j]! > 24) continue;
      const dollars = t.traded(j, e, v.pickDays);
      if (dollars > 0) list.push([dollars, j]);
    }
    return list.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, v.top).map((x) => x[1]);
  });
}

/** The sums of funding that part D goes by, for each coin; kept running from the first hour on, so that equals stand in the study's order. */
export type Funds = Record<string, number[]>;
export const fundsAfter = (t: Tape, funds: Readonly<Funds>, hour: number): Funds => Object.fromEntries(Object.entries(funds).map(([key, sums]) => {
  const L = Number(key.replace(/\D/g, "")) * 24, a = Math.exp(Math.log(0.5) / L), newest = key.startsWith("newest");
  return [key, sums.map((x, j) => { const f = t.funding(j, hour); return newest ? x * a + f : x + f - (hour >= L ? t.funding(j, hour - L) : 0); })];
}));

/** One way, for as long as a round is worked out. */
export class Walker {
  private readonly e: PartE;
  private known: { day: number; x: Series } | null = null;
  private readonly power: Record<Part, number>;
  constructor(private readonly t: Tape, private readonly v: Draw, public z: Way) {
    this.e = partE(t, v);
    this.power = { A: v.wA, B: v.wB, C: v.wC, D: v.wD, E: v.wE };
  }

  private resultE(day: number): number { return this.e.results[day - this.e.first] ?? 0; }
  /** The swing of part E as it was known at the start of that day. */
  private swingE(day: number): number {
    if (!this.known || day < this.known.day) this.known = { day: this.e.first, x: fresh(this.v.past) };
    for (const k = this.known; k.day < day; k.day++) push(k.x, this.resultE(k.day));
    return swingOf(this.known.x, P.partDays);
  }
  /** Closes the days before `day`, and sizes the parts for it from them. */
  private toDay(z: Pick<Way, "past" | "mix" | "today" | "day" | "S">, day: number): void {
    const { power } = this;
    while (z.day < day) {
      const share = (p: Part, swing: number) => (swing > 0 ? power[p] / swing : 0);
      let whole = 0;
      for (const k of COIN_PARTS) whole += share(k, swingOf(z.past[k], P.partDays)) * z.today[k];
      whole += share("E", this.swingE(z.day)) * this.resultE(z.day);
      for (const k of COIN_PARTS) { push(z.past[k], z.today[k]); z.today[k] = 0; }
      push(z.mix, whole);
      z.day++;
      const S = {} as Record<Part, number>;
      for (const k of COIN_PARTS) S[k] = share(k, swingOf(z.past[k], P.partDays));
      S.E = share("E", this.swingE(z.day));
      const parts = [...COIN_PARTS, "E"] as const;
      let swing = swingOf(z.mix, P.mixDays);
      if (!(swing > 0)) swing = Math.sqrt(parts.reduce((q, k) => q + (S[k] > 0 ? power[k] ** 2 : 0), 0)) || Infinity;
      for (const k of parts) S[k] *= P.aim / swing;
      z.S = S;
    }
  }

  /** The hour of a session of the six, as a place in the index's list; -1 when it is none. */
  private sessionAt(hour: number): number { return hour % 24 === P.sixHour ? this.t.six[0]!.days.lastIndexOf(dayOf(hour)) : -1; }

  /** What is held gains or loses its hour, then the wishes of the hour before are traded. */
  trade(hour: number): void {
    const { t, v, z } = this, { J, C, p, pay, on } = t, { u, last } = z, o = t.at(hour);
    const go = (j: number, w: number) => {
      const price = p[o + j]!;
      if (!(price > 0)) return;
      const have = (u[j]! * price) / z.E;
      if (w !== 0 && Math.abs(w - have) <= v.band * Math.max(Math.abs(w), Math.abs(have))) return;
      if (w === have) return;
      const cost = Math.abs(w - have) * z.E * t.cost[j]!;
      u[j] = (w * z.E) / price;
      last[j] = price;
      z.E -= cost;
    };
    let gained = 0;
    for (let j = 0; j < J; j++) {
      const x = u[j]!, price = p[o + j]!;
      if (!x) continue;
      let g = -x * last[j]! * pay[o + j]!;
      if (price > 0) { g += x * (price - last[j]!); last[j] = price; }
      else if (j < C && hour - t.seen[o + j]! > P.staleHours) { g -= P.staleLoss * Math.abs(x) * last[j]!; u[j] = 0; }
      gained += g;
    }
    z.E += gained;
    if (!(z.E > 0.001)) { z.E = 0.001; u.fill(0); }
    for (let j = 0; j < J; j++) if (u[j] && !on[o + j]) go(j, 0);
    if (z.wait) {
      const w = z.wait;
      z.wait = null;
      let coins = 0, six = 0;
      for (let j = 0; j < C; j++) coins += Math.abs(w[j]!);
      for (let j = C; j < J; j++) six += (Math.abs(u[j]!) * last[j]!) / z.E;
      const part = coins > 0 ? Math.min(1, Math.max(0, P.most - six) / coins) : 1;
      for (let j = 0; j < C; j++) if (w[j] || u[j]) go(j, on[o + j] ? w[j]! * part : 0);
    }
    if (this.sessionAt(hour) >= 0) {
      for (const { z: a, w } of z.waitE) {
        const j = C + a;
        let others = 0;
        for (let q = 0; q < J; q++) if (q !== j && u[q]) others += (Math.abs(u[q]!) * last[q]!) / z.E;
        go(j, Math.min(on[o + j] ? w : 0, Math.max(0, P.most - others)));
      }
      z.waitE = [];
    }
  }
  /** Adds the share of its money the way holds in every market. */
  held(sum: Float64Array): void { const { u, last, E } = this.z; for (let j = 0; j < sum.length; j++) if (u[j]) sum[j]! += (u[j]! * last[j]!) / E; }

  // From here on the hour must be over: its prices decide.

  /** Bars of `size` hours end at every hour that leaves `rest`. How many there have been since the coin began. */
  private bars(j: number, size: number, rest: number, hour: number): number { return (hour - rest) / size - Math.max(0, Math.ceil((this.t.debut[j]! - rest) / size)); }
  private close(j: number, hour: number): number { const { t } = this, h = t.seen[t.at(hour) + j]!; return h >= 0 ? t.p[t.at(h) + j]! : NaN; }

  private breakoutsOf(j: number, hour: number, size: number, rest: number): void {
    const { t, v } = this, n = this.bars(j, size, rest, hour), looks = LOOKS.break[v.lookA]!, per = 24 / size, k = this.close(j, hour), bo = this.z.bo[j]!;
    const most = Math.min(n, Math.max(...looks) * per), highest = new Float64Array(most + 1), lowest = new Float64Array(most + 1);
    let hi = -Infinity, lo = Infinity;
    for (let q = 1; q <= most; q++) {
      const row = hour - q * size, c = this.close(j, row);
      let x = c, y = c;
      if (v.entry === "high") {
        let a = -Infinity, b = Infinity;
        for (let h = row - size + 1; h <= row; h++) { const o = t.at(h) + j; if (t.hi[o]! > a) a = t.hi[o]!; if (t.lo[o]! < b) b = t.lo[o]!; }
        if (a > 0) x = a;
        if (b < Infinity) y = b;
      }
      if (x > hi) hi = x;
      if (y < lo) lo = y;
      highest[q] = hi;
      lowest[q] = lo;
    }
    for (const D of looks) {
      const L = Math.max(2, D * per);
      if (n < L) continue;
      const m = (bo[D] ??= [0, 0]), x = highest[L]!, y = lowest[v.exit === "half" ? Math.max(2, L >> 1) : L]!, middle = (x + y) / 2;
      if (m[0]) { m[1] = Math.max(m[1], middle); if (v.exit === "middle" ? k < m[1] : k < y) m[0] = 0; }
      if (!m[0] && (v.entry === "high" ? k > x : k >= x)) { m[0] = 1; m[1] = middle; }
    }
  }
  /** The swing a year of a coin's bars. */
  private swing(j: number, mem: Way["hlA"], size: number, rest: number, hour: number): number {
    const per = 24 / size, days = Number(this.v.swing.slice(2));
    if (this.v.swing[0] === "h") { const x = mem[j]; return x && x[1] >= P.swingDays * per ? Math.sqrt(x[0] * per * 365) : NaN; }
    const n = Math.min(this.bars(j, size, rest, hour), days * per);
    if (n < P.swingDays * per) return NaN;
    let s = 0, q = 0;
    for (let y = 0; y < n; y++) { const r = Math.log(this.close(j, hour - y * size) / this.close(j, hour - (y + 1) * size)) || 0; s += r; q += r * r; }
    return Math.sqrt(Math.max(0, q / n - (s / n) ** 2) * per * 365);
  }
  /** Best third long, last third short (or a fifth, or everybody by rank). */
  private legs(rows: { j: number; s: number; w?: number }[]): void {
    const m = rows.length;
    if (m < 3) return;
    rows.sort((a, b) => b.s - a.s || a.j - b.j);
    if (rows[0]!.s === rows[m - 1]!.s) { for (const r of rows) r.w = 0; return; }
    if (this.v.ends === "rank") {
      let all = 0;
      rows.forEach((r, q) => { r.w = (m - 1) / 2 - q; all += Math.abs(r.w); });
      for (const r of rows) r.w! *= 1 / all;
      return;
    }
    const q = Math.max(1, Math.floor(m / (this.v.ends === "third" ? 3 : 5)));
    rows.forEach((r, y) => { r.w = y < q ? 0.5 / q : y >= m - q ? -0.5 / q : 0; });
  }

  /** After the trades: is this an hour at which the way decides? Then what it wants at the next one. */
  decide(hour: number, funds: Funds): void {
    const { t, v, z } = this, { J, C, p, on, seen } = t, o = t.at(hour), quarter = v.hour % 4;
    const now = (pace: Pace) => (pace === "4h" ? hour % 4 === quarter : hour % 24 === v.hour && (pace === "day" || weekday(dayOf(hour)) === v.weekday));
    const sizeOf = (pace: Pace) => (pace === "4h" ? 4 : 24), barA = sizeOf(v.paceA), barO = sizeOf(v.paceO), restA = barA === 4 ? quarter : v.hour, restO = barO === 4 ? quarter : v.hour;
    if (hour % barA === restA) for (let j = 0; j < C; j++) if (seen[o + j] === hour) this.breakoutsOf(j, hour, barA, restA);
    if (v.swing[0] === "h") for (const [mem, size, rest] of [[z.hlA, barA, restA], [z.hlO, barO, restO]] as const) {
      if (!mem || hour % size !== rest) continue;
      const a = Math.exp(Math.log(0.5) / (Number(v.swing.slice(2)) * (24 / size)));
      for (let j = 0; j < C; j++) {
        if (this.bars(j, size, rest, hour) < 1 || seen[o + j] !== hour) continue;
        const m = (mem[j] ??= [NaN, 0]), r = Math.log(this.close(j, hour) / this.close(j, hour - size));
        m[0] = Number.isFinite(m[0]) ? a * m[0] + (1 - a) * r * r : r * r;
        m[1]++;
      }
    }
    // What the parts brought since they were last counted, at the way's own hours only.
    const step = Math.min(barA, barO);
    if (hour % step !== (step === 4 ? quarter : v.hour)) return;
    this.toDay(z, dayOf(hour > 0 ? hour - 1 : 0));
    if (z.pi >= 0) for (const k of COIN_PARTS) {
      let r = 0;
      for (let j = 0; j < C; j++) {
        const x = z.W[k][j]!;
        if (!x) continue;
        let paid = 0;
        for (let h = z.pi + 1; h <= hour; h++) paid += t.pay[t.at(h) + j]!;
        r += x * (this.close(j, hour) / this.close(j, z.pi) - 1 - paid);
      }
      z.today[k] += r;
    }
    z.pi = hour;
    const nowA = now(v.paceA), nowO = now(v.paceO);
    if (!nowA && !nowO) return;
    this.toDay(z, dayOf(hour));

    const list = chosen(t, v, dayOf(hour)), m = list.length;
    const sized = (s: number, swing: number) => (v.size === "swing" ? (swing > 0 ? s * Math.min(P.coinAim / Math.max(swing, P.coinLeast), P.sizeMost) : 0) : s);
    const put = (k: CoinPart, rows: { j: number; w: number }[]) => {
      const w = new Array<number>(J).fill(0);
      for (const r of rows) {
        if (hour - seen[o + r.j]! > P.staleHours || !on[o + r.j]) continue;
        const quiet = seen[o + r.j] !== hour;
        if (quiet && v.gap === "none") continue;
        w[r.j] = quiet && v.gap === "keep" ? z.W[k][r.j]! : r.w;
      }
      z.W[k] = w;
    };
    if (nowA) put("A", list.map((j) => {
      let s = 0, c = 0;
      const n = this.bars(j, barA, restA, hour);
      for (const D of LOOKS.break[v.lookA]!) if (n >= Math.max(2, (D * 24) / barA)) { s += z.bo[j]![D]?.[0] ?? 0; c++; }
      return { j, w: sized(c ? s / c : 0, this.swing(j, z.hlA, barA, restA, hour)) / m };
    }));
    if (nowO) {
      const swings = new Map(list.map((j) => [j, this.swing(j, z.hlO ?? z.hlA, barO, restO, hour)]));
      const rise = (j: number, days: number) => (days * (24 / barO) > this.bars(j, barO, restO, hour) ? null : this.close(j, hour) / this.close(j, hour - days * 24) - 1);
      put("B", list.map((j) => {
        let s = 0, c = 0;
        for (const days of LOOKS.rise[v.lookB]!) { const r = rise(j, days); if (r === null) continue; s += v.formB === "sign" ? Math.sign(r) : Math.max(-1, Math.min(1, r / (swings.get(j)! * Math.sqrt(days / 365)))) || 0; c++; }
        return { j, w: c ? sized(s / c, swings.get(j)!) / m : 0 };
      }));
      const strong: { j: number; s: number; w?: number }[] = [];
      for (const j of list) {
        let s = 0, c = 0;
        for (const days of LOOKS.rank[v.lookC]!) { const r = rise(j, days); if (r === null) continue; const y = r / Math.sqrt(days) / (v.formC === "swing" ? swings.get(j)! : 1); if (y === y) { s += y; c++; } }
        if (c) strong.push({ j, s: s / c });
      }
      this.legs(strong);
      put("C", strong.map((r) => ({ j: r.j, w: sized(r.w || 0, swings.get(r.j)!) })));
      // The funding of every coin is known since the venue has them all; `noFund` had its say in the study only.
      const paid = list.length < 3 ? [] : list.map((j): { j: number; s: number; w?: number } => ({ j, s: -funds[v.fundHow + v.fundDays]![j]! }));
      this.legs(paid);
      put("D", paid.map((r) => ({ j: r.j, w: sized(r.w || 0, swings.get(r.j)!) })));
    }
    const want = new Array<number>(J).fill(0);
    for (const k of COIN_PARTS) if (z.S[k]) for (let j = 0; j < C; j++) want[j]! += z.S[k] * z.W[k][j]!;
    z.wait = want;
  }

  /** At a session, after the trades: what part E wants at the next one. The sizes are those of the session's day; the coin parts' day is not closed by it. */
  decideE(hour: number): void {
    const q = this.sessionAt(hour);
    if (q < 0) return;
    const { t, v, z } = this, day = dayOf(hour);
    let sized: Pick<Way, "past" | "mix" | "today" | "day" | "S"> = z;
    if (z.day !== day) { sized = structuredClone({ past: z.past, mix: z.mix, today: z.today, day: z.day, S: z.S }); this.toDay(sized, day); }
    z.waitE = [];
    t.six.forEach((s, a) => {
      const own = s.days.lastIndexOf(day);
      if (own >= 0 && P.baskets[v.basket]!.includes(a) && decidesE(v, day)) z.waitE.push({ z: a, w: this.e.wants[a]![own]! * sized.S.E });
    });
  }
}
