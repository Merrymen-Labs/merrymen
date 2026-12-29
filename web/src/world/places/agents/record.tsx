"use client";
/**
 * THE RECORD OF THE FUTURES EXCHANGE, in the yard: a few ways whose rules were fixed before their first trade. Each is a row
 * and a flag like the ways beside it. How long it takes until luck is out of the question stands beside its number, not under
 * it in small letters, and a road shows how little of that is behind it. One that is over says so and stays.
 */
import { useEffect, useId, useState } from "react";
import { count, pctBps, usd } from "@/lib/format";
import { Fold, Gold, Mist, Ruled, Say as Head, useSaid } from "../../kit";
import { INK, seedOf } from "../../kit/hand";
import { Touch } from "../../kit/touch";
import { day, when } from "../../logic/at";
import { useWords, type Say } from "../../words";
import { listed } from "../home/hills/figures";
import { Cloth } from "./land-art";
import { RecordLand } from "./record-land";
import { OLD_MS, wayOf, type Account, type Held, type Rec } from "./record-read";
import { Nothing } from "./nothing";
import type { RecordNow } from "./useYard";
import { RECORD } from "./words-record";
import { DYES, plainUsd, signedUsd } from "./yard-looks";

type Words = Say<typeof RECORD>;
export const nameOf = (r: Rec, say: Words): string => (r.next === null && r.number === 1 ? say(r.key) : say("numbered", { name: say(r.key), n: r.number }));
/** One that nobody writes in any more, while the others go on. */
const stoodStill = (r: Rec, at: number | null, now: number): number | null => { const last = r.at ?? r.since; return !r.dead && r.next === null && at !== null && now - at <= OLD_MS && last !== null && now - last > OLD_MS ? last : null; };
const above = (r: Rec) => r.big.worth !== null && r.big.worth > r.big.start;

export function RecordPart({ record: s, open, now, onPress }: { record: RecordNow; open: string | null; now: number; onPress: (id: string) => void }) {
  const say = useWords("record", RECORD); if (s.state === "off" || s.state === "asking") return null; if (s.state === "unread") return <p className="ag-long ag-y-part">{say("unread")}</p>;
  const { at, records } = s.book, going = records.filter((r) => r.next === null), over = records.filter((r) => r.next !== null), start = records[0]?.big.start ?? 1000, row = (r: Rec) => <RecordRow key={r.id} rec={r} open={open === r.id} still={stoodStill(r, at, now)} now={now} onPress={() => onPress(r.id)} />;
  return <section className="ag-y-part">
    <Head as="h2" size="m">{say("title")}</Head><p className="ag-y-how">{say("how")}</p>
    {!records.length ? <Mist>{say("empty")}</Mist> : <>
      {at !== null && now - at > OLD_MS && <p className="ag-long ag-y-old">{say("old", { when: when(at, now) })}</p>}
      <ul className="mw-rows ag-y-list" role="list" aria-label={say("list", { usd: plainUsd(start) })}>{going.filter(above).map(row)}<Nothing usd={start} />{going.filter((r) => !above(r)).map(row)}</ul>
      {over.length > 0 && <div className="ag-y-over"><Fold label={`${say("keptTitle")}: ${count(over.length)}`}><ul className="mw-rows ag-y-list" role="list" aria-label={say("keptTitle")}>{over.map(row)}</ul></Fold></div>}
      <p className="ag-small ag-y-look">{at === null ? say("noLife") : say("look", { when: when(at, now) })}</p>
    </>}
  </section>;
}

function RecordRow({ rec: r, open, still, now, onPress }: { rec: Rec; open: boolean; still: number | null; now: number; onPress: () => void }) {
  const say = useWords("record", RECORD), id = useId(), { cloth, accent } = DYES[r.key], way = wayOf(r, now), over = r.dead || r.next !== null;
  const under = r.dead ? (r.dead.at === null ? say("endedSome") : say("ended", { day: day(r.dead.at, now) })) : r.next !== null ? say("taken", { n: r.next }) : still !== null ? say("quiet", { when: when(still, now) }) : r.big.worth === null ? say("noWorth") : !way ? say("noSince") : way.done < 1 ? say(`${r.key}Early`, { n: count(way.day) }) : say("late", { day: day(r.since!, now) });
  return <li className="mw-row ag-y-way" data-way={r.id} data-flagged={r.big.worth === null || r.next !== null ? undefined : `yard.${r.key}`} data-open={open || undefined}>
    <Touch className="mw-row-in" onPress={onPress} expanded={open} controls={id}>
      <span className="mw-row-art"><svg className="ag-y-flag" viewBox="-7 -54 50 60" aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round"><path d="M0 2V-46" stroke={INK} strokeWidth={6.4} /><path d="M0 2V-46" stroke="#e8cfae" strokeWidth={2.8} /><g transform={over ? "translate(0 22)" : undefined}><Cloth cloth={cloth} accent={accent} /></g></svg></span>
      <span className="mw-row-lr"><span className="mw-row-l"><span className="mw-row-t">{nameOf(r, say)}</span><span className="mw-row-u">{under}</span></span><span className="mw-row-r">{r.big.worth !== null && <span className="mw-row-n">{usd(r.big.worth)}</span>}</span></span>
    </Touch>
    {open && <div id={id} className="ag-y-in">
      <p className="ag-y-is">{say(`${r.key}Is`)}</p>
      {still !== null && <p className="ag-y-stand">{say("old", { when: when(still, now) })}</p>}
      <p className="ag-y-stand">{r.dead ? (r.dead.at === null || r.dead.why === null ? say("sEnded") : say(r.dead.why === "fall" ? "sFall" : "sLittle", { day: day(r.dead.at, now) })) : r.next !== null ? say("sTaken", { n: r.next }) : say(way && way.done >= 1 ? "lateLuck" : `${r.key}Luck`)}</p>
      {!over && way && <Road rec={r} done={way.done} now={now} />}
      <RecordLand rec={r} />
      <Became rec={r} />
      <p className="ag-long ag-y-facts"><Facts rec={r} /></p>
      <Holding rec={r} />
      <Proof rec={r} />
    </div>}
    <Ruled seed={seedOf(r.id)} />
  </li>;
}

/** From the day it began to the day on which luck could be out of the question. The flag stands where today is. */
function Road({ rec: r, done, now }: { rec: Rec; done: number; now: number }) {
  const say = useWords("record", RECORD), { cloth, accent } = DYES[r.key], x = 12 + done * 296, y = (at: number) => 50 + Math.sin(at / 52) * 3.4, road = `M12 ${y(12).toFixed(1)}` + Array.from({ length: 37 }, (_, i) => `L${12 + (i + 1) * 8} ${y(12 + (i + 1) * 8).toFixed(1)}`).join("");
  return <div className="ag-y-road" aria-hidden="true"><svg viewBox="0 -4 346 66" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={road} stroke={INK} strokeWidth={11} /><path d={road} stroke="#6b4296" strokeWidth={5.6} />{done > 0.01 && <path d={road} stroke={cloth} strokeWidth={5.6} pathLength={1000} strokeDasharray={`${Math.round(done * 1000)} 2000`} />}
    <path d="M324 53V37" stroke={INK} strokeWidth={8} /><path d="M324 53V37" stroke="#a9713f" strokeWidth={3.6} /><circle cx={324} cy={22} r={15} stroke={INK} strokeWidth={8.6} /><circle cx={324} cy={22} r={15} stroke="#8f7aad" strokeWidth={4.2} />
    <g transform={`translate(${x.toFixed(1)} ${(y(x) - 1).toFixed(1)}) scale(.92)`}><path d="M0 2V-46" stroke={INK} strokeWidth={6.4} /><path d="M0 2V-46" stroke="#e8cfae" strokeWidth={2.8} /><g transform={done > 0.75 ? "scale(-1 1)" : undefined}><Cloth cloth={cloth} accent={accent} /></g></g>
  </svg><p><span>{r.since !== null && say("roadFrom", { day: day(r.since, now) })}</span><span>{say(`${r.key}Road`)}</span></p></div>;
}

/** The thousand and the three hundred, and the same thousand elsewhere. Whatever is not known has its line all the same. */
function Became({ rec: r }: { rec: Rec }) {
  const say = useWords("record", RECORD), rest = r.rest === null ? null : r.big.start * (1 + r.rest), of = (k: "here" | "spy" | "btc", a: Account | null): [string, number | null, number][] => (a ? [[say(k, { usd: plainUsd(a.start) }), a.worth, a.start]] : []);
  const lines = [...of("here", r.big), ...of("here", r.small), ...of("spy", r.spy), ...of("btc", r.btc), [say("rest", { usd: plainUsd(r.big.start) }), rest, r.big.start] as const];
  return <><h3 className="ag-y-h">{say("became")}</h3><dl className="ag-y-became">{lines.map(([what, worth, start]) => <div key={what}><dt>{what}</dt><dd>{worth === null ? say("notRead") : <><b>{usd(worth)}</b> <i>{signedUsd(worth - start)}</i></>}</dd></div>)}</dl></>;
}
function Facts({ rec: r }: { rec: Rec }) {
  const say = useWords("record", RECORD), a = r.big, many = (n: number | null, none: keyof typeof RECORD | null, one: keyof typeof RECORD, more: keyof typeof RECORD) => (n === null ? null : n === 0 ? none && say(none) : n === 1 ? say(one) : say(more, { n: count(n) }));
  const both = (n: number | null, lost: keyof typeof RECORD, got: keyof typeof RECORD) => (n === null || Math.abs(n) < 0.005 ? null : say(n > 0 ? lost : got, { usd: usd(Math.abs(n)) }));
  return <>{[a.fall === null ? say("fallNot") : a.fall === 0 ? say("noFall") : say("fall", { pct: pctBps(a.fall * 10_000).replace(/^\+/, "") }), many(a.trades, "trades0", "trades1", "trades"), r.key === "results" ? many(r.jumps, "jumps0", "jumps1", "jumps") : null, many(r.rounds, null, "rounds1", "rounds"), r.rounds ? many(r.missed, "missed0", "missed1", "missed") : many(r.missed, null, "missed1", "missed"), both(a.cost, "worse", "better"), both(a.funding, "paid", "got")].filter(Boolean).join(" ")}</>;
}

const MOST = 6;
/** What it holds, on each side the largest by name and the rest as one sum. */
function Holding({ rec: r }: { rec: Rec }) {
  const say = useWords("record", RECORD), side = (which: Held["side"]) => {
    const all = (r.holds ?? []).filter((h) => h.side === which), named = all.length > MOST + 1 ? all.slice(0, MOST) : all, less = all.slice(named.length); if (!all.length) return null;
    return <p>{say.with(which === "long" ? "up" : "down", { list: <>{listed([...named.map((h) => <span key={h.name} className="ag-y-held">{h.name} {usd(h.usd)}</span>), ...(less.length ? [say("some", { n: less.length, usd: usd(less.reduce((n, h) => n + h.usd, 0)) })] : [])])}</> })}</p>;
  };
  return <><h3 className="ag-y-h">{say("holds", { usd: plainUsd(r.big.start) })}</h3><div className="ag-long ag-y-holds">{r.holds === null ? <p>{say("holdsNot")}</p> : !r.holds.length ? <p>{say("holdsNone")}</p> : <>{side("long")}{side("short")}</>}</div></>;
}

const ends = (s: string) => (s.length > 14 ? `${s.slice(0, 6)}…${s.slice(-6)}` : s);
/** The two fingerprints, short to look at and whole to keep. It never says that it copied what it did not. */
function Proof({ rec: r }: { rec: Rec }) {
  const say = useWords("record", RECORD), said = useSaid(), [state, set] = useState<"copied" | "notCopied" | null>(null), { rules, last } = r;
  useEffect(() => { if (!state) return; const t = setTimeout(() => set(null), 2400); return () => clearTimeout(t); }, [state]); if (!rules || !last) return null;
  const take = async () => { try { await navigator.clipboard.writeText(say("copy", { name: say(r.key), number: r.number, rules, n: last.n, hash: last.hash })); set("copied"); } catch { set("notCopied"); } };
  return <><h3 className="ag-y-h">{say("proof")}</h3><p className="ag-long">{say("why")}</p>
    <p className="ag-y-print"><span>{say("rules")} <code translate="no">{ends(rules)}</code></span><span>{say("line", { n: count(last.n) })} <code translate="no">{ends(last.hash)}</code></span></p>
    <p className="ag-y-take"><Gold small onPress={() => void take()}>{say("take")}</Gold> <a className="mw-touch mw-gold mw-gold-s" href={`/api/proving/record/lines?record=${r.key}&number=${r.number}`} target="_blank" rel="noreferrer"><span className="mw-dots">{say("every")}</span></a> <span role="status">{state && said(state)}</span></p></>;
}
