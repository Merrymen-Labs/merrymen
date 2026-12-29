"use client";
/** EVERYTHING HERE THAT HAS A NAME, for whoever is looking for something: the lists of the market, what the owner holds or starred, and everybody in the ranking. Nothing is asked for that the app does not read anyway. */
import { useMemo } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { readRanking } from "../../logic/board-rows";
import { sortRows, type AnyRow } from "../../logic/market-rows";
import { useBoard } from "../../logic/useBoard";
import { holdingsOf } from "../home/hills/holding";
import { almost, firstOf, sift, slugOf, type Agent, type Coin } from "./found";
import { usePulls } from "./pulls";
import type { Thing } from "./seek";
import { useMarket } from "./useMarket";
import { useSeen } from "./useSeen";

const STARS = 5, BUSY = 8, PRICED = 6;

export function useFound(query: string) {
  const { market: now, nowMs, holds } = useMarket(), { market, here } = usePulls(now), { live, mine, mineSlug, sources } = useOwner(), { offered } = useFrame(), seen = useSeen()?.rows, idle = query === "";

  const { rows, folded, nowSec } = useBoard({ agents: live.agents, mine: mine ?? null, retired: live.retired });
  const ranking = useMemo(() => readRanking({ rows, folded, mineSlug: mineSlug ?? null, nowSec, read: live.reads.board, retiredAgents: live.retiredAgents }), [rows, folded, mineSlug, nowSec, live.reads.board, live.retiredAgents]);
  const agents = useMemo((): Thing<Agent>[] => [
    ...ranking.groups.flatMap((g) => g.rows).filter((r) => r.opens).map((r) => ({ it: { live: r, gone: null }, id: null, names: [r.a.name, r.a.handle, r.owner], whole: r.a.slug, weight: r.mine ? 3 : r.displayedReturn !== null ? 2 : 1 })),
    // Whoever is gone and never traded has nothing to show.
    ...(ranking.retired?.rows ?? []).filter((r) => r.slug && /[1-9]/.test(r.trades)).map((r) => ({ it: { live: null, gone: r }, id: null, names: [r.name], whole: r.slug, weight: 0 })),
  ], [ranking]);
  const stocks = useMemo((): Thing<AnyRow>[] => market.stocks.rows.map((r) => ({ it: r, id: r.id, names: [r.symbol, r.name], weight: (r.canBuy ? 2 : 0) + (r.priceUsd === null ? 0 : 1) })), [market.stocks.rows]);
  const coins = useMemo((): Thing<Coin>[] => {
    const met = new Set(market.stocks.rows.map((r) => r.id)), out: Thing<Coin>[] = [], add = (t: Thing<Coin>) => { if (!t.id || met.has(t.id)) return; met.add(t.id); out.push(t); };
    // The finder first: it knows more of a coin than the index, also what is not certain about it.
    for (const r of seen ?? []) add({ it: { row: r }, id: r.id, names: [r.label, r.name], weight: r.spans.h24.buyers ?? r.spans.h1.buyers ?? 0 });
    for (const r of [...market.trending.rows, ...market.fresh.rows, ...market.starred.rows]) if (r.kind !== "stock") add({ it: { row: r }, id: r.id, names: [r.label, r.name, r.kind === "launch" ? r.symbol : null], weight: (r.kind === "launch" ? r.addresses : r.spans.h24.buyers) ?? 0 });
    for (const h of holdingsOf(sources.feed.body) ?? []) if (h.token && h.kind !== "thinking") add({ it: { row: null, id: h.token, name: h.name ?? h.symbol, held: true }, id: h.token, names: [h.name, h.symbol], weight: 1 });
    for (const c of market.bought.coins) if (c.id) add({ it: { row: null, id: c.id, name: c.label, held: false }, id: c.id, names: [c.label, c.name], weight: 0 });
    for (const id of market.starred.elsewhere) add({ it: { row: null, id, name: null, held: false }, id, names: [], weight: 0 });
    return out;
  }, [market, sources.feed.body, seen]);

  const found = useMemo(() => sift({ coins, stocks, agents }, query, offered.finder), [coins, stocks, agents, query, offered.finder]), close = useMemo(() => (found.many || idle ? null : almost({ coins, stocks, agents }, query)), [found.many, idle, coins, stocks, agents, query]);
  // Nothing written yet: what they starred, then what most people bought in the last hour, or the stocks while no coin can be read.
  const stars = useMemo(() => market.starred.rows.slice(0, STARS), [market.starred.rows]), rest = (r: AnyRow) => !stars.some((s) => s.id === r.id);
  const busy = useMemo(() => sortRows(market.trending.rows, "buyers", "h1").filter(rest).slice(0, BUSY), [market.trending.rows, stars]), priced = useMemo(() => market.stocks.rows.filter((r) => r.priceUsd !== null && rest(r)).slice(0, PRICED), [market.stocks.rows, stars]); // eslint-disable-line react-hooks/exhaustive-deps
  const coinsRead = ["ready", "old", "quiet", "empty"].includes(market.trending.state.kind);
  return {
    here, nowMs, holds, found, close, first: useMemo(() => (idle ? null : firstOf(found)), [idle, found]), stars, starred: market.starred.rows.length, busy, priced,
    /** Do we know somebody by this slug? */ knows: (slug: string) => agents.some((a) => slugOf(a.it) === slug),
    /** Not read yet, and could not be read, are two things. */ coinsWait: market.trending.state.kind === "unread", coinsOut: !coinsRead && market.trending.state.kind !== "unread", agentsWait: ranking.state === "unread", agentsOut: ranking.state === "refused",
  };
}
