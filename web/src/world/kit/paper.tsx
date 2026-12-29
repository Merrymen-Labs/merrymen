"use client";
/** PAPER: the torn sheet that holds a question, the strip that says something to everybody, the small label. */
import { Children, useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import { useCalm } from "./calm";
import { seedOf, sheet, useSize } from "./hand";
import { useLate } from "./late";
import { useSpoken } from "../words";
import { useSaid } from "./said";
import { play } from "./sound";
import { Touch, cx, plain } from "./touch";

/** A torn sheet as large as what is written on it. The tear shows the white inside of the paper. */
export function Sheet({ w, h, seed, head, depth, tint = "#fff3dc" }: { w: number; h: number; seed: number; head?: boolean; depth?: number; tint?: string }) {
  if (!w || !h) return null; const s = sheet(w, h, seed, { head, depth });
  return <svg className="mw-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
    <path d={s.fibre} transform="translate(3 6)" fill="#120f12" opacity={0.34} /><path d={s.fibre} fill="#fff" stroke="#120f12" strokeWidth={3.2} strokeLinejoin="round" /><path className="mw-face" d={s.skin} fill={tint} />
  </svg>;
}

export function Paper({ children, title, id, label, role, className, live, seed, sheetRef }: { children: ReactNode; title?: ReactNode; id?: string; label?: string; role?: string; className?: string; live?: "polite" | "off"; seed?: number; sheetRef?: Ref<HTMLDivElement> }) {
  const own = useId(), [ref, { w, h }] = useSize<HTMLDivElement>(), n = seed ?? seedOf(plain(title) || "paper") % 40;
  return <div ref={sheetRef} id={id} role={role ?? (title ? "group" : undefined)} aria-labelledby={title ? own : undefined} aria-label={title ? undefined : label} aria-live={live} className={cx("mw-paper", !w && "mw-undrawn", className)}>
    <div ref={ref} className="mw-paper-in"><Sheet w={w} h={h} seed={n} />{title ? <p id={own} className="mw-paper-title">{title}</p> : null}{children}</div>
  </div>;
}

/** A strip of paper that says one thing. `onAway` lets it be thrown into the fire: it is gone when it has burnt, not before. */
export function Note({ children, tone = "plain", onAway, awayLabel }: { children: ReactNode; tone?: "plain" | "warn"; onAway?: () => void; awayLabel?: string }) {
  const spoken = useSpoken(), said = useSaid(), calm = useCalm(), [ref, { w, h }] = useSize<HTMLDivElement>(), [going, setGoing] = useState(false), away = useRef(onAway); away.current = onAway;
  useEffect(() => { if (!going) return; const t = setTimeout(() => away.current?.(), calm ? 200 : 460); return () => clearTimeout(t); }, [going, calm]);
  return <div ref={ref} className={cx("mw-note", tone === "warn" && "mw-warn", !w && "mw-undrawn")} data-going={going ? "" : undefined} role={tone === "warn" ? "alert" : "status"}>
    <Sheet w={w} h={h} seed={seedOf(plain(children)) % 40} depth={4} tint={tone === "warn" ? "#ffe2a6" : "#fff3dc"} />
    {tone === "warn" && <svg className="mw-note-mark" viewBox="0 0 30 30" aria-hidden="true" focusable="false"><path d="M14 2.5C15 2 16.5 2.3 17.4 4L28 23.5C29 25.6 27.8 27 25.7 27L4.3 26.6C2 26.5 1.3 24.9 2.3 23Z" fill="#ffc93c" stroke="#120f12" strokeWidth={2.6} strokeLinejoin="round" /><path d="M15.2 10L14.8 17.6M14.9 22L15 22.2" stroke="#120f12" strokeWidth={3.2} strokeLinecap="round" /></svg>}
    <div className="mw-note-in">{spoken(children)}</div>
    {onAway && <Touch label={awayLabel ?? said("away")} className="mw-note-away" sound="paper" onPress={() => { if (!going) { setGoing(true); if (!calm) play("whoosh"); } }}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5.5 6C9 9.5 14 14 18.6 18.7M18.3 5.4C14.5 9.7 10 14 5.7 18.3" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" /></svg></Touch>}
  </div>;
}

/** A small paper label. It says what a thing is, once. */
export function Tag({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "gold" | "warn" | "quiet" }) { return <span className={cx("mw-tag", tone !== "plain" && `mw-tag-${tone}`)}><span>{children}</span></span>; }

/** Not read yet. Fog, never a number that might be wrong. */
export function Mist({ children }: { children?: ReactNode }) {
  const spoken = useSpoken(), said = useSaid(), late = useLate();
  return <div className="mw-mist" role="status"><svg className="mw-fog" viewBox="0 0 440 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><path className="mw-fog-c" d="M66 58C64 44 82 38 92 45C96 28 126 25 133 42C144 33 163 38 164 51C178 45 190 53 186 62C182 70 80 72 66 58Z" /><path className="mw-fog-a" d="M150 74C146 58 168 48 182 57C186 34 226 28 237 50C250 38 278 43 280 60C296 51 316 60 312 73C306 84 166 86 150 74Z" /><path className="mw-fog-b" d="M266 52C264 41 280 34 290 41C296 26 322 26 328 41C340 34 356 40 356 52C366 50 376 55 373 61C366 68 276 66 266 52Z" /></svg><p>{children === undefined || children === null ? said("wait") : spoken(children)}</p>{late ? <p className="mw-mist-late">{said("slow")}</p> : null}</div>;
}
/** It could not be read. Said plainly, with the one thing that may help. */
export function Trouble({ children, onRetry, busy, retry }: { children: ReactNode; onRetry?: () => void; busy?: boolean; retry?: string }) {
  const spoken = useSpoken(), said = useSaid();
  return <div className="mw-trouble" role="alert"><svg viewBox="0 0 96 34" className="mw-trouble-art" aria-hidden="true" focusable="false">
    <path d="M3 9L22 5L24 27L5 25Z" fill="#ff7a59" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /><ellipse cx="4.5" cy="17" rx="2.6" ry="8.2" fill="#fff1d6" stroke="#120f12" strokeWidth={2.6} transform="rotate(-4 4.5 17)" />
    <path d="M93 9L74 5L72 27L91 25Z" fill="#ff7a59" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /><ellipse cx="91.5" cy="17" rx="2.6" ry="8.2" fill="#fff1d6" stroke="#120f12" strokeWidth={2.6} transform="rotate(4 91.5 17)" />
    <g className="mw-end-a"><path d="M23 16C30 22 36 24 42 19" fill="none" stroke="#fff1d6" strokeWidth={2.6} strokeLinecap="round" /></g><g className="mw-end-b"><path d="M73 16C67 24 60 26 54 21" fill="none" stroke="#fff1d6" strokeWidth={2.6} strokeLinecap="round" /></g></svg>
    <p>{Array.isArray(children) ? Children.map(children, spoken) : spoken(children)}</p>{onRetry && <Touch onPress={onRetry} busy={busy} className="mw-gold mw-gold-s"><span className="mw-dots">{retry ?? said("retry")}</span></Touch>}
  </div>;
}

