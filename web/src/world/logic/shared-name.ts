/**
 * WHO ELSE HAS THIS NAME.
 *
 * Anybody can launch a coin and call it NVDA. An order says by its address which
 * coin is meant, but a person reads the name, so a name that two things have is
 * worth a word before anybody says yes. This says whether a name is somebody
 * else's too: one of our stocks, by ticker or by company, an official coin, a
 * coin the owner already has, or another coin in our lists. Everything is told
 * apart by its address. Pure.
 */
import { CASH, MERRYMEN_TOKEN, OFFICIAL_COINS, STOCK_TOKENS } from "@merrymen/core";
import { DERIVED_ID } from "@merrymen/thesis";

/** "official" is an official coin, our own token, or money itself. */
export type SharedWith = "stock" | "official" | "mine" | "coin";

/** One thing and one of its names. */
export interface KnownName {
  id: string;
  what: SharedWith;
  key: string;
}

/** An address in small letters, which is what tells two things apart; null for anything else. */
export const addressOf = (x: unknown): string | null => (typeof x === "string" && /^0x[0-9a-f]{40}$/i.test(x) ? x.toLowerCase() : null);

/** A name from outside, without letters that hide, turn the line round or break it. */
export function plainName(x: unknown): string | null {
  return typeof x === "string" ? x.normalize("NFC").replace(/[\p{C}\p{Z}\s]+/gu, " ").trim() || null : null;
}

/** Names a person would read as one have one key: "$Pepe", "PEPE" and "P E P E". */
export function nameKey(name: unknown): string | null {
  const plain = plainName(name);
  return plain && (plain.normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "").toUpperCase() || plain);
}

/** Every name of one thing. Nothing without an address is known at all. */
export function knownAs(address: unknown, what: SharedWith, names: readonly unknown[]): KnownName[] {
  const id = addressOf(address);
  return id ? names.flatMap((n) => { const key = nameKey(n); return key ? [{ id, what, key }] : []; }) : [];
}

/** Taken before any coin is launched. */
export const TAKEN: readonly KnownName[] = [
  ...STOCK_TOKENS.flatMap((t) => knownAs(t.address, "stock", [t.symbol, t.name])),
  ...Object.values(OFFICIAL_COINS).flat().flatMap((c) => knownAs(c.address, "official", [c.symbol, c.name])),
  ...knownAs(MERRYMEN_TOKEN.address, "official", [MERRYMEN_TOKEN.symbol]),
  ...knownAs(CASH.USDG, "official", ["USDG"]),
  ...knownAs(CASH.WETH, "official", ["WETH", "ETH"]),
];

/**
 * What a trade was about, as the page may say it. The books know a launched
 * coin as `T` and the end of its address, beside the name its maker chose. One
 * that took the name of a stock, an official coin or money is "a coin called
 * NVDA", never NVDA. Null: nobody told us its name.
 */
export function calledWhat(symbol: string | null, name: string | null): string | null {
  const plain = plainName(name), end = symbol && DERIVED_ID.test(symbol.toUpperCase()) ? symbol.slice(1).toLowerCase() : null;
  if (end === null) return plain ?? plainName(symbol);
  if (plain === null || DERIVED_ID.test(plain.toUpperCase())) return null;
  const key = nameKey(plain);
  return TAKEN.some((k) => k.key === key && !k.id.endsWith(end)) ? `a coin called ${plain}` : plain;
}

/**
 * The one word somebody may ask about it by, or null. The words go out as the
 * owner's own, and whoever launched a coin wrote its name: so it is one word of
 * letters and digits, and never a sentence.
 */
export function oneName(symbol: string | null, name: string | null): string | null {
  const called = symbol && !DERIVED_ID.test(symbol.toUpperCase()) ? plainName(symbol) : calledWhat(symbol, name);
  return called && /^[\p{L}\p{N}$._-]{1,20}$/u.test(called) ? called : null;
}

/** What to call one whose name we do not have. Whoever launched it gave it a name: it is we who lack it, so nothing is said about the coin. */
export const UNNAMED = "a coin we can't name";

/** What stands where the yes button would be. */
export const SHARED_NAME = "Another coin has this name. I will not risk the wrong one.";

const HEAVIEST_FIRST: readonly SharedWith[] = ["stock", "official", "mine", "coin"];

/**
 * Null when nobody we know of has the name. `id` is the thing that is meant, or
 * null when a person only typed a name, and then the name alone has to point at
 * one thing.
 *
 * A BUY is stopped by any other coin in our lists. A SALE only by a stock, an
 * official coin or another coin of theirs: nothing else of that name is there
 * to sell. We can only answer for the lists that were read.
 */
export function sharedWith(known: readonly KnownName[], id: string | null, names: readonly unknown[], side: "buy" | "sell" = "buy"): SharedWith | null {
  const keys = new Set(names.map(nameKey)), self = id?.toLowerCase() ?? null;
  const others = known.filter((k) => keys.has(k.key) && k.id !== self && (side === "buy" || k.what !== "coin"));
  if (self === null && new Set(others.map((k) => k.id)).size < 2) return null;
  return HEAVIEST_FIRST.find((what) => others.some((k) => k.what === what)) ?? null;
}
