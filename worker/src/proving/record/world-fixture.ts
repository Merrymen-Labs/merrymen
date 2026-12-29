/** For the tests: a clock that jumps to the next thing to do, and a venue, the SEC and Yahoo made of a function of time. */
import { DAY, HOUR, isOpen, MINUTE, newYork, opening } from "./calendar";
import { Ledger, type Row } from "./lines";
import type { Memory } from "./memory";
import { RULES, type Key } from "./rules";
import { run, type Store } from "./run";
import { Venue, VENUE, type World } from "./venue";

export const MARKETS: [id: number, name: string][] = [...new Map<number, string>([...RULES.patient.coins.map((c) => [c[2], c[1]] as const), ...RULES.patient.six.map((c) => [c[1], c[0]] as const), ...RULES.results.shares.map((s) => [s[1], s[0]] as const)])];
export interface Prices {
  /** A market's price at a moment. */
  price: (id: number, ms: number) => number;
  /** The SEC's filings of a share (its number there), and what Yahoo has for a name. */
  filed?: Record<number, string[]>;
  closes?: (name: string, day: string) => number;
  /** Markets closed at a moment, and whether anybody answers at all. */
  closed?: (id: number, ms: number) => boolean;
  silent?: (url: string, ms: number) => boolean;
  /** What the venue takes of an order, in per cent. */
  fee?: string;
}

/** Not a Response: that one is read in real time, and this clock does not wait for it. */
export const reply = (body: object, status: number, headers: Record<string, string>) => ({ ok: status < 300, status, headers: new Headers(headers), json: async () => JSON.parse(JSON.stringify(body)) as unknown });
export class FakeWorld implements World {
  said: string[] = [];
  asked: { url: string; at: number }[] = [];
  private waiting: { at: number; n: number; go: () => void }[] = [];
  private n = 0;
  constructor(public time: number, readonly p: Prices) {}
  now = () => this.time;
  say = (line: string) => { this.said.push(line); };
  sleep = (ms: number) => new Promise<void>((go) => { this.waiting.push({ at: this.time + Math.max(0, ms), n: this.n++, go }); });
  fetch = (async (input: string) => {
    const url = String(input), at = this.time;
    this.asked.push({ url, at });
    await this.sleep(120);
    if (this.p.silent?.(url, at)) throw new Error("no answer");
    const body = this.answer(new URL(url));
    return reply(body ?? {}, body ? 200 : 404, { date: new Date(this.time).toUTCString() });
  }) as unknown as typeof fetch;

  private answer(u: URL): object | null {
    const q = u.searchParams, id = Number(q.get("market_id")), from = Number(q.get("start_timestamp")), to = Number(q.get("end_timestamp")), { price } = this.p, now = this.time;
    if (u.href.startsWith(VENUE)) switch (u.pathname.split("/").pop()) {
      case "orderBookDetails": return { code: 200, order_book_details: MARKETS.map(([m, symbol]) => ({ market_id: m, symbol, status: this.p.closed?.(m, now) ? "inactive" : "active", mark_price: String(price(m, now)), supported_size_decimals: 5, min_base_amount: "0.00001", min_quote_amount: "10", taker_fee: this.p.fee ?? "0.0000" })) };
      case "orderBookOrders": { const side = (s: number) => Array.from({ length: 20 }, (_, k) => ({ price: String(price(id, now) * (1 + s * 1e-4 * (k + 1))), remaining_base_amount: String((400 * (k + 1)) / price(id, now)) })); return { code: 200, asks: side(1), bids: side(-1) }; }
      case "candles": { const step = q.get("resolution") === "1m" ? MINUTE : HOUR, c = []; for (let t = Math.ceil(from / step) * step; t <= Math.min(to, now - step); t += step) { const o = price(id, t), x = price(id, t + step - 1); c.push({ t, o, h: Math.max(o, x), l: Math.min(o, x), c: x, V: 1_000 }); } return { code: 200, c: c.slice(-500) }; }
      case "fundings": { const fundings = []; for (let t = Math.ceil(from / 3_600) * 3_600; t < to && t * 1_000 <= now; t += 3_600) fundings.push({ timestamp: t, value: String(price(id, t * 1_000) * 1e-5), rate: "0.001", direction: "long" }); return { code: 200, fundings }; }
    }
    if (u.host === "data.sec.gov") { const list = (this.p.filed?.[Number(/CIK(\d+)/.exec(u.pathname)![1])] ?? []).filter((t) => Date.parse(t) < now); return { filings: { recent: { form: list.map(() => "8-K"), items: list.map(() => "2.02,9.01"), acceptanceDateTime: list } } }; }
    if (u.host.includes("yahoo")) {
      const name = u.pathname.split("/").pop()!, timestamp: number[] = [], close: number[] = [];
      for (let t = Number(q.get("period1")) * 1_000; t < Math.min(now, Number(q.get("period2")) * 1_000); t += DAY) { const { day } = newYork(t); if (isOpen(day) && opening(day) <= now) { timestamp.push(opening(day) / 1_000); close.push(this.p.closes?.(name, day) ?? 100); } }
      return { chart: { result: [{ timestamp, indicators: { quote: [{ close }] } }] } };
    }
    if (u.host.includes("binance")) { const rows = [], at = 100; for (let t = Number(q.get("startTime")); t + HOUR <= Number(q.get("endTime")) + 1; t += HOUR) rows.push([t, at, at, at, at, 1, t + HOUR - 1, "1000"]); return rows; }
    return null;
  }

  /** Lets everything run until the clock would pass `end`, or the work is over. */
  async until(end: number, work: Promise<unknown>): Promise<void> {
    let over = false, wrong: unknown;
    work.then(() => { over = true; }, (e) => { over = true; wrong = e; });
    for (;;) {
      await new Promise((r) => setImmediate(r));
      if (over) { if (wrong) throw wrong; return; }
      const next = this.waiting.reduce((a, x) => (x.at < a.at || (x.at === a.at && x.n < a.n) ? x : a), this.waiting[0]!);
      if (!next || next.at > end) return;
      this.waiting.splice(this.waiting.indexOf(next), 1);
      this.time = Math.max(this.time, next.at);
      next.go();
    }
  }
}

/** What a database would hold between two runs. */
export interface Kept { rows: Partial<Record<Key, Row[]>>; memory: Map<string, string> }
export const nothing = (): Kept => ({ rows: {}, memory: new Map() });
/** The program from one moment to another, then it is gone without a goodbye. */
export async function live(kept: Kept, prices: Prices, keys: readonly Key[], from: number, to: number, seed?: () => Memory): Promise<{ w: FakeWorld; ledgers: Record<string, Ledger> }> {
  const w = new FakeWorld(from, prices), ledgers = keys.map((k) => { const rows = (kept.rows[k] ??= []), l = new Ledger(k, w.now, (row) => { rows.push(row); }); l.read(rows); return l; });
  const store: Store = { load: async <T>(k: string) => (kept.memory.has(k) ? (JSON.parse(kept.memory.get(k)!) as T) : null), save: async (k, v) => { kept.memory.set(k, JSON.stringify(v)); } };
  await w.until(to, run({ venue: new Venue(w), store, ledgers, alive: () => {}, seed }));
  return { w, ledgers: Object.fromEntries(ledgers.map((l) => [l.key, l])) };
}
