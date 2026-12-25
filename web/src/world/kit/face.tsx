"use client";
/**
 * AN AGENT'S FACE, always in the same box. Until somebody who can really draw faces is connected (`FaceWith`), it is a
 * paper cut-out: a shape in a hat, its colours from the agent's own name, and never a made-up look.
 */
import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import { dice, seedOf } from "./hand";

export type FaceProps = { slug: string | null; look?: unknown; size: number; mood?: string; label?: string };
const Draws = createContext<ComponentType<FaceProps> | null>(null);
export function FaceWith({ draw, children }: { draw: ComponentType<FaceProps>; children: ReactNode }) { return <Draws.Provider value={draw}>{children}</Draws.Provider>; }

const HATS = ["#2f7d4a", "#e8394a", "#3157b8", "#c98a4b", "#c4568a", "#f58268", "#3f8f8a", "#8a5cc0"], PLUMES = ["#ffc93c", "#ff7a59", "#fff1d6", "#9fc0ff"];
/** Nobody read yet, or nobody there: the same shape in fog. */
export function Shape({ slug }: { slug: string | null }) {
  const n = slug === null ? 0 : seedOf(slug), hat = slug === null ? "#8f7bb0" : HATS[n % HATS.length]!, plume = slug === null ? "#b9a3d8" : PLUMES[Math.floor(dice(n, 2) * PLUMES.length)]!, skin = slug === null ? "#6b5690" : "#4a3166", coat = slug === null ? "#5b4680" : "#6b4296", kind = slug === null ? 0 : Math.floor(dice(n, 5) * 3);
  const L = { stroke: "#120f12", strokeWidth: 3.2, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M7 63C8 51 17 46 25 45.500H40C48 46 56 51 57 63Z" fill={coat} {...L} /><path d="M23 46C27 53 37 53 41 46" fill="none" {...L} />
    <path d="M17.500 29C16.500 40 23 48 32.500 48C42 48 47.500 40 46.500 29C45.500 21 18.500 21 17.500 29Z" fill={skin} {...L} />
    {kind === 0 ? <><path d="M44 17C46 9 51 4 58 2C59 8 55 15 46 20Z" fill={plume} {...L} strokeWidth={2.6} /><path d="M8.500 30C17 24 20 11 33 10.500C44 10 46 20 56 26C44 24 22 25 8.500 30Z" fill={hat} {...L} /></>
      : kind === 1 ? <><path d="M12 31C10 13 22 5 34 6.500C48 8 54 18 52 31C46 20 20 20 12 31Z" fill={hat} {...L} /><path d="M50 14C55 15 59 20 60 27" fill="none" {...L} stroke={hat} strokeWidth={6} /></>
      : <><path d="M46 13C52 7 57 6 61 8C60 14 54 19 47 19Z" fill={plume} {...L} strokeWidth={2.6} /><path d="M14 26C12 16 20 7.500 32 7.500C44 7.500 52 15 50 26C40 21 24 21 14 26Z" fill={hat} {...L} /><path d="M10.500 28.500C22 21.500 42 21.500 53.500 28.500" fill="none" {...L} strokeWidth={6.500} /><path d="M10.500 28.500C22 21.500 42 21.500 53.500 28.500" fill="none" stroke={hat} strokeWidth={2.6} strokeLinecap="round" /></>}
  </svg>;
}
export function Face(p: FaceProps) {
  const Draw = useContext(Draws);
  return <span className="mw-face-box" style={{ width: p.size, height: p.size }} role={p.label ? "img" : undefined} aria-label={p.label} aria-hidden={p.label ? undefined : true}>{Draw ? <Draw {...p} /> : <Shape slug={p.slug} />}</span>;
}
