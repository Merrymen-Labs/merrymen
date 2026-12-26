"use client";
/** A BOX INKED BY HAND, for saying "yes, I have read this". Nobody but the reader ever puts the tick in it. */
import type { ReactNode } from "react";
import { play } from "./sound";
import { cx, useReason } from "./touch";

export function Tick({ checked, onChange, children, disabled, why, id }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode; disabled?: boolean; why?: ReactNode; id?: string }) {
  const { id: told, reason } = useReason(disabled, why);
  return <div className={cx("mw-tick-box", disabled && "mw-off")}><label className="mw-tick"><span className="mw-tick-sq">
    <input id={id} type="checkbox" className="mw-tick-i" checked={checked} aria-disabled={disabled || undefined} aria-describedby={told} onChange={(e) => { if (disabled) return; play("scratch"); onChange(e.currentTarget.checked); }} />
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M7.5 9.3C15 7.8 25 8.6 32 7.9C33 16 32.2 25 32.8 32.6C25 33.7 15 32.5 7 33.2C7.9 25 6.7 17 7.5 9.3Z" fill="#fffaf0" stroke="#120f12" strokeWidth={3.4} strokeLinejoin="round" /><path className="mw-tick-a" d="M11.5 20.5L18.6 28.2" fill="none" stroke="#120f12" strokeWidth={5.4} strokeLinecap="round" /><path className="mw-tick-b" d="M18.6 28.2C23 19 29 11 37.5 4" fill="none" stroke="#120f12" strokeWidth={5.4} strokeLinecap="round" /></svg></span>
    <span className="mw-tick-t">{children}</span></label>{reason}</div>;
}
