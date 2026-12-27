"use client";
/** THE FRONT OF THE MARKET: five lists behind five words, the first of each in the sky over it, and one sentence that says how it is sorted. */
import { useEffect, useMemo, useState } from "react";
import { useFrame, useWorld } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Art, Gold, Words as EdgeWords } from "../../kit";
import { Touch } from "../../kit/touch";
import { sortRows, spansFor, SPANS, type AnyRow, type Order, type Span } from "../../logic/market-rows";
import { useWords } from "../../words";
import { BothList, useBoth } from "./both";
import { PullWith, usePulls } from "./pulls";
import { Bought, Fresh, Refused, Starred, Stocks, Trending, type At } from "./lists";
import { SPAN_WORD } from "./rows";
import { Sky, SKY, type Above, type Thing } from "./Sky";
import { thingsOf, upOf } from "./things";
import { LISTS, useMarket, type ListId } from "./useMarket";
import { useSeen } from "./useSeen";
import { MARKET } from "./words";
import { leaveTrail } from "./trail";

const IDS = Object.keys(LISTS) as ListId[];
/** How they last sorted it, for as long as the tab is open. */
let sorted: { order: Order; span: Span } = { order: "buyers", span: "h1" };
/** Lanterns nobody lit: coins whose price we were not told. They stand for no coin, so they have no name and cannot be touched. */
const DARK: Thing[] = [0, 1, 2].map((i) => ({ id: `blank:${i}`, name: "", tag: "", seed: `blank${i * 5}`, kind: "coin", up: null, size: (1 + (i % 2)) as 1 | 2, light: 0 }));

/** Prices are read a moment before how much they changed. A sky hung up before that would be hung up anew at once, so it is waited for, once and not long. */
const CHANGES_MS = 2400; let waited = false;
function useHung(things: Thing[]): Thing[] | null {
  const bare = things.some((t) => t.kind === "stock") && things.every((t) => t.up === null), [late, setLate] = useState(waited);
  useEffect(() => { if (!bare) return; const t = setTimeout(() => { waited = true; setLate(true); }, CHANGES_MS); return () => clearTimeout(t); }, [bare]);
  return bare && !late ? null : things;
}

export function Front({ list }: { list: ListId }) {
  const say = useWords("market", MARKET), world = useWorld(), { go, wide } = useFrame(), { market: live, holds, nowMs } = useMarket(), { market, here } = usePulls(live), [sort, setSort] = useState(sorted);
  useEffect(() => { world.go("market", ""); }, [world]);
  // A window that the index did not give for a single coin is not offered, and not stayed in.
  const seen = useSeen(), spans = spansFor(seen ? seen.rows ?? [] : market.trending.rows, sort.order === "newest" ? "up" : sort.order), span = spans.includes(sort.span) ? sort.span : spans.find((s) => SPANS.indexOf(s) > SPANS.indexOf(sort.span)) ?? spans.at(-1) ?? sort.span;
  const coins = useMemo(() => sortRows(market.trending.rows, sort.order, span), [market.trending.rows, sort.order, span]);
  // The coins of both chains, where the coin finder is at work and answers.
  const both = useBoth(seen, list, sort.order, span);
  const pick = (next: Partial<typeof sort>) => { sorted = { ...sort, span, ...next }; setSort(sorted); };

  const sky = useMemo((): { things: Thing[]; lit: boolean; above: Above | null } => {
    const of = (rows: readonly AnyRow[], over: Span, less = 0) => thingsOf(rows.slice(0, (wide ? SKY.wide : rows.slice(0, SKY.phone).some((r) => upOf(r, over) !== null) ? SKY.phone : SKY.rows) - less), over, holds, say("noName"));
    const rope = (over: string): Above => ({ up: say("above"), over, short: say("ropeUp"), down: say("ropeDown") }), over = (s: Span) => rope(say("aboveSpan", { span: say(SPAN_WORD[s]) })), today = rope(say("aboveToday")), known = (l: ListId) => !["unread", "refused", "no-scan"].includes(market[l].state.kind), priced = market.stocks.rows.filter((r) => r.priceUsd !== null);
    if (both) return { things: of(both.rows ?? [], list === "fresh" ? "h1" : span), lit: true, above: both.rows?.length ? over(list === "fresh" ? "h1" : span) : null };
    if (list === "fresh") return { things: of(market.fresh.rows, "h1"), lit: known(list), above: null };
    if (list === "stocks") return { things: of(priced, "h24"), lit: known(list), above: today };
    if (list === "bought") return { things: of([...market.bought.rows, ...market.bought.coins.flatMap((c) => c.row ?? [])], "h24"), lit: known(list), above: over("h24") };
    if (list === "starred") return { things: of(market.starred.rows, "h24"), lit: market.starred.state.kind !== "unread", above: over("h24") };
    if (market.trending.state.kind !== "refused") return { things: of(coins, span), lit: known(list), above: over(span) };
    // Coins without a price stay up there unlit, among the stocks that have one.
    const dark = DARK.slice(0, wide ? 3 : 2); return priced.length ? { things: [...of(priced, "h24", dark.length), ...dark], lit: true, above: today } : { things: [], lit: false, above: null };
  }, [list, market, coins, span, wide, holds, say, both?.key, !both?.rows]); // eslint-disable-line react-hooks/exhaustive-deps -- the sky is hung up anew when the order is, and once a minute with the market; not with every price

  useEffect(() => { leaveTrail(both ? (both.rows ?? []).map((r) => r.id) : list === "trending" ? coins.map((r) => r.id) : list === "bought" ? [...market.bought.rows.map((r) => r.id), ...market.bought.coins.flatMap((c) => c.id ?? [])] : market[list].rows.map((r) => r.id)); }, [list, coins, market, both?.key, !both?.rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const at: At = { market, nowMs, say }, own = useHung(sky.things), hung = both && !both.rows ? null : own;
  return <>
    <Sky things={hung} lit={sky.lit} above={sky.above} top={290} />
    <OnHill label={say("title")} top={290} className="mk mk-front">
      <div className="mk-edge"><EdgeWords items={IDS.map((id) => ({ id, label: say(id) }))} value={list} onPick={(id) => go(LISTS[id as ListId], { replace: true })} label={say("lists")} controls="mk-list" /><Touch href="/search" label={say("find")} className="mk-glass"><Art name="glass" size={36} /></Touch></div>
      <section key={list} id="mk-list" role="tabpanel" aria-labelledby={`mk-list-${list}`} className="mk-list">
        <PullWith here={here}>{both ? <BothList both={both} order={sort.order} span={span} spans={spans} pick={pick} say={say} foot={list === "fresh" ? <p className="mk-or"><Gold small href="/alpha">{say("scoutRead")}</Gold></p> : undefined} /> : list === "fresh" ? <Fresh at={at} /> : list === "stocks" ? <Stocks at={at} /> : list === "bought" ? <Bought at={at} /> : list === "starred" ? <Starred at={at} />
          : market.trending.state.kind === "refused" ? <Refused at={at} /> : <Trending at={at} rows={coins} order={sort.order} span={span} spans={spans} pick={pick} />}</PullWith>
      </section>
    </OnHill>
  </>;
}
