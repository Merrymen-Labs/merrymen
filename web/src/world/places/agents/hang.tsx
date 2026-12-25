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
  /** Over whose head. Null: nobody's, it lies in the middle. "me" is the reader's own where it stands alone: there the picture gives the middle of the head, not the top. */ id: string | null; name: string; /** "14 minutes ago" */ when?: string; ink: string; words: string; /** Another one, another piece of paper. */ seed: string;
  /** Everybody whose face it must leave free when it hangs over nobody. */ over?: readonly string[];
  quiet?: boolean; leaving?: boolean; small?: boolean; person?: boolean; onAway: () => void; /** Stands on its corner when all of it was said. */ again?: { word: string; press: () => void } | null;
  /** The coin they speak of, on the other corner. */ coin?: ReactNode;
};
export function Hang({ id, over, name, when, ink, words, seed, quiet, leaving, small, person, onAway, again, coin }: HangProps) {
  const el = useRef<HTMLDivElement>(null), [ref, size] = useSize<HTMLDivElement>(), { world, w, h, wall, ground, wide, edge } = useFrame(), [tail, setTail] = useState<{ at: number; on: boolean; tight?: boolean }>({ at: 60, on: false }), [done, setDone] = useState(""), all = useRef(over); all.current = over;
  useLayoutEffect(() => {
    const e = el.current; if (!e || !size.w) return; const p: Point = { x: 0, y: 0, in: false, unit: 0 }, W = w - wall, side = wide ? 26 : 12, top = wide ? 96 : Math.min(112, h * 0.17); let last = "";
    const put = () => {
      const H = wide ? h - ground : edge.y || h, a = id ? world.headAt(id, p) : null, on = !!a && a.in, hx = on ? a.x : W / 2; let hy = on ? a.y - (id === "me" ? 0.16 * a.unit : 0) : H * 0.66;
      if (!on) for (const o of all.current ?? []) { const q = world.headAt(o, p); if (q?.in) hy = Math.min(hy, q.y - 12); }
      // It leans towards the middle, so that two who sit side by side do not hang on top of each other.
      const lean = clamp(hx / W, 0.16, 0.84), x = clamp(hx - size.w * lean, side, Math.max(side, W - side - size.w)), y = clamp(hy - 25 - size.h, top, Math.max(top, H - size.h - 12));
      const s = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (s !== last) { last = s; e.style.transform = s; e.style.visibility = "visible"; }
      // Where the picture has become too small for both, the face is worth more than the paper: the words stand on the page as well.
      const at = Math.round(hx - x), tight = (on && y + size.h > hy + (wide ? 60 : 34)) || (!wide && y + size.h > H - 4); setTail((t) => (Math.abs(t.at - at) > 2 || t.on !== on || !!t.tight !== tight ? { at, on, tight } : t));
    };
    put(); return world.each(put);
  }, [id, world, w, h, wall, ground, wide, edge, size.w, size.h]);
  // Balanced lines are narrower than a paper cut for one long line: the paper is cut to the words, and again when their letters have arrived.
  useLayoutEffect(() => {
    let off = false; const fit = () => { const p = el.current?.querySelector<HTMLElement>(".mw-bubble-p"); if (off || !p) return; p.style.width = ""; const ws = [...p.querySelectorAll<HTMLElement>(".mw-bubble-w")]; if (!ws.length) return; const l = Math.min(...ws.map((x) => x.offsetLeft)), r = Math.max(...ws.map((x) => x.offsetLeft + x.offsetWidth)); if (r > l && r + l + 2 < p.offsetWidth) p.style.width = `${r + l + 2}px`; };
    fit(); if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(fit); return () => { off = true; };
  }, [words, small]);
  // What can be touched hangs on both sides of the tail, or all of it on the side with more room, and never over the tail.
  const more = !leaving && !!again && done === seed ? <span className="ag-bit" key="again"><Gold small onPress={again.press}>{again.word}</Gold></span> : null, thing = !leaving && coin ? <span className="ag-bit" key="coin">{coin}</span> : null, share = size.w ? tail.at / size.w : 0.5, free = !tail.on || person;
  const left = free ? [thing, more] : share > 0.68 ? [thing, more] : share < 0.32 ? [] : more && !thing ? (share > 0.5 ? [more] : []) : thing && !more ? (share > 0.5 ? [thing] : []) : [thing], right = [thing, more].filter((b) => b && !left.includes(b));
  return <div ref={el} className="ag-hang" data-person={person || undefined} data-tight={tail.tight || undefined} style={{ visibility: "hidden" }}>
    <div ref={ref} className="ag-hang-in"><Bubble key={seed} tail={tail.on && !person ? "down" : "none"} at={tail.at} seed={name} quiet={quiet || person} small={small} leaving={leaving} onEnd={() => setDone(seed)} onAway={onAway}>{words}</Bubble>
      <span className="ag-tag" style={{ "--ink-of": ink } as CSSProperties} data-bye={leaving || undefined} aria-hidden="true"><b>{name}</b>{when && <i>{when}</i>}</span>
      {left.some(Boolean) && <span className="ag-under ag-under-l" style={{ width: free ? size.w - 26 : Math.max(0, tail.at - 26) }}>{left}</span>}
      {right.length > 0 && <span className="ag-under ag-under-r" style={{ left: tail.at + 13 }}>{right}</span>}
    </div>
  </div>;
}
