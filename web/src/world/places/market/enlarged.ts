"use client";
/**
 * SOMEBODY MADE ONLY THE LETTERS LARGER. A page that is zoomed is simply a narrower page, and needs nothing. Letters that
 * grow by themselves, as some browsers offer, run into each other wherever two things share a line. No media query tells,
 * so a letter of a known size is measured, and the root says so while the Market is open.
 */
import { useEffect } from "react";

const SIZE = 100, FROM = 1.25;
export function useEnlarged() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".mw"); if (!root) return; const s = document.createElement("span"); s.textContent = "0"; s.setAttribute("aria-hidden", "true"); s.className = "mk-probe"; root.append(s);
    const look = () => root.toggleAttribute("data-enlarged", s.offsetHeight >= SIZE * FROM); look(); const see = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(look); see?.observe(s);
    return () => { see?.disconnect(); s.remove(); root.removeAttribute("data-enlarged"); };
  }, []);
}
