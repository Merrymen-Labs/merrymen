"use client";
/**
 * THE HILL, and what stands in the sky above it. The hill is an ordinary page that scrolls: its first screen is a hole
 * through which the world is seen, so the finger moves it as a phone moves any page, and touches in the hole reach the
 * world. On a wide window it is a wall beside the world, and nothing rises.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Point } from "../engine/api";
import { curve } from "../kit/calm";
import { cx } from "../kit/touch";
import { useFrame } from "./frame";
import { useSkyDrag } from "./drag";
import { Posted } from "./notice";
import { useWords } from "../words";
import { WORLD } from "../words-world";
import { Grass, onBeat, turfStill } from "./tools";

/** "rest": as low as its words allow, so that he gets the room. "half" and "full" are the same height on every page. A number is page pixels from the top on a phone 844 high. */
export type Top = "rest" | "half" | "full" | number;
export const FULL = 112, LOWEST = 0.597;
const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect;
export function edgeFor(top: Top, h: number, need: number, sent = false): number {
  if (top === "full") return FULL; if (top === "half") return Math.round(h * 0.38); const low = Math.round((typeof top === "number" ? top / 844 : /* where most pages end up once their words are measured */ sent ? 0.56 : LOWEST) * h);
  return typeof top === "number" ? Math.max(FULL, low) : Math.max(Math.min(low, h - need), Math.min(low, 218));
}

/** How the hill settles at a new height: a little too far, and back. */
const RISE = () => curve("linear(0,.26 9%,.66 21%,.9 32%,1.02 44%,1.03 55%,1.005 74%,1)", "cubic-bezier(.25,1.15,.4,1)");

/** A part of the window, in the stylesheet's own words: right on every phone, also before anybody measured this one. */
const part = (k: number) => `${(k * 100).toFixed(2)}svh`;

export function OnHill({ children, top = "rest", label, title, className, posted = true }: {
  children: ReactNode; top?: Top;
  /** What a screen reader calls this page. */
  label: string;
  /** Written in the strip of sky that is left when the hill has covered everything. Without it the label stands there. */
  title?: string;
  className?: string;
  /** What Merrymen says to everybody stands here first. Not where the page says it itself. */
  posted?: boolean;
}) {
  const say = useWords("world", WORLD); const f = useFrame(), { wide, lay, calm, h, w, sent, wall, ground, edge, here, memory, world } = f, scroller = useRef<HTMLDivElement>(null), hill = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null);
  const [need, setNeed] = useState(0), y = wide ? 0 : edgeFor(top, h, need, sent), key = `${here.place}/${here.page}/${here.id ?? ""}`, was = useRef<string | null>(null), shown = useRef(edge.y || y), guessed = useRef(sent);
  const laid = useRef<string | null>(null), dug = useRef(ground);
  useIt(() => { const b = body.current; if (!b) return; const read = () => setNeed(b.offsetHeight); read(); const o = new ResizeObserver(read); o.observe(b); return () => o.disconnect(); }, []);
  useIt(() => { if (lay === "low") f.dig(need); }, [lay, need, f.dig]);
  const place = useCallback(() => { const s = scroller.current; if (!s) return; edge.set(lay === "wall" ? 0 : lay === "low" ? h - ground : y - Math.max(0, s.scrollTop)); }, [edge, lay, h, ground, y]);
  useSkyDrag(scroller);
  // The world gets what the hill leaves free.
  useIt(() => {
    const rect = (e: number) => wide ? { x: 0, y: 0, w: w - wall, h: h - ground } : { x: 0, y: 0, w, h: Math.max(200, e) };
    place(); world.room(rect(edge.y), was.current === null); let rest: (() => void) | null = null;
    return ((off) => () => { off(); rest?.(); })(edge.hear((e) => { if (wide) return; const gone = e < 150; if (gone && !rest) rest = world.pause("covered"); if (!gone && rest) { rest(); rest = null; } if (!gone) world.room(rect(e)); }));
  }, [wide, w, h, wall, ground, y, edge, world, place]);
  // Another page: the hill moves from where it was to where it belongs, the words come up through it.
  useIt(() => {
    const s = scroller.current, el = hill.current, b = body.current; if (!s || !el || !b) return; const from = guessed.current && !sent ? /* the page was sent for a window nobody has: the hill stands right already, only its number was wrong */ y : shown.current, first = was.current !== key, /* the words the page was sent with are being read already: they do not come up a second time */ come = first && !sent; was.current = key;
    if (first) { s.scrollTop = memory.back ? memory.down.get(window.location.href) ?? 0 : 0; place(); }
    const by = wide ? 0 : from - y; shown.current = y; const woke = guessed.current; guessed.current = sent; if (calm) { if (come) b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); return; }
    if (wide && (lay !== laid.current || !laid.current)) { if (laid.current) s.animate([{ transform: lay === "wall" ? `translateX(${wall + 30}px)` : `translateY(${ground + 60}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.9,.25,1)" }); }
    // Along the foot it grows and shrinks with its words.
    const grew = lay === "low" && laid.current === "low" && !woke ? ground - dug.current : 0; if (Math.abs(grew) > 2) el.animate([{ transform: `translateY(${grew}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.9,.25,1)" });
    laid.current = lay; dug.current = ground;
    if (Math.abs(by) > 2 && s.scrollTop < 2) el.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 460, easing: RISE() });
    if (come) b.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 230, easing: "cubic-bezier(.2,.8,.3,1)" });
  }, [key, y, lay, sent, ground]);
  // Pulled down from its top, a page that lies open closes: the hill comes along with the finger and goes, or springs back. The long lists by the fire do not: whoever pulls there wants to see what is new.
  const pull = useRef<{ y: number; by: number } | null>(null), closes = !wide && here.page !== "" && !f.locked && !(here.place === "agents" && here.page !== "agent");
  const down = { onTouchStart: (e: React.TouchEvent) => { pull.current = closes && e.touches.length === 1 && (scroller.current?.scrollTop ?? 1) <= 0 ? { y: e.touches[0]!.clientY, by: 0 } : null; }, onTouchMove: (e: React.TouchEvent) => { const p = pull.current, el = hill.current; if (!p || !el) return; if ((scroller.current?.scrollTop ?? 0) > 0) { pull.current = null; el.style.transform = ""; return; } p.by = Math.max(0, e.touches[0]!.clientY - p.y); el.style.transform = p.by > 6 ? `translateY(${(p.by * 0.55).toFixed(1)}px)` : ""; }, onTouchEnd: () => { const p = pull.current, el = hill.current; pull.current = null; if (!p || !el) return; const by = p.by * 0.55; el.style.transform = ""; if (p.by > 120) { shown.current = y + by; f.back(); } else if (by > 3) el.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: calm ? 0 : 240, easing: "cubic-bezier(.2,.8,.3,1)" }); } };
  return (
    <div className="fhill" data-lay={lay} data-pulls={closes ? "" : undefined} ref={scroller} onScroll={() => { place(); const s = scroller.current?.scrollTop ?? 0; shown.current = y - s; memory.down.set(window.location.href, s); }} data-page={key}>
      <div className="fhill-hole" style={{ height: sent ? part(y / h) : y }} aria-hidden="true" />
      <main className="fhill-land" ref={hill} tabIndex={-1} style={{ minHeight: lay === "low" ? "var(--floor)" : wide ? "100%" : sent ? part(1 - y / h) : h - y }} aria-label={label} {...down}>
        {lay === "wall" ? <Torn /> : <Turf />}
        <div className={cx("fhill-in", className)} ref={body}>{posted && <Posted />}{/* Before the scripts a page can be read; without them nothing on it can be pressed, and it says why. */}<noscript><p className="fhill-mute">{say("noScripts")}</p></noscript>{children}</div>
      </main>
      <Band title={title ?? label} up={() => scroller.current?.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" })} />
    </div>
  );
}

const STILL: Record<string, ReturnType<typeof turfStill>> = {};
/** The grass along the edge. It bends away from a finger and into the wind. Until it can be drawn it stands there as the page brought it. */
export function Turf({ gust }: { gust?: number }) {
  const el = useRef<HTMLCanvasElement>(null), { w, calm, sent, wide } = useFrame(), it = useRef<Grass | null>(null), [still, setStill] = useState(sent), s = still ? (STILL[String(wide)] ??= turfStill(wide ? 2000 : 460)) : null;
  useEffect(() => { const c = el.current; if (!c) return; const g = (it.current = new Grass(c)), quiet = calm, off = onBeat((dt) => g.tick(dt, quiet)), move = (e: PointerEvent) => { const r = c.getBoundingClientRect(); g.px = e.clientX - r.left; g.py = e.clientY - r.top; if (g.py < -40 || g.py > 110) g.px = g.py = -999; }, away = () => { g.px = g.py = -999; }; window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("pointerup", away); window.addEventListener("pointercancel", away); return () => { off(); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", away); window.removeEventListener("pointercancel", away); }; }, [calm]);
  useEffect(() => { if (sent) return; it.current?.size(w); setStill(false); }, [w, calm, sent]); useEffect(() => { if (gust) it.current?.gust(gust); }, [gust]);
  return <>{s && <svg className="fturf" aria-hidden="true" focusable="false"><path d={s.hill} className="fturf-in" /><path d={s.paper} fill="#fff6e6" /><path d={s.ink} fill="none" stroke="#120f12" strokeWidth="2.6" />{s.rows.map((r) => <path key={r.tone} d={r.d} fill={r.tone} />)}</svg>}<canvas ref={el} className="fturf" aria-hidden="true" /></>;
}

/** The wall's own edge, where the page was torn off: paper, then ink, then the evening. */
function Torn() {
  const { h, sent } = useFrame(), H = (sent ? 1500 : Math.max(h, 400)) + 40, at = (y: number, k: number) => 13 + Math.sin(y * 0.0123 + 0.8) * 5 + Math.sin(y * 0.047 + 2) * 2.4 + (k ? 5 + Math.abs(Math.sin(y * 0.041) + Math.sin(y * 0.113) * 0.6) * 5 : 0), line = (k: number) => { let d = ""; for (let y = 0; y <= H; y += 9) d += `${y ? "L" : "M"}${at(y, k).toFixed(1)} ${y}`; return d; }, ink = line(0);
  return <svg className="ftorn" width="40" height={H} aria-hidden="true"><path d={`${ink}L40 ${H}V0Z`} fill="#fff6e6" /><path d={`${line(1)}L40 ${H}V0Z`} className="ftorn-in" /><path d={ink} fill="none" stroke="#120f12" strokeWidth="3" /></svg>;
}

/** When the hill covers everything, a strip of the evening stays, torn along its foot: the lantern and the rope hang in it. */
function Band({ title, up }: { title: string; up: () => void }) {
  const el = useRef<HTMLDivElement>(null), { edge, wide, calm } = useFrame();
  useEffect(() => { const see = (y: number) => { const on = !wide && y < FULL - 22; const e = el.current; if (e && e.hasAttribute("data-on") !== on) e.toggleAttribute("data-on", on); }; see(edge.y); return edge.hear(see); }, [edge, wide, calm]);
  return <div className="fband" ref={el}><button type="button" className="fband-t mw-touch" onClick={up} tabIndex={-1} aria-hidden="true">{title}</button><svg viewBox="0 0 390 22" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H390V9L371 13L352 9L331 15L308 10L290 14L267 9L246 15L221 11L199 16L178 10L155 14L133 9L108 15L88 10L64 14L41 9L20 14L0 10Z" /></svg></div>;
}

/** Words in the sky, behind him: the number, a name, a price. It moves away with the world when the hill rises. */
export function InSky({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const el = useRef<HTMLDivElement>(null), foot = useRef(0), { edge, wide, h, world } = useFrame();
  // The picture hears how far down these words reach, so that nobody stands before them.
  useIt(() => { const e = el.current; if (!e || wide) return; const read = () => { const last = e.lastElementChild; foot.current = last ? Math.round(last.getBoundingClientRect().bottom - e.getBoundingClientRect().top) : 0; world.data("words", foot.current); }; read(); const o = new ResizeObserver(read); o.observe(e); for (const c of e.children) o.observe(c); return () => { o.disconnect(); world.data("words", 0); }; }, [wide, h, world]);
  useEffect(() => { const e = el.current; if (!e) return; const see = (y: number) => { const rest = Math.max(Math.min(230, h * 0.27), /* tall words go as soon as the grass is at their feet */ Math.min(foot.current - 18, h * 0.5)), k = wide ? 0 : Math.max(0, Math.min(1, (rest - y) / 90)); e.style.opacity = String(1 - k); e.style.transform = k ? `translateY(${(-k * 34).toFixed(1)}px)` : ""; e.toggleAttribute("inert", k > 0.9); }; see(edge.y || h); return edge.hear(see); }, [edge, wide, h]);
  return <div ref={el} className={cx("finsky", className)} style={style}>{children}</div>;
}

/** Something that hangs on a thing in the picture: a bubble over a head, a tag on a coin. `else` is where it stands, in parts of the free picture, when nothing is drawn. */
export function Pin({ at, children, dx = 0, dy = 0, up = 0, className, else: other, keep }: { at: string; children: ReactNode; /** Page pixels beside it. */ dx?: number; dy?: number; /** Body heights above it. */ up?: number; className?: string; else?: { x: number; y: number }; /** Stay inside the free picture by this many pixels. */ keep?: number }) {
  const el = useRef<HTMLDivElement>(null), { world, w, h, wall, ground, wide, edge } = useFrame();
  useIt(() => {
    const e = el.current; if (!e) return; const p: Point = { x: 0, y: 0, in: false, unit: 0 }, W = w - wall; let last = "";
    const put = () => { const a = world.headAt(at, p), H = wide ? h - ground : edge.y || h; let x = a ? a.x + dx : other ? other.x * W : NaN, y = a ? a.y + dy - up * a.unit : other ? other.y * H : NaN; const on = Number.isFinite(x) && (!a || a.in); if (on && keep !== undefined) { const r = e.offsetWidth / 2, t = e.offsetHeight; x = Math.max(keep + r, Math.min(W - keep - r, x)); y = Math.max(keep + t, Math.min(H - keep, y)); } const s = on ? `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` : ""; if (s === last) return; last = s; e.style.transform = s; e.style.visibility = on ? "visible" : "hidden"; };
    put(); return world.each(put);
  }, [at, dx, dy, up, world, w, h, wall, ground, wide, edge, keep, other?.x, other?.y]);
  return <div ref={el} className={cx("fpin", className)} style={{ visibility: "hidden" }}>{children}</div>;
}
