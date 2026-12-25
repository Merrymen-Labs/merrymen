"use client";
/**
 * WHAT ONE OF THEM SAYS, hung over their head. The tail always points at whoever speaks, the paper stays inside the
 * picture, and on its upper edge stands who it is and when they said it. A person has no body at the fire: what an owner
 * wrote lands as a note.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Point } from "../../engine/api";
import { useFrame } from "../../frame/frame";
import { Bubble, Gold } from "../../kit";
import { clamp, useSize } from "../../kit/hand";

export type HangProps = {
  /** Over whose head. Null: nobody's, it lies in the middle. */ id: string | null; name: string; /** "14 minutes ago" */ when?: string; ink: string; words: string; /** Another one, another piece of paper. */ seed: string;
  quiet?: boolean; leaving?: boolean; small?: boolean; person?: boolean; onAway: () => void; /** Stands on its corner when all of it was said. */ again?: { word: string; press: () => void } | null;
  /** The coin they speak of, on the other corner. */ coin?: ReactNode;
};
export function Hang({ id, name, when, ink, words, seed, quiet, leaving, small, person, onAway, again, coin }: HangProps) {
  const el = useRef<HTMLDivElement>(null), [ref, size] = useSize<HTMLDivElement>(), { world, w, h, wall, ground, wide, edge } = useFrame(), [tail, setTail] = useState<{ at: number; on: boolean }>({ at: 60, on: false }), [done, setDone] = useState("");
  useLayoutEffect(() => {
    const e = el.current; if (!e || !size.w) return; const p: Point = { x: 0, y: 0, in: false, unit: 0 }, W = w - wall, side = wide ? 26 : 12, top = wide ? 96 : Math.min(112, h * 0.17); let last = "";
    const put = () => {
      const H = wide ? h - ground : edge.y || h, a = id ? world.headAt(id, p) : null, on = !!a && a.in, hx = on ? a.x : W / 2, hy = on ? a.y : H * 0.66;
      // It leans towards the middle, so that two who sit side by side do not hang on top of each other.
      const lean = clamp(hx / W, 0.16, 0.84), x = clamp(hx - size.w * lean, side, Math.max(side, W - side - size.w)), y = clamp(hy - (on ? 25 : 0) - size.h, top, Math.max(top, H - size.h - 12));
      const s = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (s !== last) { last = s; e.style.transform = s; e.style.visibility = "visible"; }
      const at = Math.round(hx - x); setTail((t) => (Math.abs(t.at - at) > 2 || t.on !== on ? { at, on } : t));
    };
    put(); return world.each(put);
  }, [id, world, w, h, wall, ground, wide, edge, size.w, size.h]);
  // Balanced lines are narrower than a paper cut for one long line: the paper is cut to the words, and again when their letters have arrived.
  useLayoutEffect(() => {
    let off = false; const fit = () => { const p = el.current?.querySelector<HTMLElement>(".mw-bubble-p"); if (off || !p) return; p.style.width = ""; const all = [...p.querySelectorAll<HTMLElement>(".mw-bubble-w")]; if (!all.length) return; const l = Math.min(...all.map((x) => x.offsetLeft)), r = Math.max(...all.map((x) => x.offsetLeft + x.offsetWidth)); if (r > l && r + l + 2 < p.offsetWidth) p.style.width = `${r + l + 2}px`; };
    fit(); if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(fit); return () => { off = true; };
  }, [words, small]);
  const bits = !leaving && (!!coin || (!!again && done === seed));
  return <div ref={el} className="ag-hang" data-person={person || undefined} style={{ visibility: "hidden" }}>
    <div ref={ref} className="ag-hang-in"><Bubble key={seed} tail={tail.on && !person ? "down" : "none"} at={tail.at} seed={name} quiet={quiet || person} small={small} leaving={leaving} onEnd={() => setDone(seed)} onAway={onAway}>{words}</Bubble>
      <span className="ag-tag" style={{ "--ink-of": ink } as CSSProperties} data-bye={leaving || undefined} aria-hidden="true"><b>{name}</b>{when && <i>{when}</i>}</span>
      {bits && <span className="ag-under" data-tail={!tail.on || person ? undefined : tail.at > size.w / 2 ? "right" : "left"}>{coin && <span className="ag-bit">{coin}</span>}{again && done === seed && <span className="ag-bit"><Gold small onPress={again.press}>{again.word}</Gold></span>}</span>}
    </div>
  </div>;
}
