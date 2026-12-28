"use client";
/**
 * THE COINS OF BOTH CHAINS IN ONE LIST. Prices and figures move on where they stand; the order of the rows does not, for as
 * long as somebody looks: a row that slides away under a finger is a wrong coin opened. A coin that came into the world
 * meanwhile pops up in a place of its own over the list, and goes into it when its owner says so.
 */
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "../../frame/frame";
import { Gold, Mist, Say } from "../../kit";
import { Touch } from "../../kit/touch";
import { inTurn, type CoinChain, type FoundRow } from "../../logic/coins";
import type { Counted } from "../../logic/counted";
import type { Order, Span } from "../../logic/market-rows";
import { coinHref } from "../../logic/place";
import { agoInFull, ageWords, lasted } from "../../logic/when";
import { useWords, type Say as Speak } from "../../words";
import { change, changeSaid, ends, endsSaid, heaps, many, price, short, tone } from "./figures";
import { useGlide } from "./glide";
import { Lantern, type Light } from "./lantern";
import { Line, Own, SPAN_WORD, twinOf, type Words } from "./rows";
import { Sort } from "./lists";
import type { useSeen } from "./useSeen";
import { BOTH } from "./words-both";

export type BothWords = Speak<typeof BOTH>;
type List = "trending" | "fresh";
const MOST = 80;
/** What is not certain about it, the worst first. Nothing here is ever left out because it is not known. */
export const doubts = (r: Pick<FoundRow, "agree" | "facts">, say: BothWords): string[] => [...(r.facts.sell === "no" ? [say("cannotSell")] : []), ...(r.agree === "no" ? [say("checking")] : []), ...(r.facts.sell === "unknown" ? [say("sellUnknown")] : [])];

/** The rows of a list, in an order that stands still until `key` changes or somebody lets the new ones in. */
function useStill(all: FoundRow[] | null, list: List, order: Order, span: Span, nowMs: number) {
  const [turn, setTurn] = useState(0), key = `${list} ${order} ${span} ${turn}`, was = useRef<{ key: string; sinceMs: number; ids: string[]; came: string[]; last: Map<string, FoundRow> } | null>(null);
  const still = useMemo(() => {
    if (!all) return null; const now = inTurn(all.filter((r) => (list === "fresh" ? r.isNew : r.trending)), list === "fresh" ? "newest" : order, span).slice(0, MOST).map((r) => r.id);
    if (was.current?.key !== key || !was.current.ids.length) was.current = { key, sinceMs: nowMs, ids: now, came: [], last: new Map() };
    const w = was.current; for (const r of all) w.last.set(r.id, r); for (const id of now) if (!w.ids.includes(id) && !w.came.includes(id)) w.came.push(id);
    // One that fell out of the finder's list keeps its line and its last price, which goes on getting older beside it.
    const rows = (ids: string[]) => ids.flatMap((id) => w.last.get(id) ?? []); const came = rows(w.came); return { rows: rows(w.ids), came, born: came.every((r) => r.bornAtMs !== null && r.bornAtMs > w.sinceMs) };
  }, [all, key, list, order, span, nowMs]);
  return { still, key, letIn: useCallback(() => setTurn((n) => n + 1), []) };
}

/** Null: no finder here, or it does not answer. `rows` null: its first answer is on the way. */
export function useBoth(seen: ReturnType<typeof useSeen>, list: string, order: Order, span: Span) {
  const of: List = list === "fresh" ? "fresh" : "trending", { still, key, letIn } = useStill(seen?.rows ?? null, of, order, span, seen?.nowMs ?? 0);
  return seen && (list === "fresh" || list === "trending") ? { list: of, rows: still?.rows ?? null, came: still?.came ?? [], /** All of these were made since somebody began to look. Else some only rose into the list. */ born: still?.born ?? true, key, letIn, nowMs: seen.nowMs, old: seen.old, counted: seen.counted } : null;
}
export type Both = NonNullable<ReturnType<typeof useBoth>>;

/** Which chain it is on, as one small mark: a leaf for Robinhood Chain, three bars for Solana. */
export const ChainMark = ({ chain, size = 17 }: { chain: CoinChain; size?: number }) => <svg className="mk-chain" viewBox="0 0 20 20" width={size} height={size} aria-hidden="true"><circle cx={10} cy={10} r={8.6} fill={chain === "solana" ? "#3b1d6e" : "#1f5a2c"} stroke="#120f12" strokeWidth={2} />{chain === "solana"
  ? <path d="M6.700 6.300H14.700M5.500 10H13.500M6.700 13.700H14.700" stroke="#8ff0c8" strokeWidth={1.900} strokeLinecap="round" /> : <path d="M5.700 14.300C5.300 9 8.700 5.200 14.500 5.200C14.900 10.700 11.700 14 7.400 13C8.700 10.900 10 9.500 11.800 8.200" fill="#c4f07a" stroke="#120f12" strokeWidth={1.100} strokeLinejoin="round" />}</svg>;
export const Art = ({ r, light }: { r: FoundRow; light: Light }) => <span className="mk-chained"><Own picture={r.picture} seed={r.id} light={light} /><ChainMark chain={r.chain} /></span>;

export function BothList({ both, order, span, spans, pick, say, foot }: { both: Both; order: Order; span: Span; spans: Span[]; pick: (next: { order?: Order; span?: Span }) => void; say: Words; foot?: ReactNode }) {
  const own = useWords("coins", BOTH), { rows, came, born, nowMs, old, list } = both, over: Span = list === "fresh" ? "h1" : span, lights = useMemo(() => heaps((rows ?? []).map((r) => r.spans[over].buyers), 1), [rows, over]), box = useGlide<HTMLUListElement>(both.key);
  if (!rows) return <Mist>{own("reading")}</Mist>;
  const byBuyers = order !== "traded";
  return <>
    {list === "fresh" ? <Say as="h2" size="m">{own("newSay")}</Say> : rows.length ? <Sort say={say} order={order} span={span} spans={spans} pick={pick} /> : <Say as="h2" size="m">{own("none")}</Say>}
    {old.map((o) => <p key={o.chain} className="mk-old">{own("old", { chain: own(o.chain), ago: agoInFull(o.atMs, nowMs) })}</p>)}
    {list === "fresh" && both.counted && <Count of="new" say={own} />}
    <JustIn came={came} born={born} nowMs={nowMs} say={own} more={say} onPut={both.letIn} />
    {rows.length ? <p className="mk-heads mk-heads-b" aria-hidden="true"><span>{own("colPrice")}</span><span data-why={(list === "trending" && byBuyers) || undefined}>{own("colBuyers")}</span><span data-why={!byBuyers || undefined}>{own("colTraded")}</span></p> : list === "fresh" ? <p className="mk-old">{own("noneNew")}</p> : null}
    <ul ref={box} className="mk-rows">{rows.map((r, i) => <FoundLine key={r.id} row={r} span={over} light={lights[i]! as Light} nowMs={nowMs} say={say} own={own} />)}</ul>
    <div className="mk-foot">{foot}<p>{own(list === "fresh" ? "newBar" : "bar")}{list === "trending" && order !== "newest" ? ` ${own("turns")}` : ""}</p><p>{say("buyersNote")}</p></div>
  </>;
}

/** What became of the coins that we counted, with when that was and who counted. */
const COUNTED = { new: "countedNew", hand: "countedHand" } as const;
export const Count = ({ of, say }: { of: Counted; say: BothWords }) => <p className="mk-counted">{say(COUNTED[of])} <i>{say("countedHow")}</i></p>;

/** Under its name the figures, and room for what is not certain about it. Both are always there, so nothing below ever moves when an answer comes. */
function FoundLine({ row: r, span, light, nowMs, say, own }: { row: FoundRow; span: Span; light: Light; nowMs: number; say: Words; own: BothWords }) {
  const f = r.spans[span], name = r.label ?? say("noName"), twin = twinOf(r, say), age = ageWords(r.bornAtMs, nowMs), sure = doubts(r, own), one = r.agree === "unknown" ? [own("oneSource")] : [], fresh = r.priceAtMs !== null && nowMs - r.priceAtMs < 60_000, ears = { up: say("up"), down: say("down"), same: say("same"), unread: say("unread") };
  return <Line id={r.id} href={coinHref(r.id)} art={<Art r={r} light={light} />} name={name} by={twin ?? age} warn={!!twin} right={change(f.change)} way={tone(f.change)}
    said={`${own("row", { name: r.name ?? say("noName"), chain: own(r.chain), age: age ?? say("ageUnknown"), price: price(r.priceUsd), when: r.priceAtMs === null ? own("noTime") : agoInFull(r.priceAtMs, nowMs), change: changeSaid(f.change, ears), span: say(SPAN_WORD[span]), buyers: many(f.buyers), traded: short(f.traded) })} ${[...(twin ? [twin] : []), ...sure, ...one].map((b) => `${b}. `).join("")}${own("rowAt", { address: endsSaid(r.id) })}`}
    under={<span className="mk-two"><span className="mk-figs"><span><b>{price(r.priceUsd)}</b> <i>{r.priceAtMs === null ? own("noTime") : fresh ? own("now") : lasted(nowMs - r.priceAtMs)}</i></span><span>{many(f.buyers)}</span><span>{short(f.traded)}</span></span>
      <span className="mk-sure-l"><i data-warn={sure.length ? "" : undefined}>{(sure.length ? sure : one).join(", ")}</i><span>{ends(r.id)}</span></span></span>} />;
}

/** THE PLACE WHERE NEW ONES POP UP. It is as high as it will ever be from the start, each new lantern takes the next empty hook, and none of them moves. */
function JustIn({ came, born, nowMs, say, more, onPut }: { came: FoundRow[]; born: boolean; nowMs: number; say: BothWords; more: Words; onPut: () => void }) {
  const { wide } = useFrame(), hooks = wide ? 6 : 4, left = came.length - hooks, title = say(born ? "justIn" : "joined");
  return <div className="mk-in" role="group" aria-label={title}>
    <p className="mk-in-t">{came.length ? <><b>{title}{left > 0 ? <i> {say("inMore", { n: left })}</i> : null}</b><Gold small onPress={onPut}>{say("putIn")}</Gold></> : <span>{say("comesHere")}</span>}</p>
    <p className="mw-sr" aria-live="polite">{!came.length ? "" : born ? say("cameSaid", { n: came.length }) : `${title}: ${came.length}.`}</p>
    <div className="mk-hooks" style={{ gridTemplateColumns: `repeat(${hooks}, minmax(0, 1fr))` }}>{Array.from({ length: hooks }, (_, i) => { const r = came[i]; return r
      ? <Touch key={i} href={coinHref(r.id)} className="mk-hook" label={`${r.name ?? more("noName")}, ${say("onChain", { chain: say(r.chain) })}, ${ageWords(r.bornAtMs, nowMs) ?? more("ageUnknown")}. ${doubts(r, say).map((d) => `${d}. `).join("")}`}><Art r={r} light={2} /><b>{r.label ?? more("noName")}</b></Touch>
      : <span key={i} className="mk-hook" data-empty="" aria-hidden="true"><Lantern seed={`hook${i}`} size={34} light={0} /></span>; })}</div>
  </div>;
}
