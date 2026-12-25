"use client";
/** PAPER SLIPS ON A LINE, one held out to you: choose one. The chosen one hangs lower, in gold, and swings when it is taken. */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { stepIn } from "./edge-words";
import { cut, f1, seedOf, useSize } from "./hand";
import { play } from "./sound";
import { cx, plain, useReason, yields } from "./touch";

export type PegOption = { id: string; label: ReactNode; hint?: ReactNode; disabled?: boolean; why?: ReactNode };
/** A clothes peg, holding on. */
const Peg = () => <svg className="mw-peg" viewBox="-9 -15 18 33" aria-hidden="true" focusable="false"><path d="M-5.500 -11.500C-3 -13.500 3 -13.500 5.500 -11.500L4.800 15H1.300L0 3L-1.300 15H-4.800Z" fill="#c98f55" stroke="#120f12" strokeWidth={2.6} strokeLinejoin="round" /><path d="M-3 -9L-2.500 -5" stroke="#e8bf8a" strokeWidth={1.8} strokeLinecap="round" /><path d="M-6.600 -1.500H6.600" stroke="#120f12" strokeWidth={4.600} strokeLinecap="round" /><path d="M-6 -1.500H6" stroke="#dfe6ee" strokeWidth={1.9} strokeLinecap="round" /></svg>;

function Slip({ o, on, swing, first, off, onPick }: { o: PegOption; on: boolean; swing: boolean; first: boolean; off: boolean; onPick: () => void }) {
  const [ref, { w, h }] = useSize<HTMLSpanElement>(), own = useId(), under = off && o.why ? o.why : o.hint;
  return <span className={cx("mw-slip", on && "mw-slip-on", under !== undefined && under !== null && under !== "" && "mw-slip-w", off && "mw-slip-off")} data-swing={swing ? "" : undefined}>
    <span ref={ref} className={cx("mw-slip-in", !w && "mw-undrawn")}>{w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false"><path d={cut(w, h, seedOf(o.id) % 50, 6)} transform="translate(2.500 5)" fill="#120f12" opacity={0.36} /><path className="mw-face" d={cut(w, h, seedOf(o.id) % 50, 6)} stroke="#120f12" strokeWidth={3.2} strokeLinejoin="round" /></svg>}
      <button type="button" role="radio" aria-checked={on} aria-disabled={off || undefined} aria-describedby={under ? own : undefined} tabIndex={first ? 0 : -1} className="mw-touch mw-slip-b" {...yields} onClick={() => { if (off) { play("dull"); return; } onPick(); }}>{o.label}</button>
      {on && <svg className="mw-slip-u" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M2 5C24 2 52 6.500 98 3" fill="none" stroke="#120f12" strokeWidth={3.4} strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>}
      {under ? <span id={own} className="mw-slip-h">{under}</span> : null}</span><Peg />
  </span>;
}

export function Pegs({ options, value, onPick, label, shown, disabled, why }: { options: PegOption[]; value: string | null; onPick: (id: string) => void; label: string; /** Also write the label above the line. */ shown?: boolean; disabled?: boolean; why?: ReactNode }) {
  const own = useId(), box = useRef<HTMLDivElement>(null), before = useRef(value), [swing, setSwing] = useState<string | null>(null), { id, reason } = useReason(disabled, why), [line, setLine] = useState({ w: 0, h: 0, d: "" });
  useEffect(() => { if (before.current !== value) { before.current = value; setSwing(value); } }, [value]);
  // The rope is drawn through every peg, one rope to a row, however the slips fell.
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const read = () => {
      const w = el.offsetWidth, h = el.offsetHeight; if (!w) return; const rows = new Map<number, number[]>(); for (const s of el.querySelectorAll<HTMLElement>(".mw-slip")) { const y = s.offsetTop, k = [...rows.keys()].find((v) => Math.abs(v - y) < 8) ?? y; rows.set(k, [...(rows.get(k) ?? []), s.offsetLeft + s.offsetWidth / 2]); }
      let d = ""; for (const [y, xs] of rows) { const Y = y + 13; let px = -16; d += `M${px} ${f1(Y - 5)}`; for (const x of xs.sort((a, b) => a - b)) { const sag = Math.min(9, (x - px) * 0.045); d += `Q${f1((px + x) / 2)} ${f1(Y + sag)} ${f1(x)} ${f1(Y)}`; px = x; } d += `Q${f1((px + w + 16) / 2)} ${f1(Y + Math.min(7, (w - px) * 0.04))} ${f1(w + 16)} ${f1(Y - 5)}`; }
      setLine((o) => (o.d === d && o.w === w && o.h === h ? o : { w, h, d }));
    };
    read(); if (typeof ResizeObserver === "undefined") return; const o = new ResizeObserver(read); o.observe(el); return () => o.disconnect();
  }, [options, value]);

  const off = options.map((o) => !!(disabled || o.disabled)), at = options.findIndex((o) => o.id === value), stop = at >= 0 && !off[at] ? at : Math.max(0, off.indexOf(false));
  const pick = (k: number, focus = false) => { const o = options[k]; if (!o || off[k]) return; if (focus) box.current?.querySelectorAll<HTMLElement>('[role="radio"]')[k]?.focus(); if (o.id === value) return; play("snap"); onPick(o.id); };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const live = options.map((_, i) => i).filter((i) => !off[i]), all = [...e.currentTarget.querySelectorAll('[role="radio"]')], here = live.indexOf(all.indexOf(e.target as Element)); if (!live.length) return;
    const to = stepIn(e.key, Math.max(0, here), live.length); if (to === null) return; e.preventDefault(); pick(live[to]!, true);
  };
  return <div className={cx("mw-pegs-box", disabled && "mw-off")}>{shown && <p id={own} className="mw-pegs-l">{label}</p>}
    <div ref={box} className="mw-pegs" role="radiogroup" aria-label={shown ? undefined : label} aria-labelledby={shown ? own : undefined} aria-describedby={id} aria-disabled={disabled || undefined} onKeyDown={onKey}>
      {line.w > 0 && <svg className="mw-art" viewBox={`0 0 ${line.w} ${line.h}`} width={line.w} height={line.h} aria-hidden="true" focusable="false"><path d={line.d} fill="none" stroke="#120f12" strokeWidth={6.6} strokeLinecap="round" /><path d={line.d} fill="none" stroke="#e6c48f" strokeWidth={3} strokeLinecap="round" /><path d={line.d} fill="none" stroke="#a8814e" strokeWidth={3} strokeDasharray="2 6" /></svg>}
      {options.map((o, k) => <Slip key={o.id} o={o} on={o.id === value} swing={swing === o.id && o.id === value} first={k === stop} off={off[k]!} onPick={() => pick(k)} />)}
    </div>{reason}
  </div>;
}
/** Only for whoever needs the bare words of an option. */
export const wordsOf = (o: PegOption) => plain(o.label);
