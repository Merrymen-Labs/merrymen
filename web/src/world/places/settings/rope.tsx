"use client";
/**
 * THE ROPE HIS THINGS HANG FROM. It is the line one writes on at the same time: what is asked for stands on it, and the
 * tools under it swing when they are pulled along. The one in the middle is the one he stands at; the others are smaller
 * and named. Every tool is an ordinary link.
 */
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { Art, play, type ArtName } from "../../kit";
import { Bounce, clamp, f1, move } from "../../kit/hand";
import { Touch, cx } from "../../kit/touch";
import { useFrame } from "../../frame/frame";
import type { Reel } from "./reel";

export type Tool = { id: string; art: ArtName; name: string; href: string; /** There is something in it that nobody kept yet. */ marked?: boolean; /** It does not work while nobody is signed in. */ shut?: boolean };
const ROOM = 20;
/** From one tool to the next. A phone shows two to each side; a longer rope has room for whole names, so they hang further apart. */
const gapOf = (half: number) => (half > 240 ? 94 : 80);
/** How far from the middle the tool `d` things away hangs: the one in front gets more room than the others. */
const across = (d: number, half: number) => d * gapOf(half) + Math.sign(d) * Math.min(1, Math.abs(d)) * ROOM;
/** The other way round, for a finger that pulls the rope: how many pixels one thing is, near the middle. */
const thingPx = (half: number) => gapOf(half) + ROOM * 0.6;
const LOW = 9;
/** How far down the rope hangs `px` from its middle, when it is `half` long to both sides. */
const down = (px: number, half: number, sag: number) => { const k = clamp(px / Math.max(1, half), -1.2, 1.2); return sag * (1 - k * k); };
/**
 * Everything is measured from the middle of the rope. So the page that a server sends, which cannot know how wide the
 * phone is, already shows every thing where it hangs, and nothing moves when the first script takes over.
 */
export const hung = (d: number, half: number, sag = LOW) => { const px = across(d, half), a = Math.min(1, Math.abs(d)); return { transform: `translate3d(${px.toFixed(1)}px,${down(px, half, sag).toFixed(1)}px,0)`, visibility: Math.abs(px) - half > 50 ? "hidden" as const : "visible" as const, "--sz": (1 - 0.4 * a).toFixed(3), "--near": (1 - a).toFixed(3) }; };
/** The rope itself, `reach` far to both sides. */
export const strung = (half: number, sag = LOW, reach = half + 24) => { const n = Math.ceil(reach / 18); let d = ""; for (let i = -n; i <= n; i++) { const px = (reach * i) / n; d += `${i > -n ? "L" : "M"}${f1(px)} ${f1(8 + down(px, half, sag) + Math.sin(px * 0.06) * 0.7)}`; } return d; };

export function Rope({ reel, tools, width, tight, dim, children, label }: { reel: Reel; tools: readonly Tool[]; width: number; /** Somebody writes on it. */ tight: boolean; /** While one searches: which tools hold an answer. */ dim: ReadonlySet<string> | null; children: ReactNode; label: string }) {
  const box = useRef<HTMLElement>(null), line = useRef<SVGSVGElement>(null), { calm } = useFrame(), half = width / 2, sag = useRef(new Bounce(LOW, LOW, 13, 0.3)), at = useRef(tools.map(() => new Bounce(0, 0, 9.5, 0.13))), last = useRef({ v: 0, x: reel.x }), state = useRef({ half, calm, dim }); state.current = { half, calm, dim };
  // How it hangs before anything was painted. It is worked out once: from then on the painter has it.
  const start = useRef<{ hangs: CSSProperties[]; line: string } | null>(null); if (start.current?.hangs.length !== tools.length) start.current = { hangs: tools.map((_, i) => hung(reel.off(i), half) as CSSProperties), line: strung(half, LOW, Math.max(half + 24, 640)) };
  // Everything on the rope is painted in one go: where it hangs, how big, how it swings.
  const paint = useMemo(() => () => {
    const { half: H, dim: only } = state.current, s = sag.current.x, x = reel.x, nav = box.current; if (nav) [...nav.children].forEach((li, i) => {
      const el = li as HTMLElement, h = hung(reel.off(i, x), H, s); el.style.transform = h.transform; el.style.visibility = h.visibility; el.style.opacity = only && !only.has(el.dataset.id!) ? "0.24" : "1";
      // Whoever goes by keyboard stops only at what can be seen; the arrow keys walk to the rest.
      const link = el.firstElementChild as HTMLElement | null, stop = Math.abs(across(reel.off(i, x), H)) < H - 12 ? 0 : -1; if (link && link.tabIndex !== stop) link.tabIndex = stop;
      el.style.setProperty("--sz", h["--sz"]); el.style.setProperty("--near", h["--near"]); el.style.setProperty("--sw", `${at.current[i]!.x.toFixed(2)}deg`);
    });
    const p = line.current?.querySelectorAll("path"); if (p) { const d = strung(H, s); p.forEach((e) => e.setAttribute("d", d)); }
  }, [reel]);
  const swing = useMemo(() => (dt: number) => { let on = false; for (const b of at.current) { b.step(dt); if (Math.abs(b.v) > 0.6 || Math.abs(b.x) > 0.12) on = true; else b.jump(0); } sag.current.step(dt); if (!sag.current.still) on = true; paint(); return on; }, [paint]);
  // The rope is pulled, and what hangs on it lags behind: each a little differently, because no two are equally heavy.
  useEffect(() => reel.hear((x, v) => {
    const push = v - last.current.v; last.current = { v, x }; paint(); if (state.current.calm || !push) return;
    at.current.forEach((b, i) => { if (Math.abs(reel.off(i, x)) < 5) b.v = clamp(b.v + push * 9 * (0.8 + ((i * 7) % 5) * 0.12), -420, 420); }); move(swing);
  }), [reel, paint, swing]);
  useEffect(() => { sag.current.to = tight ? 2 : LOW; if (calm) { sag.current.jump(); paint(); return; } if (tight) at.current.forEach((b, i) => { b.v += (i % 2 ? 1 : -1) * 60; }); move(swing); }, [tight, calm, paint, swing]);
  useEffect(() => { paint(); }, [width, dim, paint, tools]);
  // Hits hop, once each.
  useEffect(() => { if (!dim || calm) return; tools.forEach((t, i) => { if (dim.has(t.id)) at.current[i]!.v += i % 2 ? 150 : -150; }); move(swing); }, [dim, calm, swing, tools]);

  // Pulled along with a finger or a mouse, and turned with a wheel that turns sideways.
  const from = useRef<{ x: number; pulls: boolean } | null>(null), hold = useRef<HTMLDivElement>(null), ended = useRef(0);
  useEffect(() => { const el = hold.current; if (!el) return; let t: ReturnType<typeof setTimeout> | null = null, sum = 0; const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) < Math.abs(e.deltaY) || !e.deltaX) return; e.preventDefault(); if (!reel.isHeld) { reel.grab(); sum = 0; } sum -= e.deltaX; reel.drag(sum / thingPx(state.current.half), e.timeStamp); if (t) clearTimeout(t); t = setTimeout(() => { reel.v = 0; reel.drop(); }, 110); }; el.addEventListener("wheel", wheel, { passive: false }); return () => { el.removeEventListener("wheel", wheel); if (t) clearTimeout(t); }; }, [reel]);
  return <div className="s-rope" data-tight={tight || undefined}>
    <div className="s-rope-ask">{children}</div>
    <div ref={hold} className="s-hang"
      onPointerDown={(e) => { if (e.button) return; from.current = { x: e.clientX, pulls: false }; }}
      onPointerMove={(e) => { const a = from.current; if (!a) return; if (!a.pulls) { if (Math.abs(e.clientX - a.x) < 7) return; a.pulls = true; a.x = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); reel.grab(); } reel.drag((e.clientX - a.x) / thingPx(half), e.timeStamp); }}
      onPointerUp={() => { if (from.current?.pulls) { reel.drop(); ended.current = Date.now(); } from.current = null; }} onPointerCancel={() => { if (from.current?.pulls) reel.drop(); from.current = null; }}
      // The tools are links, and a browser would carry a link away under the mouse instead of letting the rope be pulled.
      onDragStart={(e) => e.preventDefault()}
      // A pull that ends on a tool is not a touch on it.
      onClickCapture={(e) => { if (Date.now() - ended.current < 60) { e.preventDefault(); e.stopPropagation(); } }}>
      <svg ref={line} className="s-rope-line" width="1" height="26" aria-hidden="true">{["ink", "in", "tw"].map((k) => <path key={k} className={`s-rope-${k}`} d={start.current!.line} />)}</svg>
      <nav aria-label={label}><ul ref={box as never} className="s-tools">{tools.map((t, i) => <li key={t.id} data-id={t.id} className="s-tool" style={start.current!.hangs[i]} data-shut={t.shut || undefined}>
        <Touch href={t.href} current={reel.to === i ? "true" : undefined} className={cx("s-tool-t", t.marked && "is-marked")} sound="clack" onPress={() => { at.current[i]!.v += 260; play("creak", 0.4); }}>
          <span className="s-swing"><svg className="s-cord" viewBox="0 0 20 22" width="20" height="22" aria-hidden="true"><path d="M10 0C3 -1 3 6 10 6C17 6 17 -1 10 0V22" /></svg><span className="s-tool-a"><Art name={t.art} size={56} />{t.marked && <i className="s-dot" />}</span></span><span className="s-tool-n">{t.name}</span>
        </Touch></li>)}</ul></nav>
    </div>
  </div>;
}
