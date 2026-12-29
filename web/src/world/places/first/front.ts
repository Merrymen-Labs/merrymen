"use client";
/** HOW HIGH THE HILL RISES on a phone: until the first words and their button stand above the row, and not further. The rest of the page is under them. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useFrame } from "../../frame/frame";

const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect, ROW = 104, PAD = 14, LOWEST = 0.597, LEAST = 0.285;
/** Below this height it is a phone lying on its side. */
export const LYING = 480;
/** Where the hill begins, in page pixels from the top; somebody has to be seen above it, so it never takes more than two thirds. `more` is how much of what follows may show under the first words; a short phone gives the picture that room instead. */
export function edgeAbove(front: number, h: number, more = 0, row = ROW): number { const free = h - row - PAD - front, low = LOWEST * h; return Math.round(Math.max(Math.min(low, free - (free - more > 330 ? more : 0)), Math.min(low, 190, Math.max(h < LYING ? 140 : 160, LEAST * h)))); }

/** Put `ref` on what must be seen at once and hand `top` to the hill. `edge` is the height of the picture above it. */
export function useFront(more = 0, row = ROW): { ref: RefObject<HTMLDivElement | null>; top: number | "rest"; edge: number } {
  const { h, wide, ground } = useFrame(), ref = useRef<HTMLDivElement>(null), [front, set] = useState(0);
  useIt(() => { const e = ref.current; if (!e) return; const read = () => set(e.offsetHeight); read(); const o = new ResizeObserver(read); o.observe(e); return () => o.disconnect(); }, []);
  if (wide) return { ref, top: "rest", edge: h - ground }; if (!front) return { ref, top: "rest", edge: Math.round(LOWEST * h) };
  const edge = edgeAbove(front, h, more, row); return { ref, top: (edge * 844) / h, edge };
}

/** Somebody reads with much larger letters than most. A hidden letter is asked how tall it came out; until then nobody does. */
export function useLarge(): boolean {
  const { w } = useFrame(), [large, set] = useState(false);
  useIt(() => { const p = document.createElement("span"); p.textContent = "M"; p.style.cssText = "position:absolute;visibility:hidden;font-size:50px;line-height:1"; (document.querySelector(".mw") ?? document.body).append(p); set(p.offsetHeight > 62); p.remove(); }, [w]);
  return large;
}
