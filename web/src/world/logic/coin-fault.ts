/**
 * WHY A COIN CANNOT GO ON THE LIST, or null. A list is kept by name: of two things called alike the agent knows one. So a
 * name that is taken is refused, as an address is that is there already, and an owner's coin is never taken for a stock.
 */
import { isEnergyReserveToken, isValidCustomToken, STOCK_TOKENS } from "@merrymen/core";

export type CoinFault = "form" | "energy" | "twice" | "name";
export function coinFault(coin: { symbol: string; address: string; decimals: number }, beside: readonly { symbol: string; address: string }[]): CoinFault | null {
  if (!isValidCustomToken(coin)) return "form";
  if (isEnergyReserveToken(coin.address)) return "energy";
  if (beside.some((o) => o.address.toLowerCase() === coin.address.toLowerCase())) return "twice";
  return [...STOCK_TOKENS, ...beside].some((o) => o.symbol.toUpperCase() === coin.symbol.toUpperCase()) ? "name" : null;
}
