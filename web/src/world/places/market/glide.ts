"use client";
/** A LIST THAT IS SORTED ANEW: every row walks to its new place, so that the eye can follow the one it was reading. */
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { useCalm } from "../../kit";

const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect;
const EASE = "cubic-bezier(.2,.85,.25,1)";

/** `key` changes when the order does. Rows carry `data-id`. */
export function useGlide<T extends HTMLElement>(key: string): RefObject<T | null> {
  const box = useRef<T>(null), was = useRef<{ key: string; at: Map<string, number> }>({ key, at: new Map() }), calm = useCalm();
  useIt(() => {
    const el = box.current; if (!el) return; const rows = [...el.querySelectorAll<HTMLElement>("[data-id]")], at = new Map(rows.map((r) => [r.dataset.id!, r.offsetTop])), old = was.current; was.current = { key, at };
    if (old.key === key || calm || !old.at.size) return; const seen = el.getBoundingClientRect().top, foot = window.innerHeight;
    rows.forEach((r) => { const y = seen + r.offsetTop, from = old.at.get(r.dataset.id!); if (y > foot + 200) return; if (from === undefined) { r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" }); return; } const by = Math.max(-foot, Math.min(foot, from - r.offsetTop)); if (by) r.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 420, easing: EASE }); });
  });
  return box;
}
