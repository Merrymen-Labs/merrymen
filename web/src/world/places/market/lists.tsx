"use client";
/** WHAT STANDS UNDER EACH OF THE FIVE WORDS. A list that is empty says why, and where to look instead. */
import { Spoken, useSpoken } from "../../words";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { Gold, Mist, Pegs, Say, Why } from "../../kit";
import { marketWords, THE_BAR, type AnyRow, type CoinRow, type ListName, type Market, type Order, type Span } from "../../logic/market-rows";
import { useWatchlist } from "@/terminal/watchlist";
import { letsOf } from "./coin-read";
import { ends, heaps } from "./figures";
import { useGlide } from "./glide";
import type { Light } from "./lantern";
import { Hint } from "./pulls";
import { BoughtLine, CoinLine, Heads, LaunchLine, Line, SPAN_WORD, StockLine, type Words } from "./rows";
import { Lantern } from "./lantern";
import { LISTS } from "./useMarket";

export type At = { market: Market; nowMs: number; say: Words };
export const ORDERS = ["buyers", "up", "down", "traded", "newest"] as const satisfies readonly Order[];
const SAY = { buyers: "sayBuyers", up: "sayUp", down: "sayDown", traded: "sayTraded", newest: "sayNewest" } as const, NAME = { buyers: "orderBuyers", up: "orderUp", down: "orderDown", traded: "orderTraded", newest: "orderNewest" } as const, PEG = { buyers: "pegBuyers", up: "pegUp", down: "pegDown", traded: "pegTraded", newest: "pegNewest" } as const, OVER = { m5: "pegM5", h1: "pegH1", h6: "pegH6", h24: "pegH24" } as const;

/** The first sentence, and what comes after it. */
const halves = (words: string): [string, string] => { const i = words.indexOf(". "); return i < 0 ? [words, ""] : [words.slice(0, i + 1), words.slice(i + 2)]; };
/** Asks once more, and is busy until an answer came or it has waited long enough. */
function useAgain(of: "discoveries" | "market" | "theses"): { busy: boolean; again: () => void } {
  const { clockShell, sources } = useOwner(), [busy, setBusy] = useState(false), body = sources[of];
  useEffect(() => { setBusy(false); }, [body]); useEffect(() => { if (!busy) return; const t = setTimeout(() => setBusy(false), 8000); return () => clearTimeout(t); }, [busy]);
  return { busy, again: () => { setBusy(true); clockShell.refreshReads(of); } };
}
/** Why there is nothing here: said large, with its reason under it and a way on. */
function Nothing({ list, at, of, children }: { list: ListName; at: At; of?: "discoveries" | "market" | "theses"; children?: ReactNode }) {
  const [first, rest] = halves(useSpoken()(marketWords(list, at.market[list].state))), { busy, again } = useAgain(of ?? "discoveries");
  return <div className="mk-nothing"><Say as="h2" size="m">{first}</Say>{rest || of ? <Why>{rest}{of ? <> <Gold small busy={busy} onPress={again}>{at.say("again")}</Gold></> : null}</Why> : null}{children}</div>;
}
/** An older list, with its time. */
function Older({ list, at }: { list: ListName; at: At }) { const { busy, again } = useAgain("discoveries"), s = at.market[list].state; return s.kind === "old" ? <p className="mk-old"><Spoken>{marketWords(list, s)}</Spoken> <Gold small busy={busy} onPress={again}>{at.say("again")}</Gold></p> : null; }
/** What we list and what a buyer is, once under the rows. */
function Foot({ at, buyers, note, children }: { at: At; buyers?: boolean; note?: string; children?: ReactNode }) { return <div className="mk-foot">{children}<p><Spoken>{THE_BAR}</Spoken></p>{note ? <p>{note}</p> : null}{buyers ? <p>{at.say("valueNote")} {at.say("buyersNote")}{at.market.cutShort ? ` ${at.say("cutShort")}` : ""}</p> : null}</div>; }
/** What can still be looked at while a list has nothing: a page here is never only a hole. */
function Meanwhile({ at, title }: { at: At; title: string }) {
  const rows = at.market.stocks.rows.filter((r) => r.priceUsd !== null).slice(0, 5); if (!rows.length) return null;
  return <><h3 className="mk-part">{title}</h3><ul className="mk-rows">{rows.map((r) => <StockLine key={r.id} row={r} nowMs={at.nowMs} say={at.say} />)}</ul><p className="mk-or"><Gold small href={LISTS.stocks}>{at.say("allStocks")}</Gold></p></>;
}

// ── Trending ───────────────────────────────────────────────────────────

export function Trending({ at, rows, order, span, spans, pick }: { at: At; rows: CoinRow[]; order: Order; span: Span; spans: Span[]; pick: (next: { order?: Order; span?: Span }) => void }) {
  const { market, nowMs, say } = at, kind = market.trending.state.kind, lights = useMemo(() => heaps(rows.map((r) => r.spans[span].buyers), 1), [rows, span]), box = useGlide<HTMLUListElement>(`${order} ${span}`);
  if (kind === "unread") return <Mist>{marketWords("trending", market.trending.state)}</Mist>;
  if (!rows.length) return <><Nothing list="trending" at={at}><Elsewhere say={say} /></Nothing><Meanwhile at={at} title={say("meanwhileQuiet")} /><Foot at={at} /></>;
  const byBuyers = order === "buyers";
  return <>
    <Sort say={say} order={order} span={span} spans={spans} pick={pick} />
    <Older list="trending" at={at} />
    <Heads cols={[say("colValue"), say("colPool"), say(byBuyers ? "colBuyers" : "colTraded")]} last={say("colAddress")} why={byBuyers || order === "traded" ? 2 : undefined} />
    <ul ref={box} className="mk-rows">{rows.map((r, i) => <CoinLine key={r.id} row={r} order={order} span={span} light={lights[i]! as Light} nowMs={nowMs} say={say} />)}</ul>
    <Foot at={at} buyers />
  </>;
}
const Elsewhere = ({ say }: { say: Words }) => <p className="mk-or">{say.with("lookAt", { fresh: <Gold small href={LISTS.fresh}>{say("fresh")}</Gold>, stocks: <Gold small href={LISTS.stocks}>{say("stocks")}</Gold> })}</p>;

/** "Most buyers in the last hour." The gold words are how it is sorted; touching one lays out what else it could be. */
export function Sort({ say, order, span, spans, pick }: { say: Words; order: Order; span: Span; spans: Span[]; pick: (next: { order?: Order; span?: Span }) => void }) {
  const { tell, w } = useFrame(), [open, setOpen] = useState<"order" | "span" | null>(null), done = (next: { order?: Order; span?: Span }) => { pick(next); setOpen(null); const o = next.order ?? order, s = next.span ?? span; tell(say(SAY[o], { order: say(NAME[o]), span: say(SPAN_WORD[s]) })); };
  return <div className="mk-sort">
    <Say as="h2" size={w < 360 ? "s" : "m"}>{say.with(SAY[order], { order: <Gold expanded={open === "order"} controls="mk-how" onPress={() => setOpen(open === "order" ? null : "order")}>{say(NAME[order])}</Gold>, span: <Gold expanded={open === "span"} controls="mk-how" onPress={() => setOpen(open === "span" ? null : "span")}>{say(SPAN_WORD[span])}</Gold> })}</Say>
    <div id="mk-how" className="mk-how">{open === "order" ? <Pegs label={say("sortBy")} value={order} onPick={(id) => done({ order: id as Order })} options={ORDERS.map((o) => ({ id: o, label: say(PEG[o]) }))} /> : open === "span" ? <Pegs label={say("countOver")} value={span} onPick={(id) => done({ span: id as Span })} options={spans.map((s) => ({ id: s, label: say(OVER[s]) }))} /> : null}</div>
  </div>;
}

/** Nobody tells us the prices of coins. That is our trouble and not the market's, and stocks still have theirs. */
export function Refused({ at }: { at: At }) {
  const { say } = at;
  return <><Nothing list="trending" at={at} of="discoveries"><Elsewhere say={say} /></Nothing><Meanwhile at={at} title={say("meanwhile")} /></>;
}

// ── New ────────────────────────────────────────────────────────────────

export function Fresh({ at }: { at: At }) {
  const { market, nowMs, say } = at, { state, rows } = market.fresh, lights = useMemo(() => heaps(rows.map((r) => r.addresses), 1), [rows]), scout = <p className="mk-or"><Gold small href="/alpha">{say("scoutRead")}</Gold></p>;
  if (state.kind === "unread") return <Mist>{marketWords("fresh", state)}</Mist>;
  if (!rows.length) return <><Nothing list="fresh" at={at} of={state.kind === "no-scan" ? "discoveries" : undefined} />{scout}<Meanwhile at={at} title={say("meanwhileQuiet")} /></>;
  return <>
    <Say as="h2" size="m">{say("freshSay")}</Say><Older list="fresh" at={at} />{market.freshGap ? <p className="mk-old">{say("freshGap")}</p> : null}
    <p className="mk-heads mk-heads-2"><span>{say("freshHead")}</span><span>{say("freshWay")}</span></p>
    <ul className="mk-rows">{rows.map((r, i) => <LaunchLine key={r.id} row={r} light={lights[i]! as Light} nowMs={nowMs} say={say} />)}</ul>
    <Foot at={at} note={say("freshNote")}>{scout}</Foot>
  </>;
}

// ── Stocks ─────────────────────────────────────────────────────────────

export function Stocks({ at }: { at: At }) {
  const { market, nowMs, say } = at, { mine, chat } = useOwner(), { rows, state } = market.stocks, lets = useMemo(() => letsOf(mine ? chat.settings : null), [mine, chat.settings]);
  // Its permission reaches these. What its owner has not put in the basket, or told it to leave alone, it still cannot buy.
  const of = (...is: string[]) => rows.filter((r) => r.canBuy && is.includes(lets(r.id))), can = of("yes", "unread"), later = of("unlisted"), told = of("told"), watch = [...told, ...rows.filter((r) => !r.canBuy)], n = can.length;
  if (state.kind === "unread") return <Mist>{marketWords("stocks", state)}</Mist>;
  const lines = (some: typeof rows) => <ul className="mk-rows">{some.map((r) => <StockLine key={r.id} row={r} nowMs={nowMs} say={say} />)}</ul>;
  return <>
    {state.kind === "refused" ? <Nothing list="stocks" at={at} of="market" /> : <Say as="h2" size="m">{mine ? say(n ? "stocksMine" : "stocksNone", { name: mine.name, n }) : say("stocksAny", { n })}</Say>}
    {told.length ? <Why>{say("toldCoins")} <Gold small href="/settings#assets">{say("changeThat")}</Gold></Why> : null}<Hint first={can[0]?.id} />
    {n ? lines(can) : null}
    {later.length ? <><h3 className="mk-part">{say("notInBasket")}<Gold small href="/settings#trading-basket">{say("openBasket")}</Gold></h3>{lines(later)}</> : null}
    {watch.length ? <><h3 className="mk-part">{say("stocksWatch", { n: watch.length })}</h3>{lines(watch)}</> : null}
  </>;
}

// ── Agents bought ──────────────────────────────────────────────────────

export function Bought({ at }: { at: At }) {
  const { market, nowMs, say } = at, { state, rows, coins } = market.bought;
  if (state.kind === "unread") return <Mist>{marketWords("bought", state)}</Mist>;
  if (!rows.length && !coins.length) return <><Nothing list="bought" at={at} of={state.kind === "refused" ? "theses" : undefined}><Elsewhere say={say} /></Nothing><Meanwhile at={at} title={say("meanwhileQuiet")} /></>;
  return <>
    <Say as="h2" size="m">{say("boughtSay")}</Say><Why quiet>{say("boughtWhy")}</Why>
    <ul className="mk-rows">{rows.map((r) => <BoughtLine key={r.id} row={r} buys={r} nowMs={nowMs} say={say} />)}{coins.map((c) => <BoughtLine key={c.id ?? `by name ${c.label}`} row={null} buys={c} nowMs={nowMs} say={say} />)}</ul>
  </>;
}

// ── Starred ────────────────────────────────────────────────────────────

export function Starred({ at }: { at: At }) {
  const { market, nowMs, say } = at, { state, rows, elsewhere } = market.starred, lights = useMemo(() => heaps(rows.map((r) => (r.kind === "launch" ? r.addresses : r.spans.h24.buyers)), 1), [rows]), { toggle } = useWatchlist(), { tell } = useFrame(), [kept, setKept] = useState(false);
  if (state.kind === "unstarred") return <><Nothing list="starred" at={at}><Elsewhere say={say} /></Nothing><Meanwhile at={at} title={say("meanwhileQuiet")} /></>;
  if (state.kind === "unread" && !rows.length) return <Mist>{marketWords("starred", state)}</Mist>;
  const line = (r: AnyRow, i: number) => (r.kind === "stock" ? <StockLine key={r.id} row={r} nowMs={nowMs} say={say} /> : r.kind === "coin" ? <CoinLine key={r.id} row={r} order="traded" span="h24" light={lights[i]! as Light} nowMs={nowMs} say={say} /> : <LaunchLine key={r.id} row={r} light={lights[i]! as Light} nowMs={nowMs} say={say} />);
  const drop = (id: string) => { try { toggle(id); tell(say("tookDown")); } catch { setKept(true); } };
  return <>
    {state.kind === "refused" ? <Nothing list="starred" at={at} of="discoveries" /> : <Say as="h2" size="m">{say("starredSay")}</Say>}<Older list="starred" at={at} />
    {rows.some((r) => r.kind === "coin") ? <Heads cols={[say("colValue"), say("colPool"), say("colTraded")]} last={say("colAddress")} why={2} /> : null}
    {rows.length ? <ul className="mk-rows">{rows.map(line)}</ul> : null}{rows.some((r) => r.kind === "coin") ? <div className="mk-foot"><p>{say("valueNote")}</p></div> : null}
    {elsewhere.length ? <><h3 className="mk-part">{say("elsewhere")}</h3><ul className="mk-rows">{elsewhere.map((id) => <Line key={id} id={id} href={`/t/${id}`} said={say("rowElsewhere", { address: ends(id) })} art={<Lantern seed={id} size={34} light={0} />} name={ends(id)}><Gold small label={say("takeDownWhich", { address: ends(id) })} onPress={() => drop(id)}>{say("takeDown")}</Gold></Line>)}</ul></> : null}
    {kept ? <p className="mk-old" role="alert">{say("starFailed")}</p> : null}
  </>;
}
