"use client";
/**
 * THE GLASS, planted in the hill between the lamp and the sign. In it hangs, large, whatever stands first among the
 * things that were found: that is what Enter opens. Before anything is written it is somebody looking through it.
 */
import type { ReactNode } from "react";

const INK = { stroke: "#120f12", strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** `id`: who is in it. Another one swings in from above. */
export function Glass({ id, children }: { id: string; children: ReactNode }) {
  return <span className="mk-lens" aria-hidden="true">
    <svg className="mk-lens-b" viewBox="0 0 120 142" focusable="false">
      <path d="M60 104V134" fill="none" {...INK} strokeWidth={19} /><path d="M60 104V133" fill="none" stroke="#c98a4b" strokeWidth={11.5} strokeLinecap="round" /><path d="M57.4 112V128" fill="none" stroke="#e6b57c" strokeWidth={2.6} strokeLinecap="round" /><path d="M52 117H68" fill="none" {...INK} strokeWidth={2.6} />
      <circle cx="60" cy="57" r="48" fill="#251a52" {...INK} strokeWidth={13} />
    </svg>
    <span className="mk-lens-in"><span key={id} className="mk-lens-it">{children}</span></span>
    <svg className="mk-lens-b" viewBox="0 0 120 142" focusable="false">
      <circle cx="60" cy="57" r="48" fill="none" {...INK} strokeWidth={13} /><circle cx="60" cy="57" r="48" fill="none" stroke="#ffc93c" strokeWidth={6.4} /><path d="M23.5 36C29 25 38 17.5 49 14.5" fill="none" stroke="#fff3cf" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M27 60C26 47 32 36 43 30" fill="none" stroke="#ffffff" strokeWidth={6} strokeLinecap="round" opacity={0.34} /><path d="M50 27L55 25.5" fill="none" stroke="#ffffff" strokeWidth={6} strokeLinecap="round" opacity={0.34} />
      <path className="mk-lens-g" d="M42 141C43 130 40 125 36 121M49 141C50 128 49 122 47 116M57 141C56 132 55 128 52 124M66 141C66 131 69 126 72 122M74 141C73 129 76 122 79 117M81 141C81 132 84 127 88 124" fill="none" stroke="#7a4a8c" strokeWidth={3.2} strokeLinecap="round" />
    </svg>
  </span>;
}
/** Nothing was found: the string is there, and nothing hangs on it. */
export function LooseString() { return <svg viewBox="0 0 80 80" className="mk-loose" focusable="false"><path d="M40-8C41 10 37 22 41 34C44 43 36 47 40 53" fill="none" stroke="#120f12" strokeWidth={6} strokeLinecap="round" /><path d="M40-8C41 10 37 22 41 34C44 43 36 47 40 53" fill="none" stroke="#e8d9bd" strokeWidth={2.6} strokeLinecap="round" /><path d="M40 53L33 63M40 53L41 65M40 53L48 61" fill="none" stroke="#e8d9bd" strokeWidth={2.2} strokeLinecap="round" /></svg>; }
