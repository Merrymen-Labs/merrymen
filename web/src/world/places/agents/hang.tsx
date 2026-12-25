"use client";
/**
 * WHAT ONE OF THEM SAYS, hung over their head. The tail always points at whoever speaks, the paper stays inside the
 * picture, and on its upper edge stands who it is and when they said it. A person has no body at the fire: what an owner
 * wrote lands as a note.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Point } from "../../engine/api";
import { useFrame } from "../../frame/frame";
import { Bubble, Gold, type Body } from "../../kit";
import { clamp, f1, INK, useSize } from "../../kit/hand";

export type HangProps = {
  /** Over whose head. Null: nobody's, it lies in the middle. "me" is the reader's own where it stands alone: there the picture gives the middle of the head, not the top. */ id: string | null; name: string; /** "14 minutes ago" */ when?: string; ink: string; words: string; /** Another one, another piece of paper. */ seed: string;
  /** Everybody whose face it must leave free when it hangs over nobody. */ over?: readonly string[];
  /** Whoever sits there too. The paper hangs above their faces as well, and its tail grows as long as it must. */ beside?: readonly string[];
  quiet?: boolean; /** The page has it read out, with the name of who said it. */ silent?: boolean; leaving?: boolean; small?: boolean; /** Nobody sits beside them: on a wide window the paper may be wider. */ broad?: boolean; person?: boolean; onAway: () => void; /** Stands on its corner when all of it was said. */ again?: { word: string; press: () => void } | null;
  /** The coin they speak of, on the other corner. */ coin?: ReactNode; /** Whose voice is heard, for whoever has sound on: that of the body that speaks. */ voice?: Body;
};
/** The kit's own tail is as long as a thumb. This one reaches down past the others to whoever speaks. */
function Tail({ at, wide, len, bye }: { at: number; wide: number; len: number; bye?: boolean }) {
  // Whoever sits beside the paper and not under it is reached from its corner: the paper is opened along its edge there, never where words stand.
  const from = at < 4 ? 1 : at > wide - 4 ? -1 : 0, X = (x: number) => f1(from < 0 ? wide - x : x), b = clamp(at + (at < wide / 2 ? 11 : -11), 26, Math.max(26, wide - 26)), t = f1(at), e = f1(len), far = Math.abs(from < 0 ? at - wide : at);
  const side = `M${X(1)} -30Q${X(-far * 0.42)} ${f1(-20 + len * 0.42)} ${t} ${e}Q${X(-far * 0.18)} ${f1(len * 0.62)} ${X(36)} -1`, d = (y: number) => `M${f1(b - 10)} ${y}Q${f1(b - 5)} ${f1(len * 0.52)} ${t} ${e}Q${f1(b + 8)} ${f1(len * 0.5)} ${f1(b + 13)} ${y}`;
  return <svg className="ag-tail" width={1} height={1} data-bye={bye || undefined} aria-hidden="true" focusable="false"><g><path d={from ? `${side}L${X(36)} -6L${X(9)} -9L${X(6)} -30Z` : d(-4)} fill="#fffaf0" /><path d={from ? side : d(-1)} fill="none" stroke={INK} strokeWidth={3.6} strokeLinejoin="round" strokeLinecap="round" /></g></svg>;
}

export function Hang({ id, over, beside, name, when, ink, words, seed, quiet, silent, leaving, small, broad, person, onAway, again, coin, voice }: HangProps) {
  const el = useRef<HTMLDivElement>(null), [ref, size] = useSize<HTMLDivElement>(), { world, w, h, wall, ground, wide, edge } = useFrame(), [tail, setTail] = useState<{ at: number; on: boolean; tight?: boolean; /** So much higher than usual. */ up?: number }>({ at: 60, on: false }), [done, setDone] = useState(""), all = useRef(over), others = useRef(beside); all.current = over; others.current = beside;
  useLayoutEffect(() => {
    const e = el.current; if (!e || !size.w) return; const p: Point = { x: 0, y: 0, in: false, unit: 0 }, W = w - wall, side = wide ? 26 : 12, top = wide ? 96 : Math.min(112, h * 0.17); let last = "", hung: number | null = null;
    const put = () => {
      const H = wide ? h - ground : edge.y || h, a = id ? world.headAt(id, p) : null, on = !!a && a.in, hx = on ? a.x : W / 2; let hy = on ? a.y - (id === "me" ? 0.16 * a.unit : 0) : H * 0.66;
      if (!on) for (const o of all.current ?? []) { const q = world.headAt(o, p); if (q?.in) hy = Math.min(hy, q.y - 12); }
      // It leans towards the middle, so that two who sit side by side do not hang on top of each other.
      const lean = clamp(hx / W, 0.16, 0.84), lay = (from: number, to: number) => clamp(hx - size.w * lean, from, Math.max(from, to - size.w));
      // Whoever sits further in front has their head lower than the others: their words would hang over somebody else's face.
      const over = (x: number) => { let foot = hy - 25; if (on) for (const o of others.current ?? []) { if (o === id) continue; const q = world.headAt(o, p), r = q ? 0.17 * q.unit : 0; if (q?.in && q.x + r > x && q.x - r < x + size.w) foot = Math.min(foot, q.y - 8); } return clamp(foot - size.h, top, Math.max(top, H - size.h - 12)); };
      // In a low window they can reach as high as the lantern and the rope: then they hang between the two.
      let x = lay(side, W - side), to = over(x); if (wide && to < 146 && (x < 204 || x + size.w > W - 152)) { x = lay(204, W - 152); to = over(x); }
      const y = hung === null || Math.abs(to - hung) <= 3 ? to : hung + (to - hung) * 0.18; hung = y;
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
  const more = !leaving && !!again && done === seed ? <span className="ag-bit" key="again"><Gold small onPress={again.press}>{again.word}</Gold></span> : null, thing = !leaving && coin ? <span className="ag-bit" key="coin">{coin}</span> : null, share = size.w ? tail.at / size.w : 0.5, near = clamp(tail.at, 14, Math.max(14, size.w - 14)), free = !tail.on || person;
  const left = free ? [thing, more] : share > 0.68 ? [thing, more] : share < 0.32 ? [] : more && !thing ? (share > 0.5 ? [more] : []) : thing && !more ? (share > 0.5 ? [thing] : []) : [thing], right = [thing, more].filter((b) => b && !left.includes(b));
  const long = tail.on && !person && (tail.up ?? 0) > 6;
  return <div ref={el} className="ag-hang" data-person={person || undefined} data-tight={tail.tight || undefined} data-long={long || undefined} data-broad={broad || undefined} style={{ visibility: "hidden", "--ag-at": `${tail.at}px` } as CSSProperties}>
    <div ref={ref} className="ag-hang-in"><Bubble key={seed} tail={tail.on && !person && !long ? "down" : "none"} at={tail.at} seed={name} voice={voice} quiet={quiet || person} silent={silent} small={small} leaving={leaving} onEnd={() => setDone(seed)} onAway={onAway}>{words}</Bubble>{long && <Tail key={`${seed}.t`} at={tail.at} wide={size.w} len={17 + tail.up!} bye={leaving} />}
      <span className="ag-tag" style={{ "--ink-of": ink } as CSSProperties} data-bye={leaving || undefined} aria-hidden="true"><b>{name}</b>{when && <i>{when}</i>}</span>
      {left.some(Boolean) && <span className="ag-under ag-under-l" style={{ width: free ? size.w - 26 : Math.max(0, near - 26) }}>{left}</span>}
      {right.length > 0 && <span className="ag-under ag-under-r" style={{ left: near + 13 }}>{right}</span>}
    </div>
  </div>;
}
