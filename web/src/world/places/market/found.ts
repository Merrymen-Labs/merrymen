/** WHAT WAS MEANT by what somebody wrote: of our coins, our stocks and the agents, which fit, which kind stands first, and what Enter opens. Pure. */
import type { RankingRow, RetiredRow } from "../../logic/board-rows";
import type { AnyRow } from "../../logic/market-rows";
import { agentHref, coinHref } from "../../logic/place";
import { ends } from "./figures";
import { addressesIn, near, seek, type Hit, type Thing } from "./seek";

/** A coin with its row, or one of which we only know that it is there. */
export type Coin = { row: AnyRow } | { row: null; id: string; name: string | null; held: boolean };
export type Agent = { live: RankingRow; gone: null } | { live: null; gone: RetiredRow };
export type Group = "coins" | "stocks" | "agents";
export type First = { id: string; href: string; name: string; kind: Group | null };
export interface Found { coins: Hit<Coin>[]; stocks: Hit<AnyRow>[]; agents: Hit<Agent>[]; order: Group[]; /** Whole addresses that are in none of our lists. */ whole: string[]; many: number }

export const idOf = (c: Coin) => (c.row ? c.row.id : c.id);
export const nameOf = (c: Coin) => (c.row ? c.row.label : c.name);
export const slugOf = (a: Agent) => a.live?.a.slug ?? a.gone!.slug!;
export const calledOf = (a: Agent) => a.live?.a.name ?? a.gone!.name;

export function sift(all: { coins: readonly Thing<Coin>[]; stocks: readonly Thing<AnyRow>[]; agents: readonly Thing<Agent>[] }, q: string, solana = false): Found {
  const coins = seek(all.coins, q), stocks = seek(all.stocks, q), agents = seek(all.agents, q), known = new Set([...coins.map((h) => idOf(h.it)), ...stocks.map((h) => h.it.id)]);
  // The real stock stands before a coin that only took its name; anything else goes by how well it fits.
  const best = (hits: readonly Hit<unknown>[]) => hits[0]?.fit ?? 9, by: [Group, number][] = [["stocks", best(stocks) - (best(stocks) === 0 ? 0.5 : 0)], ["coins", best(coins)], ["agents", best(agents) + 0.1]];
  return { coins, stocks, agents, order: by.filter(([, f]) => f < 9).sort((x, y) => x[1] - y[1]).map(([id]) => id), whole: addressesIn(q, solana).filter((a) => !known.has(a)), many: coins.length + stocks.length + agents.length };
}
/** Spelled almost like it, when nothing fits. */
export const almost = (all: Parameters<typeof sift>[0], q: string) => ({ coins: near(all.coins, q), stocks: near(all.stocks, q), agents: near(all.agents, q) });

/** What stands first, and so what Enter opens. A whole address that somebody wrote comes before anything that is only called like it. */
export function firstOf(f: Found): First | null {
  if (f.whole[0]) return { id: f.whole[0], href: coinHref(f.whole[0]), name: ends(f.whole[0]), kind: null };
  switch (f.order[0]) {
    case "stocks": { const r = f.stocks[0]!.it; return { id: r.id, href: coinHref(r.id), name: r.name ?? r.label ?? ends(r.id), kind: "stocks" }; }
    case "coins": { const c = f.coins[0]!.it, id = idOf(c); return { id, href: coinHref(id), name: nameOf(c) ?? ends(id), kind: "coins" }; }
    case "agents": { const a = f.agents[0]!.it, slug = slugOf(a); return { id: slug, href: agentHref(slug), name: calledOf(a), kind: "agents" }; }
    default: return null;
  }
}
