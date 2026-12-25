"use client";
/** A FOLD: what most people never need, one touch away. What was typed in it is still there when it is opened again. */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx, Touch } from "./touch";

export function Fold({ label, open = false, children, onToggle, id }: { label: ReactNode; /** Where it starts; when this changes, the fold follows. */ open?: boolean; children: ReactNode; onToggle?: (open: boolean) => void; id?: string }) {
  const own = useId(), [is, set] = useState(open), [seen, setSeen] = useState(open), asked = useRef(open), at = id ?? own;
  useEffect(() => { if (asked.current !== open) { asked.current = open; set(open); if (open) setSeen(true); } }, [open]);
  return <div className={cx("mw-fold", is && "mw-fold-on")}>
    <Touch className="mw-fold-b" expanded={is} controls={seen ? at : undefined} sound="paper" onPress={() => { set(!is); setSeen(true); onToggle?.(!is); }}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 3.5C12 6.5 17 9.5 20.5 12C17 15 12 18 7.2 20.6C7.8 14.5 7.5 9 7 3.5Z" fill="currentColor" stroke="#120f12" strokeWidth={2.4} strokeLinejoin="round" /></svg><span className="mw-dots">{label}</span></Touch>
    {seen && <div id={at} className="mw-fold-in" hidden={!is}>{children}</div>}
  </div>;
}
