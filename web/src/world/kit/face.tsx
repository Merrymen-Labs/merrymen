"use client";
/**
 * AN AGENT'S FACE, always in the same box. Until somebody who can really draw faces is connected (`FaceWith`), it is a
 * paper cut-out: a shape in a hat, its colours from the agent's own name, and never a made-up look.
 */
import { createContext, useContext, useId, type ComponentType, type ReactNode } from "react";
import { cut, dice, seedOf } from "./hand";

export type FaceProps = { slug: string | null; look?: unknown; size: number; mood?: string; label?: string; /** The drawn face itself, also where its owner hung up a picture: for whoever acts, and for a look that is being chosen. */ drawn?: boolean };
const Draws = createContext<ComponentType<FaceProps> | null>(null);
export function FaceWith({ draw, children }: { draw: ComponentType<FaceProps>; children: ReactNode }) { return <Draws.Provider value={draw}>{children}</Draws.Provider>; }

// Every colour but Stop's own red.
const HATS = ["#2f7d4a", "#a8492f", "#3157b8", "#c98a4b", "#c4568a", "#f58268", "#3f8f8a", "#8a5cc0"], PLUMES = ["#ffc93c", "#ff7a59", "#fff1d6", "#9fc0ff"];
/** Nobody read yet, or nobody there: the same shape in fog. */
export function Shape({ slug }: { slug: string | null }) {
  const n = slug === null ? 0 : seedOf(slug), hat = slug === null ? "#8f7bb0" : HATS[n % HATS.length]!, plume = slug === null ? "#b9a3d8" : PLUMES[Math.floor(dice(n, 2) * PLUMES.length)]!, skin = slug === null ? "#6b5690" : "#4a3166", coat = slug === null ? "#5b4680" : "#6b4296", kind = slug === null ? 0 : Math.floor(dice(n, 5) * 3);
  const L = { stroke: "#120f12", strokeWidth: 3.2, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M7 63C8 51 17 46 25 45.5H40C48 46 56 51 57 63Z" fill={coat} {...L} /><path d="M23 46C27 53 37 53 41 46" fill="none" {...L} />
    <path d="M17.5 29C16.5 40 23 48 32.5 48C42 48 47.5 40 46.5 29C45.5 21 18.5 21 17.5 29Z" fill={skin} {...L} />
    {kind === 0 ? <><path d="M44 17C46 9 51 4 58 2C59 8 55 15 46 20Z" fill={plume} {...L} strokeWidth={2.6} /><path d="M8.5 30C17 24 20 11 33 10.5C44 10 46 20 56 26C44 24 22 25 8.5 30Z" fill={hat} {...L} /></>
      : kind === 1 ? <><path d="M12 31C10 13 22 5 34 6.5C48 8 54 18 52 31C46 20 20 20 12 31Z" fill={hat} {...L} /><path d="M50 14C55 15 59 20 60 27" fill="none" {...L} stroke={hat} strokeWidth={6} /></>
      : <><path d="M46 13C52 7 57 6 61 8C60 14 54 19 47 19Z" fill={plume} {...L} strokeWidth={2.6} /><path d="M14 26C12 16 20 7.5 32 7.5C44 7.5 52 15 50 26C40 21 24 21 14 26Z" fill={hat} {...L} /><path d="M10.5 28.5C22 21.5 42 21.5 53.5 28.5" fill="none" {...L} strokeWidth={6.5} /><path d="M10.5 28.5C22 21.5 42 21.5 53.5 28.5" fill="none" stroke={hat} strokeWidth={2.6} strokeLinecap="round" /></>}
  </svg>;
}
/** A picture that was hung up, cut out by the same hand: the same paper, the same ink, the same box as the drawn heads beside it. Whoever sleeps is seen by less light. */
export function Photo({ slug, src, kind = "avatar", dim, onGone }: { slug: string; src: string; kind?: "avatar" | "banner"; dim?: boolean; onGone?: () => void }) {
  const id = `${useId().replace(/[^\w-]/g, "")}-cut`, wide = kind === "banner", w = wide ? 300 : 56, h = wide ? 100 : 56, d = cut(w, h, seedOf(slug), wide ? 13 : 17);
  return <svg className={wide ? "mw-banner" : undefined} viewBox={wide ? "-4 -4 308 108" : "-4 -5 64 64"} aria-hidden="true" focusable="false" data-photo={kind}>
    <clipPath id={id}><path d={d} /></clipPath><g clipPath={`url(#${id})`}><path d={d} fill="#6b5690" /><image href={src} x={-3} y={-3} width={w + 6} height={h + 6} preserveAspectRatio="xMidYMid slice" onError={onGone} {...{ decoding: "sync" }} />{dim && <path d={d} fill="#1b1030" opacity={0.45} />}</g>
    <path d={d} fill="none" stroke="#120f12" strokeWidth={3.2} strokeLinejoin="round" />
  </svg>;
}
export function Face(p: FaceProps) {
  const Draw = useContext(Draws);
  return <span className="mw-face-box" style={{ width: p.size, height: p.size }} role={p.label ? "img" : undefined} aria-label={p.label} aria-hidden={p.label ? undefined : true}>{Draw ? <Draw {...p} /> : <Shape slug={p.slug} />}</span>;
}
