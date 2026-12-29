/**
 * THE LIST THEY PICK, looked at each time it comes back out of this browser. What is signed is exactly what is shown, and
 * it is kept by name: so a name that no longer means what it meant is taken off and asked about, never quietly.
 */
import { STOCK_TOKENS } from "@merrymen/core";
import { coinFault } from "../../logic/coin-fault";
import type { Kept, OwnCoin } from "./kept";

export const STOCKS = STOCK_TOKENS.filter((t) => t.kind !== "memecoin");

export function looked(k: Kept): Kept {
  if (!k.list) return k;
  const coins: OwnCoin[] = [], off = new Set<string>(); for (const c of k.coins) if (coinFault(c, coins)) off.add(c.symbol); else coins.push(c);
  const list = k.list.filter((s) => !off.has(s) && (STOCKS.some((t) => t.symbol === s) || coins.some((c) => c.symbol === s)));
  return { ...k, list, coins: coins.filter((c) => list.includes(c.symbol)), lost: [...new Set([...k.lost, ...k.list.filter((s) => !list.includes(s))])] };
}

/** What is on the hand's list, as it is kept: every name with a ring round it, and the coins among them. */
export const onList = (basket: readonly string[], added: readonly OwnCoin[]): { list: string[]; coins: OwnCoin[] } =>
  ({ list: [...basket], coins: added.filter((t) => basket.includes(t.symbol)).map(({ symbol, address, decimals }) => ({ symbol, address, decimals })) });
/** The hand holds this list and no other. */
export const sameList = (k: Pick<Kept, "list" | "coins">, basket: readonly string[], added: readonly OwnCoin[]): boolean => { const hand = onList(basket, added); return JSON.stringify([k.list, k.coins]) === JSON.stringify([hand.list, hand.coins]); };
/** The things on it, by the names people know. */
export const namesOf = (k: Pick<Kept, "list" | "coins">): string[] | null => k.list && [...STOCKS.filter((t) => k.list!.includes(t.symbol)).map((t) => t.name), ...k.coins.map((t) => t.symbol)];
