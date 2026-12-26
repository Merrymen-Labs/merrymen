"use client";
/**
 * THREE LINES OF IT, AND NEVER HALF A WORD. The browser cuts where its three dots happen to fit, in the middle of a word
 * and of a coin's name. Here the last word that still fits is the last one shown; "Why" has all of them.
 */
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** What stands before the dots: no comma, no full stop, no opened quotation left alone. */
export const ended = (s: string): string => `${s.replace(/[\s.,;:!?“"‘'(–—-]+$/u, "")}…`;
/** So many letters are on the first lines. With no room for the dots behind them the last word goes as well. */
export function cutAt(all: string, fits: number, tight: boolean): string {
  const s = all.slice(0, fits), whole = fits >= all.length || /\s/.test(all[fits] ?? "") || /\s$/.test(s), gap = s.trimEnd().search(/\s\S*$/);
  if (whole && !tight) return ended(s);
  // A language without spaces, or one word longer than all the lines: then a letter or two make the room.
  return ended(gap > 0 ? s.slice(0, gap) : [...s].slice(0, -2).join(""));
}

function read(e: HTMLElement, lines: number): string | null {
  const t = e.firstChild; if (!t || t.nodeType !== 3) return null; const all = (t as Text).data, was = e.style.cssText; e.style.display = "block"; e.style.overflow = "visible";
  try {
    const box = e.getBoundingClientRect(), high = parseFloat(getComputedStyle(e).lineHeight) * lines; if (!(high > 0) || box.height <= high + 3) return null;
    const r = document.createRange(), at = (i: number) => { r.setStart(t, i); r.setEnd(t, i + 1); return r.getBoundingClientRect(); }; let lo = 0, hi = all.length;
    while (lo < hi) { const m = (lo + hi + 1) >> 1, q = at(m - 1); if (!q.height || q.top + q.height / 2 < box.top + high) lo = m; else hi = m - 1; }
    let end = lo; while (end > 1 && /\s/.test(all[end - 1]!)) end--;
    return cutAt(all, lo, end > 0 && box.right - at(end - 1).right < 16);
  } catch { return null; } finally { e.style.cssText = was; }
}

/** The words as they are to be shown, or null while all of them fit. Read again when the page grows, shrinks or gets its letters. */
export function useShort(words: string | null, open: boolean, lines = 3): [RefObject<HTMLParagraphElement | null>, string | null] {
  const el = useRef<HTMLParagraphElement>(null), [got, set] = useState<{ of: string | null; short: string | null; wide: number }>({ of: null, short: null, wide: -1 }), [turn, again] = useState(0), fresh = got.of === words && got.wide >= 0;
  useLayoutEffect(() => {
    const e = el.current; if (!e || open || !words) return; if (!fresh) { set({ of: words, short: read(e, lines), wide: e.clientWidth }); return; }
    if (Math.abs(e.clientWidth - got.wide) > 1) { set({ of: null, short: null, wide: -1 }); return; }
    if (typeof ResizeObserver !== "function") return; const o = new ResizeObserver(() => { if (Math.abs(e.clientWidth - got.wide) > 1) set({ of: null, short: null, wide: -1 }); }); o.observe(e); return () => o.disconnect();
  }, [words, open, lines, fresh, got.wide, turn]);
  useLayoutEffect(() => { if (!document.fonts || document.fonts.status === "loaded") return; let off = false; void document.fonts.ready.then(() => { if (!off) { set({ of: null, short: null, wide: -1 }); again((n) => n + 1); } }); return () => { off = true; }; }, []);
  return [el, fresh ? got.short : null];
}
