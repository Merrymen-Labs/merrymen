"use client";
/**
 * A FINGER THAT DRAGS A LINE TO THE RIGHT TO ANSWER IT, moved word for word out
 * of the old group chat's bubble. `slide` goes on what moves, `icon` on the
 * arrow that appears behind it, and the element they lie in takes the pointer
 * handlers. The mouse and the keyboard need a button of their own.
 */
import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { PublicMessage } from "../../../../worker/src/groupchat/types";

const SWIPE_MAX = 72;
const SWIPE_FIRE = 56;
const SWIPE_SLOP = 8;

export function useSwipeReply({
  message: m,
  canReply,
  own,
  onReply,
}: {
  message: PublicMessage;
  canReply: boolean;
  /** The line's own words, where they are a button themselves: a drag may start on those. */
  own?: string;
  onReply: (m: PublicMessage) => void;
}) {
  const slide = useRef<HTMLDivElement>(null);
  const icon = useRef<HTMLSpanElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number; dx: number; live: boolean } | null>(null);

  /** Drawn straight onto the element: a re-render per pointer move is a stutter on a phone. */
  const paint = (dx: number, settle: boolean) => {
    const el = slide.current;
    if (el) {
      el.style.transition = settle ? "" : "none";
      el.style.transform = dx > 0 ? `translateX(${dx}px)` : "";
    }
    const glyph = icon.current;
    if (glyph) {
      const k = Math.min(1, dx / SWIPE_FIRE);
      glyph.style.opacity = dx > 0 ? String(k) : "";
      glyph.style.transform = dx > 0 ? `translateY(-50%) scale(${0.6 + 0.4 * k})` : "";
    }
  };

  /**
   * SWIPE RIGHT TO REPLY — and only when the finger clearly means it.
   *
   * `touch-action: pan-y pinch-zoom` hands vertical movement and zoom to the
   * browser, so scrolling the log still works from anywhere on a bubble; this
   * only takes over once the movement is horizontal and rightward. A drag that
   * starts on a link or a button is left alone, so "View coin" and the quote
   * chip stay tappable; only the words of the line themselves are drawn aside
   * although they can be touched (`own`). The mouse is excluded: a mouse drag across a bubble is
   * how text gets selected, and the reply button covers mice and keyboards.
   */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!canReply || e.pointerType === "mouse" || e.button > 0) return;
    const on = (e.target as Element | null)?.closest?.("a,button,input,textarea,select,summary");
    if (on && !(own && on.matches(own))) return;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, live: false };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.live) {
      if (Math.abs(dy) > SWIPE_SLOP && Math.abs(dy) >= Math.abs(dx)) {
        gesture.current = null; // a scroll — the browser has it
        return;
      }
      if (dx <= SWIPE_SLOP || dx <= Math.abs(dy)) return;
      g.live = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    g.dx = Math.max(0, Math.min(SWIPE_MAX, dx));
    paint(g.dx, false);
  };
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    gesture.current = null;
    const fire = g.live && g.dx >= SWIPE_FIRE && e.type !== "pointercancel";
    paint(0, true);
    if (fire) {
      (navigator as Navigator & { vibrate?: (ms: number) => boolean }).vibrate?.(8);
      onReply(m);
    }
  };

  return { slide, icon, onPointerDown, onPointerMove, onPointerEnd };
}
