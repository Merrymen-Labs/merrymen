/**
 * THE SKY, cut out of paper: five bands with uneven edges, the big low sun, clouds, stars. It is ordinary page that the
 * server can send, so the evening is there before any code is, and money can be set in type between it and the country.
 */
import type { Ref } from "react";
import type { SkyNow } from "../engine/world";

const EDGE = (seed: number, y: number, amp: number) => {
  let d = `M0 ${y}`;
  for (let i = 1; i <= 14; i++) {
    const x = (i / 14) * 1600, py = y + (Math.sin(i * 1.3 + seed) * 0.6 + Math.sin(i * 2.9 + seed * 2) * 0.4) * amp, cx = x - 1600 / 28, cy = y + Math.sin(i * 1.3 - 0.7 + seed) * amp * 1.4;
    d += `Q${cx.toFixed(0)} ${cy.toFixed(1)} ${x.toFixed(0)} ${py.toFixed(1)}`;
  }
  return d + "V1000H0Z";
};
const BANDS: [number, number, number, string][] = [[1, 264, 12, "#6b4296"], [4, 385, 20, "#c4568a"], [2.2, 545, 16, "#f58268"], [5.1, 680, 12, "#ffc05e"]];
const CLOUDS: [string, number, number][] = [
  ["M22 78c-16 0-20-22-4-27-2-20 24-29 36-14 8-24 46-24 52 2 14-9 34 0 32 18 18 2 16 21 0 21z", 172, 84],
  ["M14 50c-14-1-13-19 3-19 1-17 27-20 34-6 10-10 30-4 30 10 14-1 16 15 2 15z", 106, 56],
  ["M20 62c-20 0-18-24 2-23 4-20 34-22 40-4 12-16 40-12 42 8 9-6 26-2 26 8s-6 11-12 11z", 146, 68],
];
const DICE = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return s - Math.floor(s); };
const STARS = Array.from({ length: 84 }, (_, i) => ({ l: (2 + DICE(i, 1) * 96).toFixed(1), t: (1 + DICE(i, 2) ** 1.5 * 57).toFixed(1), s: (1.4 + DICE(i, 3) * 2.8).toFixed(1), d: (DICE(i, 4) * 6).toFixed(1) }));

/** How much more sky there is above and below the window, in window heights: it slides when the picture climbs or goes underground. */
const SPARE = 0.4;
/** The sky follows the picture, and the sun stands where the country says it stands. `h` is the window's height. */
export function moveSky(el: HTMLElement, s: SkyNow, h: number) {
  const by = ((s.up * 34 - s.down * 40) * h) / 100, sun = el.querySelector<HTMLElement>(".fsky-sun"); el.style.transform = by ? `translate3d(0,${by.toFixed(1)}px,0)` : "";
  if (sun) sun.style.transform = `translate(-50%,-50%) translate3d(${s.sunX.toFixed(1)}px,${(s.sunY + SPARE * h - by).toFixed(1)}px,0)`;
}

export function Sky({ grey = false, box }: { grey?: boolean; box?: Ref<HTMLDivElement> }) {
  return (
    <div className="fsky" ref={box} data-grey={grey || undefined} aria-hidden="true">
      <svg className="fsky-bands" viewBox="0 0 1600 1000" preserveAspectRatio="none">{BANDS.map(([seed, y, amp, fill]) => <path key={seed} d={EDGE(seed, y, amp)} fill={fill} />)}</svg>
      <div className="fsky-stars">{STARS.map((s, i) => <i key={i} style={{ left: `${s.l}%`, top: `${s.t}%`, width: `${s.s}px`, height: `${s.s}px`, animationDelay: `-${s.d}s` }} />)}</div>
      <div className="fsky-sun" />
      {CLOUDS.map(([d, w, h], i) => <svg key={i} className={`fsky-cloud c${i}`} viewBox={`0 0 ${w} ${h}`}><path d={d} /></svg>)}
      {CLOUDS.slice(0, 2).map(([d, w, h], i) => <svg key={`b${i}`} className={`fsky-cloud d${i}`} viewBox={`0 0 ${w} ${h}`}><path d={d} /></svg>)}
    </div>
  );
}
