"use client";
/**
 * THE RIBBON: tied over the bottom of the page as soon as something is changed and not yet kept. It is loose while it
 * waits, and the knot pulls tight only when what was kept has been read back.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { f1, useSize } from "./hand";
import { useSaid } from "./said";
import { play } from "./sound";
import { Plate } from "./plate";
import { Touch, cx } from "./touch";

export type RibbonState = "open" | "saving" | "kept" | "failed";
function Cloth({ w, h }: { w: number; h: number }) {
  if (!w || !h) return null; const l = 15, r = w - 15, b = h - 9, X = (k: number) => f1(l + (r - l) * k);
  return <svg className="mw-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
    <path d={`M${l + 14} 15L-5 13C-1 ${f1(h * 0.3)} 3 ${f1(h * 0.42)} 8 ${f1(h * 0.52)}C2 ${f1(h * 0.66)} -2 ${f1(h * 0.8)} -4 ${h}L${l + 14} ${h - 2}ZM${r - 14} 17L${w + 5} 14C${w} ${f1(h * 0.3)} ${w - 4} ${f1(h * 0.43)} ${w - 8} ${f1(h * 0.54)}C${w - 3} ${f1(h * 0.66)} ${w + 2} ${f1(h * 0.8)} ${w + 4} ${h - 1}L${r - 14} ${h - 3}Z`} fill="#d1921d" stroke="#120f12" strokeWidth={3.2} />
    <path d={`M${l} ${b - 1}L${l + 14} ${h - 2}V${b - 3}ZM${r} ${b - 1}L${r - 14} ${h - 3}V${b - 3}Z`} fill="#8a5c0d" stroke="#120f12" strokeWidth={3} />
    <path className="mw-face" d={`M${l} 5C${X(0.25)} 1 ${X(0.5)} 8 ${X(0.72)} 5C${X(0.85)} 3.500 ${X(0.95)} 4 ${r} 6L${r + 0.5} ${b}C${X(0.9)} ${b - 3} ${X(0.7)} ${b + 3} ${X(0.5)} ${b + 1}C${X(0.3)} ${b - 1} ${X(0.12)} ${b + 2.5} ${l} ${b - 1}Z`} fill="#ffc93c" stroke="#120f12" strokeWidth={3.2} />
    <path d={`M${X(0.03)} 11C${X(0.25)} 7 ${X(0.5)} 14 ${X(0.97)} 10M${X(0.04)} ${b - 6}C${X(0.3)} ${b - 6} ${X(0.6)} ${b - 3} ${X(0.96)} ${b - 6}`} fill="none" stroke="#e0a21b" strokeWidth={2.2} strokeDasharray="7 5" />
  </svg>;
}
export function Ribbon({ count, onKeep, onUndo, state, note, keepLabel, undoLabel }: { count: number; onKeep: () => void; onUndo: () => void; state: RibbonState; note?: ReactNode; keepLabel?: string; undoLabel?: string }) {
  const said = useSaid(), [ref, { w, h }] = useSize<HTMLDivElement>(), was = useRef(state), busy = state === "saving", asks = state === "open" || state === "failed" || busy;
  useEffect(() => { if (was.current !== state) { if (state === "kept") play("snap"); was.current = state; } }, [state]); useEffect(() => { play("cloth"); }, []);
  const words = state === "saving" ? said("saving") : state === "kept" ? said("kept") : state === "failed" ? said("notKept") : count === 1 ? said("oneChange") : said("changes", count);
  return <div ref={ref} className={cx("mw-ribbon", !w && "mw-undrawn")} data-state={state}><Cloth w={w} h={h} />
    <svg className="mw-knot" viewBox="0 0 48 40" aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round"><path d="M20 21C16 27 12 33 13 38L19 35L23 39C24 33 24 28 24 23ZM28 21C32 27 37 32 36 37L30.500 35L27 39C25 33 25 28 25 23Z" fill="#5a3680" stroke="#120f12" strokeWidth={2.8} /><g className="mw-knot-l"><path d="M22 19C13 4 2 3 3 14C4 26 14 25 22 19Z" fill="#8557b5" stroke="#120f12" strokeWidth={3} /><path d="M18 17C13 11 8 9 7.500 13" fill="none" stroke="#120f12" strokeWidth={2.2} /></g><g className="mw-knot-r"><path d="M26 19C35 4 46 3 45 14C44 26 34 25 26 19Z" fill="#8557b5" stroke="#120f12" strokeWidth={3} /><path d="M30 17C35 11 40 9 40.500 13" fill="none" stroke="#120f12" strokeWidth={2.2} /></g><path d="M19 13.500C22 11.500 27 11.500 29.500 13.500C31 17 31 21 29.500 24.500C26.500 26.500 22 26.500 19 24.500C17.500 21 17.500 17 19 13.500Z" fill="#8557b5" stroke="#120f12" strokeWidth={3} /></svg>
    <div className="mw-ribbon-t" role="status"><span className="mw-ribbon-w">{words}</span>{note ? <span className="mw-ribbon-n">{note}</span> : null}</div>
    {asks && <div className="mw-ribbon-b"><Touch className="mw-gold" onPress={onUndo} disabled={busy} sound="cloth"><span className="mw-dots">{undoLabel ?? said("undo")}</span></Touch><Plate small onPress={onKeep} busy={busy}>{keepLabel ?? said("keep")}</Plate></div>}
  </div>;
}
