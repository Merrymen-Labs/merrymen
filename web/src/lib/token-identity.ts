/**
 * WHAT A COIN CALLS ITSELF: its ticker and its decimals, read from its own
 * contract. The two things an owner's list of own coins needs.
 *
 * One reader for whoever offers a coin to an owner: /api/proposals, where the
 * agent asks for coins, and /api/eligible, where the owner asks about one.
 *
 * Never the market index's label: that is "attacker-chosen and could
 * impersonate a real ticker" (read-discoveries). And a contract can lie about
 * its own name just as well, so whoever offers a coin also asks whether the
 * name is another one's (services/market-intel.ts `impersonates`).
 *
 * Server only: it reads the chain from here, beside everybody else's reads.
 */
import { robinhoodChain } from "@merrymen/core";
import { createPublicClient, erc20Abi } from "viem";
import { webChainRead } from "./chain-read";

export interface TokenIdentity {
  symbol: string;
  decimals: number;
}

/**
 * A token's own name for itself, read once and kept.
 *
 * `symbol()` and `decimals()` are immutable for every ERC-20 worth trading, so
 * this is a permanent fact about an address rather than a market reading. Keyed
 * house-wide because it is not per-tenant. An owner may ask about any address,
 * so there is an end to what is kept: the one kept longest goes first.
 */
const identity = new Map<string, TokenIdentity | null>();
export const MOST_KEPT = 2_000;

/** Is the answer here already, so that asking costs no read? */
export const identityIsKnown = (token: string): boolean => identity.has(token.toLowerCase());

/** Sanitised to what `isValidCustomToken` accepts — see tokens.ts:127. */
function sanitizeSymbol(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9._-]/g, "").slice(0, 16);
  return cleaned.length > 0 ? cleaned : "";
}

function keep(key: string, answer: TokenIdentity | null): TokenIdentity | null {
  if (identity.size >= MOST_KEPT) identity.delete(identity.keys().next().value!);
  identity.set(key, answer);
  return answer;
}

export async function identityOf(token: `0x${string}`): Promise<TokenIdentity | null> {
  const key = token.toLowerCase();
  if (identity.has(key)) return identity.get(key) ?? null;
  const client = createPublicClient({ chain: robinhoodChain, transport: webChainRead() });
  try {
    const [s, d] = await Promise.all([
      client.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }) as Promise<string>,
      client.readContract({ address: token, abi: erc20Abi, functionName: "decimals" }) as Promise<number>,
    ]);
    const symbol = typeof s === "string" ? sanitizeSymbol(s) : "";
    const decimals = Number(d);
    // NO FALLBACK SYMBOL. `discovery.ts` can afford to name an unreadable token
    // after its address because it is only reporting. This value is about to be
    // sealed into a permission allowlist, and a made-up one would be a claim
    // the chain never made. An unreadable ERC-20 is simply not proposable.
    if (!symbol || !Number.isInteger(decimals) || decimals < 0 || decimals > 36) return keep(key, null);
    return keep(key, { symbol, decimals });
  } catch {
    // NOT CACHED as a negative: an RPC that would not answer is not a token
    // that has no symbol, and caching the outage would hide the coin for the
    // life of the process.
    return null;
  }
}
