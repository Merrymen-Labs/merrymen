"use client";
/**
 * LET MINE LISTEN. What this one publishes goes into the next thinking of the reader's agent, as one more thing to weigh.
 * That sentence, and the one that says what it cannot do, stand here before anything is pressed. It is an input to a
 * decision and never a trigger for one: no heart, no star, nothing that sounds like saving something for later.
 */
import { useId, useMemo, useRef, useState } from "react";
import { useWired } from "@/components/WiredProvider";
import { useGroupChat } from "@/terminal/groupchat";
import { useOwner } from "../../frame/frame";
import { Face, Gold } from "../../kit";
import { Touch, cx } from "../../kit/touch";
import { useLooks } from "../../logic/looks";
import type { Look } from "../../look";
import { useWords } from "../../words";
import { Cups } from "./cups";
import { AGENTS } from "./words";

export function Listen({ slug, name, look }: { slug: string; name: string; look: Look }) {
  const say = useWords("agents", AGENTS), id = useId(), { wired, max, known, toggle, busy, error } = useWired(), { account, live, mineSlug } = useOwner(), address = account?.session.address ?? null, [list, setList] = useState(false), [asked, setAsked] = useState<"on" | "off" | null>(null), said = useRef(0);
  const visitor = !!account && !address, homeless = !!account && !!address && !mineSlug, can = known && !!mineSlug && !visitor, on = can && wired.includes(slug), full = can && !on && wired.length >= max;
  // A page of the server that says yes and still did not take it up must not look as if it had.
  const press = async () => { if (!can || busy || full) { if (full) setList(true); return; } const n = ++said.current, want = !on; setAsked(null); await toggle(slug, want); if (said.current === n) setAsked(want ? "on" : "off"); };
  const lost = asked !== null && !busy && !error && (asked === "on") !== on, room = useGroupChat(), others = useLooks([...wired, mineSlug]);
  const names = useMemo(() => new Map([...live.agents.map((a) => [a.slug, a.name] as const), ...(room.room?.presence ?? []).map((p) => [p.slug, p.name] as const)]), [live.agents, room.room]), nameOf = (s: string) => names.get(s) ?? `@${s}`;
  const title = visitor ? say("listenVisitor", { name }) : homeless ? say("listenNone", { name }) : !can ? say("listenUnread") : on ? say("listenOn", { name }) : say("listenAsk", { name });
  const picture = <><Cups on={on} heard={on && !busy} knots={can ? wired.length : 0} alone={!can} /><span className="ag-cup-l">{can ? <Face slug={mineSlug ?? null} look={mineSlug ? others(mineSlug) : undefined} size={66} /> : null}</span><span className="ag-cup-r"><Face slug={slug} look={look} size={66} mood={on ? "talk" : undefined} /></span></>;
  return <section className={cx("ag-listen", on && "ag-listen-on")} aria-label={say("listen")}>
    {can ? <Touch className="ag-listen-b" role="switch" checked={on} busy={busy} describedBy={`${id}-w`} sound={full ? "dull" : "tick"} label={say("listenAsk", { name })} onPress={() => void press()}>{picture}</Touch> : <div className="ag-listen-b">{picture}</div>}
    <div className="ag-listen-t"><h2>{can ? <Gold onPress={() => void press()} busy={busy}>{on ? say("listenStop") : say("listenShort")}</Gold> : title}</h2>{can && <Gold small onPress={() => setList(!list)} expanded={list} controls={`${id}-l`} label={say("knotsLong", { n: wired.length, max })}>{say("knots", { n: wired.length, max })}</Gold>}</div>
    <p id={`${id}-w`} className="ag-listen-w">{on ? say("listenOnWhat", { name }) : full ? say("listenFull", { max }) : say(can ? "listenWhat" : "listenWhatYou", { name })} <b>{say("listenNever")}</b></p>
    {can && <p className="ag-small">{say("listenWhen")}</p>}
    {!can && (visitor || homeless) && <p><Gold href="/create">{say(visitor ? "connectFirst" : "makeFirst")}</Gold></p>}
    {(error || lost) && <p role="alert" className="ag-warn">{error ? say("listenFailed") : say("listenLost")}</p>}
    {can && (list || full) && <div id={`${id}-l`} className="ag-listen-l">{wired.length === 0 ? <p>{say("listenNobody")}</p> : <><p>{say("listenList")}</p><ul>{wired.map((s) => <li key={s}><Touch label={say("listenLetGo", { name: nameOf(s) })} disabled={busy} sound="leaf" onPress={() => { said.current++; setAsked(null); void toggle(s, false); }}><Face slug={s} look={others(s)} size={50} /><span>{nameOf(s)}</span></Touch></li>)}</ul></>}</div>}
  </section>;
}
