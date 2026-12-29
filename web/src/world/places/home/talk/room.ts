"use client";
/**
 * HOW HIGH THE HILL STANDS WHILE THEY TALK. As low as it may, so that he is seen; higher, a step at a time, when there is
 * more to say than fits; nearly to the top while somebody writes with a keyboard that covers half the window.
 */
import { useEffect, useState, type RefObject } from "react";
import { FULL } from "../../../frame/hill";

/** So much is always there for the words, the note over them and the line. */
const ROOM = 292, STEP = 64;
/** He is still seen down to the chest. An answer never covers more of him; a question with money in it may. */
const SEEN = 0.235;

export function topOf(o: { h: number; /** What the words would need. */ need: number; /** What stands under and over them: the row, the line, his name. */ fixed: number; tall: boolean; writing: boolean; /** Where the window begins that the keyboard has left. */ from: number }): number {
  if (o.writing) return Math.max(FULL, o.from + 8);
  const rest = Math.max(FULL, Math.round(Math.min(o.h * 0.38, o.h - 122 - ROOM))), least = o.tall ? FULL : Math.min(rest, Math.max(FULL, Math.round(o.h * SEEN))), wants = o.h - o.fixed - o.need;
  return wants >= rest ? rest : Math.max(least, rest - Math.ceil((rest - wants) / STEP) * STEP);
}

/**
 * How far what was said moves up for a question that does not fit under it: so far that all of the question is seen, and
 * then on to where something begins, so that no line stands there cut in half. A question higher than the room begins at
 * its own first line. Null: it is all there already.
 */
export function stopFor(o: { at: number; room: number; top: number; foot: number; /** Where the words over it begin, from above. */ starts: readonly number[] }): number | null {
  if (o.foot - o.at <= o.room) return null; const own = o.top - 8, wants = o.foot - o.room + 6;
  return wants >= own ? own : o.starts.map((x) => x - 6).find((x) => x >= wants && x < own) ?? own;
}

/** Is something being written in here: an amount on the card? The line at the foot is not in here. */
export function useField(box: RefObject<HTMLElement | null>): boolean {
  const [on, set] = useState(false);
  useEffect(() => {
    const look = () => { const a = document.activeElement; set(!!a && a.matches("input,textarea") && !!box.current?.contains(a)); }, soon = () => { setTimeout(look, 0); };
    document.addEventListener("focusin", soon); document.addEventListener("focusout", soon); return () => { document.removeEventListener("focusin", soon); document.removeEventListener("focusout", soon); };
  }, [box]);
  return on;
}

/** What a keyboard covers. An iPhone pushes the page up behind it, an Android phone does not: the window says which. */
export function useKeyboard(on: boolean, h: number): { covers: number; from: number } {
  const [k, set] = useState({ covers: 0, from: 0 });
  useEffect(() => {
    const v = typeof window === "undefined" ? null : window.visualViewport; if (!on || !v) { set((o) => (o.covers || o.from ? { covers: 0, from: 0 } : o)); return; }
    // Somebody who has pinched the page closer sees a part of it: that is not a keyboard.
    const read = () => { if (v.scale > 1.05) return; const from = Math.max(0, Math.round(v.offsetTop)), covers = Math.max(0, Math.round(h - v.offsetTop - v.height)); set((o) => (o.covers === covers && o.from === from ? o : { covers, from })); };
    read(); v.addEventListener("resize", read); v.addEventListener("scroll", read); return () => { v.removeEventListener("resize", read); v.removeEventListener("scroll", read); };
  }, [on, h]);
  return k;
}
