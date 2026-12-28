/** What the three records share: pretend orders against the venue's real book, funding, what everything is worth, and settling what cannot be sold. Nothing in here can send an order: there is no account and no key. */
import { HOUR, utc } from "./calendar";
import { ACCOUNTS, clean, type AccountName, type Ledger, type Side, type Units } from "./lines";
import { SHARED } from "./rules";
import type { How, Level, Market, OrderBook, Venue } from "./venue";

/** What an order would have got from this book: level by level, nothing much worse than the best price, nothing that is not there. */
export function eat(book: Pick<OrderBook, "asks" | "bids">, side: Side, size: number, step: number): { got: Level[]; filled: number } {
  const levels = side === "buy" ? book.asks : book.bids, got: Level[] = [], unit = 10 ** -step;
  const end = (levels[0]?.[0] ?? 0) * (side === "buy" ? 1 + SHARED.worse : 1 - SHARED.worse);
  let left = size;
  for (const [price, there] of levels) {
    const lot = Math.floor(there / unit + 1e-6) * unit;
    if (!(lot > 0)) continue;
    if (left < unit / 2 || (side === "buy" ? price > end : price < end)) break;
    const q = Math.min(left, lot), before = got.at(-1);
    if (before && before[0] === price) before[1] = Number((before[1] + q).toFixed(step)); else got.push([price, Number(q.toFixed(step))]);
    left -= q;
  }
  return { got, filled: Number(got.reduce((s, x) => s + x[1], 0).toFixed(step)) };
}
/** From units wished for to an order: rounded to the venue's step. Under its smallest size or under $10 there is none. */
export function order(have: number, want: number, m: Pick<Market, "step" | "least" | "leastUsd">, price: number): { side: Side; size: number } | null {
  const size = Number(Math.abs(want - have).toFixed(m.step));
  return !(size > 0) || size * price < m.leastUsd || size < m.least ? null : { side: want > have ? "buy" : "sell", size };
}

/** A market and what each account is to hold of it. */
export interface Want { id: number; mark?: number; units: Units }
export interface Done { wanted: number; filled: number }

export class Desk {
  /** The venue's markets as it listed them when it was last asked. */
  by = new Map<number, Market>();
  constructor(readonly venue: Venue) {}
  get w() { return this.venue.w; }
  async look(how: How = {}): Promise<void> { this.by = new Map((await this.venue.markets(how)).map((m) => [m.id, m])); }
  /** The venue's marks, over the last ones the record knows. */
  prices(l: Ledger): Record<string, number> {
    const px = { ...l.s.px };
    for (const m of this.by.values()) if (m.mark > 0) px[m.id] = m.mark;
    return px;
  }

  /** The sizes are fixed now. Each book is asked at least 400 ms later, and what it does not hold is not filled. */
  async orders(l: Ledger, round: string, wants: readonly Want[], why: string, { rank = 1, until = Infinity, decided = this.w.now() }: How & { decided?: number } = {}): Promise<Done> {
    const list = wants.flatMap((want) => {
      const m = this.by.get(want.id);
      if (!m) { l.add({ kind: "missed", in: round, market: want.id, why: "the venue has no such market now" }); return []; }
      const mark = want.mark ?? m.mark, asked: [AccountName, { side: Side; size: number }][] = [];
      for (const k of ACCOUNTS) {
        const wish = want.units[k], have = l.s.accounts[k].units[want.id] ?? 0;
        if (wish === undefined) continue;
        const allowed = !m.reduceOnly ? wish : have > 0 ? Math.min(have, Math.max(0, wish)) : Math.max(have, Math.min(0, wish)), o = order(have, allowed, m, mark);
        if (o) asked.push([k, o]);
      }
      return asked.length ? [{ m, mark, asked }] : [];
    });
    let filled = 0;
    await Promise.all(list.map(async ({ m, mark, asked }) => {
      let book: OrderBook;
      try {
        if (!m.live) throw new Error("the venue says this market is closed");
        await this.w.sleep(Math.max(0, decided + SHARED.waitMs - this.w.now()));
        book = await this.venue.book(m.id, decided + SHARED.waitMs, { rank, until });
      } catch (e) { return l.add({ kind: "missed", in: round, market: m.id, name: m.name, orders: Object.fromEntries(asked), why: (e as Error).message.slice(0, 160) }); }
      for (const [account, { side, size }] of asked) {
        const r = eat(book, side, size, m.step), fee = clean(m.fee * r.got.reduce((s, [p, q]) => s + p * q, 0));
        l.add({
          kind: "fill", in: round, account, market: m.id, name: m.name, side, wanted: size, filled: r.filled, got: r.got, mark, best: { ask: book.asks[0]?.[0] ?? null, bid: book.bids[0]?.[0] ?? null },
          decided: utc(decided), asked: utc(book.sent), answered: utc(book.got), stored: book.stored, ...(fee ? { fee } : {}), why,
        });
        if (r.filled) filled++;
      }
    }));
    return { wanted: list.length, filled };
  }

  /** Everything an account of the record still holds is given back. */
  closeAll(l: Ledger, round: string, why: string, how: How = {}): Promise<Done> {
    const ids = new Set([...Object.keys(l.s.accounts.big.units), ...Object.keys(l.s.accounts.small.units)]);
    return this.orders(l, round, [...ids].map((id) => ({ id: Number(id), units: { big: 0, small: 0 } })), why, how);
  }

  /** The two that only hold: bought once, at the beginning. */
  async holdTwo(l: Ledger): Promise<void> {
    const wants = ([["spy", SHARED.spy], ["btc", SHARED.btc]] as const).flatMap(([k, id]): Want[] => {
      const m = this.by.get(id), a = l.s.accounts[k];
      return m && !a.trades ? [{ id, mark: m.mark, units: { [k]: Math.floor((a.start / m.mark) * 10 ** m.step) / 10 ** m.step } }] : [];
    });
    if (wants.length) await this.orders(l, "only held", wants, "bought once and held, to compare");
  }

  /** Funding of every full hour in which something was held, as the venue charged it. It is asked for again until the venue has told that hour. */
  async funding(l: Ledger): Promise<void> {
    const upto = Math.floor(this.w.now() / HOUR) * 3_600, bad: string[] = [];
    for (const [market, h] of l.s.held) {
      try {
        let from = h.upto;
        if (!ACCOUNTS.some((k) => l.s.heldAt(market, k, from))) from = Math.floor(h.moves.find(([t, , u]) => u && t > from)?.[0] ?? Infinity);
        if (from >= upto) continue;
        const rows = await this.venue.fundings(market, from, Math.min(upto, from + 480 * 3_600)), last = rows.at(-1)?.[0];
        if (last === undefined) continue;
        const pays: Units = {}, silent = Math.floor(last / 3_600) - Math.floor(from / 3_600) - rows.length;
        for (const k of ACCOUNTS) { const sum = rows.reduce((s, [t, dollars]) => s + l.s.heldAt(market, k, t) * dollars, 0); if (sum) pays[k] = clean(sum); }
        l.add({ kind: "funding", market, name: h.name, from, upto: last, rows: rows.map((r) => [r[0], r[1]]), pays, ...(silent > 0 ? { silent } : {}) });
      } catch (e) { bad.push(`${h.name}: ${(e as Error).message}`); }
    }
    if (bad.length) throw new Error(bad.join("; ").slice(0, 400));
  }

  /** What everything is worth now, at the venue's own marks. A market without one counts with the last there was. */
  mark(l: Ledger): void {
    const px: Record<string, number> = {}, old: number[] = [], worth = {} as Record<AccountName, number>;
    for (const id of new Set(ACCOUNTS.flatMap((k) => Object.keys(l.s.accounts[k].units)))) {
      const m = this.by.get(Number(id));
      if (m?.live && m.mark > 0) px[id] = m.mark; else { old.push(Number(id)); px[id] = l.s.px[id]!; }
    }
    for (const k of ACCOUNTS) {
      worth[k] = clean(l.s.worthAt(k, px));
      if (Number.isNaN(worth[k])) throw new Error(`no price for a market that is held: ${old}`);
    }
    l.add({ kind: "mark", px, worth, ...(old.length ? { old } : {}) });
  }

  /** A market the venue has closed for two days, or taken away, is settled at the last price there was. */
  settle(l: Ledger, market: number): void {
    for (const account of ACCOUNTS) {
      const u = l.s.accounts[account].units[market], price = l.s.px[market];
      if (u && price) l.add({ kind: "settle", in: "closed", account, market, name: l.s.held.get(market)!.name, side: u > 0 ? "sell" : "buy", wanted: Math.abs(u), filled: Math.abs(u), got: [[price, Math.abs(u)]], mark: price, why: "the venue has closed this market for two days: settled at the last price" });
    }
  }
}
