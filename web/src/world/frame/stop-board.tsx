"use client";
/** THE RED BOARD that stops. Red, and nothing else on the page is. It hears the first touch, and only one. */
import { useRef } from "react";
import { useDeaf } from "../kit/calm";
import { Touch } from "../kit/touch";

/**
 * A board that comes by itself, or where another press just stood, is deaf at first (`deafMs`): a finger that was on its
 * way there stops nothing by accident, also when it is lifted later.
 */
export function StopNow({ children, onPress, deafMs = 0, busy = false }: { children: string; onPress: () => void; deafMs?: number; busy?: boolean }) {
  const deaf = useDeaf(deafMs), early = useRef(false), down = () => { early.current = deaf; };
  return <span onPointerDownCapture={down} onKeyDownCapture={down}><Touch onPress={() => { if (!early.current) onPress(); }} busy={busy} disabled={deaf || busy} sound="thud" className="mw-stopnow"><svg viewBox="0 0 300 92" preserveAspectRatio="none" aria-hidden="true"><path d="M9 15C70 6 214 5 288 11C295 34 294 58 291 76C214 86 92 85 13 81C6 60 4 36 9 15Z" fill="#120f12" transform="translate(0 6)" /><path d="M9 12C70 3 214 2 288 8C295 31 294 55 291 71C214 80 92 79 13 75C6 55 4 33 9 12Z" fill="#e8394a" stroke="#120f12" strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg><span>{children}</span></Touch></span>;
}
