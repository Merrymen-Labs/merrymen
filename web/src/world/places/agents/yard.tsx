"use client";
/**
 * THE YARD: ways of trading that have to show on paper what they are worth, beside a thousand coin-flippers who buy at the
 * same moments, before one of them may ask for real money. Each way is a row and a flag. Buying nothing is the chalk line
 * that goes through the list: whoever stands above it has more than at the start, whoever stands below it has less, and
 * both are written alike. A touch opens a row: its days as land, the four hoops, and one sentence that says where it stands.
 * Over them stands the record of the futures exchange (record.tsx), where one is kept.
 */
import { useCallback, useId, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { count, pctBps, usd } from "@/lib/format";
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
import { Nothing } from "./nothing";
import { nameOf, RecordPart } from "./record";
import { useRecord, useYard } from "./useYard";
import { YARD } from "./words";
import { RECORD } from "./words-record";
import { FourHoops } from "./yard-hoops";
import { YardLand } from "./yard-land";
import { DYES, flagId, NAMES, plainUsd, tagUsd, wayLook } from "./yard-looks";
import { holdsOf, standOf, type Holds, type Way, type Yard } from "./yard-read";

const WILLOW = { yes: "#ffc93c", no: "#b48a5c", open: "#8f7aad" };
export function YardPage() {
  const say = useWords("yard", YARD), own = useWords("record", RECORD), asked = useYard(), record = useRecord(), yard = asked.state === "on" ? asked.yard : null, book = record.state === "on" ? record.book : null, { calm, h } = useFrame(), { live, mineSlug } = useOwner(), now = useMinute(), [open, setOpen] = useState<string | null>(null), [near, setNear] = useState<string | null>(null), box = useRef<HTMLDivElement>(null);
  // Somebody's own agent stands beside the field here as it does in the ranking.
  const here = !!mineSlug && live.agents.some((a) => a.slug === mineSlug), look = useLooks(useMemo(() => (here ? [mineSlug!] : []), [here, mineSlug]));
  useAlone("field", useMemo<Seat | null>(() => (here ? { id: mineSlug!, look: look(mineSlug!), doing: "awake", mine: true } : null), [here, mineSlug, look]));
  // Everything that has a flag and a row: the records that go on, and the ways. Beside each other they began with different sums, so then the field is in per cent.
  const start = yard?.start ?? 100, flown = useMemo(() => [...(book?.records ?? []).flatMap((r) => (r.next !== null || r.big.worth === null ? [] : [{ id: flagId(r.key), row: r.id, name: nameOf(r, own), usd: r.big.worth, start: r.big.start }])), ...(yard?.ways ?? []).flatMap((w) => (w.dollars === null ? [] : [{ id: flagId(w.key), row: w.key as string, name: say(NAMES[w.key].name), usd: w.dollars, start: yard!.start }]))], [book, yard, say, own]);
  const flags = useMemo<Flag[]>(() => flown.map((f, i) => ({ slug: f.id, name: f.name, bps: (f.usd / f.start - 1) * 10_000, place: i + 1, mine: false, label: true })), [flown]);
  // An opened row is seen whole where there is room for it, and from its beginning where there is not.
  const show = useCallback((k: string) => setTimeout(() => { const e = box.current?.querySelector<HTMLElement>(`[data-way="${k}"]`); if (e && typeof e.scrollIntoView === "function") e.scrollIntoView({ block: e.offsetHeight > h - 190 ? "start" : "nearest", behavior: calm ? "auto" : "smooth" }); }, 60), [calm, h]);
  const tag = useCallback((id: string): Tag => { const f = flown.find((x) => x.id === id)!; return { words: book ? pctBps((f.usd / f.start - 1) * 10_000) : tagUsd(f.usd), label: say("flag", { name: f.name, usd: usd(f.usd) }), onPress: () => { setOpen(f.row); show(f.row); } }; }, [flown, book, say, show]), mark = useCallback((m: number) => (yard ? tagUsd(yard.start * (1 + m / 100)) : ""), [yard]);
  const point = (e: SyntheticEvent) => setNear((e.target as HTMLElement).closest<HTMLElement>("[data-way]")?.dataset.flagged ?? null), leave = () => setNear(null), press = (k: string) => { const next = open === k ? null : k; setOpen(next); if (next) show(next); };
  const row = (w: Way) => <WayRow key={w.key} way={w} yard={yard!} open={open === w.key} onPress={() => press(w.key)} />;
  return <>
    <Field flags={flags} look={wayLook} near={near} tag={tag} mark={book ? undefined : mark} />
    <OnHill label={say("title")} title={say("title")} top={306} className="ag ag-rank ag-yard">
      <Edge value="yard" />
      {!yard && !book ? <Mist>{say("wait")}</Mist> : <div ref={box} onPointerOver={point} onPointerLeave={leave} onFocus={point} onBlur={leave}>
        {book && <p className="ag-y-pretend">{own("pretend")}</p>}
        <RecordPart record={record} open={open} now={now} onPress={press} />
        {yard ? <section className={record.state === "on" || record.state === "unread" ? "ag-y-part" : undefined}>
          <Head as="h2" size="m">{say("ask")}</Head>
          <p className="ag-y-how">{yard.flippers !== null ? (book ? own("coins", { n: count(yard.flippers) }) : say("how", { n: count(yard.flippers) })) : book ? own("coinsSome") : say("howSome")}</p>
          <ul className="mw-rows ag-y-list" role="list" aria-label={say("list", { usd: plainUsd(start) })}>{yard.ways.filter((w) => w.dollars !== null && w.dollars > start).map(row)}<Nothing usd={start} />{yard.ways.filter((w) => w.dollars === null || w.dollars <= start).map(row)}</ul>
          {yard.at !== null && <p className="ag-small ag-y-look">{say("look", { when: when(yard.at, now) })}{yard.coins !== null && <> {yard.coins === 1 ? say("coins1") : say("coins", { n: count(yard.coins) })}</>}</p>}
        </section> : asked.state === "unread" && <p className="ag-long ag-y-part">{own("unreadWays")}</p>}
      </div>}
    </OnHill>
  </>;
}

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
/** Which of the four hoops hold, small and in a row. One that does not lies at the foot of its post. */
function Rings({ holds }: { holds: readonly Holds[] | null }) {
  return <svg viewBox="0 0 74 25" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round">{[0, 1, 2, 3].map((i) => { const h = holds?.[i] ?? null, c = h === true ? WILLOW.yes : h === false ? WILLOW.no : WILLOW.open, x = 10 + i * 18, post = `M${x} ${h === false ? 6 : 16}V22.6`, d = h === false ? `M${x - 6.6} 20.4A6.6 2.7 0 1 0 ${x + 6.6} 20.4A6.6 2.7 0 1 0 ${x - 6.6} 20.4` : `M${x} 2.6A6.4 6.4 0 1 0 ${x} 15.4A6.4 6.4 0 1 0 ${x} 2.6`; return <g key={i}><path d={d} stroke={INK} strokeWidth={5.6} /><path d={post} stroke={INK} strokeWidth={5.4} /><path d={post} stroke="#a9713f" strokeWidth={2.2} /><path d={d} stroke={c} strokeWidth={2.6} strokeDasharray={h === false ? "15.4 100" : undefined} /></g>; })}</svg>;
}
