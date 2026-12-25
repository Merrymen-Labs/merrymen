"use client";
/**
 * THE YES CARD: a torn paper with one question on it, the whole of what would happen, and two answers of one size.
 * Yes is a small bow. Neither answer hears a tap that was meant for what stood here before.
 * Whoever goes by keyboard comes along: where the button they pressed is gone, the card has the focus, and when it has been
 * answered the place it stood in has it again. A focus that is somewhere is never taken from there.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Bow } from "./bow";
import { useEars } from "./calm";
import { Paper } from "./paper";
import { Plate } from "./plate";
import { plain } from "./touch";

export function YesCard({ title, lines, warn, yes, no, onYes, onNo, deafMs = 340, dead, busy, disabled, why, children }: { title: ReactNode; lines: ReactNode[]; warn?: ReactNode; yes: string; no: string; onYes: () => void | Promise<void>; onNo: () => void; deafMs?: number; dead?: ReactNode; busy?: boolean; disabled?: boolean; why?: ReactNode; children?: ReactNode }) {
  const id = useId(), ears = useEars(deafMs, plain(title)), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current, home = el?.parentElement, doc = el?.ownerDocument, lost = () => !!doc && (!doc.activeElement || doc.activeElement === doc.body), t = setTimeout(() => { if (lost()) el?.focus({ preventScroll: true }); }, 40);
    return () => { clearTimeout(t); if (home?.isConnected && lost()) home.querySelector<HTMLElement>("button,a[href]")?.focus({ preventScroll: true }); };
  }, []);
  return <div className="mw-yes" ref={box} tabIndex={-1} onKeyDown={(e) => { if (e.key === "Escape" && !busy && !dead) { e.stopPropagation(); onNo(); } }}>
    <Paper title={title} id={id}>
      <div className="mw-yes-lines">{lines.map((l, i) => <p key={i}>{l}</p>)}</div>{children}
      {warn ? <p className="mw-yes-warn"><svg viewBox="0 0 30 30" aria-hidden="true" focusable="false"><path d="M14 2.5C15 2 16.5 2.3 17.4 4L28 23.5C29 25.6 27.8 27 25.7 27L4.3 26.6C2 26.5 1.3 24.9 2.3 23Z" fill="#ffc93c" stroke="#120f12" strokeWidth={2.6} strokeLinejoin="round" /><path d="M15.2 10L14.8 17.6M14.9 22L15 22.2" stroke="#120f12" strokeWidth={3.2} strokeLinecap="round" /></svg><span>{warn}</span></p> : null}
      {dead ? <p className="mw-yes-dead" role="status">{dead}</p> : <div className="mw-yes-two">
        <Bow small tone="paper" onDraw={onYes} busy={busy} disabled={disabled} why={why} deafMs={deafMs}>{yes}</Bow>
        <Plate small busy={busy} onPress={() => { if (!ears.current.deaf) onNo(); }}>{no}</Plate>
      </div>}
    </Paper>
  </div>;
}
