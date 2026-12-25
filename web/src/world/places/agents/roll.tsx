"use client";
/**
 * THE PLAY ROLLS. Where there is room for a few lines only, the one that is being said stands at the foot of the window and
 * what was said before it goes up and away, as on a roll of paper. Where there is room, or a line lies open, it stands still.
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";

export function Roll({ children, tall, at, label }: { children: ReactNode; /** Page pixels for the lines. Null: as many as they need. */ tall: number | null; /** The line that must be seen. */ at: number | null; label: string }) {
  const box = useRef<HTMLDivElement>(null), list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const b = box.current, l = list.current; if (!b || !l) return;
    const set = () => {
      if (tall === null) { b.style.height = ""; l.style.transform = ""; b.removeAttribute("data-more"); return; }
      // A line that lies open is the one to be seen, whole, whoever speaks meanwhile.
      const open = l.querySelector('[aria-expanded="true"]')?.closest<HTMLElement>("li") ?? null, li = open ?? (at === null ? null : l.querySelector<HTMLElement>(`[data-mid="${at}"]`)), all = l.scrollHeight - (open ? 0 : 16), room = Math.min(open ? Math.max(tall, open.offsetHeight + 34) : tall, all), foot = li ? li.offsetTop + li.offsetHeight + (open ? 16 : 0) : all, up = Math.max(0, Math.min(all - room, foot - room));
      b.style.height = `${room}px`; l.style.transform = up ? `translateY(${-up}px)` : ""; b.toggleAttribute("data-more", up > 2);
    };
    set(); const o = new ResizeObserver(set), m = new MutationObserver(set); o.observe(l); m.observe(l, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] }); return () => { o.disconnect(); m.disconnect(); };
  }, [tall, at]);
  return <div ref={box} className="ag-roll"><ol ref={list} className="ag-play" aria-label={label}>{children}</ol></div>;
}
