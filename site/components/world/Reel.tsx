"use client";
/**
 * A FILM OUT OF THE APP, without sound. It is fetched when somebody has begun to scroll and it is nearly there, and plays while it can be seen. A touch
 * holds it still. Whoever asked for less movement, saves data or has no script sees its best picture instead.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

type Cue = readonly [from: number, to: number, words: string];
export function Reel({ narrow, wide, label, cues, className, children }: { /** File names without their ending, in /world. */ narrow: string; wide?: string; label: string; cues?: readonly Cue[]; className?: string; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), [state, setState] = useState<"still" | "plays" | "held">("still"), [cue, setCue] = useState(cues?.[0]?.[2] ?? ""), held = useRef(false), again = useRef<() => void>(() => {});
  useEffect(() => {
    const b = box.current, v = video.current; if (!b || !v) return; const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData, less = window.matchMedia("(prefers-reduced-motion: reduce)").matches; held.current = less || !!saves; v.muted = true;
    const broad = window.matchMedia("(min-aspect-ratio: 1/1)"), name = () => (wide && broad.matches ? wide : narrow), stopped = () => document.documentElement.hasAttribute("data-stopped"); let seen = false, moved = window.scrollY > 0, has = "";
    const fill = () => { const n = name(); if (has === n) return; has = n; v.replaceChildren(...([[".av1.mp4", 'video/mp4; codecs="av01.0.05M.08"'], [".mp4", 'video/mp4; codecs="avc1.640028"']] as const).map(([end, type]) => { const s = document.createElement("source"); s.src = `/world/${n}${end}`; s.type = type; return s; })); v.load(); };
    const go = () => { if (seen && moved && !held.current && !stopped()) { fill(); v.play().catch(() => setState("held")); } else v.pause(); }; again.current = go;
    const near = new IntersectionObserver(([e]) => { if (e?.isIntersecting && !held.current) { fill(); near.disconnect(); } }, { rootMargin: "70% 0px" }), sight = new IntersectionObserver(([e]) => { seen = (e?.intersectionRatio ?? 0) > 0.25; go(); }, { threshold: [0, 0.25, 0.3] });
    const plays = () => { b.setAttribute("data-shown", ""); setState("plays"); }, rests = () => setState(held.current ? "held" : "still"), told = () => { const t = v.currentTime, c = cues?.find(([a, z]) => t >= a && t < z); setCue(c ? c[2] : ""); }, turned = () => { if (!has) return; has = ""; b.removeAttribute("data-shown"); go(); };
    // The first of them stands behind the first window from the start. Nobody who only reads that one should pay for a film.
    const begins = () => { moved = true; near.observe(b); go(); }; if (moved) begins(); else window.addEventListener("scroll", begins, { once: true, passive: true });
    sight.observe(b); v.addEventListener("playing", plays); v.addEventListener("pause", rests); if (cues) v.addEventListener("timeupdate", told); broad.addEventListener("change", turned); window.addEventListener("merrymen:stop", go);
    return () => { window.removeEventListener("scroll", begins); near.disconnect(); sight.disconnect(); v.pause(); v.removeEventListener("playing", plays); v.removeEventListener("pause", rests); v.removeEventListener("timeupdate", told); broad.removeEventListener("change", turned); window.removeEventListener("merrymen:stop", go); };
  }, [narrow, wide, cues]);
  const on = state === "plays";
  return <div ref={box} className={`reel ${className ?? ""}`} data-state={state}>
    <div className="reel-in">
      <picture>{wide ? <source media="(min-aspect-ratio: 1/1)" srcSet={`/world/${wide}.webp`} /> : null}<img src={`/world/${narrow}.webp`} alt={label} loading="lazy" decoding="async" draggable={false} /></picture>
      <video ref={video} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} disablePictureInPicture />
      {children}
    </div>
    {cues ? <p className="reel-cue" aria-hidden="true">{cue}</p> : null}
    <button type="button" className="reel-b" aria-label={on ? "Hold the film still" : "Play the film"} onClick={() => { held.current = on; if (!on) held.current = false; again.current(); }}>{on ? <span className="reel-two"><i /><i /></span> : <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.6 19 12 8 19.4Z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /></svg>}</button>
  </div>;
}
