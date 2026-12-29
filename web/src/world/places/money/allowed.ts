/**
 * WHAT A PERMISSION LETS THROUGH, line by line, read out of the permission itself and never out of today's rules: an old
 * one carries what was signed then. What is out of the ordinary stands in the open; the rest lies behind one touch. Pure.
 */
import { TRADEABLE_V2, grantHasTransfer, grantHasV4, grantPonsAdapter, grantPonsClassVault, grantTrencher, grantV4Adapter, tokenCoverage, type CustomToken, type StoredGrant } from "@merrymen/core";
import type { MONEY } from "./words";

type Word = keyof typeof MONEY;
export type Allowed = { say: Word; holes?: Record<string, string | number> };
export type Named = { say: Word; address: string };
type Sealed = Partial<Pick<StoredGrant, "grantFeatures" | "grantTokens" | "v4AdapterAddress" | "grantedAt">> & Record<string, unknown>;

export function allowedBy(sealed: Sealed, { coins, v4 }: { /** The coins of Settings, for their names. */ coins: readonly CustomToken[]; /** The way into Uniswap v4 that Settings names. */ v4?: string }): { list: Allowed[]; open: Allowed[]; /** Contracts, for whoever wants to look them up. */ where: Named[] } {
  const g = sealed as unknown as StoredGrant, named = tokenCoverage(coins, g).covered.map((t) => t.symbol), many = g.grantTokens?.length ?? 0, adapter = grantV4Adapter(g), old = grantHasV4(g), pons = grantPonsAdapter(g), apart = grantPonsClassVault(g), launch = grantTrencher(g);
  const list: Allowed[] = [{ say: g.grantFeatures?.includes(TRADEABLE_V2) ? "pmStocks" : "pmStocksOld" }], open: Allowed[] = [], where: Named[] = [];
  // Names only where every coin has one: a list of three names for four coins would hide the fourth.
  if (many && named.length === many) list.push({ say: "pmOwn", holes: { names: named.join(", ") } }); else if (many) list.push(many === 1 ? { say: "pmOwnOne" } : { say: "pmOwnMany", holes: { n: many } });
  list.push({ say: pons ? "pmPons" : "pmPonsNo" });
  if (adapter) { list.push({ say: "pmV4" }); if (v4 && v4.toLowerCase() !== adapter) list.push({ say: "pmV4Other" }); } else if (!old) list.push({ say: v4 ? "pmV4Waits" : "pmV4No" });
  if (old) open.push({ say: "pmOldRouter" }); if (apart) open.push({ say: "pmUnnamed" }); if (launch) open.push({ say: "pmVault", holes: { each: "$5", day: "$25" } });
  if (grantHasTransfer(g)) open.push({ say: "pmSend" }); else list.push({ say: "pmSendNo" });
  for (const [say, address] of [["pmAtApart", apart], ["pmAtLaunch", launch?.vault], ["pmAtPons", pons], ["pmAtV4", adapter]] as const) if (address) where.push({ say, address });
  return { list, open, where };
}
