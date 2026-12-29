"use client";
/**
 * THE PLAY ROLLS. Where there is room for a few lines only, the one that is being said is always seen, with as many of those
 * before it as fit, and what was said earlier goes up and away, as on a roll of paper. Only whole lines are seen: none is cut
 * in half. Where there is room for all of them it stands still.
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";

export function Roll({ children, tall, at, label, least = 0 }: { children: ReactNode; /** Page pixels for the lines. Null: as many as they need. "one": only the line that must be seen. */ tall: number | "one" | null; /** So much is kept free for them, so that nothing else looks over the pen. */ least?: number; /** The line that must be seen. Null: the last. */ at: number | null; label: string }) {
  const box = useRef<HTMLDivElement>(null), list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const b = box.current, l = list.current; if (!b || !l) return;
    const set = () => {
      const rows = [...l.children] as HTMLElement[]; if (tall === null || !rows.length) { b.style.height = b.style.minHeight = l.style.transform = ""; b.style.setProperty("--ag-under", "0px"); return; }
      // A line that lies open, or that the keyboard stands on, is the one to be seen, whole, whoever speaks meanwhile.
      const held = document.activeElement instanceof HTMLElement && l.contains(document.activeElement) && document.activeElement.matches(":focus-visible") ? document.activeElement.closest<HTMLElement>("li") : null, open = held ?? l.querySelector('[aria-expanded="true"]')?.closest<HTMLElement>("li") ?? null, li = open ?? (at === null ? null : l.querySelector<HTMLElement>(`[data-mid="${at}"]`)) ?? rows.at(-1)!;
      const lead = rows[0]!.offsetTop, all = l.scrollHeight - (open ? 0 : 7), room = Math.min(all, Math.max(tall === "one" ? 0 : tall, li.offsetHeight + lead + (open ? 34 : 0))), from = Math.max(0, Math.min(all - room, li.offsetTop + li.offsetHeight + (open ? 16 : 0) - room));
      // It begins with the first line that fits in whole. Whatever begins in the window and does not end in it waits underneath, hair and all.
      const first = rows.find((x) => x.offsetTop - lead >= from - 0.5) ?? li, up = Math.min(first.offsetTop, li.offsetTop) - lead, end = up + room, cut = rows.find((x) => x.offsetTop - 5 < end && x.offsetTop + x.offsetHeight > end + 1);
      b.scrollTop = 0; b.style.height = `${room}px`; b.style.minHeight = least > room ? `${least}px` : ""; l.style.transform = up ? `translateY(${-up}px)` : ""; b.style.setProperty("--ag-under", `${(cut ? end - cut.offsetTop + 5 : 0) + Math.max(0, least - room)}px`);
    };
    set(); const o = new ResizeObserver(set), m = new MutationObserver(set); o.observe(l); m.observe(l, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] }); l.addEventListener("focusin", set); l.addEventListener("focusout", set); return () => { o.disconnect(); m.disconnect(); l.removeEventListener("focusin", set); l.removeEventListener("focusout", set); };
  }, [tall, at, least]);
  return <div ref={box} className="ag-roll"><ol ref={list} className="ag-play" aria-label={label}>{children}</ol></div>;
}
