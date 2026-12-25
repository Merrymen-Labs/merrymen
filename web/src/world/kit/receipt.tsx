"use client";
/**
 * THE RECEIPT: what happened to one order, a line at a time, as it is known. Placed is not bought. Turned back is not
 * broken. When it cannot be told, it says so and stays open.
 */
import type { ReactNode } from "react";
import { Sheet } from "./paper";
import { seedOf, useSize } from "./hand";
import { useSaid } from "./said";
import { Touch, cx } from "./touch";

export type ReceiptState = "waiting" | "done" | "back" | "unknown";
const P = { fill: "none", stroke: "#120f12", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const COIN = "M17 3.200C25 2.600 31 9 31 17C31 25.500 25 31 16.800 31C9 31 3 25 3 17C3 9.500 8.500 3.700 17 3.200Z";
/** A clock while it is on its way, a tick when it is there, an arrow that came back, or an honest question mark. */
function Mark({ state }: { state: ReceiptState }) {
  const disc = <path d={COIN} fill={{ waiting: "#fff", done: "#8edb5c", back: "#ffc93c", unknown: "#cfc0e6" }[state]} stroke="#120f12" strokeWidth={3} />;
  if (state === "waiting") return <>{disc}<path className="mw-hand-m" d="M17 17V8.500" {...P} strokeWidth={3} /><path className="mw-hand-h" d="M17 17L22.500 19.500" {...P} strokeWidth={3} /></>;
  return <>{disc}{state === "done" ? <path d="M10 17.500L15.200 23L25 11.500" {...P} strokeWidth={4} /> : state === "back" ? <path d="M11 24H18.500C26 24 26 13 18.500 13H10.500M14.500 8.500L9.800 13L14.500 17.500" {...P} strokeWidth={3.4} /> : <path d="M12.500 13.500C12.500 6.500 22.500 7 21.500 13.500C21 17 17 16.500 17 20M17 25L17.100 25.200" {...P} strokeWidth={3.6} />}</>;
}
/** `state` is what the last line stands for. */
export function Receipt({ lines, state, label, children }: { lines: { t: string; text: ReactNode; href?: string }[]; state: ReceiptState; label?: string; children?: ReactNode }) {
  const said = useSaid(), [ref, { w, h }] = useSize<HTMLDivElement>();
  return <div className="mw-receipt" data-state={state}>
    <svg className="mw-receipt-string" viewBox="0 0 60 34" aria-hidden="true" focusable="false"><path d="M30 0C26 8 34 12 30 20" fill="none" stroke="#120f12" strokeWidth={6.4} strokeLinecap="round" /><path d="M30 0C26 8 34 12 30 20" fill="none" stroke="#e6c48f" strokeWidth={3} strokeLinecap="round" /></svg>
    <div ref={ref} className={cx("mw-receipt-in", !w && "mw-undrawn")}><Sheet w={w} h={h} seed={seedOf(lines[0]?.t ?? "r") % 40 + 3} depth={5} /><i className="mw-receipt-hole" aria-hidden="true" />
      <ol role="log" aria-live="polite" aria-label={label}>{lines.map((l, i) => { const last = i === lines.length - 1; return <li key={i} className="mw-receipt-line" data-last={last ? "" : undefined}>
        <span className="mw-receipt-t">{l.t}</span><span className="mw-receipt-wipe"><span className="mw-receipt-text">{l.href ? <Touch href={l.href} className="mw-gold"><span className="mw-dots">{l.text}</span></Touch> : l.text}</span></span>
        {last && <span key={state} className="mw-receipt-mark"><svg viewBox="0 0 34 34" aria-hidden="true" focusable="false"><Mark state={state} /></svg><span className="mw-sr">{said(state === "done" ? "done" : state)}</span></span>}</li>; })}</ol>{children}
    </div>
  </div>;
}
