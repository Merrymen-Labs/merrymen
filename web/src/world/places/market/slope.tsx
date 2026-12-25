"use client";
/**
 * THE PRICE OF ONE COIN AS COUNTRY. The land is the closing price and the agent stands at the newest one. A finger, a tap
 * or the arrow keys take them along it, and the big number is then what it cost there. A hole in the prices is a hole in
 * the land. Every word is page; where no country can be drawn, the page cuts the same land out of paper.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Point } from "../../engine/api";
import { useFrame } from "../../frame/frame";
import { Face } from "../../kit";
import { useLooks } from "../../logic/looks";
import { useDrawn } from "./drawn";
import { nearest, placeOf, stepped, FLAG, type Land as Prices } from "./land";
import { groundOf, ridgeOf } from "./ridge";

export type Flag = { t: number; id: string; practice: boolean; slug: string; name: string };
/** Where somebody was taken to: a bar of this window, or null for the newest price. */
export type Walk = { at: number | null; to: (bar: number | null, forMs?: number) => void };
export function useWalk(land: Prices | null): Walk {
  const [s, set] = useState<{ of: Prices | null; at: number | null }>({ of: land, at: null }), t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(t.current), [land]);
  // Another window is another land: nobody stands at a place of the old one.
  const at = s.of === land ? s.at : null, to = useCallback((bar: number | null, forMs?: number) => { clearTimeout(t.current); set({ of: land, at: bar }); if (forMs) t.current = setTimeout(() => set({ of: land, at: null }), forMs); }, [land]);
  return { at, to };
}

/** How long a place stays after a tap, and after the finger let go. */
const STAYS_MS = 5000, LINGERS_MS = 1300, SLIP = 6;

export function LandLayer({ id, land, flags, walk, words, label, value, over: said, mark, empty, onFlag, slug, who, told, sheet }: {
  id: string; land: Prices | null; flags: Flag[]; walk: Walk;
  /** Said for a place on the land, by a screen reader. */
  value: string; label: string; /** What is written in the sky over it. Nothing down here covers that, also when it is said a moment later. */ over: string;
  /** What stands in the picture: the dearest, the cheapest, and the tag at the feet. */
  words: { hi: ReactNode; lo: ReactNode } | null; mark: ReactNode;
  /** Instead of land: why there is none. */
  empty: ReactNode;
  onFlag: (slug: string) => void; slug: string | null;
  /** Whoever was touched, and what is said about how they got in. */
  who: string | null; told: ReactNode;
  /** The candles, laid over it. */
  sheet: ReactNode;
}) {
  // What is said first keeps its place; the rest gives way to it.
  const { world, w, h, wide, wall, ground, edge, touched } = useFrame(), W = w - wall, box = useRef<HTMLDivElement>(null), why = useRef<HTMLDivElement>(null), over = useRef<HTMLDivElement>(null);
  const drawn = useDrawn("foot", 2600), paper = drawn === "paper", looks = useLooks([...flags.map((f) => f.slug), slug]), [rest, setRest] = useState(0);
  useEffect(() => { world.go("market", "coin"); }, [world]);
  useEffect(() => { world.data("land", land ? { id, line: land.line, flags: flags.map(({ t, id: f, practice }) => ({ t, id: f, practice })), at: walk.at === null ? null : placeOf(land, walk.at) } : null); }, [world, id, land, flags, walk.at]);

  // ── where things are ──
  const size = useMemo(() => (wide ? { top: 214, H: h - ground - 214 } : { top: 0, H: Math.max(120, rest - 168) }), [wide, h, ground, rest]);
  useEffect(() => { if (wide) return; const e = box.current?.closest<HTMLElement>(".fhill")?.querySelector<HTMLElement>(".fhill-hole"); if (e) setRest(e.offsetHeight); }, [wide, h]);
  const ridge = useMemo(() => (paper && land ? ridgeOf(land, { left: wide ? 58 : 24, right: W - (wide ? 58 : 34), high: wide ? 130 : 52, low: size.H - (wide ? 110 : 44), foot: size.H + 30 }) : null), [paper, land, wide, W, size.H]);
  const plain = useMemo(() => (paper && !land ? groundOf({ right: W, low: size.H - (wide ? 170 : 50), foot: size.H + 30 }) : null), [paper, land, W, wide, size.H]);
  const a = useRef<Point>({ x: 0, y: 0, in: false, unit: 0 }), spot = useCallback((what: string): { x: number; y: number } | null => {
    if (ridge && land) { const i = what === "from" ? land.first : what === "to" ? land.line.length - 1 : what === "hi" ? land.hi : what === "lo" ? land.lo : what === "foot" ? walk.at ?? land.last : nearestTo(land, flags.find((f) => f.id === what)?.t), p = i === null ? null : ridge.points[i]; if (what === "to" && !p) return { x: W - (wide ? 58 : 34), y: 0 }; const y0 = wide ? size.top : edge.y - size.H; return p ? { x: p.x, y: p.y + y0 - (what.startsWith(FLAG) ? 31 : 0) } : null; }
    const p = world.headAt(what, a.current); return p ? { x: p.x, y: p.y } : null;
  }, [ridge, land, walk.at, flags, W, wide, size, edge, world]);

  // ── the finger ──
  const f = useRef<{ id: number; x: number; y: number; t: number; on: boolean } | null>(null), held = useRef(false);
  const under = (x: number): number | null => { if (!land) return null; const from = spot("from"), to = spot("to"); return from && to && to.x > from.x ? nearest(land, (x - from.x) / (to.x - from.x)) : null; };
  const go = (x: number, forMs?: number) => { const i = under(x); if (i !== null && (i !== walk.at || forMs)) walk.to(i, forMs); };
  const down = (e: PointerEvent<HTMLDivElement>) => { if (e.button) return; f.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: false }; world.poke("down", e.clientX, e.clientY); };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = f.current; if (!s) { if (e.pointerType === "mouse" && !held.current) go(e.clientX); return; } if (s.id !== e.pointerId) return;
    if (!s.on) { const dx = Math.abs(e.clientX - s.x); if (dx < SLIP || dx < Math.abs(e.clientY - s.y)) return; s.on = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* it is gone already */ } }
    go(e.clientX);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const s = f.current; f.current = null; world.poke("up", e.clientX, e.clientY); if (!s || s.id !== e.pointerId) return; if (s.on) { held.current = false; walk.to(walk.at, LINGERS_MS); return; }
    if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 12) return;
    // A tap on somebody's flag, or on the face over it, is about them. Everywhere else it is a place.
    const face = faceAt(over.current, e.clientX, e.clientY), hit = face ?? world.poke("tap", e.clientX, e.clientY); if (hit?.startsWith(FLAG)) { onFlag(hit.slice(FLAG.length)); return; } if (hit && touched(hit, e.clientX, e.clientY)) return;
    held.current = true; go(e.clientX, STAYS_MS); setTimeout(() => { held.current = false; }, STAYS_MS);
  };
  const gone = () => { f.current = null; if (!held.current) walk.to(null); };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!land || e.metaKey || e.ctrlKey || e.altKey) return; const at = walk.at ?? land.last, by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (by !== undefined) walk.to(stepped(land, at, by)); else if (e.key === "Home") walk.to(land.first); else if (e.key === "End") walk.to(land.last); else if (e.key === "Escape" && walk.at !== null) { e.stopPropagation(); walk.to(null); return; } else return; e.preventDefault();
  };

  // ── what is written on the land ──
  useEffect(() => {
    const el = over.current; if (!el) return; const all = [...el.querySelectorAll<HTMLElement>("[data-mark]")], set = new Map<HTMLElement, string>();
    const put = (e: HTMLElement, x: number, y: number, on: boolean) => { const s = on ? `translate(${x.toFixed(1)}px,${(y - (wide ? size.top : edge.y - size.H)).toFixed(1)}px)` : ""; if (set.get(e) === s) return; set.set(e, s); e.style.transform = s; e.style.visibility = on ? "visible" : "hidden"; };
    const sheeted = !!sheet, taken = [...document.querySelectorAll<HTMLElement>(".mk-sky [data-takes], .mk-price .mw-big-tap")].map((e) => { const r = e.getBoundingClientRect(); return [r.left - 4, r.top, r.right + 4, r.bottom - 2]; }), corners = [[0, 0, wide ? 200 : 146, wide ? 150 : 104], [W - (wide ? 140 : 114), 0, W, wide ? 146 : 104]];
    const look = () => {
      const floor = wide ? h - ground - 6 : edge.y - 30, risen = !wide && rest > 0 && edge.y < rest - 56, foot = spot("foot"), shut: number[][] = [...taken, ...corners], me = foot ? foot.x : -999;
      if (foot) shut.push([foot.x - (wide ? 40 : 26), 0, foot.x + (wide ? 40 : 26), foot.y]);
      for (const e of all) {
        if (sheeted) { put(e, 0, 0, false); continue; }
        const told = e.dataset.mark === "who", what = told ? FLAG + who : e.dataset.mark!, p = risen || (told && !who) ? null : spot(what), bw = e.offsetWidth, bh = e.offsetHeight; if (!p) { put(e, 0, 0, false); continue; }
        let x = Math.max(8, Math.min(W - bw - 8, p.x - bw / 2)), y: number, on = true;
        if (what === "foot") { y = Math.min(floor - bh, p.y + 10); on = walk.at !== null; if (on) shut.push([x, y, x + bw, y + bh]); }
        else if (told) { y = p.y + (wide ? 62 : 48); if (y + bh > floor) y = p.y - bh - 40; shut.push([x, y, x + bw, y + bh]); }
        // The dearest is written into the earth under it, the cheapest into the valley over it, each only where it hides nothing.
        else if (what === "hi") { y = p.y + (wide ? 16 : 11); on = walk.at === null && y + bh < floor; }
        else if (what === "lo") { y = p.y - bh - (wide ? 16 : 10); on = walk.at === null && Math.abs(p.x - me) > bw / 2 + 30; }
        else { y = p.y - bh - (paper ? 1 : 6); x = Math.max(6, Math.min(W - bw - 6, p.x - bw / 2 - (paper ? 0 : 4))); }
        if (on && what !== "foot" && !told && shut.some((s) => x < s[2]! && x + bw > s[0]! && y < s[3]! && y + bh > s[1]!)) on = false;
        if (on) shut.push([x - 2, y - 2, x + bw + 2, y + bh + 2]); put(e, x, y, on);
      }
    };
    look(); const off = world.each(look), hear = edge.hear(look); return () => { off(); hear(); };
  }, [world, edge, spot, W, h, wide, ground, rest, size, walk.at, words, value, said, flags, who, !!sheet, paper]);

  // Without a land there is a sentence instead of it. It begins under what is said of the price, however many lines that is.
  useEffect(() => { const e = why.current, cap = document.querySelector<HTMLElement>(".mk-sky .mk-cap"); if (!e || wide || land || !cap || !rest) return; e.style.setProperty("--under-price", `${Math.max(24, Math.round(cap.getBoundingClientRect().bottom - (rest - size.H)) + 5)}px`); }, [wide, land, rest, size.H, said]);
  useEffect(() => { if (wide || land) return; const see = (y: number) => { if (why.current) why.current.style.visibility = rest > 0 && y < rest - 56 ? "hidden" : ""; }; see(edge.y); return edge.hear(see); }, [wide, land, rest, edge]);
  const standing = ridge && land ? ridge.points[walk.at ?? land.last] : plain?.stand ?? null, cut = ridge ?? plain;
  return <div ref={box} className="mk-land" data-wide={wide || undefined} data-paper={paper || undefined} style={wide ? { top: size.top, right: wall, bottom: ground } : { height: size.H }}
    // The hill closes when it is pulled down from its top. A finger on the land pulls nothing.
    onTouchStart={(e) => e.stopPropagation()} onTouchMove={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
    {cut && <svg className="mk-ridge" viewBox={`0 0 ${W} ${size.H}`} width={W} height={size.H} aria-hidden="true"><path d={cut.skin} fill="#873e7e" /><path d={cut.skin} fill="#5e2d6f" transform="translate(0 26)" /><path d={cut.skin} fill="#3b1c56" transform="translate(0 56)" /><path d={cut.edge} fill="none" stroke="#120f12" strokeWidth={11} strokeLinejoin="round" strokeLinecap="round" /><path d={cut.edge} fill="none" stroke="#fff1de" strokeWidth={5.5} strokeLinejoin="round" strokeLinecap="round" />
      {ridge && flags.map((x) => { const i = land ? nearestTo(land, x.t) : null, p = i === null ? null : ridge.points[i]; return p ? <path key={x.id} d={`M${p.x} ${p.y}V${p.y - 30}${x.practice ? "h19l-1 12h-18" : "l18 6l-18 7"}`} fill={x.practice ? "#b98566" : "#ffb838"} stroke="#120f12" strokeWidth={2.6} strokeLinejoin="round" /> : null; })}</svg>}
    {standing && <span className="mk-stands" style={{ transform: `translate(${standing.x - 26}px,${standing.y - 50}px)` }}><Face slug={slug} look={slug ? looks(slug) : undefined} size={52} drawn /></span>}
    {land ? <div className="mk-finger" role="slider" tabIndex={0} aria-label={label} aria-orientation="horizontal" aria-valuemin={0} aria-valuemax={land.last} aria-valuenow={walk.at ?? land.last} aria-valuetext={value} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { f.current = null; held.current = false; walk.to(null); }} onPointerLeave={gone} onKeyDown={key} onBlur={() => { if (!held.current) walk.to(null); }} />
      : <div ref={why} className="mk-no-land mw-air" data-paper={paper || undefined} role="status"><div>{empty}</div></div>}
    <div ref={over} className="mk-marks">
      <span data-mark="foot" className="mk-tag-foot" aria-hidden="true">{mark}</span><span data-mark="who" className="mk-tag-foot mk-tag-who">{told}</span>
      {flags.slice(-6).reverse().map((x) => <span key={x.id} data-mark={x.id} aria-hidden="true" className="mk-flag-face" data-practice={x.practice || undefined}><Face slug={x.slug} look={looks(x.slug)} size={wide ? 34 : 26} /></span>)}
      {words && land && land.hi !== land.lo ? <><span data-mark="hi" aria-hidden="true" className="mk-tag-hi mw-air">{words.hi}</span><span data-mark="lo" aria-hidden="true" className="mk-tag-lo mw-air">{words.lo}</span></> : null}
    </div>
    {sheet}
  </div>;
}

const nearestTo = (land: Prices, t: number | undefined): number | null => { if (t === undefined) return null; let best: number | null = null, far = Infinity; land.line.forEach((p, i) => { if (p && Math.abs(p.t - t) < far) { far = Math.abs(p.t - t); best = i; } }); return best; };
/** A face is small: a little beside it is still meant for it. */
function faceAt(box: HTMLElement | null, x: number, y: number): string | null {
  for (const e of box?.querySelectorAll<HTMLElement>(".mk-flag-face") ?? []) { if (e.style.visibility !== "visible") continue; const r = e.getBoundingClientRect(); if (x > r.left - 8 && x < r.right + 8 && y > r.top - 8 && y < r.bottom + 14) return e.dataset.mark ?? null; } return null;
}
