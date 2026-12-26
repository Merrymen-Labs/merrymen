"use client";
/**
 * THE COUNTRY BEFORE IT CAN BE DRAWN. A picture of the same place, taken from the same engine with nobody in it, comes
 * with the page itself. So whoever opens the site looks at a finished evening from the first moment, and when the engine
 * is ready its own picture comes up on exactly the same spot and starts to live. One small file, only of what is open: the
 * five places, and the four other views that links lead to (a coin, one agent, the path, the field of flags). The sums that put it there are the engine's own camera sums, written into frame.css.
 *
 * The files and these numbers come out of a tool: when a place is built anew, take its picture again instead of editing.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { LOW, type PlaceId } from "../engine/api";
import type { Here } from "../logic/place";
import { WIDE } from "../engine/api";
import { useFrame } from "./frame";

/** `wide` is the picture's width in body lengths; `at` and `low` say where in it the point lies that the camera looks at, from its left and from its foot. */
type Pic = { src: string; wide: number; at: number; low: number; px: [number, number] };
type View = PlaceId | "coin" | "alone" | "path" | "field";
/** `m`: Home in a low window, where he stands beside the number and the camera is nearer. */
const PICS: Record<View, { s: Pic; l: Pic; m?: Pic }> = {
  home: { s: { src: new URL("./art/home-s.webp", import.meta.url).href, wide: 2.79, at: 1.395, low: 0.561, px: [948, 687] }, l: { src: new URL("./art/home-l.webp", import.meta.url).href, wide: 5.161, at: 2.581, low: 0.672, px: [1920, 888] }, m: { src: new URL("./art/home-m.webp", import.meta.url).href, wide: 3.252, at: 2.051, low: 0.57, px: [1106, 543] } },
  market: { s: { src: new URL("./art/market-s.webp", import.meta.url).href, wide: 5.568, at: 0.952, low: 0.208, px: [1392, 544] }, l: { src: new URL("./art/market-l.webp", import.meta.url).href, wide: 6.222, at: 1.462, low: 1.022, px: [1400, 1088] } },
  agents: { s: { src: new URL("./art/agents-s.webp", import.meta.url).href, wide: 3.395, at: 1.698, low: 0.595, px: [1154, 1330] }, l: { src: new URL("./art/agents-l.webp", import.meta.url).href, wide: 4.667, at: 2.333, low: 0.83, px: [1400, 1088] } },
  money: { s: { src: new URL("./art/money-s.webp", import.meta.url).href, wide: 3.249, at: 1.625, low: 0.584, px: [1105, 1079] }, l: { src: new URL("./art/money-l.webp", import.meta.url).href, wide: 3.387, at: 1.693, low: 0.68, px: [1400, 1088] } },
  settings: { s: { src: new URL("./art/settings-s.webp", import.meta.url).href, wide: 2.589, at: 1.295, low: 0.554, px: [880, 607] }, l: { src: new URL("./art/settings-l.webp", import.meta.url).href, wide: 2.797, at: 1.399, low: 0.667, px: [1400, 1088] } },
  coin: { s: { src: new URL("./art/coin-s.webp", import.meta.url).href, wide: 7.25, at: 3.625, low: 2.688, px: [1392, 860] }, l: { src: new URL("./art/coin-l.webp", import.meta.url).href, wide: 9.333, at: 4.667, low: 4.353, px: [1400, 1088] } },
  alone: { s: { src: new URL("./art/alone-s.webp", import.meta.url).href, wide: 2.1, at: 1.05, low: 0.634, px: [714, 1024] }, l: { src: new URL("./art/alone-l.webp", import.meta.url).href, wide: 3.2, at: 1.6, low: 0.775, px: [1400, 1368] } },
  path: { s: { src: new URL("./art/path-s.webp", import.meta.url).href, wide: 2.505, at: 1.253, low: 0.623, px: [852, 918] }, l: { src: new URL("./art/path-l.webp", import.meta.url).href, wide: 3.05, at: 1.525, low: 0.71, px: [1400, 1308] } },
  field: { s: { src: new URL("./art/field-s.webp", import.meta.url).href, wide: 4.549, at: 2.275, low: 0.569, px: [1392, 1078] }, l: { src: new URL("./art/field-l.webp", import.meta.url).href, wide: 4.55, at: 2.275, low: 0.569, px: [1400, 1428] } },
};
const VIEWS: Record<string, View> = { "market/coin": "coin", "agents/agent": "alone", "agents/now": "path", "agents/ranking": "field", "agents/yard": "field" };
const viewOf = (h: Here): View => VIEWS[`${h.place}/${h.page}`] ?? h.place;
const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** `there`: the country itself is drawn now. The picture waits until that has come up, then it is taken away. */
export function Before({ there }: { there: boolean }) {
  const { here, wide, edge } = useFrame(), el = useRef<HTMLDivElement>(null), [over, setOver] = useState(false), view = viewOf(here), { s, l, m } = PICS[view];
  useEffect(() => { if (!there) { setOver(false); return; } const t = setTimeout(() => setOver(true), 1100); return () => clearTimeout(t); }, [there]);
  // It ends where the hill begins, wherever the words let that be.
  useIt(() => { const e = el.current; if (!e) return; if (wide) { e.style.height = ""; return; } const put = (y: number) => { if (y > 0) e.style.height = `${Math.max(200, y)}px`; }; put(edge.y); return edge.hear(put); }, [wide, edge, over]);
  // One that does not come leaves the evening's own colours, never the sign for a broken picture. It may have failed before this was awake.
  useIt(() => { const i = el.current?.querySelector("img"); if (i?.complete && !i.naturalWidth) i.style.display = "none"; }, [view]);
  if (over) return null;
  return (
    <div className="fbefore" ref={el} data-view={view} data-gone={there || undefined} aria-hidden="true">
      <picture key={view}>
        <source media={`(min-width: ${WIDE}px)`} srcSet={l.src} width={l.px[0]} height={l.px[1]} />
        {m && <source media={LOW} srcSet={m.src} width={m.px[0]} height={m.px[1]} />}
        <img src={s.src} alt="" width={s.px[0]} height={s.px[1]} fetchPriority="high" decoding="async" draggable={false} onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ "--sw": s.wide, "--sx": s.at, "--sy": s.low, "--lw": l.wide, "--lx": l.at, "--ly": l.low, ...(m ? { "--mw": m.wide, "--mx": m.at, "--my": m.low } : {}) } as CSSProperties} />
      </picture>
    </div>
  );
}
