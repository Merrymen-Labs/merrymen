"use client";
/**
 * ONE THING HE SAYS ABOUT HOW HE IS SET, with a golden word in it. The word opens, right under the sentence, whatever
 * changes it, and the sentence already says the new value while nobody has kept it yet. Only one lies open at a time;
 * which one is in the address, so Back closes it and a link opens it.
 */
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { Art, Gold, Say } from "../../kit";
import { cx } from "../../kit/touch";
import { Spoken } from "../../words";
import { useFrame } from "../../frame/frame";
import type { Speak } from "./figures";
import { hasOldName } from "./find";
import { glide, whileItGrows } from "./glide";
import { useMaybeTent } from "./form";
import { isWay, WAYS, wayReads } from "./reads";
import { lineHref, lineOf, thingHref, type LineId } from "./table";
import { wayOf, type First, type Tale } from "./tell";
import type { Word } from "./words";

/** Opening is one step in the history, however many lines are opened after it: so Back closes, and so does the word itself. */
let ours: string | null = null;
export function useDoor(): { open: LineId | null; to(id: LineId): { href?: string; onPress(): void; expanded: boolean; controls: string }; shut(): void } {
  const { go, back } = useFrame(), open = useOpenLine(), shut = () => { if (!open) return; const mine = ours === lineHref(open); ours = null; if (mine) back(); else go(thingHref(lineOf(open).thing), { replace: true }); };
  return { open, shut, to: (id) => { const controls = `s-${id}`, step = { expanded: false, controls }; if (open === id) return { onPress: shut, expanded: true, controls }; if (open) return { ...step, onPress: () => { if (ours === lineHref(open)) ours = lineHref(id); go(lineHref(id), { replace: true }); } }; return { ...step, href: lineHref(id), onPress: () => { ours = lineHref(id); } }; } };
}
const OpenIs = createContext<LineId | null>(null);
export const OpenLine = OpenIs.Provider;
export const useOpenLine = () => useContext(OpenIs);

/** The golden word of a line. A long one breaks over two lines like any other words, instead of standing on a line of its own. */
export function Word1({ id, children, href, press }: { id: LineId; children: string; href?: string; press?: () => void }) { const door = useDoor(), word = press ? <Gold onPress={press}>{children}</Gold> : href ? <Gold href={href}>{children}</Gold> : <Gold {...door.to(id)} current={door.open === id}>{children}</Gold>; return children.length > 12 ? <span className="s-long">{word}</span> : word; }

/** One sentence on its own line, with a small drawing of what it is about, and its control when it lies open. */
export function Line({ id, tale, say, quiet, children, href, press, unkept }: { id: LineId; tale: Tale; say: Speak; /** It waits for something else and does nothing now. */ quiet?: boolean; children?: ReactNode; /** It is set somewhere else: the word goes there. */ href?: string; /** Nothing is set here: the word does it. */ press?: () => void; unkept?: boolean }) {
  const open = useOpenLine() === id && !href && !press;
  return <div className={cx("s-line", open && "is-open", quiet && "is-quiet", unkept && "is-new")} id={`s-${id}-l`}>
    <span className="s-line-a" aria-hidden="true"><Art name={lineOf(id).art} size={34} /></span>
    <div className="s-line-b"><p className="s-line-t">{say.with(tale.word, { ...tale.vars, v: <Word1 id={id} href={href} press={press}>{tale.gold}</Word1> })}{unkept && <span className="mw-sr"> {say("unkept")}</span>}</p>{open && <Under id={id} say={say}>{children}</Under>}</div>
  </div>;
}

/** What unfolds under a sentence: the thing that changes it, what it does, and what the old page called it. */
export function Under({ id, say, children, bare }: { id: LineId; say: Speak; children: ReactNode; bare?: boolean }) {
  const el = useRef<HTMLDivElement>(null), { calm, wide } = useFrame(), tent = useMaybeTent(), l = lineOf(id), means = MEANS.has(id) ? say(`${id}_m` as Word) : "";
  // What unfolds comes into view while it unfolds, and never so far that its own sentence, or the title over it, slides away under the strip.
  useEffect(() => {
    const e = el.current, s = e?.closest<HTMLElement>(".fhill"); if (!e || !s) return; const line = e.closest(".s-line") ?? e.closest(".s-room")?.querySelector("h1"), title = line && !line.previousElementSibling ? line.closest(".s-part")?.querySelector(".s-part-h") : null;
    const bring = () => {
      const top = (title ?? line ?? e).getBoundingClientRect().top, bottom = e.getBoundingClientRect().top + (e.firstElementChild?.scrollHeight ?? 0), tall = window.innerHeight, sky = wide ? 26 : Math.max(112, Math.min(134, tall * 0.2)), /* the ribbon will want its room as soon as something is changed */ floor = tall - (wide ? 40 : tall < 700 ? 168 : 190); if (top >= sky && bottom <= floor) return;
      glide(top < sky ? top - sky : Math.min(bottom - floor, top - sky), calm, s);
    }; bring(); return whileItGrows(e.closest<HTMLElement>(".s"), bring);
  }, [id, calm, wide]);
  const way = tent ? wayOf(tent.f.v) : null, waits = l.dial && way !== null && !wayReads(way, l.dial);
  return <div className="s-under" id={`s-${id}`} ref={el}><div className="s-under-in">
    {waits && <p className="s-waits">{isWay(way) ? <Spoken>{WAYS[way].instead}</Spoken> : ""} {say("notNow")}</p>}
    {children}
    {!bare && means && <p className="s-means">{means}</p>}
    {!bare && l.guard && <p className="s-means s-guard">{say("guard")}</p>}
    {!bare && hasOldName(id) && <p className="s-old">{say("oldName", { name: say(`${id}_o` as Word) })}</p>}
  </div></div>;
}
/** Lines that say in one more sentence what they do. Some say it themselves, in their own words. */
export const MEANS: ReadonlySet<LineId> = new Set<LineId>(["name", "picture", "signed", "token", "size", "aisize", "gap", "loss", "idle", "chatsize", "chatmay", "chatsend", "chatday", "chats", "notify", "every", "groups", "groupcoins", "chatty", "xvoice", "xwallet", "xaddresses", "xresults", "apps", "downloads", "orders", "fast", "scan", "focus", "scoutall", "scouteach", "launches", "launchsize", "launchmax", "launchhold", "launchexit", "fomo", "fomowatch", "fomoact", "ai", "aikey", "aievery", "sound", "calm", "language", "solana", "lookevery", "slip", "impact", "pool", "jump", "raised", "smallest", "desk", "venue", "fee", "vault", "breaker", "v4", "pons", "practice", "practicemoney", "streams", "chainkeys", "voicenotes", "signin", "leave", "huntlive"]);

/** The first sentence of a thing: big, and it may have two golden words. */
export function Head({ word, golds, vars, say }: First & { say: Speak }) {
  return <Say as="h1" size="l">{said({ word, golds, vars }, say)}</Say>;
}
/** A sentence with its golden words in place. */
export const said = ({ word, golds, vars }: First, say: Speak): ReactNode => say.with(word, { ...vars, ...Object.fromEntries(Object.entries(golds).map(([k, g]) => [k, g.line ? <Word1 key={k} id={g.line} href={g.href}>{g.text}</Word1> : g.text])) });
