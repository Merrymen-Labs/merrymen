"use client";
/** THE MARKET, READ ONCE FOR ALL ITS PAGES: the five lists, made of what the shell already holds, and the things on them that are theirs. */
import { useMemo } from "react";
import { useNow } from "@/terminal/clock";
import { useWatchlist } from "@/terminal/watchlist";
import { useOwner } from "../../frame/frame";
import { readMarket, type AnyRow, type Market } from "../../logic/market-rows";
import { useKeptIndex } from "../../logic/useKeptIndex";

export type ListId = "trending" | "fresh" | "stocks" | "bought" | "starred";
/** The parts of the front, by what stands behind the # of the address. */
export const LISTS: Record<ListId, string> = { trending: "/markets", fresh: "/markets#new", stocks: "/markets#stocks", bought: "/markets#agents", starred: "/markets#starred" };
export const listOf = (open: string): ListId => (open === "new" ? "fresh" : open === "stocks" ? "stocks" : open === "agents" ? "bought" : open === "starred" ? "starred" : "trending");

export type Holding = NonNullable<NonNullable<ReturnType<typeof useOwner>["mine"]>["positions"]>[number];
const NONE: Holding[] = [];

export function useMarket(): { market: Market; nowMs: number; stars: string[]; holdings: Holding[]; holds(id: string): Holding | undefined; rowOf(id: string): AnyRow | undefined } {
  const { sources, mine, account } = useOwner(), nowMs = useNow(60_000), kept = useKeptIndex(sources.discoveries.body), stars = useWatchlist().ids;
  const holdings = mine?.positions ?? NONE, grant = account?.status.grant, starred = stars.join(" ");
  const market = useMemo(() => readMarket({ sources, kept, starred: starred ? starred.split(" ") : [], grant, nowMs, mine: holdings.map((p) => ({ token: p.token, names: [p.symbol, p.displaySymbol] })) }), [sources, kept, starred, grant, nowMs, holdings]);
  return useMemo(() => {
    const byId = new Map<string, AnyRow>([...market.fresh.rows, ...market.trending.rows, ...market.stocks.rows].map((r) => [r.id, r])), own = new Map(holdings.flatMap((p) => (p.token ? [[p.token.toLowerCase(), p] as const] : [])));
    return { market, nowMs, stars: starred ? starred.split(" ") : [], holdings, holds: (id: string) => own.get(id.toLowerCase()), rowOf: (id: string) => byId.get(id.toLowerCase()) };
  }, [market, nowMs, starred, holdings]);
}
