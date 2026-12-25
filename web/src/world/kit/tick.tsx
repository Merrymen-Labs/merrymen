"use client";
/** A BOX INKED BY HAND, for saying "yes, I have read this". Nobody but the reader ever puts the tick in it. */
import type { ReactNode } from "react";
import { play } from "./sound";
import { cx, useReason } from "./touch";

export function Tick({ checked, onChange, children, disabled, why, id }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode; disabled?: boolean; why?: ReactNode; id?: string }) {
  const { id: told, reason } = useReason(disabled, why);
  return <div className={cx("mw-tick-box", disabled && "mw-off")}><label className="mw-tick"><span className="mw-tick-sq">
    <input id={id} type="checkbox" className="mw-tick-i" checked={checked} aria-disabled={disabled || undefined} aria-describedby={told} onChange={(e) => { if (disabled) return; play("scratch"); onChange(e.currentTarget.checked); }} />
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M7.500 9.300C15 7.800 25 8.600 32 7.900C33 16 32.200 25 32.800 32.600C25 33.700 15 32.500 7 33.200C7.900 25 6.700 17 7.500 9.300Z" fill="#fffaf0" stroke="#120f12" strokeWidth={3.4} strokeLinejoin="round" /><path className="mw-tick-a" d="M11.500 20.500L18.600 28.200" fill="none" stroke="#120f12" strokeWidth={5.4} strokeLinecap="round" /><path className="mw-tick-b" d="M18.600 28.200C23 19 29 11 37.500 4" fill="none" stroke="#120f12" strokeWidth={5.400} strokeLinecap="round" /></svg></span>
    <span className="mw-tick-t">{children}</span></label>{reason}</div>;
}
