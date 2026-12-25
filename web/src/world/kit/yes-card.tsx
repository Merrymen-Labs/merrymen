"use client";
/**
 * THE YES CARD: a torn paper with one question on it, the whole of what would happen, and two answers of one size.
 * Yes is a small bow. Neither answer hears a tap that was meant for what stood here before.
 */
import { useId, type ReactNode } from "react";
import { Bow } from "./bow";
import { useEars } from "./calm";
import { Paper } from "./paper";
import { Plate } from "./plate";
import { plain } from "./touch";

export function YesCard({ title, lines, warn, yes, no, onYes, onNo, deafMs = 340, dead, busy, disabled, why, children }: { title: ReactNode; lines: ReactNode[]; warn?: ReactNode; yes: string; no: string; onYes: () => void | Promise<void>; onNo: () => void; deafMs?: number; dead?: ReactNode; busy?: boolean; disabled?: boolean; why?: ReactNode; children?: ReactNode }) {
  const id = useId(), ears = useEars(deafMs, plain(title));
  return <div className="mw-yes" onKeyDown={(e) => { if (e.key === "Escape" && !busy && !dead) { e.stopPropagation(); onNo(); } }}>
    <Paper title={title} id={id}>
      <div className="mw-yes-lines">{lines.map((l, i) => <p key={i}>{l}</p>)}</div>{children}
      {warn ? <p className="mw-yes-warn"><svg viewBox="0 0 30 30" aria-hidden="true" focusable="false"><path d="M14 2.500C15 2 16.500 2.300 17.400 4L28 23.500C29 25.600 27.800 27 25.700 27L4.300 26.600C2 26.500 1.300 24.900 2.300 23Z" fill="#ffc93c" stroke="#120f12" strokeWidth={2.6} strokeLinejoin="round" /><path d="M15.200 10L14.800 17.600M14.900 22L15 22.200" stroke="#120f12" strokeWidth={3.2} strokeLinecap="round" /></svg><span>{warn}</span></p> : null}
      {dead ? <p className="mw-yes-dead" role="status">{dead}</p> : <div className="mw-yes-two">
        <Bow small tone="paper" onDraw={onYes} busy={busy} disabled={disabled} why={why} deafMs={deafMs}>{yes}</Bow>
        <Plate small busy={busy} onPress={() => { if (!ears.current.deaf) onNo(); }}>{no}</Plate>
      </div>}
    </Paper>
  </div>;
}
