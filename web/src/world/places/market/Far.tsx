"use client";
/**
 * A COIN ON SOLANA, UP CLOSE: its price with the age of that price, how it went as land under his feet, and what is known
 * about it. Only for looking: nothing here can ask an agent for it, so no button says so.
 */
import { useMemo, useState } from "react";
import type { SeenOne } from "@/lib/coins";
import type { Bar } from "@/terminal/bars";
import { useFrame, useOwner } from "../../frame/frame";
import { InSky, OnHill } from "../../frame/hill";
import { Address, Big, Gold, Note, Say, Why, Words as EdgeWords } from "../../kit";
import { clock, isToday, shortDay, when } from "../../logic/at";
import type { CoinFactName } from "@merrymen/core";
import { waysOfSeen, type FoundRow } from "../../logic/coins";
import { agoInFull, agoWords } from "../../logic/when";
import { useWords } from "../../words";
import { ChainMark, Count, type BothWords } from "./both";
import { Facts } from "./facts";
import { change, changeSaid, many, price, short, tone } from "./figures";
import { landOf } from "./land";
import { Own } from "./rows";
import { LandLayer, useWalk } from "./slope";
import { useSeenCoin } from "./useSeen";
import { BOTH } from "./words-both";
import { COIN } from "./words-coin";

const SPANS = { "1H": ["w1H", "s1H", 3_600], "4H": ["w4H", "s4H", 4 * 3_600], "1D": ["w1D", "s1D", 86_400], "5D": ["w5D", "s5D", 5 * 86_400] } as const satisfies Record<string, readonly [keyof typeof COIN, keyof typeof COIN, number]>;
type SpanId = keyof typeof SPANS;
const NONE: Bar[] = [], LONG = Object.fromEntries(Object.entries(SPANS).map(([k, v]) => [k, v[2]])) as Record<SpanId, number>;

export function Far({ id }: { id: string }) {
  const own = useWords("coins", BOTH), say = useWords("coin", COIN), { wide, h, back } = useFrame(), o = useOwner(), { state, one, row, nowMs, old } = useSeenCoin(id), [picked, setSpan] = useState<SpanId | null>(null);
  // Only the windows it is known for the whole of can be picked, and none that says the same as a shorter one.
  const ways = useMemo(() => (one ? waysOfSeen(one, LONG) : new Map<SpanId, Bar[]>()), [one]), known = [...ways.keys()], span: SpanId = picked && ways.has(picked) ? picked : ways.has("4H") ? "4H" : known.at(-1) ?? "1H";
  const [, over] = SPANS[span], bars = ways.get(span) ?? NONE, land = useMemo(() => landOf(bars), [bars]), walk = useWalk(land);
  if (state === "none" || (state === "unread" && !row)) return <OnHill label={say("lost")} top="half" className="mk mk-empty"><Say>{own(state === "none" ? "unseen" : "unread")}</Say>{state === "none" ? <Why>{own("unseenWhy")}</Why> : null}<nav className="mk-on"><Gold href="/search">{say("find")}</Gold><Gold href="/markets">{say("list")}</Gold></nav></OnHill>;
  if (!row || !one) return <OnHill label={say("lost")} top="half" className="mk mk-empty"><Say>{own("reading")}</Say></OnHill>;

  const called = row.label ?? say("noName"), it = row.label ?? say("thisCoin"), ears = { up: say("up"), down: say("down"), same: say("same"), unread: say("unread") }, s = say(over);
  const stood = land && walk.at !== null ? land.bars[walk.at] ?? null : null, close = land?.bars[land.last] ?? null, shown = stood ? stood.close : row.priceUsd, moved = land ? land.change : row.spans.h24.change;
  const caption = stood ? "" : [say("changeIn", { change: changeSaid(moved, ears), span: land ? s : say("s24") }), row.priceAtMs === null ? own("noTime") : own("priceAt", { when: agoWords(row.priceAtMs, nowMs) })].join(" · ");
  const timeOf = (b: Bar) => { const ms = b.time * 1000; return isToday(ms, nowMs) ? clock(ms) : `${shortDay(ms)}, ${clock(ms)}`; }, why = own(one.m1.length || one.h1.length ? "quiet" : "noPrices");
  const said = (b: Bar | null) => (b ? say("barSaid", { when: when(b.time * 1000, nowMs), open: price(b.open), high: price(b.high), low: price(b.low), close: price(b.close) }) : "");
  const country = <LandLayer id={id} land={land} flags={[]} walk={walk} slug={o.mineSlug ?? o.stoppedAgent?.slug ?? null} label={say("walk", { coin: it, span: s })} value={said(stood ?? close)} over={`${called} ${caption}`}
    words={land ? { hi: <><i>{say("highest")}</i><b>{price(land.line[land.hi]!.v)}</b></>, lo: <><i>{say("lowest")}</i><b>{price(land.line[land.lo]!.v)}</b></> } : null} mark={stood ? <b>{timeOf(stood)}</b> : null} empty={<span>{why}</span>} onFlag={() => {}} who={null} told={null} sheet={null} />;
  return <>
    <InSky className="mk-sky">
      <div className="mk-title" data-takes=""><span className="mk-chained"><Own picture={row.picture} seed={id} light={2} /></span><h1 title={row.name ?? undefined}>{called}</h1><span className="mk-title-n mw-air"><ChainMark chain={row.chain} size={16} /> {own(row.chain)}</span></div>
      <div className="mk-price" data-none={shown === null || undefined}>{shown === null ? <p className="mk-price-no">{own("priceMissing")}</p> : <Big size={wide ? 76 : h < 640 ? 46 : 56} roll={walk.at === null} label={say("priceSaid", { price: price(shown), caption: stood ? timeOf(stood) : caption })}>{price(shown)}</Big>}</div>
      <p className="mk-cap mw-air" data-takes="" aria-hidden={shown !== null || undefined} data-way={stood ? undefined : tone(moved)}>{caption}</p>
    </InSky>
    {wide ? country : null}
    <OnHill label={say("label", { name: it })} title={called} top={h < 480 ? 560 : Math.max(430, (338 * 844) / h)} className="mk mk-coin">
      {wide ? null : country}
      <div className="mk-edge mk-windows"><EdgeWords items={known.map((x) => ({ id: x, label: say(SPANS[x][0]) }))} value={span} onPick={(x) => { walk.to(null); setSpan(x as SpanId); }} label={say("windows")} controls="mk-coin" /></div>
      <div id="mk-coin" role="tabpanel" aria-labelledby={`mk-coin-${span}`} className="mk-coin-in">
        <p className="mw-sr">{land ? say("landSaid", { span: s, first: price(land.bars[land.first]!.open), last: price(land.bars[land.last]!.close), change: changeSaid(land.change, ears), high: price(land.line[land.hi]!.v), low: price(land.line[land.lo]!.v) }) : why}</p>
        {old.filter((x) => x.chain === row.chain).map((x) => <p key={x.chain} className="mk-plainly">{own("old", { chain: own(x.chain), ago: agoInFull(x.atMs, nowMs) })}</p>)}
        <Agree row={row} say={own} />
        {one.counted ? <Count of={one.counted} say={own} /> : null}
        <Facts row={row} holders={null} nowMs={nowMs} stood={stood} say={say} />
        <Checked seen={{ state, one, nowMs }} say={own} />
        <div className="mk-whose"><div className="mk-address"><Address value={id} label={say("address")} /></div>{row.name && row.name !== row.label ? <p className="mk-small">{say("whole", { name: row.name })}</p> : null}</div>
        <p className="mk-plainly">{own("lookOnly")}</p>
      </div>
      <nav className="mk-on" aria-label={say("list")}><Gold onPress={back}>{say("back")}</Gold></nav>
    </OnHill>
  </>;
}

/** Whether two sources say one price. */
export const Agree = ({ row, say }: { row: FoundRow; say: BothWords }) => (row.agree === "no" ? <Note tone="warn">{say("checkingWhy")}</Note> : row.agree === "unknown" ? <p className="mk-small">{say("oneSourceWhy")}</p> : null);

/** What agents would buy it through, where that is nothing or much less than the pool shown above. */
export const WayIn = ({ one, say }: { one: Pick<SeenOne, "way" | "coin"> | null; say: BothWords }) => {
  const way = one?.way, usd = way?.sizeUsd ?? null; if (way === null) return <p className="mk-small">{say("wayNone")}</p>;
  return usd !== null && usd < (one?.coin?.sizeUsd ?? 0) / 2 ? <p className="mk-small">{say("waySmall", { usd: short(usd) })}</p> : null;
};

/** Four questions and who holds it. A question nobody has answered stands there as that, and never as good news. */
const ASKED = { sell: ["sellYes", "sellNo", "sellNot", "yes"], mint: ["mintYes", "mintNo", "mintNot", "no"], stop: ["stopYes", "stopNo", "stopNot", "no"], lock: ["lockYes", "lockNo", "lockNot", "yes"] } as const satisfies Record<CoinFactName, readonly [keyof typeof BOTH, keyof typeof BOTH, keyof typeof BOTH, "yes" | "no"]>;
export function Checked({ seen: { state, one, nowMs }, say }: { seen: Pick<ReturnType<typeof useSeenCoin>, "state" | "one" | "nowMs">; say: BothWords }) {
  const facts = one?.facts ?? [], holders = one?.coin?.holders ?? null, topTen = one?.coin?.topTen ?? null, since = facts.filter((f) => f.answer !== "unknown").map((f) => f.checkedAt);
  return <section><h3 className="mk-part">{say("checkedTitle")}</h3><ul className="mk-checked">
    {(Object.keys(ASKED) as CoinFactName[]).map((k) => { const [yes, no, not, good] = ASKED[k], a = facts.find((f) => f.fact === k)?.answer ?? "unknown"; return <li key={k} data-is={a === "unknown" ? "not" : a === good ? "good" : "bad"}>{say(a === "yes" ? yes : a === "no" ? no : not)}</li>; })}
    <li data-is={holders === null ? "not" : "good"}>{holders === null ? say("holdersNot") : say("holders", { n: many(holders) })}</li><li data-is={topTen === null ? "not" : "good"}>{topTen === null ? say("topTenNot") : say("topTen", { share: change(topTen * 100).replace("+", "") })}</li>
  </ul><p className="mk-small">{since.length ? say("checkedAgo", { ago: agoInFull(Math.min(...since) * 1000, nowMs) }) : say(state === "reading" || state === "unread" ? state : "notChecked")}</p></section>;
}
