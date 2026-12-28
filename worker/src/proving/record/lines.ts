/**
 * A RECORD IS A CHAIN OF LINES, only ever added to. Each line is a text of its own that names its record, its number and the
 * fingerprint of the line before it. The accounts are stored nowhere: they are worked out from the lines, here, by whoever
 * reads them.
 */
import { utc } from "./calendar";
import { fingerprint, NUMBER, sha, SHARED, type Key } from "./rules";

export const ACCOUNTS = ["big", "small", "spy", "btc"] as const;
export type AccountName = (typeof ACCOUNTS)[number];
/** The two that follow the rule; the other two only hold. */
export const OWN = ["big", "small"] as const;
export type Side = "buy" | "sell";
export type Units = Partial<Record<AccountName, number>>;
/** A share that filed its results: the session `e` of its jump, how many usual days `x`, and the session of the entry. */
export interface Signal { name: string; market: number; e: string; filed: string; x: number; go: boolean; dir: number; first: string }

export type Said =
  | { kind: "begin"; accounts: Record<AccountName, number>; rules: string }
  | { kind: "fill" | "settle"; in: string; account: AccountName; market: number; name: string; side: Side; wanted: number; filled: number; got: [price: number, size: number][]; mark: number; best?: { ask: number | null; bid: number | null }; decided?: string; asked?: string; answered?: string; stored?: boolean; /** Dollars. */ fee?: number; why: string }
  | { kind: "funding"; market: number; name: string; from: number; upto: number; rows: [second: number, dollars: number][]; pays: Units; silent?: number }
  | { kind: "mark"; px: Record<string, number>; worth: Record<AccountName, number>; old?: number[] }
  | { kind: "round"; round: string; late: number; wanted: number; filled: number; [more: string]: unknown }
  | { kind: "missed"; round?: string; in?: string; market?: number; name?: string; orders?: unknown; why: string }
  | ({ kind: "signal" } & Signal)
  | { kind: "day"; day: string; worth: Units }
  | { kind: "split"; market: number; day: string; ratio: number; was: number; now: number }
  | { kind: "note"; say: string }
  | { kind: "dead"; why: "fall" | "too-little"; say: string };
export type Line = Said & { record: Key; number: number; n: number; at: string; prev: string };
/** A line as it is kept. `line` is the text itself, and `hash` its fingerprint. */
export interface Row { record: Key; number: number; n: number; at: string; kind: string; line: string; prev: string; hash: string }

export const FIRST = "0".repeat(64);
/** Null when the row follows the one before it, else what is wrong with it. */
export function misfit(r: Row, before: { n: number; hash: string }): string | null {
  if (sha(r.line) !== r.hash) return `line ${r.n} is not what its fingerprint says`;
  const l = JSON.parse(r.line) as Line;
  const same = l.record === r.record && l.number === r.number && l.n === r.n && l.at === r.at && l.kind === r.kind && l.prev === r.prev;
  return same && r.n === before.n + 1 && r.prev === before.hash ? null : `line ${r.n} does not fit the one before`;
}

export interface Account { start: number; cash: number; units: Record<string, number>; trades: number; traded: number; funding: number; cost: number; worth: number; top: number; fall: number }
/** What was held of a market, and when it changed. `upto`: the second to which its funding is booked. */
interface Held { name: string; moves: [second: number, account: AccountName, units: number][]; upto: number }
export const clean = (x: number): number => Number(x.toFixed(8));

/** Everything a record's lines say, played one after the other. A long unit is worth its price, a short one owes it. */
export class Played {
  accounts = {} as Record<AccountName, Account>;
  began: (Line & { kind: "begin" }) | null = null;
  dead: (Line & { kind: "dead" }) | null = null;
  /** A round in which nothing of what it wanted was to be had is missed like one that nobody heard. */
  rounds = new Map<string, "round" | "missed">();
  signals: Signal[] = [];
  held = new Map<number, Held>();
  /** Market by market the last price known. */
  px: Record<string, number> = {};
  /** What was bought or sold in which round: `<round>|<market>`. */
  done = new Set<string>();
  splits = new Set<string>();
  day: { day: string; worth: Units } | null = null;
  marked: string | null = null;
  curve: [at: string, big: number, spy: number, btc: number][] = [];

  take(l: Line): void {
    const second = Date.parse(l.at) / 1_000;
    if (l.kind === "begin") {
      this.began = l;
      for (const k of ACCOUNTS) { const start = l.accounts[k]; this.accounts[k] = { start, cash: start, units: {}, trades: 0, traded: 0, funding: 0, cost: 0, worth: start, top: start, fall: 0 }; }
    } else if (l.kind === "fill" || l.kind === "settle") {
      const a = this.accounts[l.account], sign = l.side === "buy" ? 1 : -1;
      let size = 0, dollars = 0;
      for (const [p, q] of l.got) { size += q; dollars += p * q; }
      if (!size) return;
      const now = clean((a.units[l.market] ?? 0) + sign * size);
      if (now) a.units[l.market] = now; else delete a.units[l.market];
      a.cash -= sign * dollars;
      a.traded += dollars;
      a.cost += sign * (dollars - size * l.mark);
      if (l.fee) { a.cash -= l.fee; a.cost += l.fee; }
      if (l.kind === "fill") { a.trades++; this.done.add(`${l.in}|${l.market}`); }
      this.px[l.market] = l.mark;
      if (!this.held.has(l.market)) this.held.set(l.market, { name: l.name, moves: [], upto: Math.floor(second) });
      this.held.get(l.market)!.moves.push([second, l.account, now]);
    } else if (l.kind === "split") {
      this.splits.add(`${l.market} ${l.day}`);
      for (const k of ACCOUNTS) { const u = this.accounts[k].units; if (u[l.market]) { u[l.market] = clean(u[l.market]! * l.ratio); this.held.get(l.market)?.moves.push([second, k, u[l.market]!]); } }
    } else if (l.kind === "funding") {
      for (const k of ACCOUNTS) { const pays = l.pays[k]; if (pays) { this.accounts[k].cash -= pays; this.accounts[k].funding += pays; } }
      const h = this.held.get(l.market);
      if (h) h.upto = l.upto;
    } else if (l.kind === "mark") {
      Object.assign(this.px, l.px);
      this.marked = l.at;
      for (const k of ACCOUNTS) { const a = this.accounts[k]; a.worth = l.worth[k]; a.top = Math.max(a.top, a.worth); a.fall = Math.max(a.fall, 1 - a.worth / a.top); }
      this.curve.push([l.at, l.worth.big, l.worth.spy, l.worth.btc]);
    } else if (l.kind === "round" || l.kind === "missed") { if (l.round) this.rounds.set(l.round, l.kind === "round" && !(l.wanted && !l.filled) ? "round" : "missed"); }
    else if (l.kind === "signal") this.signals.push(l);
    else if (l.kind === "day") this.day = l;
    else if (l.kind === "dead") this.dead = l;
  }
  /** What an account is worth at these prices; NaN when one is missing. */
  worthAt(k: AccountName, px: Readonly<Record<string, number>>): number {
    let sum = this.accounts[k].cash;
    for (const [m, u] of Object.entries(this.accounts[k].units)) sum += (px[m] ?? 0) > 0 ? u * px[m]! : NaN;
    return sum;
  }
  /** Units an account held at a moment. */
  heldAt(market: number, k: AccountName, second: number): number {
    let u = 0;
    for (const [t, a, now] of this.held.get(market)?.moves ?? []) if (a === k && t <= second) u = now;
    return u;
  }
  holds(): boolean { return OWN.some((k) => Object.keys(this.accounts[k].units).length > 0); }
}

/** One record at work: its lines so far, and where the next one goes. */
export class Ledger {
  readonly s = new Played();
  readonly number: number;
  n = 0;
  hash = FIRST;
  /** `write` is handed every new line, in their order. */
  constructor(readonly key: Key, private readonly now: () => number, private readonly write: (row: Row, s: Played) => void) { this.number = NUMBER[key]; }

  /** The lines that are kept, in their order. Throws where one does not fit. */
  read(rows: readonly Row[]): void {
    for (const r of rows) {
      const wrong = misfit(r, this);
      if (wrong) throw new Error(wrong);
      this.take(r);
    }
  }
  private take(r: Row): void { this.s.take(JSON.parse(r.line) as Line); this.n = r.n; this.hash = r.hash; }
  add(said: Said): void {
    const at = utc(this.now()), { kind, ...rest } = said, line = JSON.stringify({ record: this.key, number: this.number, n: this.n + 1, at, kind, ...rest, prev: this.hash });
    const row: Row = { record: this.key, number: this.number, n: this.n + 1, at, kind, line, prev: this.hash, hash: sha(line) };
    this.take(row);
    this.write(row, this.s);
  }
  /** The first line of a new record, or the proof that this one began with the rules that stand here now. */
  open(): void {
    const rules = fingerprint(this.key);
    if (!this.s.began) this.add({ kind: "begin", accounts: SHARED.accounts, rules });
    else if (this.s.began.rules !== rules) throw new Error("its rules are not the ones it began with: a changed rule begins a new number");
  }
}
