"use client";
/**
 * THE ROPE HIS THINGS HANG FROM. It is the line one writes on at the same time: what is asked for stands on it, and the
 * tools under it swing when they are pulled along. The one in the middle is the one he stands at; the others are smaller
 * and named. Every tool is an ordinary link.
 */
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Art, play, type ArtName } from "../../kit";
import { Bounce, clamp, f1, move } from "../../kit/hand";
import { Touch, cx } from "../../kit/touch";
import { useFrame } from "../../frame/frame";
import type { Reel } from "./reel";

export type Tool = { id: string; art: ArtName; name: string; href: string; /** There is something in it that nobody kept yet. */ marked?: boolean; /** It does not work while nobody is signed in. */ shut?: boolean };
const GAP = 80, ROOM = 20;
/** How far from the middle the tool `d` things away hangs: the one in front gets more room than the others. */
const across = (d: number) => d * GAP + Math.sign(d) * Math.min(1, Math.abs(d)) * ROOM;
/** The other way round, for a finger that pulls the rope: how many things that many pixels are, near the middle. */
export const THING_PX = GAP + ROOM * 0.6;

export function Rope({ reel, tools, width, tight, dim, children, label }: { reel: Reel; tools: readonly Tool[]; width: number; /** Somebody writes on it. */ tight: boolean; /** While one searches: which tools hold an answer. */ dim: ReadonlySet<string> | null; children: ReactNode; label: string }) {
  const box = useRef<HTMLElement>(null), line = useRef<SVGSVGElement>(null), { calm } = useFrame(), half = width / 2, sag = useRef(new Bounce(9, 9, 13, 0.3)), at = useRef(tools.map(() => new Bounce(0, 0, 9.5, 0.13))), last = useRef({ v: 0, x: reel.x }), state = useRef({ half, calm, dim }); state.current = { half, calm, dim };
  // Everything on the rope is painted in one go: where it hangs, how big, how it swings.
  const paint = useMemo(() => () => {
    const { half: H, dim: only } = state.current, s = sag.current.x, x = reel.x, y = (px: number) => { const k = clamp(px / Math.max(1, H), -1.2, 1.2); return s * (1 - k * k); };
    const nav = box.current; if (nav) [...nav.children].forEach((li, i) => {
      const d = reel.off(i, x), a = Math.abs(d), px = across(d), el = li as HTMLElement, size = 1 - 0.4 * Math.min(1, a), out = Math.abs(px) - H; el.style.transform = `translate3d(${(H + px).toFixed(1)}px,${y(px).toFixed(1)}px,0)`; el.style.visibility = out > 50 ? "hidden" : "visible"; el.style.opacity = String(clamp(1 - (out + 34) / 40, 0, 1) * (only && !only.has(el.dataset.id!) ? 0.24 : 1));
      el.style.setProperty("--sz", size.toFixed(3)); el.style.setProperty("--near", (1 - Math.min(1, a)).toFixed(3)); el.style.setProperty("--sw", `${at.current[i]!.x.toFixed(2)}deg`);
    });
    const p = line.current?.querySelectorAll("path"); if (p) { let d = ""; for (let i = 0; i <= 12; i++) { const px = -H - 24 + ((2 * H + 48) * i) / 12; d += `${i ? "L" : "M"}${f1(px + H)} ${f1(8 + y(px) + Math.sin(i * 1.9) * 0.7)}`; } p.forEach((e) => e.setAttribute("d", d)); }
  }, [reel]);
  const swing = useMemo(() => (dt: number) => { let on = false; for (const b of at.current) { b.step(dt); if (Math.abs(b.v) > 0.6 || Math.abs(b.x) > 0.12) on = true; else b.jump(0); } sag.current.step(dt); if (!sag.current.still) on = true; paint(); return on; }, [paint]);
  // The rope is pulled, and what hangs on it lags behind: each a little differently, because no two are equally heavy.
  useEffect(() => reel.hear((x, v) => {
    const push = v - last.current.v; last.current = { v, x }; paint(); if (state.current.calm || !push) return;
    at.current.forEach((b, i) => { if (Math.abs(reel.off(i, x)) < 5) b.v = clamp(b.v + push * 9 * (0.8 + ((i * 7) % 5) * 0.12), -420, 420); }); move(swing);
  }), [reel, paint, swing]);
  useEffect(() => { sag.current.to = tight ? 2 : 9; if (calm) { sag.current.jump(); paint(); return; } if (tight) at.current.forEach((b, i) => { b.v += (i % 2 ? 1 : -1) * 60; }); move(swing); }, [tight, calm, paint, swing]);
  useEffect(() => { paint(); }, [width, dim, paint, tools]);
  // Hits hop, once each.
  useEffect(() => { if (!dim || calm) return; tools.forEach((t, i) => { if (dim.has(t.id)) at.current[i]!.v += i % 2 ? 150 : -150; }); move(swing); }, [dim, calm, swing, tools]);

  // Pulled along with a finger or a mouse, and turned with a wheel that turns sideways.
  const from = useRef<{ x: number; pulls: boolean } | null>(null), hold = useRef<HTMLDivElement>(null), ended = useRef(0);
  useEffect(() => { const el = hold.current; if (!el) return; let t: ReturnType<typeof setTimeout> | null = null, sum = 0; const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) < Math.abs(e.deltaY) || !e.deltaX) return; e.preventDefault(); if (!reel.isHeld) { reel.grab(); sum = 0; } sum -= e.deltaX; reel.drag(sum / THING_PX, e.timeStamp); if (t) clearTimeout(t); t = setTimeout(() => { reel.v = 0; reel.drop(); }, 110); }; el.addEventListener("wheel", wheel, { passive: false }); return () => { el.removeEventListener("wheel", wheel); if (t) clearTimeout(t); }; }, [reel]);
  return <div className="s-rope" data-tight={tight || undefined}>
    <div className="s-rope-ask">{children}</div>
    <div ref={hold} className="s-hang"
      onPointerDown={(e) => { if (e.button) return; from.current = { x: e.clientX, pulls: false }; }}
      onPointerMove={(e) => { const a = from.current; if (!a) return; if (!a.pulls) { if (Math.abs(e.clientX - a.x) < 7) return; a.pulls = true; a.x = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); reel.grab(); } reel.drag((e.clientX - a.x) / THING_PX, e.timeStamp); }}
      onPointerUp={() => { if (from.current?.pulls) { reel.drop(); ended.current = Date.now(); } from.current = null; }} onPointerCancel={() => { if (from.current?.pulls) reel.drop(); from.current = null; }}
      // A pull that ends on a tool is not a touch on it.
      onClickCapture={(e) => { if (Date.now() - ended.current < 60) { e.preventDefault(); e.stopPropagation(); } }}>
      <svg ref={line} className="s-rope-line" width={width} height="26" aria-hidden="true"><path className="s-rope-ink" /><path className="s-rope-in" /><path className="s-rope-tw" /></svg>
      <nav aria-label={label}><ul ref={box as never} className="s-tools">{tools.map((t, i) => <li key={t.id} data-id={t.id} className="s-tool" data-shut={t.shut || undefined}>
        <Touch href={t.href} current={reel.to === i ? "true" : undefined} className={cx("s-tool-t", t.marked && "is-marked")} sound="clack" onPress={() => { at.current[i]!.v += 260; play("creak", 0.4); }}>
          <span className="s-swing"><svg className="s-cord" viewBox="0 0 20 22" width="20" height="22" aria-hidden="true"><path d="M10 0C3 -1 3 6 10 6C17 6 17 -1 10 0V22" /></svg><span className="s-tool-a"><Art name={t.art} size={56} />{t.marked && <i className="s-dot" />}</span></span><span className="s-tool-n">{t.name}</span>
        </Touch></li>)}</ul></nav>
    </div>
  </div>;
}
