"use client";
/**
 * THE ARROW YOU MEASURE WITH. Gold runs up the shaft exactly as far as the amount goes.
 *
 * It never makes up an amount. Nothing chosen is drawn as nothing chosen; a typed amount that cannot be read, or that
 * reads two ways, is asked about, and until it is answered the amount is `null`, so the number on the screen and the
 * number that would be spent cannot differ.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { parseAmount, type AmountField } from "@/lib/parse-amount";
import { useCalm } from "./calm";
import { Bounce, clamp, f1, move, rest, useLatest, useSize, wideOf } from "./hand";
import { useSaid } from "./said";
import { play } from "./sound";
import { buzz, cx, useReason, yields } from "./touch";
import { Quill } from "./quill";

export type ArrowProps = {
  value: number | null; stops: number[]; onChange: (value: number | null) => void; format: (n: number) => string; label: string;
  /** What may be typed, and which notches are out of reach. */
  min?: number; max?: number; /** A field for any other amount. */ other?: boolean; decimals?: number; disabled?: boolean; why?: ReactNode;
};
const TAIL = 56, HEAD = 36;

/** Where on the shaft an amount lies, in parts of a notch: 0 is the tail, 1 the first notch, `n + 1` the head. */
export function along(value: number | null, stops: readonly number[]): number {
  const n = stops.length; if (value === null || !Number.isFinite(value) || value <= 0 || !n) return 0; const k = stops.findIndex((s) => s >= value);
  if (k === -1) return n + (1 - stops[n - 1]! / value) * 0.8; const low = k ? stops[k - 1]! : 0, high = stops[k]!; return k + (high === low ? 1 : (value - low) / (high - low));
}

export function Arrow({ value, stops, onChange, format, label, min, max, other, decimals = 2, disabled, why }: ArrowProps) {
  const said = useSaid(), calm = useCalm(), [ref, { w: w0 }] = useSize<HTMLDivElement>(), w = w0 || 354, n = stops.length, { id, reason } = useReason(disabled, why);
  const x0 = 30, x1 = w - 26, at = (p: number) => { const z = w - HEAD, cell = (z - TAIL) / Math.max(1, n); return p <= 1 ? x0 + 8 + (TAIL + cell / 2 - x0 - 8) * p : p >= n ? TAIL + (n - 0.5) * cell + (x1 - 22 - TAIL - (n - 0.5) * cell) * (p - n) : TAIL + (p - 0.5) * cell; };
  const chosen = value === null ? -1 : stops.indexOf(value), out = (s: number) => (min !== undefined && s < min) || (max !== undefined && s > max), offs = stops.map((s) => !!disabled || out(s)), spot = along(value, stops);
  const gold = useRef<SVGGElement>(null), knot = useRef<SVGGElement>(null), body = useRef<SVGGElement>(null), box = useRef<HTMLDivElement>(null);
  const it = useRef({ x: new Bounce(0, 0, 26, 0.62), flex: new Bounce(0, 0, 38, 0.1), finger: null as null | { x: number; id: number; drag: boolean; last: number }, seen: false, eat: false });
  const now = useLatest({ at, spot, w, x0, value, calm });
  const paint = () => { const s = it.current, q = now.current, x = Math.max(q.x0, s.x.x), on = q.value !== null && q.spot > 0; gold.current?.setAttribute("transform", `translate(${q.x0} 62) scale(${Math.max(0.0001, (x - q.x0) / 100).toFixed(4)} 1)`); if (gold.current) gold.current.style.opacity = on ? "1" : "0"; knot.current?.setAttribute("transform", `translate(${f1(x)} 62)`); if (knot.current) knot.current.style.opacity = on ? "1" : "0"; body.current?.setAttribute("transform", `rotate(${(s.flex.x * 0.06).toFixed(2)} ${q.w / 2} 62)`); };
  const drawn = useLatest(paint), tick = useRef((dt: number) => { const s = it.current; if (!knot.current) return false; if (now.current.calm) { s.x.jump(); s.flex.jump(0); } else { s.x.step(dt); s.flex.step(dt); } drawn.current(); return !s.x.still || !s.flex.still; });
  useLayoutEffect(() => { const s = it.current; if (!s.finger?.drag) s.x.to = at(spot); if (!s.seen || calm) { s.seen = !!w0; s.x.jump(); s.flex.jump(0); } paint(); move(tick.current); });
  useEffect(() => { const t = tick.current; return () => rest(t); }, []);

  const pick = (k: number, focus = false) => { const s = stops[k]; if (s === undefined) return; if (focus) box.current?.querySelectorAll<HTMLElement>('[role="radio"]')[k]?.focus(); if (offs[k]) { play("dull"); return; } if (!calm) { it.current.flex.v += 520; move(tick.current); } play("wood", k / Math.max(1, n - 1)); buzz(6); setAsked(null); onChange(s); };
  /** Someone who types a number at the arrow means that number: it goes into the field, or to the notch that says exactly this. */
  const digits = useRef({ text: "", t: 0 }), field = useRef<HTMLDivElement>(null), [asked, setAsked] = useState<string | null>(null);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !(e.target instanceof HTMLElement) || e.target.getAttribute("role") !== "radio") return; const k = [...e.currentTarget.querySelectorAll('[role="radio"]')].indexOf(e.target);
    if (/^\d$/.test(e.key)) {
      e.preventDefault(); if (other && !disabled) { type(e.key); field.current?.querySelector("input")?.focus(); return; }
      const d = digits.current, t = Date.now(); d.text = t - d.t < 1100 ? d.text + e.key : e.key; d.t = t; const hit = stops.findIndex((s) => String(s) === d.text); if (hit >= 0) pick(hit, true); return;
    }
    const up = e.key === "ArrowRight" || e.key === "ArrowUp", down = e.key === "ArrowLeft" || e.key === "ArrowDown"; let to = -1; if (e.key === "Home") to = offs.indexOf(false); else if (e.key === "End") to = offs.lastIndexOf(false);
    // From a typed amount the next notch is the next larger or smaller one, not the one beside the finger.
    else if (up || down) { const from = chosen >= 0 ? chosen : value === null ? (up ? -1 : k + 1) : up ? stops.findLastIndex((s) => s < value) : stops.findIndex((s) => s > value) === -1 ? n : stops.findIndex((s) => s > value); for (let i = from + (up ? 1 : -1); i >= 0 && i < n; i += up ? 1 : -1) if (!offs[i]) { to = i; break; } if (to < 0) { e.preventDefault(); return; } } else return;
    e.preventDefault(); if (to >= 0) pick(to, true);
  };

  const near = (clientX: number) => { const b = box.current!.getBoundingClientRect(), x = clamp(clientX - b.left, TAIL - 10, w - HEAD + 6), cell = (w - HEAD - TAIL) / Math.max(1, n); return { x, k: clamp(Math.floor((x - TAIL) / cell), 0, n - 1) }; };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => { it.current.eat = false; if (!e.button && !disabled) it.current.finger = { x: e.clientX, id: e.pointerId, drag: false, last: chosen }; };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = it.current, f = s.finger; if (!f || f.id !== e.pointerId) return; if (!f.drag) { if (Math.abs(e.clientX - f.x) < 7) return; f.drag = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* gone */ } }
    const { x, k } = near(e.clientX); if (value !== null || f.last >= 0) { s.x.to = x; move(tick.current); } if (k !== f.last && !offs[k]) { f.last = k; pick(k); }
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => { const s = it.current, f = s.finger; if (!f || f.id !== e.pointerId) return; s.finger = null; if (f.drag) { s.eat = true; setTimeout(() => { s.eat = false; }, 60); s.x.to = at(along(stops[f.last] ?? value, stops)); move(tick.current); } };

  // ── the typed amount ──────────────────────────────────────────────────────
  // Where the notches are dollars, somebody may type the sign as well.
  const rule = { maxDecimals: decimals, min: min ?? 10 ** -decimals, max: max ?? 1e12, dollars: /[$]|USD/.test(format(stops[0] ?? 1)) }, own = chosen < 0 && value !== null ? String(value) : "", text = asked ?? own, read = asked !== null ? parseAmount(asked, rule) : null;
  const type = (t: string) => { setAsked(t); const r = parseAmount(t, rule); onChange(r.ok ? r.value : null); };
  // Changed from outside (a notch, a reset): what was typed before no longer stands.
  useEffect(() => { if (read && (read.ok ? value !== read.value : value !== null)) setAsked(null); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const wrong = !read || read.ok || read.reason === "empty" ? null : read.reason === "out-of-range" ? said(tooSmall(asked!, rule) ? "tooSmall" : "tooBig", format(tooSmall(asked!, rule) ? read.min : read.max)) : read.reason === "ambiguous" ? said("which") : said("badNumber");
  const wide = stops.map((s) => wideOf(format(s))).reduce((a, b) => (b.n + b.m > a.n + a.m ? b : a), { n: 0.6, m: 0 }), over = !disabled && offs.some(Boolean), first = offs.indexOf(false);

  return <div className={cx("mw-arrow-box", disabled && "mw-off")}>
    <div ref={(el) => { ref.current = el; box.current = el; }} className="mw-arrow" role="radiogroup" aria-label={label} aria-describedby={id} aria-disabled={disabled || undefined} style={{ "--n": (wide.n * Math.max(1, n)).toFixed(2), "--m": (wide.m * Math.max(1, n)).toFixed(2), gridTemplateColumns: `repeat(${Math.max(1, n)},1fr)` } as CSSProperties} onKeyDown={onKey} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onClickCapture={(e) => { if (it.current.eat) { it.current.eat = false; e.stopPropagation(); e.preventDefault(); } }}>
      <svg className="mw-art" viewBox={`0 0 ${w} 86`} width={w} height={86} aria-hidden="true" focusable="false"><g ref={body} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${x0} 62H${x1}`} stroke="#120f12" strokeWidth={13} /><path d={`M${x0} 62H${x1}`} stroke="#a8703c" strokeWidth={6.5} /><path d={`M${x0 + 14} 60.6H${x1 - 10}`} stroke="#c98f55" strokeWidth={1.8} />
        <g ref={gold} style={{ opacity: 0 }}><path d="M0 0H100" vectorEffect="non-scaling-stroke" stroke="#ffc93c" strokeWidth={6.5} /></g>
        <path d={stops.map((_, k) => `M${f1(at(k + 1))} 50V63`).join("")} stroke="#120f12" strokeWidth={3} />
        <path d="M44 59L36 45L27 45L25 51L20 45H5L16 59Z" fill="#e8394a" stroke="#120f12" strokeWidth={3.5} /><path d="M44 65L36 79L27 79L25 73L20 79H5L16 65Z" fill="#fff6e6" stroke="#120f12" strokeWidth={3.5} /><path d={`M${w - 3} 62L${w - 30} 49L${w - 24} 62L${w - 30} 75Z`} fill="#dfe6ee" stroke="#120f12" strokeWidth={3.5} />
        {/* gold thread wound round the shaft: this is what a finger drags */}
        <g ref={knot} style={{ opacity: 0 }}><path d="M-7.5 -10C-2.5 -11.5 2.5 -11.5 7.5 -10L8.5 10C3 11.5 -3 11.5 -8.5 10Z" fill="#ffc93c" stroke="#120f12" strokeWidth={3} /><path d="M-6 6.5L-3 -7M-0.5 8L2.5 -8M5 7L7 -3" stroke="#120f12" strokeWidth={1.8} /></g>
      </g></svg>
      {stops.map((s, k) => <button key={s} type="button" role="radio" aria-checked={k === chosen} aria-disabled={offs[k] || undefined} tabIndex={k === (chosen >= 0 ? chosen : Math.max(0, first)) ? 0 : -1} className="mw-touch mw-notch" onPointerDown={yields.onPointerDown} onClick={() => pick(k)}><span>{format(s)}</span></button>)}
    </div>
    {over && !wrong && <p className="mw-reason">{max !== undefined && stops.some((s) => s > max) ? said("tooBig", format(max)) : said("tooSmall", format(min!))}</p>}
    {other && <div ref={field} className="mw-arrow-other"><Quill value={text} onChange={type} label={said("other")} inputMode="decimal" error={wrong} disabled={disabled} short />
      {read && !read.ok && read.reason === "ambiguous" && <div className="mw-arrow-which">{read.readings.map((r) => <button key={r} type="button" className="mw-touch mw-gold" onClick={() => { play("tick"); setAsked(String(r)); onChange(r); }}><span className="mw-dots">{format(r)}</span></button>)}</div>}
    </div>}
    {reason}
  </div>;
}
/** Too small or too big? The reader of amounts says only that it is outside. */
function tooSmall(text: string, rule: AmountField): boolean { const r = parseAmount(text, { ...rule, min: 0, max: rule.min }); return r.ok ? r.value < rule.min : /^0+[.,]/.test(text.trim()); }
