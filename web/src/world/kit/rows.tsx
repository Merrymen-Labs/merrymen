"use client";
/** ONE THING TO A LINE, on lines ruled by hand. A row leans towards the finger that touches it. */
import { createContext, useContext, type ReactNode } from "react";
import { ruled, seedOf } from "./hand";
import { Touch, cx, plain, there } from "./touch";

const LINES = [1, 2, 3, 4, 5].map((s) => ruled(1500, s, 1.3, 3));
/** A line across the page that no ruler drew. */
export function Ruled({ seed = 0, className }: { seed?: number; className?: string }) { return <svg className={cx("mw-ruled", className)} viewBox="0 0 1500 6" preserveAspectRatio="xMinYMid slice" aria-hidden="true" focusable="false"><path d={LINES[Math.abs(seed) % LINES.length]} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" /></svg>; }

const InRows = createContext(false);
export function Rows({ children, label }: { children: ReactNode; label?: string }) { return <InRows.Provider value><ul className="mw-rows" role="list" aria-label={label}>{children}</ul></InRows.Provider>; }

export type RowTone = "more" | "less" | "quiet" | "warn";
export function Row({ title, under, right, rightUnder, art, onPress, href, tone, note, current, label, children }: { title: ReactNode; under?: ReactNode; right?: ReactNode; rightUnder?: ReactNode; art?: ReactNode; onPress?: () => void; href?: string; tone?: RowTone; note?: ReactNode; current?: boolean; label?: string; children?: ReactNode }) {
  const live = href !== undefined || !!onPress, listed = useContext(InRows), As = listed ? "li" : "div";
  const inside = <>{there(art) ? <span className="mw-row-art">{art}</span> : null}<span className="mw-row-lr"><span className="mw-row-l"><span className="mw-row-t">{title}</span>{there(under) ? <span className="mw-row-u">{under}</span> : null}</span>{there(right) || there(rightUnder) ? <span className="mw-row-r">{there(right) ? <span className="mw-row-n">{right}</span> : null}{there(rightUnder) ? <span className="mw-row-u">{rightUnder}</span> : null}</span> : null}</span></>;
  return <As className="mw-row" data-tone={tone} data-current={current ? "" : undefined}>
    {live ? <Touch href={href} onPress={onPress} label={label} current={current} className="mw-row-in">{inside}</Touch> : <div className="mw-row-in">{inside}</div>}
    {there(note) ? <div className="mw-row-note">{note}</div> : null}{children}<Ruled seed={seedOf(plain(title))} />
  </As>;
}
