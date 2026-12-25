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
import { clamp, f1, INK, useSize } from "../../kit/hand";

export type HangProps = {
  /** Over whose head. Null: nobody's, it lies in the middle. "me" is the reader's own where it stands alone: there the picture gives the middle of the head, not the top. */ id: string | null; name: string; /** "14 minutes ago" */ when?: string; ink: string; words: string; /** Another one, another piece of paper. */ seed: string;
  /** Everybody whose face it must leave free when it hangs over nobody. */ over?: readonly string[];
  /** Whoever sits there too. The paper hangs above their faces as well, and its tail grows as long as it must. */ beside?: readonly string[];
  quiet?: boolean; leaving?: boolean; small?: boolean; person?: boolean; onAway: () => void; /** Stands on its corner when all of it was said. */ again?: { word: string; press: () => void } | null;
  /** The coin they speak of, on the other corner. */ coin?: ReactNode;
};
/** The kit's own tail is as long as a thumb. This one reaches down past the others to whoever speaks. */
function Tail({ at, wide, len, bye }: { at: number; wide: number; len: number; bye?: boolean }) {
  const b = clamp(at + (at < wide / 2 ? 11 : -11), 26, Math.max(26, wide - 26)), d = (y: number) => `M${f1(b - 10)} ${y}Q${f1(b - 5)} ${f1(len * 0.52)} ${f1(at)} ${f1(len)}Q${f1(b + 8)} ${f1(len * 0.5)} ${f1(b + 13)} ${y}`;
  return <svg className="ag-tail" width={1} height={1} data-bye={bye || undefined} aria-hidden="true" focusable="false"><g><path d={d(-4)} fill="#fffaf0" /><path d={d(-1)} fill="none" stroke={INK} strokeWidth={3.6} strokeLinejoin="round" strokeLinecap="round" /></g></svg>;
}

export function Hang({ id, over, beside, name, when, ink, words, seed, quiet, leaving, small, person, onAway, again, coin }: HangProps) {
  const el = useRef<HTMLDivElement>(null), [ref, size] = useSize<HTMLDivElement>(), { world, w, h, wall, ground, wide, edge } = useFrame(), [tail, setTail] = useState<{ at: number; on: boolean; tight?: boolean; /** So much higher than usual. */ up?: number }>({ at: 60, on: false }), [done, setDone] = useState(""), all = useRef(over), others = useRef(beside); all.current = over; others.current = beside;
  useLayoutEffect(() => {
    const e = el.current; if (!e || !size.w) return; const p: Point = { x: 0, y: 0, in: false, unit: 0 }, W = w - wall, side = wide ? 26 : 12, top = wide ? 96 : Math.min(112, h * 0.17); let last = "", hung: number | null = null;
    const put = () => {
      const H = wide ? h - ground : edge.y || h, a = id ? world.headAt(id, p) : null, on = !!a && a.in, hx = on ? a.x : W / 2; let hy = on ? a.y - (id === "me" ? 0.16 * a.unit : 0) : H * 0.66;
      if (!on) for (const o of all.current ?? []) { const q = world.headAt(o, p); if (q?.in) hy = Math.min(hy, q.y - 12); }
      // It leans towards the middle, so that two who sit side by side do not hang on top of each other.
      const lean = clamp(hx / W, 0.16, 0.84), x = clamp(hx - size.w * lean, side, Math.max(side, W - side - size.w)); let foot = hy - 25;
      // Whoever sits further in front has their head lower than the others: their words would hang over somebody else's face.
      if (on) for (const o of others.current ?? []) { if (o === id) continue; const q = world.headAt(o, p), r = q ? 0.17 * q.unit : 0; if (q?.in && q.x + r > x && q.x - r < x + size.w) foot = Math.min(foot, q.y - 8); }
      const to = clamp(foot - size.h, top, Math.max(top, H - size.h - 12)), y = hung === null || Math.abs(to - hung) <= 3 ? to : hung + (to - hung) * 0.18; hung = y;
      const s = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (s !== last) { last = s; e.style.transform = s; e.style.visibility = "visible"; }
      // Where the picture has become too small for both, the face is worth more than the paper: the words stand on the page as well.
      const at = Math.round(hx - x), tight = (on && y + size.h > hy + (wide ? 60 : 34)) || (!wide && y + size.h > H - 4), up = on ? Math.max(0, Math.round(hy - 25 - y - size.h)) : 0; setTail((t) => (Math.abs(t.at - at) > 2 || t.on !== on || !!t.tight !== tight || Math.abs((t.up ?? 0) - up) > 2 ? { at, on, tight, up } : t));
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
  const long = tail.on && !person && (tail.up ?? 0) > 6;
  return <div ref={el} className="ag-hang" data-person={person || undefined} data-tight={tail.tight || undefined} data-long={long || undefined} style={{ visibility: "hidden", "--ag-at": `${tail.at}px` } as CSSProperties}>
    <div ref={ref} className="ag-hang-in"><Bubble key={seed} tail={tail.on && !person && !long ? "down" : "none"} at={tail.at} seed={name} quiet={quiet || person} small={small} leaving={leaving} onEnd={() => setDone(seed)} onAway={onAway}>{words}</Bubble>{long && <Tail key={`${seed}.t`} at={tail.at} wide={size.w} len={17 + tail.up!} bye={leaving} />}
      <span className="ag-tag" style={{ "--ink-of": ink } as CSSProperties} data-bye={leaving || undefined} aria-hidden="true"><b>{name}</b>{when && <i>{when}</i>}</span>
      {left.some(Boolean) && <span className="ag-under ag-under-l" style={{ width: free ? size.w - 26 : Math.max(0, tail.at - 26) }}>{left}</span>}
      {right.length > 0 && <span className="ag-under ag-under-r" style={{ left: tail.at + 13 }}>{right}</span>}
    </div>
  </div>;
}
