/**
 * MAY THIS ONE BE SOLD BY A WORD FROM HERE? Pure.
 *
 * A sale is an order: it says the coin's name and its address. The worker looks for it among the coins on the owner's
 * list, and the signed permission has to cover the coin. Where one of the two is missing, or the name could mean
 * something else, the word Sell would be a promise nobody keeps. Then the line says what is missing, and offers the way
 * out that needs neither: Take money out.
 */
import { STOCK_TOKENS, grantPonsAdapter, isEnergyReserveToken, officialCoinsFor, robinhoodChain, sellableAssets, type StoredGrant } from "@merrymen/core";
import { readOrder } from "@/lib/order-state";
import type { Holding } from "./holding";

/** What the browser is told about the permission. */
export type Signed = Pick<StoredGrant, "grantFeatures" | "grantTokens" | "ponsAdapterAddress"> | null | undefined;

export interface Reach {
  /** Practice book: nothing is signed for it, and a launch curve cannot be practised. */
  practice: boolean;
  /** The addresses on the owner's list. Null: the settings were not read, and then nobody is told that something is missing. */
  listed: ReadonlySet<string> | null;
  signed: Signed;
  /** The hunt has a pocket of its own that an order from here does not reach. */
  hunts: boolean;
}

export type NoSale = "worthless" | "unweighed" | "thinking" | "shared" | "oddName" | "hunted" | "unlisted" | "uncovered" | "curvePractice" | "curveUnsigned";

/** Null: it may. */
export function noSale(h: Holding, r: Reach): NoSale | null {
  if (h.kind === "thinking") return "thinking";
  if (h.worthUsd === null) return "unweighed";
  if (h.worthUsd < 0.01) return "worthless";
  if (h.shared) return "shared";
  if ("error" in readOrder({ side: "sell", symbol: h.symbol, usdgAmount: h.worthUsd })) return "oddName";
  // The list not read, and a coin of the hunt that no signature covers: it is the hunt's, and a new signature would not make it the owner's to sell.
  if (r.listed ? !h.token || !r.listed.has(h.token) : r.hunts && !r.practice && !covers(r.signed, h.token)) return r.hunts ? "hunted" : "unlisted";
  if (r.practice) return h.curve ? "curvePractice" : null;
  if (!covers(r.signed, h.token)) return "uncovered";
  return h.curve && !grantPonsAdapter(r.signed) ? "curveUnsigned" : null;
}

/** Does the signature reach this coin? What it can approve for a sale was sealed when it was signed. */
export const covers = (signed: Signed, token: string | null): boolean => !!token && sellableAssets(signed ?? null).has(token);

/** What the settings read gave: what the owner chose, over what holds for everybody. */
export type Settings = { values?: unknown; defaults?: unknown } | null;
const cell = (o: unknown, key: string): unknown => (o && typeof o === "object" ? (o as Record<string, unknown>)[key] : undefined);
export const setting = (s: Settings, key: string): unknown => cell(s?.values, key) ?? cell(s?.defaults, key);

/**
 * The addresses the worker watches for these settings: the stocks in the basket, the official coins unless they are
 * switched off, and the owner's own coins, one to a name. The same answer as `watchTokensFor` in
 * worker/src/strategies/registry.ts, which the test beside this holds it to.
 */
export function listedIn(s: Settings): ReadonlySet<string> | null {
  const basket = setting(s, "basketSymbols"), own = setting(s, "customTokens"); if (!s || !Array.isArray(basket)) return null;
  const out = new Set(STOCK_TOKENS.filter((t) => basket.includes(t.symbol)).map((t) => t.address.toLowerCase())), names = new Set(STOCK_TOKENS.map((t) => t.symbol.toUpperCase()));
  const add = (c: { symbol?: unknown; address?: unknown } | null) => {
    if (typeof c?.symbol !== "string" || typeof c.address !== "string") return; const name = c.symbol.toUpperCase(), at = c.address.toLowerCase();
    if (names.has(name) || out.has(at) || isEnergyReserveToken(at)) return; names.add(name); out.add(at);
  };
  if (setting(s, "officialCoinsEnabled") !== false) for (const c of officialCoinsFor(robinhoodChain.id)) add(c);
  if (Array.isArray(own)) for (const c of own) add(c);
  return out;
}

const STOCKS = new Set(STOCK_TOKENS.map((t) => t.address.toLowerCase()));
/** Where something is put on the list: a stock by its name, anything else by its address. */
export const listHref = (token: string | null): string => (token && STOCKS.has(token.toLowerCase()) ? "/settings#trading-basket" : "/settings#token");
/** What helps where the signed permission does not cover something: to put it on the list, or, where it stands there already, only a new permission. */
export const uncoveredHelp = (token: string | null, listed: ReadonlySet<string> | null): readonly ["signNew" | "addCoin", string] => (token && listed?.has(token.toLowerCase()) ? ["signNew", "/grant#resign"] : ["addCoin", listHref(token)]);
