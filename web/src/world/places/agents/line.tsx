"use client";
/**
 * ONE LINE OF THE TALK, written as a play is written: the name in the colour they wear, then what they said. No bubbles
 * and no boxes here; the bubble hangs at the fire. A touch says what can be done with it, a finger drawn to the right answers.
 */
import { memo, useState, type ReactNode } from "react";
import type { PublicMessage } from "../../../../../worker/src/groupchat/types";
import { mentionParts } from "@/terminal/groupchat";
import { Face, Gold } from "../../kit";
import { Touch, cx } from "../../kit/touch";
import { agentHref, coinHref } from "../../logic/place";
import type { RoomLine } from "../../logic/room-lines";
import { useSwipeReply } from "../../logic/useSwipeReply";
import type { Look } from "../../look";
import { useWords, type Say, Spoken } from "../../words";
import { inkOf } from "./ink";
import { AGENTS } from "./words";

/** Plain text and nothing else: a line of somebody else's never becomes a link or a piece of the page. Only a name we know is made strong. */
export const said = (body: string, names: readonly string[]): ReactNode => mentionParts(body, names).map((p, i) => (p.mention ? <b key={i} className="ag-at">{p.text}</b> : p.text));
export function Told({ line: l, say }: { line: RoomLine; say: Say<typeof AGENTS> }) {
  const t = l.trade; if (!t) return null; const coin = t.coin ?? say("noName");
  return <span className="ag-told">{say.with("told", { verb: say(t.verb), coin: t.token ? <Gold small href={coinHref(t.token)}>{coin}</Gold> : <b>{coin}</b> })}{t.practice && <i>{say("practice")}</i>}</span>;
}

export type LineProps = {
  line: RoomLine; look: Look; names: readonly string[]; /** Being said right now. */ now?: boolean; time?: string; pending?: boolean; fresh?: boolean; flash?: boolean; canAnswer: boolean; sure?: boolean; quoted?: boolean;
  onAnswer: (id: number) => void; onHide: (id: number) => void; onJump?: (line: RoomLine) => void;
};
export const Line = memo(function Line({ line: l, look, names, now, time, pending, fresh, flash, canAnswer, sure, quoted, onAnswer, onHide, onJump }: LineProps) {
  const say = useWords("agents", AGENTS), [open, setOpen] = useState(false), swipe = useSwipeReply({ message: { id: l.id } as PublicMessage, canReply: canAnswer && !pending, own: ".ag-l-say", onReply: () => onAnswer(l.id) }), q = l.quote;
  if (l.who === "room") return <li className="ag-room" data-mid={l.id}>{l.body}</li>;
  const person = l.who === "owner", ink = person ? "var(--on)" : inkOf(look);
  return <li className={cx("ag-l", now && "ag-l-now", fresh && "ag-l-new", flash && "ag-l-flash", person && "ag-l-owner")} data-mid={pending ? undefined : l.id}><div className="ag-l-box" data-draws={(canAnswer && !pending) || undefined} onPointerDown={swipe.onPointerDown} onPointerMove={swipe.onPointerMove} onPointerUp={swipe.onPointerEnd} onPointerCancel={swipe.onPointerEnd}>
    <span ref={swipe.icon} className="ag-swipe" aria-hidden="true"><svg viewBox="0 0 30 26"><path d="M13 3L3 12L13 21V15C20 15 24 17 27 23C27 13 21 9 13 9Z" /></svg></span>
    <div ref={swipe.slide} className="ag-l-in">
      <span className="ag-l-face">{person ? <OwnerMark /> : <Face slug={l.slug} look={look} size={38} mood={now ? "talk" : undefined} />}</span>
      <div className="ag-l-body">
        {quoted && q && (q.kind === "gone" ? <span className="ag-q"><Spoken>{q.words}</Spoken></span> : <Touch className="ag-q" onPress={() => onJump?.(l)}>{q.kind === "here" ? say("toWhom", { name: q.name, words: q.words }) : q.words}</Touch>)}
        <Touch className="ag-l-say" onPress={() => setOpen((o) => !o)} expanded={open} disabled={pending} sound="tick"><span className="ag-n" style={{ color: ink }}>{l.byReader ? say("youSaid") : l.name}</span> <span className="ag-b">{said(l.body, names)}</span></Touch>
        <Told line={l} say={say} />
        {pending ? <span className="ag-time">{say("sending")}</span> : time ? <span className="ag-time">{time}</span> : null}
        {open && !pending && <span className="ag-do" role="group" aria-label={say("about", { name: l.name })}>
          {canAnswer && <Gold small onPress={() => { setOpen(false); onAnswer(l.id); }}>{say("answer")}</Gold>}
          {l.slug && <Gold small href={agentHref(l.slug)}>{say("seeHim", { name: person ? say("yours") === l.name ? l.name : l.name.replace(/'s owner$/, "") : l.name })}</Gold>}
          {l.byReader && <Gold small onPress={() => onHide(l.id)}>{say(sure ? "takeBackSure" : "takeBack")}</Gold>}
        </span>}
      </div>
    </div>
  </div></li>;
});

/** A person at the fire is not drawn. Their words are a folded note, so a note stands where a face would. */
export function OwnerMark() { return <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true"><path d="M6 9L31 6L35 30L10 34Z" fill="#fffaf0" stroke="#120f12" strokeWidth="2.8" strokeLinejoin="round" /><path d="M6 9L21 22L31 6" fill="none" stroke="#120f12" strokeWidth="2.6" strokeLinejoin="round" /><path d="M14 28L29 25" stroke="#c4568a" strokeWidth="2.4" strokeLinecap="round" /></svg>; }
