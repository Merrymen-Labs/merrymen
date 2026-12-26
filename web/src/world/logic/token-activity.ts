/**
 * A COIN'S POOL ACTIVITY, TOLD APART BEFORE ANYTHING IS DRAWN.
 *
 * What the old activity card decided above its `return`, word for word: is the
 * read still out, does the index know this pool at all, and how old is the list
 * of trades. A missing time counts as old. The early returns are the phases,
 * in the order they were checked.
 */
import type { PoolEvidence } from "../../../../worker/src/venues/pool-evidence";
import type { DiscoveryRow } from "@/lib/read-discoveries";

export type TokenActivityRead = ReturnType<typeof tokenActivity>;

export function tokenActivity({ coin, evidence, loading }: { coin: DiscoveryRow | null; evidence: PoolEvidence | null; loading: boolean }) {
  if (loading) return { phase: "loading" as const };
  if (!coin) return { phase: "none" as const };
  const trades = evidence?.trades;
  const stale = !trades?.observedAt || Date.now() - trades.observedAt > 120000;
  return { phase: "ready" as const, coin, trades, stale };
}
