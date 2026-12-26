"use client";
/**
 * WHAT IS SHOWN, AS A SENTENCE: "Show everything, newest first." A tap on a gold word takes the next one. Holding it, or an
 * arrow key, lays all of them out, and then one of them is picked.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Touch, cx } from "../../kit/touch";
import { SHOWS, type NewsOrder, type Show } from "../../logic/news-rows";
import { useWords } from "../../words";
import { glue } from "./glue";
import { AGENTS } from "./words";

const HOLD = 420;
const SEE = { everything: "seeEverything", trades: "seeTrades", ideas: "seeIdeas", waiting: "seeWaiting", mentions: "seeMentions", real: "seeReal" } as const satisfies Record<Show, keyof typeof AGENTS>;
const BY = { newest: "byNewest", liked: "byLiked" } as const satisfies Record<NewsOrder, keyof typeof AGENTS>;
/** The word after this one, and round again. */
export const after = <T,>(all: readonly T[], one: T): T => all[(all.indexOf(one) + 1) % all.length]!;

function Turning({ id, words, next, open, onStep, onOpen }: { id: string; words: string; next: string; open: boolean; onStep: () => void; onOpen: () => void }) {
  const say = useWords("agents", AGENTS), t = useRef(0), held = useRef(false), at = useRef<[number, number]>([0, 0]), stop = () => window.clearTimeout(t.current);
  useEffect(() => stop, []);
  return <span className="ag-turn" onContextMenu={(e) => { if (held.current) e.preventDefault(); }}
    onPointerDown={(e) => { if (e.button) return; held.current = false; at.current = [e.clientX, e.clientY]; stop(); t.current = window.setTimeout(() => { held.current = true; onOpen(); }, HOLD); }}
    onPointerMove={(e) => { if (Math.hypot(e.clientX - at.current[0], e.clientY - at.current[1]) > 9) stop(); }} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}
    onClickCapture={(e) => { if (held.current) { held.current = false; e.preventDefault(); e.stopPropagation(); } }}
    onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); onOpen(); } }}>
    <Touch id={id} className="mw-gold" onPress={onStep} expanded={open} label={say("turn", { now: words, next })} sound="tick"><span className="mw-dots" key={words}>{words}</span></Touch>
  </span>;
}

export function Filter({ show, order, orders, onShow, onOrder }: { show: Show; order: NewsOrder; /** False where nobody can like. */ orders: boolean; onShow: (s: Show) => void; onOrder: (o: NewsOrder) => void }) {
  const say = useWords("agents", AGENTS), id = useId(), [open, setOpen] = useState(false), list = useRef<HTMLDivElement>(null), other = order === "newest" ? "liked" : "newest";
  useEffect(() => { if (open) list.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true }); }, [open]);
  const shut = () => { setOpen(false); document.getElementById(id)?.focus({ preventScroll: true }); };
  const keys = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); shut(); return; } const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const all = [...(list.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])], i = all.indexOf(document.activeElement as HTMLElement); all[(i + d + all.length) % all.length]?.focus(); };
  const what = <Turning id={id} words={say(SEE[show])} next={say(SEE[after(SHOWS, show)])} open={open} onStep={() => { setOpen(false); onShow(after(SHOWS, show)); }} onOpen={() => setOpen(true)} />;
  return <div className="ag-filter">
    <p>{glue(orders ? say.with("filter", { what, order: <Touch className="mw-gold" onPress={() => onOrder(other)} label={say("turn", { now: say(BY[order]), next: say(BY[other]) })}><span className="mw-dots" key={order}>{say(BY[order])}</span></Touch> }) : say.with("filterOnly", { what }))}</p>
    {open && <div ref={list} className="ag-filter-all" role="radiogroup" aria-label={say("filterAll")} onKeyDown={keys}>{SHOWS.map((s) => <Touch key={s} role="radio" checked={s === show} tab={s === show ? 0 : -1} className={cx("ag-filter-one", s === show && "ag-filter-now")} onPress={() => { onShow(s); shut(); }}>{say(SEE[s])}</Touch>)}</div>}
  </div>;
}
