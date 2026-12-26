"use client";
/**
 * THE HOUR OF HIS DAILY REPORT: the sun is pulled along its own way across the sky, and at night it is the moon. The
 * reader's hour stands big, because that is the one that wakes them; the server's own stands small beside it.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Art, play, useCalm } from "../../../kit";
import { Bounce, clamp, f1, move, rest, useSize } from "../../../kit/hand";
import { hereHour, hourText } from "../figures";
import { useTent } from "../form";

/** The way of the sun: midnight at both ends, noon on top. */
const at = (h: number, w: number) => { const k = h / 24, x = 22 + (w - 44) * k; return { x, y: 104 - Math.sin(Math.PI * clamp((h - 3) / 18, 0, 1)) * 76 }; };
export function Hour() {
  const { f, put, busy, say } = useTent(), [ref, { w }] = useSize<HTMLDivElement>(), calm = useCalm(), utc = Number(f.v.telegramDigestHour ?? 0), here = (u: number) => (f.hosted ? hereHour(u, f.offsetMin) : u);
  // Twenty-four places, in the order of the reader's own day.
  const day = useMemo(() => Array.from({ length: 24 }, (_, u) => ({ u, h: f.hosted ? hereHour(u, f.offsetMin) : u })).sort((a, b) => a.h - b.h), [f.hosted, f.offsetMin]), i = day.findIndex((d) => d.u === utc), h = here(utc), sun = h >= 6 && h < 18.5;
  const [x, setX] = useState(h), spring = useRef(new Bounce(h, h, 15, 0.62)), from = useRef(false);
  useEffect(() => { const s = spring.current; if (calm) { s.jump(h); setX(h); return; } s.to = h; const go = (dt: number) => { s.step(dt); setX(s.still ? s.to : s.x); return !s.still; }; move(go); return () => rest(go); }, [h, calm]);
  const pick = (n: number) => { const d = day[clamp(n, 0, 23)]!; if (d.u !== utc) { play("tick"); put("telegramDigestHour", d.u); } };
  const feel = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(), k = clamp((e.clientX - r.left - 22) / Math.max(1, r.width - 44), 0, 0.999) * 24; let best = 0; day.forEach((d, n) => { if (Math.abs(d.h - k) < Math.abs(day[best]!.h - k)) best = n; }); pick(best); };
  const key = (e: KeyboardEvent) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 6, PageDown: -6 }[e.key]; if (by) { e.preventDefault(); pick(i + by); } else if (e.key === "Home" || e.key === "End") { e.preventDefault(); pick(e.key === "Home" ? 0 : 23); } };
  const p = at(((x % 24) + 24) % 24, w || 300), way = Array.from({ length: 41 }, (_, n) => { const q = at((n / 40) * 24, w || 300); return `${n ? "L" : "M"}${f1(q.x)} ${f1(q.y)}`; }).join("");
  return <div className="s-hour" data-night={!sun || undefined}>
    <p className="s-hour-big" aria-hidden="true">{hourText(h)}</p>
    <div ref={ref} className="s-hour-sky mw-touch" role="slider" tabIndex={0} aria-label={say("digest_f")} aria-valuemin={0} aria-valuemax={23} aria-valuenow={i} aria-valuetext={hourText(h)} aria-disabled={busy || undefined} onKeyDown={busy ? undefined : key}
      onPointerDown={(e) => { if (busy || e.button) return; from.current = true; e.currentTarget.setPointerCapture(e.pointerId); feel(e); }} onPointerMove={(e) => { if (from.current) feel(e); }} onPointerUp={() => { from.current = false; }} onPointerCancel={() => { from.current = false; }}>
      <svg width={w || 300} height="124" viewBox={`0 0 ${w || 300} 124`} aria-hidden="true"><path d={way} className="s-hour-way" />{[0, 6, 12, 18, 24].map((n) => { const q = at(n, w || 300); return <g key={n}><path d={`M${f1(q.x)} ${f1(q.y - 5)}V${f1(q.y + 6)}`} className="s-hour-n" /><text x={f1(clamp(q.x, 12, (w || 300) - 12))} y={f1(q.y + 21)} textAnchor="middle">{n % 24}</text></g>; })}</svg>
      <span className="s-hour-sun" style={{ transform: `translate(${f1(p.x - 26)}px,${f1(p.y - 26)}px) rotate(${f1(x * 15)}deg)` }}><Art name={sun ? "sun" : "moon"} size={52} /></span>
    </div>
    <p className="s-means">{f.hosted ? say("digest_m", { utc: hourText(utc) }) : say("digest_own")}</p>
  </div>;
}
