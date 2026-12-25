/**
 * WHICH THING AN ADDRESS MEANS, AND WHETHER ITS AGENT MAY BE ASKED TO BUY IT. Pure.
 *
 * A coin is found by its address and by nothing else, because its maker chose its name. Only a stock we list may be
 * opened by its ticker as well: that one is ours to say.
 */
import { CASH, STOCK_TOKENS, assetModeAllows, isEnergyReserveToken } from "@merrymen/core";
import { readOrder } from "@/lib/order-state";
import type { DiscoveryRow } from "@/lib/read-discoveries";
import { seedSources, type LiveToken } from "@/terminal/live";
import { mayAsk, readMarket, type AnyRow, type CoinRow, type Market } from "../../logic/market-rows";
import { addressOf, plainName, sharedWith, type SharedWith } from "../../logic/shared-name";
import { msOf } from "../../logic/when";
import { listedIn, setting, type Settings } from "../home/hills/may-sell";

/** Null: that is no address, and no stock of ours. `listed` is false for an address none of our lists has. */
export function coinAt(id: string, tokens: readonly LiveToken[]): { id: string; token: LiveToken; listed: boolean } | null {
  const text = id.trim(), at = addressOf(text) ?? STOCK_TOKENS.find((s) => s.symbol === text.toUpperCase())?.address.toLowerCase() ?? null; if (!at) return null;
  const token = tokens.find((t) => t.id.toLowerCase() === at);
  return { id: at, listed: !!token, token: token ?? { id: at, symbol: "", name: "", logo: "", priceUsd: null, change24hPct: null, fdvUsd: null, holders: null, agents: null, buys: null, kind: "memecoin", marks: [], cast: [] } };
}

/** What the server found out about a coin that is in none of our lists, as one of our rows. */
export function rowOfOne(coin: DiscoveryRow | null, nowMs: number): AnyRow | null { return coin ? rowsOf([coin], nowMs)[0] ?? null : null; }
/** The same for many: whoever hands us coins in the shape of the index gets our own rows, in the order they came. */
export function rowsOf(coins: readonly DiscoveryRow[], nowMs: number): CoinRow[] {
  const body = { rows: coins, fresh: [], scanned: coins.length, fetchedAt: Math.floor(nowMs / 1000), indexUnreachable: false }, empty = seedSources();
  return readMarket({ sources: { ...empty, discoveries: { ...empty.discoveries, body: body as unknown as typeof empty.discoveries.body, read: "ok" } }, nowMs }).trending.rows;
}

/** Can we say today what is in our lists of coins? Not while the index refuses, nobody looked, or all we have is an older answer. */
export function listsRead(market: Market): boolean { return [market.trending, market.fresh].every((l) => l.state.kind === "ready" || l.state.kind === "empty" || l.state.kind === "quiet"); }

/** When a price in our lists was read: the answer its row came from, which is an older one while the index refuses. `old`: that is too long ago to buy by. */
export function readAt(market: Market, row: AnyRow, body: unknown): { atMs: number | null; old: boolean } {
  if (row.kind === "stock") return { atMs: row.priceAtMs, old: false };
  const s = (row.kind === "coin" ? market.trending : market.fresh).state; return s.kind === "old" ? { atMs: s.atMs, old: true } : { atMs: msOf((body as { fetchedAt?: unknown } | null)?.fetchedAt), old: false };
}

type Own = { symbol: string; address: string; decimals: number };
/** The owner's own list of coins. Null: not read. */
export function ownCoins(settings: { values?: unknown } | null | undefined): Own[] | null {
  const values = settings?.values as { customTokens?: unknown } | null | undefined; if (!values) return null; const list = values.customTokens;
  return Array.isArray(list) ? (list as Partial<Own>[]).filter((t): t is Own => typeof t?.symbol === "string" && !!addressOf(t.address)) : [];
}

/** An order says a name, so there has to be one that an order can say. The same test the server makes. */
const sayable = (name: string | null | undefined): string | null => { const n = plainName(name)?.toUpperCase() ?? null; return n && !("error" in readOrder({ side: "buy", symbol: n, usdgAmount: 5 })) ? n : null; };
/**
 * The name the worker knows a coin by. The books know best, then the owner's own list, then our list of stocks. The
 * index only has a label its maker wrote: one single word of it may be a ticker, the first of several is not.
 */
export function tickerOf({ id, row, held, own }: { id: string; row: AnyRow | null | undefined; held?: { symbol: string } | null; own?: readonly Own[] | null }): string | null {
  const stock = STOCK_TOKENS.find((t) => t.address.toLowerCase() === id); if (stock) return stock.symbol;
  const mine = held?.symbol ?? own?.find((t) => t.address.toLowerCase() === id)?.symbol; if (mine) return sayable(mine);
  return !row || row.kind === "stock" ? null : sayable(row.kind === "launch" ? row.symbol : row.name);
}

/** What stands in the way of asking, seen from here. The server and the worker look again. */
export type NoAsk = "energy" | "dollars" | "shared" | "unlisted" | "unread" | "old" | "price" | "ticker" | "watch";
export function askFor({ market, row, id, ticker, names }: { market: Market; row: AnyRow | null | undefined; id: string; ticker: string | null; names: readonly unknown[] }): { symbol: string; why: null; shared: null } | { symbol: null; why: NoAsk; shared: SharedWith | null } {
  const no = (why: NoAsk, shared: SharedWith | null = null) => ({ symbol: null, why, shared });
  if (isEnergyReserveToken(id)) return no("energy"); if ([CASH.USDG, CASH.WETH].some((a) => a.toLowerCase() === id)) return no("dollars");
  const shared = row?.sharedName ?? sharedWith(market.names, id, [ticker, ...names].filter((n) => n)); if (shared) return no("shared", shared);
  const nowhere = (): NoAsk => (listsRead(market) ? "unlisted" : "unread"); if (!row) return no(nowhere());
  const list = row.kind === "stock" ? market.stocks : row.kind === "coin" ? market.trending : market.fresh;
  if (!list.rows.some((r) => r.id === id)) return no(row.kind === "stock" ? "unlisted" : nowhere()); if (row.priceUsd === null) return no(list.state.kind === "refused" || list.state.kind === "unread" ? "unread" : "price"); if (list.state.kind !== "ready") return no("old");
  if (!mayAsk(market, row)) return no("watch"); if (!ticker) return no("ticker"); return { symbol: ticker, why: null, shared: null };
}

/** What its owner's settings say to buying this one on a word: it is on the lists the worker watches, it is on none of them, or they said stocks only or coins only. Not read is a fourth answer. */
export type Lets = "yes" | "unlisted" | "told" | "unread";
export function letsOf(settings: Settings): (id: string) => Lets {
  const listed = listedIn(settings), mode = setting(settings, "assetMode");
  return (id) => (listed === null ? "unread" : (mode === "stocks" || mode === "crypto") && !assetModeAllows(mode, id) ? "told" : listed.has(id) ? "yes" : "unlisted");
}

/**
 * What can be asked for right from its line: a stock its agent may buy, and a coin that the books or the owner's own list
 * know by a name. The index alone knows a coin only by what its maker calls it, so any other coin is asked for on its own
 * page, and so is whatever its owner has to allow first: there stands how. The same test as there, and the server and the
 * worker look again.
 */
export function asksIn({ market, held, own, lets }: { market: Market; lets(id: string): Lets; held: readonly { token: string | null; symbol: string; name: string | null }[] | null; own: readonly Own[] | null }): Map<string, { symbol: string; name: string }> {
  const out = new Map<string, { symbol: string; name: string }>();
  for (const row of [...market.stocks.rows, ...market.trending.rows, ...market.fresh.rows]) {
    const h = held?.find((x) => x.token === row.id) ?? null; if (row.kind !== "stock" && !h && !own?.some((t) => t.address.toLowerCase() === row.id)) continue; const may = lets(row.id); if (may === "unlisted" || may === "told") continue;
    const ticker = tickerOf({ id: row.id, row, held: h, own }), { symbol } = askFor({ market, row, id: row.id, ticker, names: [row.label, row.name, h?.symbol, h?.name] }); if (symbol) out.set(row.id, { symbol, name: row.kind === "stock" ? row.symbol : row.label ?? symbol });
  }
  return out;
}

/** Amounts worth offering: round ones, none over the most that one order may be. 0 is "no limit"; not read is no offer at all, and then it is typed. */
const ROUND = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000];
export function sizesUpTo(most: number | null, usual: number | null): { sizes: number[]; start: number | null } {
  if (most === null || !Number.isFinite(most) || most < 0) return { sizes: [], start: null };
  const cents = (n: number) => Math.floor(n * 100 + 1e-6) / 100, top = most > 0 ? cents(most) : Infinity, start = cents(Math.min(usual !== null && usual > 0 ? usual : 5, top)); if (!(start >= 0.01)) return { sizes: [], start: null };
  const all = ROUND.filter((n) => n <= top); if (top !== Infinity && !all.includes(top)) all.push(top); if (!all.includes(start)) all.push(start); all.sort((a, b) => a - b);
  // Four around where it starts: a smaller one, itself, and up.
  const i = all.indexOf(start), from = Math.max(0, Math.min(i - 1, all.length - 4)); return { sizes: all.slice(from, from + 4), start };
}
