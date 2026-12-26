"use client";
/**
 * WHAT A PRICE DID. Open to everybody who may see the hut, also before there is a wallet: the prices are real, the stakes
 * in the land are practice trades, and nothing on this page buys or sells anything.
 */
import { useRef, useState } from "react";
import type { ChartWindow } from "@/lib/perps-chart-data";
import { LIGHTER_MARKETS_V1 } from "@merrymen/core";
import { useFrame, useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { Fold, Gold, Row, Rows, Say, Trouble, Words } from "../../../../kit";
import { exactly, when } from "../../../../logic/at";
import { useMyLook } from "../../../../logic/looks";
import type { PerpsDeskState } from "../../../../logic/usePerpsDesk";
import { useWords } from "../../../../words";
import { bring } from "../bring";
import { Golds } from "../drawn";
import { standAt } from "../stands";
import { exact, inDollars, price } from "../figures";
import { PERPS_BACK } from "../words";
import { FogLand, RidgeLand } from "./ridge-land";
import { askable, saidOf } from "./price-said";
import { coinOf } from "./trade";

const KINDS = [["coins", ["crypto", "meme"]], ["shares", ["equity"]], ["funds", ["etf"]], ["metals", ["metal"]], ["before", ["pre-ipo"]]] as const;
const WINDOWS = [["24h", "w24h"], ["7d", "w7d"], ["30d", "w30d"]] as const;

export function Market({ d }: { d: PerpsDeskState }) {
  const say = useWords("perps-back", PERPS_BACK), o = useOwner(), mine = useMyLook(o.mineSlug ?? d.accountKey, o.account?.session.address ?? null), top = useRef<HTMLDivElement>(null), [all, setAll] = useState(false);
  const coin = coinOf(d.market), c = d.chart, shown = d.chartPhase === "shown" && c !== null, window = say(WINDOWS.find(([w]) => w === d.windowKey)![1]), nowMs = c?.generatedAtMs ?? 0, said = shown ? saidOf(c, d.summary) : null;
  const pick = (market: string) => { d.setMarket(market); if (all) { setAll(false); setTimeout(() => bring(top.current), 40); } };
  const title = !shown ? (d.chartPhase === "loading" ? say("waits", { coin }) : d.chartPhase === "unavailable" ? say("priceWaits") : say("priceUnread")) : c.candles.state === "none" ? say("none", { coin, window }) : !said ? say("priceUnread") : say(said.key, { coin, by: said.by, window, a: when(said.fromMs, nowMs), b: when(said.toMs, nowMs) });
  return <OnHill key="market" label={say("prices")} top={standAt(useFrame(), 258)} className="hut hut-market">
    <div ref={top} className="hut-head"><Say size="m">{title}</Say></div>
    {shown && c.candles.state === "unreadable" && <Golds small><Gold small onPress={d.refresh} busy={d.busy}>{say("again")}</Gold></Golds>}
    {d.chartPhase === "failed" && <Trouble onRetry={d.refresh} busy={d.busy} retry={say("again")}>{d.data.chartError}</Trouble>}
    {shown && said ? <RidgeLand data={c} coin={coin} slug={o.mineSlug ?? d.accountKey} look={mine.look ?? undefined} /> : <FogLand seed={d.market} still={d.chartPhase !== "loading"} />}
    <Words items={WINDOWS.map(([id, w]) => ({ id, label: say(w) }))} value={d.windowKey} onPick={(w) => d.setWindow(w as ChartWindow)} label={say("howLong")} />
    <Words items={askable(d.report, d.market).map((m) => ({ id: m, label: coinOf(m) }))} value={d.market} onPick={pick} label={say("which")} />
    <Golds small><Gold small onPress={() => setAll(!all)} expanded={all} controls="hut-all">{say(all ? "fewer" : "all")}</Gold></Golds>
    {all && <div id="hut-all" className="hut-all">{KINDS.map(([name, kinds]) => <section key={name} aria-label={say(name)}><h3>{say(name)}</h3><p>{LIGHTER_MARKETS_V1.filter((m) => (kinds as readonly string[]).includes(m.cls)).map((m) => <Gold key={m.key} small current={m.key === d.market} onPress={() => pick(m.key)}>{coinOf(m.key)}</Gold>)}</p></section>)}</div>}
    {shown && <Told c={c} say={say} />}
    <Golds><Gold href="/perps">{say("back")}</Gold></Golds>
  </OnHill>;
}

/** What else is true of this picture: how old it is, where it has holes, and which trades could not be marked. */
function Told({ c, say }: { c: NonNullable<PerpsDeskState["chart"]>; say: ReturnType<typeof useWords<typeof PERPS_BACK>> }) {
  const { candles: k, entries } = c, last = k.bars[k.bars.length - 1], old = k.asOfMs === null ? null : when(k.asOfMs, c.generatedAtMs), coin = coinOf(c.market);
  const lines = [
    k.state === "ok" && last && old ? (k.stale ? say("stale", { time: old }) : say("last", { price: price(last.close), time: old })) : "",
    k.gaps.length ? (k.gaps.length === 1 ? say("hole") : say("holes", { n: k.gaps.length })) : "",
    c.unknownFills ? (c.unknownFills === 1 ? say("unmarkedOne") : say("unmarked", { n: c.unknownFills })) : "",
    c.truncated ? say("cut") : "", say("source"),
  ].filter(Boolean);
  const kinds = { open: say("kindOpen"), add: say("kindAdd"), reverse: say("kindReverse") } as const;
  return <>
    <div className="hut-told">{lines.map((l) => <p key={l} className="hut-line">{l}</p>)}</div>
    {entries.length > 0 && <Fold label={say("entries", { n: entries.length })}><p className="hut-line">{say("entriesWhy")}</p><Rows label={say("entries", { n: entries.length })}>{[...entries].reverse().map((e) => <Row key={e.id} title={say(e.side === "long" ? "entryUp" : "entryDown")} under={`${kinds[e.kind]}, ${exactly(e.timeMs)}`} right={inDollars(exact(e.priceExact))} rightUnder={`${exact(String(e.size))} ${coin}`} />)}</Rows></Fold>}
  </>;
}
