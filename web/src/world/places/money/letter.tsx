"use client";
/** A LETTER WITH YOUR NAME ON IT, and your agent on the stamp. The envelope is as large as what is written on it; the stamp comes down once, and whoever touches it dresses the one who sits there. */
import type { ReactNode } from "react";
import { cut, dice, INK, useSize } from "../../kit/hand";
import { cx, Touch } from "../../kit/touch";

const W = 92, H = 104, TOOTH = 9.2;
/** The teeth of a stamp: small bites all the way round, as many as fit. */
function teeth(): string {
  const side = (n: number, dx: number, dy: number) => Array.from({ length: n }, () => `a3 3 0 0 0 ${dx * 6} ${dy * 6}l${dx * (TOOTH - 6)} ${dy * (TOOTH - 6)}`).join(""), across = 9, down = 10, x = (W - across * TOOTH) / 2, y = (H - down * TOOTH) / 2;
  return `M${x} ${y}${side(across, 1, 0)}${side(down, 0, 1)}${side(across, -1, 0)}${side(down, 0, -1)}Z`;
}
/** The coloured edge of a letter from far away. Not in red: that is Stop's. */
function edge(w: number, h: number) {
  const n = Math.max(6, Math.round(w / 30)), m = Math.max(4, Math.round(h / 30)), one = (key: string, d: string, i: number) => <path key={key} d={d} fill={i % 2 ? "#b9a3d8" : "#6b4296"} />;
  return <>{Array.from({ length: n }, (_, i) => { const x = 14 + ((w - 34) * i) / n; return i % 1 ? null : [one(`t${i}`, `M${x} 5l13 0l-5 7l-13 0Z`, i), one(`b${i}`, `M${x + 3} ${h - 12}l13 0l-5 7l-13 0Z`, i + 1)]; })}
    {Array.from({ length: m }, (_, i) => { const y = 16 + ((h - 38) * i) / m; return [one(`l${i}`, `M5 ${y}l7 5l0 13l-7 -5Z`, i + 1), one(`r${i}`, `M${w - 12} ${y}l7 5l0 13l-7 -5Z`, i)]; })}</>;
}

export function Letter({ how, to, face, stamp, href }: { /** The small line where the sender stands. */ how: ReactNode; /** Who it is for. */ to: string; face: ReactNode; /** What the stamp is, for somebody who cannot see it. */ stamp: string; href?: string }) {
  // A mail address that is too long for one line goes on after its @, and never in the middle of a word.
  const [ref, { w, h }] = useSize<HTMLDivElement>(), at = to.indexOf("@");
  const picture = <><svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true" focusable="false"><path d={teeth()} fill="#fffaf0" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" /><rect x={11} y={11} width={W - 22} height={H - 22} rx={3} fill="#f58268" /><path d={`M11 ${H * 0.52}Q${W * 0.3} ${H * 0.4} ${W * 0.5} ${H * 0.5}T${W - 11} ${H * 0.44}V${H - 14}Q${W - 11} ${H - 11} ${W - 14} ${H - 11}H14Q11 ${H - 11} 11 ${H - 14}Z`} fill="#6b4296" /><circle cx={W * 0.72} cy={29} r={8} fill="#ffc93c" /></svg><span className="mny-stamp-face">{face}</span></>;
  return <div ref={ref} className={cx("mny-letter", !w && "mw-undrawn")}>
    {w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
      <path d={cut(w - 6, h - 6, 5, 11)} transform="translate(5 8)" fill={INK} opacity={0.34} /><path d={cut(w - 6, h - 6, 5, 11)} transform="translate(3 2)" fill="#fff3dc" stroke={INK} strokeWidth={3.4} strokeLinejoin="round" />{edge(w, h - 2)}
      <g transform={`translate(${w - 136} 34) rotate(${-9 + dice(3) * 3})`} fill="none" stroke="#4a3b56" strokeWidth={2.4} strokeLinecap="round" opacity={0.62}><circle r={24} /><circle r={18} strokeDasharray="3 4" /><path d="M-11 3L10 -5M4.5 -7.5L10 -5L7.5 0.5M-11 3L-7.5 -2.5M-11 3L-5 5.5" />{[-9, -1, 7, 15].map((y) => <path key={y} d={`M28 ${y}c8 -5 13 5 21 0s13 5 21 0s11 3 16 0`} />)}</g>
    </svg>}
    {href ? <Touch href={href} className="mny-stamp" label={stamp} sound="stamp">{picture}</Touch> : <span className="mny-stamp" role="img" aria-label={stamp}>{picture}</span>}
    <p className="mny-letter-how">{how}</p><p className="mny-letter-to" translate="no" data-long={to.length > 26 || undefined}>{at < 1 ? to : <><span>{to.slice(0, at + 1)}</span><span>{to.slice(at + 1)}</span></>}</p>
  </div>;
}
