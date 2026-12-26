"use client";
/** THE SHARES ON A SEESAW: dollars on one end, SOL on the other. The heavier end hangs lower, and the coins are as big as their share. It rocks a little while somebody really keeps it even. */
import { useLayoutEffect, useMemo, useRef } from "react";
import { useCalm } from "../../../../kit/calm";
import { Bounce, clamp, dice, f1, INK, move, rest } from "../../../../kit/hand";
import { CoinFace } from "../../coins";
import { Pup } from "../perps/pup";

const W = 340, TOP = 24, H = 184, X = 170, Y = 112, ARM = 118, L = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** How far it tilts, in degrees, by the share that is SOL. Even is level, and all of one thing is as far as it goes. */
export const tiltOf = (share: number) => clamp((clamp(share, 0, 100) - 50) / 50, -1, 1) * 11;
/** The top of the little hill it stands on. */
const hill = (x: number) => 157 + 27 * ((x - X) / 150) ** 2;
const big = (share: number) => 40 + 34 * Math.sqrt(clamp(share, 0, 100) / 100);

export function Seesaw({ share, live, left, right, slug, look }: { slug: string | null; look?: unknown; /** Of a hundred, how much is SOL. Null: no number was typed. */ share: number | null; /** It is really being kept even. */ live: boolean; left: string; right: string }) {
  const calm = useCalm(), beam = useRef<SVGGElement>(null), body = useRef<Bounce | null>(null), at = share ?? 50, to = tiltOf(at);
  useLayoutEffect(() => {
    const b = (body.current ??= new Bounce(to, to, 7, 0.34)); b.to = to; const put = () => beam.current?.setAttribute("transform", `rotate(${f1(b.x)} ${X} ${Y})`);
    if (calm) { b.jump(to); put(); return; }
    const tick = (dt: number) => { b.step(dt); const on = !b.still; if (!on) b.jump(); put(); return on; }; put(); move(tick); return () => rest(tick);
  }, [to, calm]);
  const a = big(100 - at), c = big(at), blades = useMemo(() => Array.from({ length: 26 }, (_, i) => `M${f1(48 + i * 9.6 + dice(5, i) * 4)} ${f1(hill(48 + i * 9.6 + dice(5, i) * 4) + 1)}q${f1((dice(6, i) - 0.5) * 6)} -6 ${f1((dice(7, i) - 0.4) * 9)} ${f1(-8 - dice(8, i) * 7)}`), []);
  const turf = Array.from({ length: 13 }, (_, i) => `${20 + i * 25} ${f1(hill(20 + i * 25))}`).join("L");
  return <figure className="hut-saw" aria-label={`${left}, ${right}`}>
    <svg viewBox={`0 ${TOP} ${W} ${H - TOP + 3}`} aria-hidden="true" focusable="false">
      <path d={`M${turf}Q${X} ${H + 6} 20 ${f1(hill(20))}Z`} fill="#6aa336" {...L} strokeWidth={3} />
      {[0, 1, 2].map((i) => <path key={i} className={`hut-blade hut-blade-${i}`} d={blades.filter((_, j) => j % 3 === i).join("")} fill="none" stroke="#7fae35" strokeWidth={2.4} strokeLinecap="round" />)}
      <path d="M146 162C149 146 152 130 154 118C160 114 180 114 186 118C188 130 191 146 195 162C180 167 160 167 146 162Z" fill="#a8653a" {...L} strokeWidth={3.2} /><path d="M160 126C159 138 157 150 155 158M180 126C181 138 183 150 186 158" fill="none" stroke="#7d4a2b" strokeWidth={2.4} strokeLinecap="round" /><ellipse cx={X} cy={117.5} rx={16.5} ry={5} fill="#e8c08a" {...L} strokeWidth={2.6} />
      <g className="hut-saw-rock" data-live={live || undefined}><g ref={beam}>
        <g transform={`translate(${f1(X - ARM - a / 2)} ${f1(Y - 5 - a * 1.02)})`}><CoinFace has="usdg" size={a} /></g><g transform={`translate(${f1(X + ARM - c / 2)} ${f1(Y - 5 - c * 1.02)})`}><CoinFace has="sol" size={c} /></g>
        <path d={`M${X - ARM - 34} ${Y - 5}C${X - 60} ${Y - 9} ${X + 60} ${Y - 2} ${X + ARM + 34} ${Y - 6}Q${X + ARM + 39} ${Y} ${X + ARM + 33} ${Y + 6}C${X + 60} ${Y + 9} ${X - 60} ${Y + 3} ${X - ARM - 33} ${Y + 7}Q${X - ARM - 39} ${Y + 1} ${X - ARM - 34} ${Y - 5}Z`} fill="#d9a05c" {...L} strokeWidth={3.4} /><path d={`M${X - ARM - 20} ${Y - 0.5}C${X - 40} ${Y - 4} ${X + 30} ${Y + 1} ${X + ARM + 10} ${Y - 1}`} fill="none" stroke="#f0cf97" strokeWidth={2.4} strokeLinecap="round" /><circle cx={X} cy={Y + 0.6} r={4.4} fill="#565a61" {...L} strokeWidth={2.4} />
      </g></g>
    </svg>
    <span className="hut-saw-pup" data-live={live || undefined}><Pup slug={slug} look={look} /></span>
    <figcaption aria-hidden="true"><b>{left}</b><b>{right}</b></figcaption>
  </figure>;
}
