"use client";
/**
 * WHAT SOMEBODY SAYS, on paper with a tail towards their head. The words come one after another, and in the tempo of the
 * voice if the owner wants sound and the sentence was recorded. Whoever has them read aloud hears the whole sentence at
 * once. A touch does not wait: the first one shows all of it, the next one puts it away.
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useCalm } from "./calm";
import { clamp, f1, useLatest, useSize } from "./hand";
import { babble, isSoundOn, type Body } from "./sound";
import { cx } from "./touch";

export type TailSide = "left" | "right" | "down" | "none";
/** Cut from paper: no two corners alike. `t` is where the tail begins, along its side. */
export function bubbleShape(W: number, H: number, side: TailSide, t: number): string {
  const R = side === "right" ? `L${W} ${f1(t - 9)}L${W + 17} ${f1(t + 5)}L${W - 1} ${f1(t + 10)}` : "", B = side === "down" ? `L${f1(t + 13)} ${H}L${f1(t + 1)} ${H + 17}L${f1(t - 9)} ${H}` : "", L = side === "left" ? `L1 ${f1(t + 10)}L-16 ${f1(t + 5)}L0 ${f1(t - 9)}` : "";
  return `M15 2C${f1(W * 0.3)} -1 ${f1(W * 0.7)} 3 ${W - 17} 1Q${W + 1} 1 ${W - 1} 16${R}L${W} ${H - 18}Q${W + 1} ${H} ${W - 14} ${H - 1}${B}L18 ${H - 1}Q0 ${H + 1} 1 ${H - 15}${L}L0 17Q-1 2 15 2Z`;
}

const RUN = /[\p{Script=Thai}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
type Piece = { from: number; word: string; /** A space follows. */ gap: boolean; /** No space on either side, so a line may only break where the language allows it. */ tight: boolean };
/** What comes at once: a word, also in the languages that write their words without a space between them. */
export function pieces(text: string): Piece[] {
  const cut = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
  return [...text.matchAll(/\S+/g)].flatMap((m): Piece[] => {
    const gap = m.index + m[0].length < text.length; if (!cut || !RUN.test(m[0])) return [{ from: m.index, word: m[0], gap, tight: false }];
    const all = [...cut.segment(m[0])]; return all.map((s, i) => ({ from: m.index + s.index, word: s.segment, gap: gap && i === all.length - 1, tight: true }));
  });
}

/** Where the words stand on the page already, the voice may take so long to come, in seconds. */
const LATER = 1.6;
export function Bubble({ children, tail = "left", at, seed, voice, whole, quiet, silent, small, leaving, onSyllable, onEnd, onAway }: {
  children: string; tail?: TailSide;
  /** Where the head is, in pixels along the side the tail is on. Without it: a little above the middle. */
  at?: number;
  /** The same name always writes at the same pace. */
  seed?: string | number;
  /** Whose voice, where it is somebody else than the one who stands there. */
  voice?: Body;
  /** All of it stands there at once, for whoever wants to read, and it is said all the same. */
  whole?: boolean;
  /** All of it at once, without a voice: for what was said a while ago. */
  quiet?: boolean;
  /** The page itself has these words read out, or has them as text: they are not told a second time. */
  silent?: boolean; small?: boolean;
  /** It goes back into its tail: take it off the page a fifth of a second later. */
  leaving?: boolean;
  onSyllable?: (at: number, len: number) => void; onEnd?: () => void;
  /** A touch when all of it is there. Whoever hangs it up also lets it go without one. */
  onAway?: () => void;
}) {
  const calm = useCalm(), text = children.trim(), [ref, { w, h }] = useSize<HTMLSpanElement>(), [shown, show] = useState({ text: "", to: 0 }), [aloud, setAloud] = useState(""), still = calm || quiet, all = still || whole, stop = useRef<(() => void) | null>(null), said = useLatest({ onSyllable, onEnd }), paper = useRef<HTMLDivElement>(null);
  const words = useMemo(() => pieces(text), [text]), to = all ? text.length : shown.text === text ? shown.to : 0, over = to >= text.length;
  useEffect(() => {
    show({ text, to: all ? text.length : 0 }); if (quiet || (calm && !isSoundOn())) { said.current.onEnd?.(); return; }
    const end = babble(text, { seed, body: voice, patience: all ? LATER : undefined, onSyllable: (from, len) => { if (!all) show({ text, to: from + len }); said.current.onSyllable?.(from, len); }, onEnd: () => { stop.current = null; show({ text, to: text.length }); said.current.onEnd?.(); } }); stop.current = end;
    return () => { stop.current = null; end(); };
  }, [text, seed, voice, all, quiet, calm]);
  // A voice only reads what changes in a place it already knows, so the place comes first and its words a moment later.
  useEffect(() => setAloud(text), [text]);
  // New words, a new piece of paper: it comes out of the tail.
  useLayoutEffect(() => { if (still) return; try { paper.current?.animate?.([{ transform: "scale(.15) rotate(-7deg)", opacity: 0.4 }, { transform: "scale(1.05) rotate(1deg)", opacity: 1, offset: 0.6 }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,1.3,.4,1)" }); } catch { /* it is simply there */ } }, [text, still]);
  const t = tail === "down" ? clamp(at ?? w * 0.3, 26, Math.max(26, w - 26)) : clamp(at ?? h * 0.42, 22, Math.max(22, h - 20)), root = tail === "down" ? `${f1(t)}px ${h + 16}px` : tail === "none" ? "50% 60%" : `${tail === "left" ? -16 : w + 17}px ${f1(t + 5)}px`;
  const touch = () => { if (!over && stop.current) { const end = stop.current; stop.current = null; end(); show({ text, to: text.length }); said.current.onEnd?.(); } else onAway?.(); };
  return <div ref={paper} className={cx("mw-bubble", small && "mw-bubble-s", !w && "mw-undrawn", leaving && "mw-bubble-bye")} data-now={!all || undefined} style={{ transformOrigin: root } as CSSProperties} onClick={touch}>
    {!silent && <p role="status" className="mw-sr">{aloud}</p>}
    {w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false"><path d={bubbleShape(w, h, tail, t)} fill="#fffaf0" stroke="#120f12" strokeWidth={3.6} strokeLinejoin="round" /></svg>}
    <span ref={ref} className="mw-bubble-p" aria-hidden="true">{words.map((x, i) => <Fragment key={i}><span className={cx("mw-bubble-w", x.tight && "mw-bubble-t", x.from < to && "mw-bubble-on")}>{x.word}</span>{x.gap && " "}</Fragment>)}</span>
  </div>;
}
