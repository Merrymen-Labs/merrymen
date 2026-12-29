/**
 * ONE COIN, ON EITHER CHAIN, as the coin finder writes it and as the app and
 * every agent read it. A coin is its chain AND its address, never its name:
 * names are whatever somebody typed.
 *
 * A number that is not known is null, never 0. Pure and browser-safe.
 */
import type { ChainRef } from "./ids";

export type CoinClass = "meme" | "stock" | "dollar" | "wrapped";

export interface Coin {
  id: number;
  chain: ChainRef;
  address: string;
  /** As its contract says, cleaned (coinText). Anybody can name a coin anything. */
  symbol: string | null;
  name: string | null;
  decimals: number | null;
  /** Whole coins there are. */
  supply: number | null;
  picture: string | null;
  creator: string | null;
  launchpad: string | null;
  class: CoinClass;
  /** Seconds since 1970, as all times here. */
  firstSeen: number;
}

export interface CoinPool {
  id: number;
  chain: ChainRef;
  /** A Uniswap v4 pool has no address of its own: its 32-byte id stands here. */
  address: string;
  coinId: number;
  venue: string;
  /** What the pool keeps of a trade: 0.003 is 0.3 %. */
  fee: number | null;
  hook: string | null;
  /** What the coin is paid with. */
  quote: string;
  madeAt: number | null;
  price: number | null;
  priceAt: number | null;
  /** Dollars and ether in it, counted twice. Never the coin's own side at its own price. */
  sizeUsd: number | null;
  sizeAt: number | null;
}

export interface CoinCandle {
  /** Where the minute or the hour begins. */
  at: number;
  /** From the coin's main pool alone, null when nobody traded there. */
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  /** From all pools. */
  usd: number;
  buys: number;
  sells: number;
  /** People, not purchases. Null while somebody among them is not known yet. */
  buyers: number | null;
}

/** `unknown` is a third answer, never a yes and never shown as fine. */
export type CoinAnswer = "yes" | "no" | "unknown";
/**
 * sell: it can be sold again. mint: somebody can make more of it. stop: somebody
 * can stop people from moving it. lock: nobody can take the pool's money out.
 * (So yes is good for sell and lock, and bad for mint and stop.)
 */
export type CoinFactName = "sell" | "mint" | "stop" | "lock";
export const COIN_FACTS: readonly CoinFactName[] = ["sell", "mint", "stop", "lock"];

export interface CoinFact {
  coinId: number;
  fact: CoinFactName;
  answer: CoinAnswer;
  /** What was seen, in a few words or a number: "burnt", "0.98". */
  value: string | null;
  source: string;
  block: number | null;
  checkedAt: number;
}

/** What a coin is right now. */
export interface CoinNow {
  coinId: number;
  chain: ChainRef;
  address: string;
  symbol: string | null;
  name: string | null;
  picture: string | null;
  class: CoinClass;
  launchpad: string | null;
  creator: string | null;
  /** Dollars for one, from its deepest honest pool, and when that was last true. */
  price: number | null;
  priceAt: number | null;
  /** 0.05 is up 5 %. */
  change5m: number | null;
  change1h: number | null;
  change24h: number | null;
  usd5m: number | null;
  usd1h: number | null;
  usd24h: number | null;
  buys1h: number | null;
  sells1h: number | null;
  buyers1h: number | null;
  sellers1h: number | null;
  buys24h: number | null;
  sells24h: number | null;
  buyers24h: number | null;
  sizeUsd: number | null;
  /** The price times all coins there are. */
  valueUsd: number | null;
  /** When its first pool was made. */
  madeAt: number | null;
  holders: number | null;
  /** Share of all coins the ten largest holders have. */
  topTen: number | null;
  facts: Record<CoinFactName, CoinAnswer>;
  /** The oldest of the four answers. */
  factsAt: number | null;
  /** What another source says it costs. */
  secondPrice: number | null;
  secondAt: number | null;
  /** Do the two agree? See pricesAgree. */
  agree: CoinAnswer;
}

/**
 * The pool an agent can really buy and sell a coin through, with the money in it
 * (null: not measured lately) and when it was made (null: not known, mostly
 * because it was there before anybody watched). A coin may have deeper pools
 * that no agent can use.
 * Null in its place: the chain was asked and there is none. Left out: not known.
 */
export interface CoinWay { pool: string; fee: number; quote: string; sizeUsd: number | null; madeAt: number | null }

/** What agents and the Market read: the coins, and until when each chain was read. */
export interface CoinSnapshot {
  /** When this was taken from the store. */
  at: number;
  /** For each chain, the newest moment the finder had read. Older than COIN_BUY_AGE_S: buy nothing on it. */
  readTo: Partial<Record<ChainRef, number>>;
  coins: CoinNow[];
}

/** No purchase on a list older than this. A sale never waits for the finder. */
export const COIN_BUY_AGE_S = 60;
/** Two sources further apart than this do not agree. */
export const COIN_AGREE = 0.03;
/** A second price older than this says nothing any more. */
export const COIN_SECOND_AGE_S = 180;

/** Do the two prices say the same? Not known when one is missing, or too old beside the other. */
export function pricesAgree(price: number | null, at: number | null, second: number | null, secondAt: number | null): CoinAnswer {
  if (price === null || at === null || second === null || secondAt === null || !(price > 0) || !(second > 0)) return "unknown";
  if (Math.abs(at - secondAt) > COIN_SECOND_AGE_S) return "unknown";
  return Math.abs(price - second) / Math.min(price, second) <= COIN_AGREE ? "yes" : "no";
}

/** A name somebody typed, without what can hide in one: control letters, letters that turn the writing round, empty ones. */
export function coinText(raw: unknown, longest: number): string | null {
  if (typeof raw !== "string") return null;
  const kept = [...raw.normalize("NFC").replace(/[\p{C}\u2028\u2029]/gu, "").replace(/\s+/g, " ").trim()].slice(0, longest).join("").trim();
  return kept || null;
}
