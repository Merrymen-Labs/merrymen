/**
 * THE ONE DOOR TO THE VENUE for all three records: one question after the other, never more than 11 in any minute and 340 in
 * any hour, urgent ones first. It only reads, and it says nothing about who asks.
 */
import { MINUTE } from "./calendar";
import { SHARED } from "./rules";

export const VENUE = "https://api.rh.lighter.xyz/api/v1/";

export interface World {
  fetch: typeof fetch;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  say: (line: string) => void;
}
/** rank 0: an order, or a look that cannot wait; 1: soon; 2: whenever there is room. until: of no use after this moment. */
export interface How { rank?: number; tries?: number; until?: number }
/** What the venue said: when it was asked, when the answer came, when its server made it, and whether that was for somebody else. */
export interface Heard { data: Record<string, any>; sent: number; got: number; made: number; stored: boolean }
interface Question { path: string; rank: number; tries: number; until: number; yes: (h: Heard) => void; no: (e: Error) => void }

export interface Market { id: number; name: string; live: boolean; mark: number; step: number; least: number; leastUsd: number; reduceOnly: boolean; /** What it takes of an order, a share. */ fee: number }
export type Level = [price: number, size: number];
export interface OrderBook { asks: Level[]; bids: Level[]; sent: number; got: number; stored: boolean }
/** [the hour it began, open, high, low, close, dollars] */
export type Candle = [at: number, open: number, high: number, low: number, close: number, dollars: number];

export class Venue {
  readonly line: Question[] = [];
  private asked: number[] = [];
  private quiet = 0;
  private busy = false;
  constructor(readonly w: World) {}

  ask(path: string, { rank = 2, tries = 4, until = Infinity }: How = {}): Promise<Heard> {
    return new Promise((yes, no) => { this.line.push({ path, rank, tries, until, yes, no }); void this.work(); });
  }
  /** How long until the next question is allowed. */
  private wait(): number {
    const now = this.w.now(), most = SHARED.asks;
    this.asked = this.asked.filter((t) => t > now - 60 * MINUTE);
    const n = this.asked.length;
    let wait = Math.max(this.quiet - now, (this.asked.at(-1) ?? 0) + 1_100 - now);
    if (n >= most.minute) wait = Math.max(wait, (this.asked.at(-most.minute) ?? 0) + MINUTE + 50 - now);
    if (n >= most.hour) wait = Math.max(wait, (this.asked.at(-most.hour) ?? 0) + 60 * MINUTE - now);
    return wait;
  }
  private async work(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    while (this.line.length) {
      const wait = this.wait();
      if (wait > 0) { await this.w.sleep(Math.min(wait, 250)); continue; }
      const first = this.line.reduce((a, q) => (q.rank < a.rank ? q : a));
      this.line.splice(this.line.indexOf(first), 1);
      if (this.w.now() > first.until) { first.no(new Error(`too late to ask: ${first.path}`)); continue; }
      const sent = this.w.now();
      this.asked.push(sent);
      try {
        const r = await this.w.fetch(VENUE + first.path, { signal: AbortSignal.timeout(12_000) }), data = (await r.json()) as Record<string, any>;
        if (data.code === 200) { first.yes({ data, sent, got: this.w.now(), made: Date.parse(r.headers.get("date") ?? ""), stored: /^Hit/.test(r.headers.get("x-cache") ?? "") }); continue; }
        if (r.status === 429 || data.code === 23000) this.quiet = this.w.now() + MINUTE;
        throw new Error(`${r.status} ${JSON.stringify(data).slice(0, 160)}`);
      } catch (e) {
        if (--first.tries > 0) { this.line.push(first); await this.w.sleep(1_500); } else first.no(e as Error);
      }
    }
    this.busy = false;
  }

  async markets(how: How = {}): Promise<Market[]> {
    const { data } = await this.ask("orderBookDetails?filter=perp", how);
    return (data.order_book_details as any[]).filter((m) => (m.market_type ?? "perp") === "perp").map((m) => ({
      id: m.market_id, name: m.symbol, live: m.status === "active" && !m.is_frozen, mark: Number(m.mark_price), step: Number(m.supported_size_decimals),
      least: Number(m.min_base_amount), leastUsd: Number(m.min_quote_amount), reduceOnly: !!m.market_config?.force_reduce_only, fee: Number(m.taker_fee) / 100 || 0,
    }));
  }
  /**
   * The book as it stood after `since`, best price first. The venue's web server hands on an answer it made for somebody else
   * up to a second ago: such a one counts only if it was surely made after `since` (its time is told in whole seconds). A
   * new one counts only if its time and our clock agree.
   */
  async book(id: number, since: number, how: How = {}): Promise<OrderBook> {
    for (let k = 0; k < 5; k++) {
      const r = await this.ask(`orderBookOrders?market_id=${id}&limit=${SHARED.depth}`, { rank: 0, tries: 2, ...how });
      if (r.sent < since || (r.stored ? !(r.made >= since && r.made > r.sent - SHARED.storedMs) : !(r.made > r.sent - SHARED.clockMs && r.made < r.got + SHARED.clockMs))) continue;
      const side = (l: any[]): Level[] => l.map((x): Level => [Number(x.price), Number(x.remaining_base_amount)]).filter((x) => x[1] > 0);
      return { asks: side(r.data.asks).sort((a, b) => a[0] - b[0]), bids: side(r.data.bids).sort((a, b) => b[0] - a[0]), sent: r.sent, got: r.got, stored: r.stored };
    }
    throw new Error("only books from before the decision, or our clock is wrong");
  }
  async candles(id: number, size: "1h" | "1m", from: number, to: number, how: How = {}): Promise<Candle[]> {
    const { data } = await this.ask(`candles?market_id=${id}&resolution=${size}&start_timestamp=${from}&end_timestamp=${to}&count_back=500`, how);
    return ((data.c ?? []) as any[]).map((c): Candle => [c.t, c.o, c.h, c.l, c.c, c.V]).sort((a, b) => a[0] - b[0]);
  }
  /** Funding of the full hours after `from` up to and with `to`, in seconds: what one unit long paid in dollars, and in percent of its worth. It rounds both ends to hours and leaves the last one out, so more is asked for. */
  async fundings(id: number, from: number, to: number, how: How = {}): Promise<[second: number, dollars: number, percent: number][]> {
    const { data } = await this.ask(`fundings?market_id=${id}&resolution=1h&start_timestamp=${Math.floor(from / 3_600) * 3_600 - 3_600}&end_timestamp=${Math.ceil(to / 3_600) * 3_600 + 3_600}&count_back=700`, how);
    return ((data.fundings ?? []) as any[]).map((x): [number, number, number] => { const s = x.direction === "long" ? 1 : -1; return [x.timestamp, s * Number(x.value), s * Number(x.rate)]; }).filter((x) => x[0] > from && x[0] <= to).sort((a, b) => a[0] - b[0]);
  }
}

/** A public page that is not the venue's. Null: it says there is no such thing. */
export async function page(w: World, url: string, { agent = "Mozilla/5.0", none = [] as number[] } = {}): Promise<any> {
  for (let k = 1; ; k++) {
    try {
      const r = await w.fetch(url, { headers: { "user-agent": agent }, signal: AbortSignal.timeout(30_000) });
      if (none.includes(r.status)) return null;
      if (!r.ok) throw new Error(`${r.status} ${new URL(url).host}`);
      return await r.json();
    } catch (e) {
      if (k === 4) throw e;
      await w.sleep(2_000 * k);
    }
  }
}
