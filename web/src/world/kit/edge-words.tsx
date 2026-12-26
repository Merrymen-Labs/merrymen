"use client";
/** BIG WORDS ON THE TORN EDGE: the parts of a place. One of them is where you are. */
import { useEffect, useRef, type KeyboardEvent } from "react";
import { isCalm } from "./calm";
import { play } from "./sound";
import { cx, yields } from "./touch";

/** Where the arrow keys go in a row of choices. Right and down are on, left and up are back, and it goes round. */
export function stepIn(key: string, at: number, n: number): number | null {
  if (key === "Home") return 0; if (key === "End") return n - 1; const d = key === "ArrowRight" || key === "ArrowDown" ? 1 : key === "ArrowLeft" || key === "ArrowUp" ? -1 : 0; return d && n ? (at + d + n) % n : null;
}
export function Words({ items, value, onPick, label, controls }: { items: { id: string; label: string }[]; value: string | null; onPick: (id: string) => void; label: string; controls?: string }) {
  const box = useRef<HTMLDivElement>(null), at = items.findIndex((i) => i.id === value), wide = items.map((i) => i.label).join("|");
  // The chosen word comes to the middle by itself, once more when the words change their language. Only the row moves, never the page.
  useEffect(() => { const b = box.current, el = b?.querySelector<HTMLElement>('[aria-selected="true"]'); if (!b || !el || b.scrollWidth <= b.clientWidth + 1 || typeof b.scrollTo !== "function") return; b.scrollTo({ left: el.offsetLeft - (b.clientWidth - el.offsetWidth) / 2, behavior: isCalm() ? "auto" : "smooth" }); }, [value, wide]);
  const pick = (k: number, focus: boolean) => { const i = items[k]; if (!i) return; if (focus) box.current?.querySelectorAll<HTMLElement>('[role="tab"]')[k]?.focus(); if (i.id !== value) { play("tick"); onPick(i.id); } };
  return <div ref={box} className="mw-words" role="tablist" aria-label={label} onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => { const k = [...e.currentTarget.querySelectorAll('[role="tab"]')].indexOf(e.target as Element), to = k < 0 ? null : stepIn(e.key, k, items.length); if (to === null) return; e.preventDefault(); pick(to, true); }}>
    {items.map((i, k) => <button key={i.id} type="button" role="tab" id={controls ? `${controls}-${i.id}` : undefined} aria-controls={controls} aria-selected={i.id === value} tabIndex={k === Math.max(0, at) ? 0 : -1} className={cx("mw-touch", "mw-word")} {...{ onPointerDown: yields.onPointerDown }} onClick={() => pick(k, false)}><span className="mw-dots">{i.label}</span></button>)}
  </div>;
}
