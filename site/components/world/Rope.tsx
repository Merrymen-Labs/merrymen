"use client";
/**
 * THE ROPE THAT STOPS EVERYTHING, to try out. It is the rope of the app, bead by bead, and it takes a pull, a touch or a
 * key. Here it stops only this page: the colours drain out of it and every film stands still, until it is let go again.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";

const INK = "#120f12", f1 = (n: number) => String(Math.round(n * 10) / 10), clamp = (v: number, a: number, z: number) => Math.min(z, Math.max(a, v));
type Bead = { x: number; y: number; px: number; py: number };

class Cord {
  private b: Bead[]; pull: { x: number; y: number } | null = null; private yank = 0; private top = -260; private v = 0; private paths: SVGPathElement[]; private sign: SVGGElement; still = 0;
  constructor(svg: SVGSVGElement, private len: number, private calm: boolean) {
    this.b = Array.from({ length: 13 }, (_, i) => ({ x: 80, y: i * len, px: 80, py: i * len })); this.paths = [...svg.querySelectorAll<SVGPathElement>(":scope > path")]; this.sign = svg.querySelector("g")!; if (calm) this.top = 0; this.tick(0.016);
  }
  ring() { this.yank = 0.24; this.still = 0; }
  drop() { this.top = -260; this.v = 0; this.still = 0; }
  tick(dt: number) {
    const b = this.b, n = b.length - 1, k = dt * dt * 1600; if (this.calm) { this.top = 0; this.v = 0; }
    this.v += (-this.top * 60 - this.v * 6.4) * dt; this.top += this.v * dt; b[0]!.x = 80; b[0]!.y = this.top - 6; this.yank = Math.max(0, this.yank - dt); const held = this.pull || this.yank > 0; if (held || Math.abs(this.v) > 1) b[5]!.x += (Math.random() - 0.5) * 0.03;
    for (let i = 1; i <= n; i++) { const p = b[i]!, vx = (p.x - p.px) * 0.987, vy = (p.y - p.py) * 0.985; p.px = p.x; p.py = p.y; p.x += vx; p.y += (held ? vy : clamp(vy * 0.93, -3.6, 9)) + k; }
    const rest = this.top - 6 + this.len * n, end = b[n]!;
    for (let it = 0; it < 16; it++) {
      if (this.pull) { end.x += (80 + this.pull.x - end.x) * 0.5; end.y += (rest + this.pull.y - end.y) * 0.5; } else if (this.yank > 0) end.y += (rest + 60 - end.y) * 0.3;
      for (let i = 1; i <= n; i++) { const a = b[i - 1]!, c = b[i]!, dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1; if (d < this.len) continue; const off = ((d - this.len) / d) * 0.5 * (held ? 0.35 : 1); if (i > 1) { a.x += dx * off; a.y += dy * off; c.x -= dx * off; c.y -= dy * off; } else { c.x -= dx * off * 2; c.y -= dy * off * 2; } }
    }
    if (this.calm) b.forEach((p, i) => { p.x = p.px = 80; p.y = p.py = this.top - 6 + i * this.len; });
    let d = `M${f1(b[0]!.x)} ${f1(b[0]!.y)}`, moved = 0; for (let i = 1; i < n; i++) { const p = b[i]!, q = b[i + 1]!; moved += Math.abs(p.x - p.px) + Math.abs(p.y - p.py); d += `Q${f1(p.x)} ${f1(p.y)} ${f1((p.x + q.x) / 2)} ${f1((p.y + q.y) / 2)}`; } d += `L${f1(end.x)} ${f1(end.y)}`; for (const p of this.paths) p.setAttribute("d", d);
    const a = clamp(Math.atan2(end.x - b[n - 2]!.x, end.y - b[n - 2]!.y), -0.6, 0.6); this.sign.setAttribute("transform", `translate(${f1(end.x)} ${f1(end.y)}) rotate(${f1((-a * 180) / Math.PI)})`);
    this.still = !held && moved < 0.12 && Math.abs(this.v) < 1 ? this.still + 1 : 0;
  }
}

export function Rope() {
  const button = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), grey = useRef<HTMLDivElement>(null), cord = useRef<Cord | null>(null), grab = useRef<{ x: number; y: number; done: boolean } | null>(null), wake = useRef<() => void>(() => {}), [stopped, setStopped] = useState(false), [shock, setShock] = useState(false);
  useEffect(() => {
    const b = button.current, svg = b?.querySelector("svg"); if (!b || !svg) return; const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches, c = (cord.current = new Cord(svg, 21, calm)); let raf = 0, last = 0, seen = false;
    const beat = (now: number) => { raf = 0; c.tick(Math.min(0.033, (now - last) / 1000 || 0.016)); last = now; if (seen && (c.pull || c.still < 40)) raf = requestAnimationFrame(beat); };
    wake.current = () => { c.still = 0; if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(beat); } };
    const look = new IntersectionObserver(([e]) => { const now = !!e?.isIntersecting; if (now && !seen) c.drop(); seen = now; if (seen) wake.current(); else release(); }); look.observe(box.current ?? b);
    return () => { look.disconnect(); cancelAnimationFrame(raf); release(); };
  }, []);
  function release() { if (!document.documentElement.hasAttribute("data-stopped")) return; document.documentElement.removeAttribute("data-stopped"); setStopped(false); window.dispatchEvent(new Event("merrymen:stop")); }
  function ring() {
    cord.current?.ring(); wake.current(); try { navigator.vibrate?.(40); } catch { /* not every phone may */ }
    if (document.documentElement.hasAttribute("data-stopped")) { release(); return; }
    const r = button.current!.getBoundingClientRect(), g = grey.current; if (g) { g.style.setProperty("--x", `${Math.round(r.left + r.width / 2)}px`); g.style.setProperty("--y", `${Math.round(r.top + r.height * 0.86)}px`); }
    document.documentElement.setAttribute("data-stopped", ""); setStopped(true); setShock(true); setTimeout(() => setShock(false), 720); window.dispatchEvent(new Event("merrymen:stop"));
  }
  return <>
    <div ref={box} className="halt-in" data-stopped={stopped || undefined}>
      <h2 className="say halt-say" aria-live="polite">{stopped ? "Stopped." : <>Pull the red rope.</>}</h2>
      <p className="halt-why">{stopped ? "In the app, that ends my trading. Here it stops only this page." : "In the app it hangs on every page. Here it stops only this page, so try it."}</p>
      <button ref={button} type="button" className="halt-rope" aria-pressed={stopped} aria-label={stopped ? "Let the rope go, and this page moves again" : "Pull the Stop rope and hold this page still"}
        onPointerDown={(e) => { if (e.button) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* gone already */ } grab.current = { x: e.clientX, y: e.clientY, done: false }; }}
        onPointerMove={(e) => { const g = grab.current, c = cord.current; if (!g || !c) return; c.pull = { x: clamp((e.clientX - g.x) * 0.8, -70, 70), y: clamp((e.clientY - g.y) * 0.8, -14, 96) }; wake.current(); if (!g.done && e.clientY - g.y > 46) { g.done = true; ring(); } }}
        onPointerUp={() => { const g = grab.current; grab.current = null; if (cord.current) cord.current.pull = null; wake.current(); if (g && !g.done) ring(); }} onPointerCancel={() => { grab.current = null; if (cord.current) cord.current.pull = null; wake.current(); }}
        onClick={(e) => { if (e.detail === 0) ring(); }}>
        <svg viewBox="0 0 160 330" aria-hidden="true" focusable="false">
          {[[INK, 12, undefined], ["#e6c48f", 6.5, undefined], ["#a8703c", 6.5, "2.2 6.5"]].map(([stroke, width, dash], i) => <path key={i} d="M80 -6L80 246" fill="none" stroke={stroke as string} strokeWidth={width as number} strokeDasharray={dash as string | undefined} strokeLinecap={dash ? "butt" : "round"} strokeLinejoin="round" />)}
          <g transform="translate(80 246)"><path d="M-52 8H52C60 8 60 54 52 54H-52C-60 54 -60 8 -52 8Z" fill={stopped ? "#6a5f7c" : "#e8394a"} stroke={INK} strokeWidth={4.4} strokeLinejoin="round" /><path d="M-45 15.5C-28 14 6 14 28 14.6" fill="none" stroke="#fff" strokeOpacity=".34" strokeWidth={3.4} strokeLinecap="round" /><circle cy={4} r={8.6} fill="#e6c48f" stroke={INK} strokeWidth={4.2} /><text y={41} textAnchor="middle">{stopped ? "Let go" : "Stop"}</text></g>
        </svg>
      </button>
      <div className="halt-wren" data-as={shock ? "shock" : stopped ? "stop" : "up"} aria-hidden="true">{(["up", "shock", "stop"] as const).map((k) => <img key={k} className={k} src={`/world/wren-${k}.webp`} alt="" width={690} height={960} loading="lazy" decoding="async" draggable={false} />)}</div>
    </div>
    <div ref={grey} className="grey" aria-hidden="true" style={{ "--x": "50%", "--y": "50%" } as CSSProperties} />
  </>;
}
