/**
 * THE EVENING, STANDING STILL ENOUGH FOR A PAGE WITHOUT CODE. Pictures of the app's own country lie over the painted
 * sky, somebody stands in it, and everything that moves here is moved by the stylesheet: the server can send all of it.
 */
import type { CSSProperties } from "react";
import { Sky } from "../../frame/Sky";
import { LAND, PEOPLE, type Film, type Land, type Who } from "./pictures";

const per = (part: number, whole: number) => `${((part / whole) * 100).toFixed(2)}%`;
/** Where a film stands in a country, for a phone (`s`) and for a wide window (`l`). The stylesheet picks one of the two. */
function spot(k: "s" | "l", land: Land, x: number, y: number, w: number, h: number) { return { [`--${k}x`]: per(x, land.w), [`--${k}y`]: per(y, land.h), [`--${k}w`]: per(w, land.w), [`--${k}h`]: per(h, land.h) }; }
const person = (f: Film) => { const at = (k: "s" | "l", c: Land) => spot(k, c, c.w / 2 + f.x * c.unit, c.h - c.foot + f.y * c.unit, f.w * c.unit, f.h * c.unit); return { ...at("s", LAND.s), ...at("l", LAND.l), "--n": f.n, "--a": (f.w / f.h).toFixed(4) } as CSSProperties; };
const fires = { ...spot("s", LAND.s, LAND.s.fire.x, LAND.s.fire.y, LAND.s.fire.w, LAND.s.fire.h), ...spot("l", LAND.l, LAND.l.fire.x, LAND.l.fire.y, LAND.l.fire.w, LAND.l.fire.h), "--n": LAND.s.fire.n } as CSSProperties;
/** From this width on the wide picture is used. The stylesheet has the same number. */
const WIDE = "(min-width: 560px)";

const roll = (i: number, k: number) => { const s = Math.sin(i * 91.7 + k * 47.3) * 9301.7; return s - Math.floor(s); };
const PETALS = Array.from({ length: 11 }, (_, i) => ({ left: `${(4 + roll(i, 1) * 96).toFixed(1)}%`, "--s": (0.7 + roll(i, 2) * 0.8).toFixed(2), "--t": `${(13 + roll(i, 3) * 12).toFixed(1)}s`, "--d": `-${(roll(i, 4) * 24).toFixed(1)}s`, "--r": `${Math.round(roll(i, 5) * 360)}deg`, "--c": ["#ff9fb8", "#ffc1a0", "#f7809a", "#ffe0c4"][i % 4] }) as CSSProperties);
const FLIES = Array.from({ length: 7 }, (_, i) => ({ left: `${(7 + roll(i, 6) * 86).toFixed(1)}%`, bottom: `${(9 + roll(i, 7) * 34).toFixed(1)}%`, "--t": `${(5 + roll(i, 8) * 5).toFixed(1)}s`, "--d": `-${(roll(i, 9) * 9).toFixed(1)}s` }) as CSSProperties);

/** The sky and what drifts in it. It lies behind the page's first words. */
export function Evening() { return <div className="o-sky" aria-hidden="true"><Sky /></div>; }

/** The country, the fire, and whoever stands there. */
export function Country({ who }: { who: Who }) {
  const him: Film = PEOPLE[who];
  return <div className="o-land" aria-hidden="true">
    <div className="o-box">
      <picture><source media={WIDE} srcSet={LAND.l.src} /><img className="o-ground" src={LAND.s.src} alt="" width={LAND.s.w} height={LAND.s.h} decoding="async" draggable={false} /></picture>
      <span className="o-glow" style={fires} />
      <span className="o-film o-fire" style={fires}><picture><source media={WIDE} srcSet={LAND.l.fire.src} /><img src={LAND.s.fire.src} alt="" decoding="async" draggable={false} /></picture></span>
      {FLIES.map((s, i) => <i key={i} className="o-fly" style={s} />)}
      <span className="o-shade" data-who={who} />
      {him.lamp ? <span className="o-lamp" style={{ ...person(him), "--bx": per(him.lamp[0], 1), "--by": per(him.lamp[1], 1) } as CSSProperties} /> : null}
      <span className="o-film o-who" data-who={who} style={person(him)}><img src={him.src} alt="" decoding="async" draggable={false} /></span>
      {PETALS.map((s, i) => <i key={i} className="o-petal" style={s} />)}
    </div>
  </div>;
}

/* The upper edge of the hill: the page was torn here, and grass grows over the tear. It repeats every 480 points. */
const T = 480, wave = (x: number) => 48 + Math.sin((x / T) * Math.PI * 2 + 0.6) * 7 + Math.sin((x / T) * Math.PI * 6 + 2) * 3.2, line = (from: number, to: number, step: number, y: (x: number) => number) => { let d = ""; for (let x = from; step > 0 ? x <= to : x >= to; x += step) d += `${d ? "L" : ""}${x} ${y(x).toFixed(1)}`; return d; };
const EDGE = line(0, T, 12, wave), TORN = `M${EDGE}L${line(T, 0, -8, (x) => wave(x) + 5 + Math.abs(Math.sin((x / T) * Math.PI * 14) + Math.sin((x / T) * Math.PI * 36) * 0.6) * 4.6)}Z`, HILL = `M0 80L${EDGE}L${T} 80Z`;
const BLADES = [0, 1, 2].map((row) => { let d = ""; for (let i = 0; i < 47; i++) { const x = ((i + roll(i, row + 11)) / 47) * T, h = [34, 27, 19][row]! * (0.6 + roll(i, row + 21) * 0.6), w = 2.6 + roll(i, row + 31) * 2.6, by = (roll(i, row + 41) - 0.35) * 9, y = wave(x) + 3; d += `M${(x - w / 2).toFixed(1)} ${y.toFixed(1)}Q${(x + by * 0.35 - w * 0.3).toFixed(1)} ${(y - h * 0.55).toFixed(1)} ${(x + by).toFixed(1)} ${(y - h).toFixed(1)}Q${(x + by * 0.35 + w * 0.3).toFixed(1)} ${(y - h * 0.55).toFixed(1)} ${(x + w / 2).toFixed(1)} ${y.toFixed(1)}`; } return d; });
export function Turf() {
  return <svg className="o-turf" viewBox="0 0 1920 80" preserveAspectRatio="xMinYMax slice" aria-hidden="true" focusable="false">
    <defs><g id="o-turf"><path d={HILL} fill="#3a2450" /><path d={TORN} fill="#fff6e6" /><path d={`M${EDGE}`} fill="none" stroke="#120f12" strokeWidth={2.6} />{BLADES.map((d, i) => <path key={i} className={`o-blades b${i}`} d={d} fill={["#743262", "#5b2c59", "#482754"][i]} />)}</g></defs>
    {[0, 1, 2, 3].map((i) => <use key={i} href="#o-turf" x={i * T} />)}
  </svg>;
}
/* Beside a wide evening the page is a wall, torn down its left side: ink, the white of the paper, then the hill. The hill itself begins at 21. */
const H = 1640, STEP = 10, at = Array.from({ length: H / STEP + 1 }, (_, i) => { const y = i * STEP, ink = 13 + Math.sin(y * 0.0123 + 0.8) * 5 + Math.sin(y * 0.047 + 2) * 2.4; return { y, ink, paper: ink + 5 + Math.abs(Math.sin(y * 0.041) + Math.sin(y * 0.113) * 0.6) * 5 }; });
const strip = (l: (p: (typeof at)[number]) => number, r: (p: (typeof at)[number]) => number) => `M${at.map((p) => `${l(p).toFixed(1)} ${p.y}`).join("L")}L${[...at].reverse().map((p) => `${r(p).toFixed(1)} ${p.y}`).join("L")}Z`;
const WHITE = strip((p) => p.ink, (p) => p.paper), REST = strip((p) => p.paper, (p) => Math.max(p.paper, 22)), INK = `M${at.map((p) => `${p.ink.toFixed(1)} ${p.y}`).join("L")}`;
export function Wall() { return <svg className="o-wall" width="40" height={H} viewBox={`0 0 40 ${H}`} aria-hidden="true" focusable="false"><path d={REST} fill="#3a2450" /><path d={WHITE} fill="#fff6e6" /><path d={INK} fill="none" stroke="#120f12" strokeWidth={3} /></svg>; }
/* Where the page ends the ground begins: dark earth, a few stones, roots of the grass above. */
const SOIL = `M${line(0, T, 12, (x) => 22 + Math.sin((x / T) * Math.PI * 2 + 2.1) * 8 + Math.sin((x / T) * Math.PI * 8) * 2.6)}L${T} 90L0 90Z`, STONES = Array.from({ length: 7 }, (_, i) => ({ x: ((i + 0.2 + roll(i, 51) * 0.6) / 7) * T, y: 46 + roll(i, 52) * 32, r: 7 + roll(i, 53) * 11, c: ["#4a3566", "#53406f", "#3f2d5a"][i % 3] }));
export function Earth() {
  return <svg className="o-earth" viewBox="0 0 1920 90" preserveAspectRatio="xMinYMin slice" aria-hidden="true" focusable="false">
    <defs><g id="o-earth"><path d={SOIL} fill="#2c1a3f" />{STONES.map((s, i) => <path key={i} d={`M${(s.x - s.r).toFixed(1)} ${(s.y + s.r * 0.3).toFixed(1)}L${(s.x - s.r * 0.6).toFixed(1)} ${(s.y - s.r * 0.5).toFixed(1)}L${(s.x + s.r * 0.3).toFixed(1)} ${(s.y - s.r * 0.7).toFixed(1)}L${(s.x + s.r).toFixed(1)} ${s.y.toFixed(1)}L${(s.x + s.r * 0.6).toFixed(1)} ${(s.y + s.r * 0.6).toFixed(1)}L${(s.x - s.r * 0.5).toFixed(1)} ${(s.y + s.r * 0.65).toFixed(1)}Z`} fill={s.c} stroke="#120f12" strokeWidth={1.8} strokeLinejoin="round" />)}</g></defs>
    {[0, 1, 2, 3].map((i) => <use key={i} href="#o-earth" x={i * T} />)}
  </svg>;
}
