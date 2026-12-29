/**
 * WHAT SIGNING WOULD CHANGE, said before the bow and never found out afterwards: every number that is not the signed one,
 * another network, coins the old one did not cover, and the leave to buy brand-new ones. Pure. changes.test.ts holds it to
 * the hook's own list: it may say more than that, never less.
 */
import type { GrantCaps } from "@/lib/session";

export type Change =
  | { what: "each" | "day" | "trades" | "days" | "loss"; from: number; to: number }
  | { what: "net"; from: number; to: number }
  | { what: "coins"; names: string[] }
  | { what: "fresh"; to: boolean };
const NUMBERS = [["each", "perTradeUsdg"], ["day", "dailyUsdg"], ["trades", "maxOpsPerDay"], ["days", "expiryDays"], ["loss", "maxDrawdownPct"]] as const;

export function changesOf({ caps, was, chainId, wasChain, coins, fresh, wasFresh }: { caps: GrantCaps; was: GrantCaps; chainId: number; wasChain: number; coins: readonly string[]; fresh: boolean; wasFresh: boolean }): Change[] {
  return [
    ...(chainId === wasChain ? [] : [{ what: "net" as const, from: wasChain, to: chainId }]),
    ...NUMBERS.filter(([, k]) => caps[k] !== was[k]).map(([what, k]) => ({ what, from: was[k], to: caps[k] })),
    ...(fresh === wasFresh ? [] : [{ what: "fresh" as const, to: fresh }]),
    ...(coins.length ? [{ what: "coins" as const, names: [...coins] }] : []),
  ];
}
