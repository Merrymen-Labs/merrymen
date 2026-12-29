"use client";
/**
 * THE LAND AS IT IS DRAWN: the page torn open, the evening behind it, the ridge that is somebody's days, the chalk line and
 * the flag on the ridge. What lies over the land is handed in, and comes under the ridge and the flag.
 */
import { useMemo, type ReactNode } from "react";
import { INK } from "../../kit/hand";
import { farHill, tear, tufts, type Ground } from "./land";

export function LandArt({ id, w, h, g, seed, at, right, cloth, accent, children }: { id: string; w: number; h: number; g: Ground; seed: number; /** Where the flag stands. */ at: { x: number; y: number }; /** Its cloth hangs to the left. */ right: boolean; cloth: string; accent: string; children?: ReactNode }) {
  const hole = useMemo(() => tear(w, g.points[0]!.y + 4, g.points.at(-1)!.y + 4, seed), [g, w, seed]), sun = w * (0.2 + (seed % 7) * 0.09), chalk = `M3 ${g.zero}H${w - 3}`;
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false">
    <defs><linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#47307f" /><stop offset=".45" stopColor="#8f4a8f" /><stop offset=".74" stopColor="#ea7f78" /><stop offset="1" stopColor="#ffc27a" /></linearGradient><clipPath id={`${id}c`}><path d={hole.hole} /></clipPath></defs>
    <g clipPath={`url(#${id}c)`}><rect width={w} height={h} fill={`url(#${id}s)`} /><circle cx={sun} cy={h * 0.56} r={46} fill="#ffe3a6" opacity={0.2} /><circle cx={sun} cy={h * 0.56} r={27} fill="#ffe3a6" /><path d={farHill(w, h, seed, h * 0.62, 11)} fill="#8a4a86" opacity={0.75} /><path d={farHill(w, h, seed + 4, h * 0.73, 9)} fill="#643a78" /></g>
    <path d={hole.paper} fill="#fff6e6" /><path d={hole.ink} fill="none" stroke={INK} strokeWidth={2.8} strokeLinejoin="round" />
    <path d={tufts(g, seed, 11)} fill="none" stroke="#56356f" strokeWidth={2.6} strokeLinecap="round" /><path className="ag-land-in" d={g.land} />{children}
    <path d={g.ridge} fill="none" stroke={INK} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" /><path d={g.ridge} fill="none" stroke="#fff6e6" strokeWidth={3.6} strokeLinejoin="round" strokeLinecap="round" />
    <path d={chalk} fill="none" stroke={INK} strokeWidth={5} strokeDasharray="13 9" strokeLinecap="round" opacity={0.42} /><path d={chalk} fill="none" stroke="#fff6e6" strokeWidth={2.4} strokeDasharray="13 9" strokeLinecap="round" />
    <g className="ag-land-flag" style={{ transform: `translate(${at.x}px,${at.y}px)` }} strokeLinejoin="round" strokeLinecap="round"><path d="M0 2V-46" stroke={INK} strokeWidth={6.4} /><path d="M0 2V-46" stroke="#e8cfae" strokeWidth={2.8} /><g transform={right ? "scale(-1 1)" : undefined}><Cloth cloth={cloth} accent={accent} /></g><circle r={5.4} fill="#fff6e6" stroke={INK} strokeWidth={2.8} /></g>
  </svg>;
}
/** The cloth of a flag: its pole goes from here down, its top is at -46. */
export const Cloth = ({ cloth, accent }: { cloth: string; accent: string }) => <><path d="M1 -46C12 -51 20 -40 38 -43L33 -34L38 -25C22 -22 13 -32 1 -27Z" fill={cloth} stroke={INK} strokeWidth={2.8} /><path d="M1 -46C5 -47.8 9 -47.6 12.4 -46.6V-27.4C9 -28.6 5 -28.6 1 -27Z" fill={accent} stroke="none" /></>;
