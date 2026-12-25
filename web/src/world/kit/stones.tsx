"use client";
/** STEPPING STONES, one for each thing that is still needed, with its name on it. Moss on what is there, a question mark on what nobody could read. */
import type { ReactNode } from "react";
import { blob, f1, seedOf, useSize } from "./hand";
import { useSaid } from "./said";
import { Touch, cx } from "./touch";

export type StoneState = "missing" | "done" | "unknown";
export type Stone = { id: string; label: ReactNode; state: StoneState; onPress?: () => void };
const FACE = { missing: ["#a396bd", "#6d5f8a", "#bdb2d3"], done: ["#bcd89c", "#6f8c52", "#d8ecc0"], unknown: ["#857899", "#574a6c", "#9c90b0"], at: ["#ffe09a", "#b9801c", "#fff3cf"] } as const;

function One({ s, at, k }: { s: Stone; at: boolean; k: number }) {
  const said = useSaid(), [ref, { w, h }] = useSize<HTMLSpanElement>(), seed = seedOf(s.id) % 60, [face, side, light] = FACE[at && s.state !== "done" ? "at" : s.state], top = h - 8;
  const body = <span ref={ref} className={cx("mw-stone-in", !w && "mw-undrawn")}>{w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false"><g strokeLinejoin="round"><path d={blob(w, top, seed)} transform="translate(0 7.500)" fill={side} stroke="#120f12" strokeWidth={3.2} /><path className="mw-face" d={blob(w, top, seed)} fill={face} stroke="#120f12" strokeWidth={3.2} /><path d={`M${f1(w * 0.13)} ${f1(top * 0.36)}C${f1(w * 0.16)} ${f1(top * 0.19)} ${f1(w * 0.28)} ${f1(top * 0.14)} ${f1(w * 0.44)} ${f1(top * 0.13)}`} fill="none" stroke={light} strokeWidth={3} strokeLinecap="round" /></g></svg>}
    {s.state === "done" ? <svg className="mw-stone-m" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3 11L8 16.500L17.500 4" fill="none" stroke="#120f12" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" /></svg> : s.state === "unknown" ? <svg className="mw-stone-m" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M6 7C6 1.500 15 2 14 7.500C13.500 10.500 10 10 10 13M10 17.200L10.100 17.300" fill="none" stroke="#120f12" strokeWidth={3.2} strokeLinecap="round" /></svg>
      : at ? <svg className="mw-stone-m" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5 19V2" fill="none" stroke="#120f12" strokeWidth={3} strokeLinecap="round" /><path d="M5.500 2.500C10 1.500 13 5 18 4L15 8L18 12C13 13 10 9.800 5.500 11Z" fill="#6b4296" stroke="#120f12" strokeWidth={2.4} strokeLinejoin="round" /></svg> : null}</span>;
  // The name stands outside the drawing, so that the button is called exactly what is written on the stone.
  return <li className={cx("mw-stone", at && "mw-stone-at")} data-state={s.state} data-low={k % 2 ? "" : undefined}>{body}
    {s.onPress ? <Touch className="mw-stone-b" onPress={s.onPress} current={at ? "step" : undefined} sound="stone">{s.label}</Touch> : <span className="mw-stone-b" aria-current={at ? "step" : undefined}>{s.label}</span>}<span className="mw-sr">, {said(s.state)}</span></li>;
}
export function Stones({ items, at, label }: { items: Stone[]; at: string | null; label?: string }) { return <ol className="mw-stones" aria-label={label}>{items.map((s, k) => <One key={s.id} s={s} at={s.id === at} k={k} />)}</ol>; }
