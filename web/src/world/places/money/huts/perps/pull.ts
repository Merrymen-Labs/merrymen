"use client";
/** A FINGER ALONG A STRIP. Sideways it pulls; up and down it still moves the hill. With a mouse, where `hover` says so, it is enough to point. */
import { useRef, type PointerEvent, type TouchEvent } from "react";

type P = PointerEvent<HTMLDivElement>;
export function usePull(can: boolean, { to, off, hover }: { /** Where the finger is, in page pixels. */ to: (x: number) => void; /** The finger was taken away without an answer. */ off: () => void; hover?: boolean }) {
  const drag = useRef<{ id: number; x: number; on: boolean } | null>(null); if (!can) return {};
  return {
    onPointerDown: (e: P) => { if (e.button) return; drag.current = { id: e.pointerId, x: e.clientX, on: false }; },
    onPointerMove: (e: P) => {
      const d = drag.current; if (!d || d.id !== e.pointerId) { if (hover && e.pointerType === "mouse") to(e.clientX); return; }
      if (!d.on) { if (Math.abs(e.clientX - d.x) < 6) return; d.on = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } } to(e.clientX);
    },
    onPointerUp: (e: P) => { const d = drag.current; drag.current = null; if (d && d.id === e.pointerId) to(e.clientX); },
    onPointerCancel: () => { const d = drag.current; drag.current = null; if (d?.on) off(); },
    onPointerLeave: (e: P) => { if (hover && e.pointerType === "mouse" && !drag.current) off(); },
    // While it is pulled along, the hill does not come with the finger.
    onTouchMove: (e: TouchEvent) => { if (drag.current?.on) e.stopPropagation(); },
  };
}
