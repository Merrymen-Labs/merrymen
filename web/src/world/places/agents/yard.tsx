"use client";
/**
 * THE YARD: ways of trading that have to show on paper what they are worth, beside a thousand coin-flippers who buy at the
 * same moments, before one of them may ask for real money. Each way is a row and a flag. Buying nothing is the chalk line
 * that goes through the list: whoever stands above it has more than at the start, whoever stands below it has less, and
 * both are written alike. A touch opens a row: its days as land, the four hoops, and one sentence that says where it stands.
 */
import { useCallback, useId, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { count, usd } from "@/lib/format";
import type { Seat } from "../../engine/api";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Mist, Ruled, Say as Head } from "../../kit";
import { INK, seedOf } from "../../kit/hand";
import { Touch } from "../../kit/touch";
import { shortDay, when } from "../../logic/at";
import { useLooks } from "../../logic/looks";
import { useWords } from "../../words";
import { useAlone } from "./alone";
import { Edge } from "./edge";
import { Field, type Flag, type Tag } from "./field";
import { Cloth } from "./land-art";
import { useMinute } from "./minute";
import { YARD } from "./words";
import { FourHoops } from "./yard-hoops";
import { YardLand } from "./yard-land";
import { DYES, flagId, NAMES, plainUsd, tagUsd, wayLook } from "./yard-looks";
import { holdsOf, standOf, type Holds, type Way, type WayKey, type Yard } from "./yard-read";

const WILLOW = { yes: "#ffc93c", no: "#b48a5c", open: "#8f7aad" };
export function YardPage({ yard }: { /** Null while the answer is on its way. */ yard: Yard | null }) {
  const say = useWords("yard", YARD), { calm, h } = useFrame(), { live, mineSlug } = useOwner(), now = useMinute(), [open, setOpen] = useState<WayKey | null>(null), [near, setNear] = useState<string | null>(null), list = useRef<HTMLUListElement>(null);
  // Somebody's own agent stands beside the field here as it does in the ranking.
  const here = !!mineSlug && live.agents.some((a) => a.slug === mineSlug), look = useLooks(useMemo(() => (here ? [mineSlug!] : []), [here, mineSlug]));
  useAlone("field", useMemo<Seat | null>(() => (here ? { id: mineSlug!, look: look(mineSlug!), doing: "awake", mine: true } : null), [here, mineSlug, look]));
  const ways = yard?.ways ?? NONE, start = yard?.start ?? 100, flags = useMemo<Flag[]>(() => ways.flatMap((w, i) => (w.dollars === null ? [] : [{ slug: flagId(w.key), name: say(NAMES[w.key].name), bps: (w.dollars / start - 1) * 10_000, place: i + 1, mine: false, label: true }])), [ways, start, say]);
  // An opened row is seen whole where there is room for it, and from its beginning where there is not.
  const show = useCallback((k: WayKey) => setTimeout(() => { const e = list.current?.querySelector<HTMLElement>(`[data-way="${k}"]`); if (e && typeof e.scrollIntoView === "function") e.scrollIntoView({ block: e.offsetHeight > h - 190 ? "start" : "nearest", behavior: calm ? "auto" : "smooth" }); }, 60), [calm, h]);
  const tag = useCallback((id: string): Tag => { const w = ways.find((x) => flagId(x.key) === id)!; return { words: tagUsd(w.dollars ?? start), label: say("flag", { name: say(NAMES[w.key].name), usd: usd(w.dollars) }), onPress: () => { setOpen(w.key); show(w.key); } }; }, [ways, start, say, show]), mark = useCallback((m: number) => (yard ? tagUsd(yard.start * (1 + m / 100)) : ""), [yard]);
  const point = (e: SyntheticEvent) => setNear((e.target as HTMLElement).closest<HTMLElement>("[data-way]")?.dataset.flagged ?? null), leave = () => setNear(null);
  const row = (w: Way) => <WayRow key={w.key} way={w} yard={yard!} open={open === w.key} onPress={() => { const next = open === w.key ? null : w.key; setOpen(next); if (next) show(next); }} />;
  return <>
    <Field flags={flags} look={wayLook} near={near} tag={tag} mark={mark} />
    <OnHill label={say("title")} title={say("title")} top={306} className="ag ag-rank ag-yard">
      <Edge value="yard" />
      {!yard ? <Mist>{say("wait")}</Mist> : <>
        <Head as="h2" size="m">{say("ask")}</Head>
        <p className="ag-y-how">{yard.flippers !== null ? say("how", { n: count(yard.flippers) }) : say("howSome")}</p>
        <ul ref={list} className="mw-rows ag-y-list" role="list" aria-label={say("list", { usd: plainUsd(start) })} onPointerOver={point} onPointerLeave={leave} onFocus={point} onBlur={leave}>
          {ways.filter((w) => w.dollars !== null && w.dollars > start).map(row)}
          <li className="mw-row ag-y-line"><div className="mw-row-in"><Chalk short /><span><b>{say("nothing")}</b><i>{say("beat")}</i></span><Chalk /><b>{plainUsd(start)}</b></div><Ruled seed={5} /></li>
          {ways.filter((w) => w.dollars === null || w.dollars <= start).map(row)}
        </ul>
        {yard.at !== null && <p className="ag-small ag-y-look">{say("look", { when: when(yard.at, now) })}{yard.coins !== null && <> {yard.coins === 1 ? say("coins1") : say("coins", { n: count(yard.coins) })}</>}</p>}
      </>}
    </OnHill>
  </>;
}
const NONE: never[] = [];

function WayRow({ way: w, yard: y, open, onPress }: { way: Way; yard: Yard; open: boolean; onPress: () => void }) {
  const say = useWords("yard", YARD), id = useId(), { cloth, accent } = DYES[w.key], holds = w.asked ? holdsOf(w.asked) : null, s = standOf(w, y);
  const stand = "of" in s && "need" in s ? say(s.key, { n: count(s.n), need: count(s.need), of: count(s.of) }) : "of" in s ? say(s.key, { n: count(s.n), of: count(s.of) }) : "usd" in s ? say(s.key, { usd: usd(s.usd) }) : "trades" in s ? say(s.key, { days: count(s.days), trades: count(s.trades) }) : "n" in s ? (s.n === null ? say("sPlain") : say(s.key, { n: count(s.n) })) : say(s.key);
  return <li className="mw-row ag-y-way" data-way={w.key} data-flagged={w.dollars === null ? undefined : flagId(w.key)} data-open={open || undefined}>
    <Touch className="mw-row-in" onPress={onPress} expanded={open} controls={id}>
      <span className="mw-row-art"><svg className="ag-y-flag" viewBox="-7 -54 50 60" aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round"><path d="M0 2V-46" stroke={INK} strokeWidth={6.4} /><path d="M0 2V-46" stroke="#e8cfae" strokeWidth={2.8} /><Cloth cloth={cloth} accent={accent} /></svg></span>
      <span className="mw-row-lr"><span className="mw-row-l"><span className="mw-row-t">{say(NAMES[w.key].name)}</span><span className="mw-row-u">{w.dollars === null ? say("noFigure") : w.ahead !== null && w.trades !== 0 && y.flippers !== null ? say("ahead", { n: count(w.ahead), of: count(y.flippers) }) : say("aheadNot")}</span></span>
        <span className="mw-row-r">{w.dollars !== null && <span className="mw-row-n">{usd(w.dollars)}</span>}<span className="ag-y-rings">{holds?.every((h) => h !== null) && <span className="mw-sr">{say("passed", { n: holds.filter(Boolean).length })}</span>}<Rings holds={holds} /></span></span></span>
    </Touch>
    {open && <div id={id} className="ag-y-in">
      <p className="ag-y-is">{say(NAMES[w.key].is)}</p>
      <YardLand way={w} start={y.start} />
      <FourHoops way={w} yard={y} />
      <p className="ag-y-stand">{stand}</p>
      <p className="ag-small ag-y-asked"><Facts way={w} />{w.asked && y.need.every !== null && <> {w.asked.at !== null ? say("asked", { day: shortDay(w.asked.at), n: count(y.need.every) }) : say("askedPlain", { n: count(y.need.every) })}</>}</p>
    </div>}
    <Ruled seed={seedOf(w.key)} />
  </li>;
}
/** "118 trades in 111 days, $25 each. 2 are open now." What nobody told is not made up, and a sentence that would need it is not said. */
function Facts({ way: w }: { way: Way }) {
  const say = useWords("yard", YARD), t = w.trades === 1 ? say("trades1") : w.trades !== null ? say("trades", { n: count(w.trades) }) : null, d = w.days === 1 ? say("days1") : w.days !== null ? say("days", { n: count(w.days) }) : null;
  return <>{w.trades === 0 ? say("factsNone") : t && d ? (w.stake ? say("facts", { trades: t, days: d, usd: plainUsd(w.stake) }) : say("factsDays", { trades: t, days: d })) : null}{w.open ? <> {w.open === 1 ? say("open1") : say("open", { n: count(w.open) })}</> : null}</>;
}
/** The chalk line, which runs through the list and lets the words stand in it. */
const Chalk = ({ short }: { short?: boolean }) => <svg className={short ? "ag-y-chalk ag-y-chalk-s" : "ag-y-chalk"} viewBox={short ? "0 0 44 10" : "0 0 1200 10"} preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round">{[[INK, 6.4, 0.55], ["#fff6e6", 3, 1]].map(([c, wide, o]) => <path key={c} d={short ? "M4 5.6L40 4.6" : "M5 5.4C180 3.6 420 6.8 640 4.8S1020 6 1195 4.8"} stroke={c as string} strokeWidth={wide} opacity={o} strokeDasharray="13 10" />)}</svg>;
/** Which of the four hoops hold, small and in a row. One that does not lies at the foot of its post. */
function Rings({ holds }: { holds: readonly Holds[] | null }) {
  return <svg viewBox="0 0 74 25" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round">{[0, 1, 2, 3].map((i) => { const h = holds?.[i] ?? null, c = h === true ? WILLOW.yes : h === false ? WILLOW.no : WILLOW.open, x = 10 + i * 18, post = `M${x} ${h === false ? 6 : 16}V22.6`, d = h === false ? `M${x - 6.6} 20.4A6.6 2.7 0 1 0 ${x + 6.6} 20.4A6.6 2.7 0 1 0 ${x - 6.6} 20.4` : `M${x} 2.6A6.4 6.4 0 1 0 ${x} 15.4A6.4 6.4 0 1 0 ${x} 2.6`; return <g key={i}><path d={d} stroke={INK} strokeWidth={5.6} /><path d={post} stroke={INK} strokeWidth={5.4} /><path d={post} stroke="#a9713f" strokeWidth={2.2} /><path d={d} stroke={c} strokeWidth={2.6} strokeDasharray={h === false ? "15.4 100" : undefined} /></g>; })}</svg>;
}
