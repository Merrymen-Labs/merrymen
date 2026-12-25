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
      if (tall === null) { b.style.height = ""; l.style.transform = ""; b.removeAttribute("data-more"); b.removeAttribute("data-under"); return; }
      // A line that lies open, or that the keyboard stands on, is the one to be seen, whole, whoever speaks meanwhile.
      const held = document.activeElement instanceof HTMLElement && l.contains(document.activeElement) && document.activeElement.matches(":focus-visible") ? document.activeElement.closest<HTMLElement>("li") : null, open = held ?? l.querySelector('[aria-expanded="true"]')?.closest<HTMLElement>("li") ?? null, li = open ?? (at === null ? null : l.querySelector<HTMLElement>(`[data-mid="${at}"]`)), all = l.scrollHeight - (open ? 0 : 7), room = Math.min(open ? Math.max(tall, open.offsetHeight + 34) : tall, all), foot = li ? li.offsetTop + li.offsetHeight + (open ? 16 : 0) : all, up = Math.max(0, Math.min(all - room, foot - room));
      b.scrollTop = 0; b.style.height = `${room}px`; l.style.transform = up ? `translateY(${-up}px)` : ""; b.toggleAttribute("data-more", up > 2);
      // What comes after the first of them stands there already, and goes under where the window ends: no line is cut in half.
      const rest = room - (foot - up), under = all - up - room > 2 && rest > 2 ? Math.min(rest, 44) : 0; b.toggleAttribute("data-under", under > 0); b.style.setProperty("--ag-under", `${under}px`);
    };
    set(); const o = new ResizeObserver(set), m = new MutationObserver(set); o.observe(l); m.observe(l, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] }); l.addEventListener("focusin", set); l.addEventListener("focusout", set); return () => { o.disconnect(); m.disconnect(); l.removeEventListener("focusin", set); l.removeEventListener("focusout", set); };
  }, [tall, at]);
  return <div ref={box} className="ag-roll"><ol ref={list} className="ag-play" aria-label={label}>{children}</ol></div>;
}
