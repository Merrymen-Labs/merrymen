/**
 * THE COINS OF BOTH CHAINS IN ONE LIST, as the coin finder sees them (worker/src/finder): what of a coin goes to a browser,
 * the row it becomes, and the order in which two chains take turns. Pure, and used by the server and the page.
 *
 * A coin is its chain and its address, never its name. Everything is in dollars. What is not known stays null here and is
 * said to be missing where it is shown; `unknown` is never a yes.
 */
import { base58Decode, CHAINS, type ChainRef, type CoinAnswer, type CoinFactName, type CoinNow } from "@merrymen/core";
import type { Bar } from "@/terminal/bars";
import type { CoinRow, Figures, Order, Span } from "./market-rows";
import { sortRows } from "./market-rows";
import { addressOf, nameKey, plainName, sharedWith, TAKEN, type KnownName } from "./shared-name";

export type CoinChain = "robinhood" | "solana";
export const chainOfRef = (ref: string): CoinChain | null => (ref === CHAINS.robinhood ? "robinhood" : ref === CHAINS.solana ? "solana" : null);
export const refOfChain = (chain: CoinChain): ChainRef => CHAINS[chain];

/** An address on Solana, with its capitals: two that differ in one of them are two coins. */
export const solanaAddress = (x: unknown): string | null => (typeof x === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x) && base58Decode(x)?.length === 32 ? x : null);
/** The one way to write a coin's address, on either chain. Null: it is none. */
export const coinAddress = (x: unknown): string | null => addressOf(x) ?? solanaAddress(x);

const KEPT = ["address", "symbol", "name", "picture", "price", "priceAt", "change5m", "change1h", "change24h", "usd5m", "usd1h", "usd24h", "buyers1h", "sellers1h", "buyers24h", "sizeUsd", "valueUsd", "madeAt", "holders", "topTen", "facts", "agree"] as const;
/** What everybody may see of a coin, as it is sent. */
export type SeenCoin = Pick<CoinNow, (typeof KEPT)[number]> & { chain: CoinChain };
export interface SeenMarket { at: number; /** How far each chain was read, in seconds. */ readTo: Partial<Record<CoinChain, number>>; coins: SeenCoin[]; /** Is one of them like the new coins that we counted (counted.ts)? Left out: not known. */ counted?: boolean }

/** Six digits say all there is to say about a price; the other ten are only bytes. */
const lean = (v: unknown): unknown => (typeof v === "number" && !Number.isInteger(v) ? Number(v.toPrecision(6)) : v);
export function seenOf(c: CoinNow): SeenCoin | null {
  const chain = chainOfRef(c.chain); if (!chain) return null;
  return { ...(Object.fromEntries(KEPT.map((k) => [k, lean(c[k])])) as Omit<SeenCoin, "chain">), chain };
}

/** What stands in Trending: enough money behind it, enough traded within the hour (one small trade is no trend), and nobody has seen that it cannot be sold. */
export const TRENDING_FROM_USD = 25_000, TRENDING_TRADED_USD = 1_000;
const DAY_S = 86_400;
export const isTrending = (c: Pick<CoinNow, "sizeUsd" | "usd1h" | "facts">): boolean => (c.sizeUsd ?? 0) >= TRENDING_FROM_USD && (c.usd1h ?? 0) >= TRENDING_TRADED_USD && c.facts.sell !== "no";
/** What stands in New: made within a day. A coin whose age nobody knows is not called new. */
export const isNew = (c: Pick<CoinNow, "madeAt">, nowS: number): boolean => c.madeAt !== null && nowS - c.madeAt < DAY_S;

/** The part of the finder's list that one screen can show: from each chain its busiest and its newest, so that a loud chain never pushes the other one out. */
export function shownOf(coins: readonly CoinNow[], nowS: number, busiest = 60, newest = 40): SeenCoin[] {
  const memes = coins.filter((c) => c.class === "meme" && c.price !== null), out = new Set<CoinNow>();
  for (const chain of ["robinhood", "solana"] as const) {
    const own = memes.filter((c) => c.chain === refOfChain(chain)), hot = own.filter(isTrending);
    for (const c of [...hot].sort((a, b) => (b.buyers1h ?? -1) - (a.buyers1h ?? -1)).slice(0, busiest / 2)) out.add(c);
    for (const c of [...hot].sort((a, b) => b.usd1h! - a.usd1h!)) { if (own.filter((x) => out.has(x)).length >= busiest) break; out.add(c); }
    for (const c of own.filter((x) => isNew(x, nowS)).sort((a, b) => b.madeAt! - a.madeAt!).slice(0, newest)) out.add(c);
  }
  return [...out].flatMap((c) => seenOf(c) ?? []);
}

// ── rows ───────────────────────────────────────────────────────────────────

/** A row of the Market that knows its chain, from when its price is, and what is not certain about it. */
export interface FoundRow extends CoinRow { chain: CoinChain; picture: string | null; priceAtMs: number | null; facts: Record<CoinFactName, CoinAnswer>; /** Do two sources say one price? Not known: only one said any lately. */ agree: CoinAnswer; isNew: boolean; trending: boolean }

const pc = (x: number | null) => (x === null ? null : x * 100), ms = (s: number | null) => (s === null ? null : s * 1000);
const letters = (name: string | null) => { const l = name === null ? [] : [...name]; return l.length > 14 ? `${l.slice(0, 14).join("").trimEnd()}…` : name; };
export function rowOfSeen(c: SeenCoin, nowS: number): FoundRow {
  const figures = (change: number | null, traded: number | null, buyers: number | null, sellers: number | null = null): Figures => ({ change: pc(change), traded, buyers, sellers });
  const symbol = plainName(c.symbol), name = plainName(c.name) ?? symbol, spans: Record<Span, Figures> = { m5: figures(c.change5m, c.usd5m, null), h1: figures(c.change1h, c.usd1h, c.buyers1h, c.sellers1h), h6: figures(null, null, null), h24: figures(c.change24h, c.usd24h, c.buyers24h) };
  return { kind: "coin", id: c.address, chain: c.chain, label: letters(symbol ?? name), name, picture: c.picture ? `/api/coin-image?uri=${encodeURIComponent(c.picture)}` : null, priceUsd: c.price, priceAtMs: ms(c.priceAt), fdvUsd: c.valueUsd, poolUsd: c.sizeUsd, onCurve: false, bornAtMs: ms(c.madeAt), spans, sharedName: null, graduated: false, venue: null, opinion: null, facts: c.facts, agree: c.agree, isNew: isNew(c, nowS), trending: isTrending(c) };
}
/** All of them, each knowing whether another thing has its name: a stock, an official coin, something the owner holds, or another coin here, on either chain. */
export function rowsOfSeen(m: SeenMarket, mine: readonly { token: string | null | undefined; names: readonly unknown[] }[] = []): FoundRow[] {
  const rows = m.coins.map((c) => rowOfSeen(c, m.at)), key = (id: string, what: KnownName["what"], names: readonly unknown[]): KnownName[] => names.flatMap((n) => { const k = nameKey(n); return k ? [{ id: id.toLowerCase(), what, key: k }] : []; });
  const known = [...TAKEN, ...mine.flatMap((x) => (x.token ? key(x.token, "mine", x.names) : [])), ...rows.flatMap((r, i) => key(r.id, "coin", [m.coins[i]!.symbol, m.coins[i]!.name]))], by = new Map<string, KnownName[]>();
  for (const k of known) { const all = by.get(k.key); if (all) all.push(k); else by.set(k.key, [k]); }
  return rows.map((r, i) => {
    const names = [m.coins[i]!.symbol, m.coins[i]!.name], twin = sharedWith([...new Set(names.map(nameKey))].flatMap((k) => (k ? by.get(k) ?? [] : [])), r.id, names);
    // Our official coins live on Robinhood Chain. One of that name on Solana may well be the older one, so it is not called a look-alike.
    return { ...r, sharedName: twin === "official" && r.chain === "solana" ? "coin" : twin };
  });
}

/**
 * THE ORDER OF ONE LIST OF TWO CHAINS. By the figure somebody picked; but a coin on a chain with a hundred times the
 * traffic is not a hundred times more worth a look, so neither chain comes more than twice in a row while the other still
 * has one. The newest come by their age alone: that means the same on both.
 */
export function inTurn<R extends FoundRow>(rows: readonly R[], order: Order, span: Span): R[] {
  const sorted = sortRows(rows, order, span); if (order === "newest") return sorted;
  const out: R[] = [], left = [...sorted]; let run = 0;
  while (left.length) {
    const last = out.at(-1)?.chain, at = run >= 2 ? left.findIndex((r) => r.chain !== last) : 0, next = left.splice(Math.max(0, at), 1)[0]!;
    run = next.chain === last ? run + 1 : 1; out.push(next);
  }
  return out;
}

const FOUR_HOURS = 4 * 3_600, FIVE_DAYS = 5 * DAY_S;
/** A piece of a coin's way, as the finder keeps it: four hours a minute each, five days an hour each. */
export interface SeenWay { at: number; /** From when on the finder knows this coin's price. */ since: number | null; /** Up to here every trade was read: a minute that is missing is one in which the price stood. Null: prices are asked for, and what is missing is not known. */ allTo: number | null; coin: Pick<SeenCoin, "madeAt"> | null; m1: readonly SeenBar[]; h1: readonly SeenBar[] }
export interface SeenBar { at: number; open: number; high: number; low: number; close: number }
/** The prices of one window, `long` seconds back or from the coin's first day on. Null: the finder does not know all of it, and a piece of a day is not to be shown as a day. */
export function barsOfSeen(one: SeenWay, long: number): Bar[] | null {
  const begun = Math.max(one.at - long, one.coin?.madeAt ?? -Infinity), span = one.at - begun;
  if (one.since === null || span > FIVE_DAYS || one.since > begun + span / 10) return null;
  const [list, step] = span > FOUR_HOURS ? [one.h1, 3_600] : [one.m1, 60], inside = list.filter((c) => c.at >= begun - 60), bars = inside.map(({ at, open, high, low, close }) => ({ time: at, open, high, low, close }));
  if (one.allTo === null) return bars;
  const out: Bar[] = []; let last = list[list.length - inside.length - 1]?.close ?? null, next = Math.ceil((begun - 60) / step) * step;
  const stood = (to: number) => { if (last !== null) for (; next < to; next += step) out.push({ time: next, open: last, high: last, low: last, close: last }); };
  for (const b of bars) { stood(b.time); out.push(b); last = b.close; next = b.time + step; }
  stood(one.allTo + 1); return out;
}
/** Of these windows, shortest first: those it is known for the whole of, up to the first that holds all its life. Three more that show the same say nothing. */
export function waysOfSeen<W extends string>(one: SeenWay, windows: Readonly<Record<W, number>>): Map<W, Bar[]> {
  const out = new Map<W, Bar[]>(), born = one.coin?.madeAt ?? -Infinity;
  for (const w of Object.keys(windows) as W[]) { const bars = barsOfSeen(one, windows[w]); if (bars) out.set(w, bars); if (one.at - windows[w] <= born) break; }
  return out;
}

/** A chain that nobody has read for this long is not "now" any more. */
export const CHAIN_OLD_S = 60;
