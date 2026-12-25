"use client";
/** A WICKER BASKET with a paper tag for everything that is in it. Pull a tag to take the thing out. */
import { useLayoutEffect, useMemo, useRef, type KeyboardEvent, type ReactNode } from "react";
import { f1, seedOf, useSize } from "./hand";
import { useSaid } from "./said";
import { play } from "./sound";
import { Touch, cx, plain, yields } from "./touch";

export type Held = { id: string; label: ReactNode; art?: ReactNode; note?: ReactNode };
/** The woven front: strands that go over and under, drawn as two lines each, all in two strokes of the pen. */
function Wicker({ w }: { w: number }) {
  const weave = useMemo(() => {
    const cell = 21, top = 24, rows = 3, high = 12; let d = "";
    for (let r = 0; r < rows; r++) { const y = top + r * high, k = 0.012 + r * 0.013, a = w * k + 9, b = w * (1 - k) - 9; for (let x = a - (r % 2 ? cell / 2 : 0), i = 0; x < b - 4; x += cell, i++) { const s = Math.max(a, x + 3.5), e = Math.min(b, x + cell - 3.5); if (e - s < 5) continue; d += `M${f1(s)} ${f1(y + Math.sin(x * 0.02 + r) * 1.2)}Q${f1((s + e) / 2)} ${f1(y - 3)} ${f1(e)} ${f1(y + Math.sin((x + cell) * 0.02 + r) * 1.2)}`; } } return d;
  }, [w]);
  const rim = `M5 11C${f1(w * 0.3)} 15 ${f1(w * 0.7)} 15 ${w - 5} 11`, ticks = Array.from({ length: Math.floor((w - 24) / 13) }, (_, i) => { const x = 14 + i * 13, y = 12.6 + Math.sin((x / w) * Math.PI) * 1.6; return `M${f1(x - 3)} ${f1(y + 3.4)}L${f1(x + 3)} ${f1(y - 3.4)}`; }).join("");
  return <svg className="mw-wicker" viewBox={`0 0 ${w} 64`} width={w} height={64} aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={`M7 12L${f1(w * 0.045 + 6)} 53C${f1(w * 0.05 + 10)} 60 ${f1(w * 0.07 + 12)} 61 ${f1(w * 0.09 + 14)} 61H${f1(w * 0.91 - 14)}C${f1(w * 0.93 - 12)} 61 ${f1(w * 0.95 - 10)} 60 ${f1(w * 0.955 - 6)} 53L${w - 7} 12Z`} fill="#5e3a1c" stroke="#120f12" strokeWidth={3.4} />
    <path d={weave} stroke="#120f12" strokeWidth={10.6} /><path d={weave} stroke="#c98f55" strokeWidth={6.2} /><path d={weave} stroke="#e0b07a" strokeWidth={1.6} transform="translate(0 -1.800)" />
    <path d={rim} stroke="#120f12" strokeWidth={14} /><path d={rim} stroke="#d9a262" strokeWidth={7.6} /><path d={ticks} stroke="#8a5a2c" strokeWidth={2.4} />
  </svg>;
}

export function Basket({ items, onTake, max, onAdd, empty, label, addLabel, busy, children }: { items: Held[]; onTake?: (id: string) => void; max?: number; onAdd?: () => void; empty: ReactNode; /** Whose basket, for the ear. */ label?: string; addLabel?: string; busy?: boolean; children?: ReactNode }) {
  const said = useSaid(), [ref, { w }] = useSize<HTMLDivElement>(), list = useRef<HTMLUListElement>(null), next = useRef<number | null>(null), known = useRef<Set<string> | null>(null), full = max !== undefined && items.length >= max;
  // Someone who works with the keys must not fall off the page when the tag they stood on is gone.
  useLayoutEffect(() => { known.current = new Set(items.map((i) => i.id)); if (next.current === null) return; const k = next.current; next.current = null; const all = list.current?.querySelectorAll<HTMLElement>("button"), to = all?.[Math.min(k, all.length - 1)] ?? ref.current?.querySelector<HTMLElement>(".mw-basket-add"); to?.focus(); }, [items, ref]);
  const take = (id: string, k: number, el?: EventTarget & HTMLElement) => { if (!onTake || busy) return; if (el && el.ownerDocument.activeElement === el) next.current = k; play("rustle"); onTake(id); };
  return <div ref={ref} className="mw-basket">
    <ul ref={list} className="mw-basket-in" aria-label={label}>{items.map((i, k) => <li key={i.id} className={cx("mw-held", known.current !== null && !known.current.has(i.id) && "mw-held-new")} style={{ "--tilt": `${((seedOf(i.id) % 7) - 3) * 0.9}deg` } as React.CSSProperties}>
      {onTake ? <button type="button" className="mw-touch mw-held-b" aria-label={said("take", plain(i.label))} aria-disabled={busy || undefined} onPointerDown={yields.onPointerDown} onClick={(e) => take(i.id, k, e.currentTarget)} onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => { if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); take(i.id, k, e.currentTarget); } }}>{i.art}<span className="mw-held-l">{i.label}</span><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.500 4C6 6.500 9.500 9.500 12.500 12.500M12.200 3.500C9.500 6.500 6.500 9.600 3.700 12.300" fill="none" stroke="#120f12" strokeWidth={2.6} strokeLinecap="round" /></svg></button> : <span className="mw-held-b">{i.art}<span className="mw-held-l">{i.label}</span></span>}
      {i.note ? <span className="mw-held-n">{i.note}</span> : null}</li>)}</ul>
    {!items.length && <p className="mw-basket-0">{empty}</p>}
    <div className="mw-basket-f">{w > 0 && <Wicker w={w} />}{max !== undefined && <span className="mw-basket-c"><span>{full ? said("full", items.length, max) : said("held", items.length, max)}</span></span>}</div>
    {children}{onAdd && !full && <Touch className="mw-gold mw-gold-s mw-basket-add" onPress={onAdd} busy={busy}><span className="mw-dots">{addLabel ?? said("add")}</span></Touch>}
  </div>;
}
