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
const STARS = Array.from({ length: 84 }, (_, i) => ({ l: (2 + DICE(i, 1) * 96).toFixed(1), t: (1 + DICE(i, 2) ** 1.5 * 57).toFixed(1), s: Math.round((1.4 + DICE(i, 3) * 2.8) * 2) / 2, at: ((DICE(i, 4) * 6) / 5) % 1 }));
/**
 * EVERY STAR BREATHES AT ITS OWN MOMENT, and nobody has to move eighty-four things for that, for every picture, on the
 * thread that also has to answer a finger. They are painted on three sheets, and it is the sheets that breathe, one a
 * third of a breath behind the other. A star lies on the two whose breath, mixed as much as it needs, is its own; the
 * rest of its light stands still. `0` is what stands still, 1 to 3 the sheets. Each is a few lines of round dots.
 */
export function sheetOf(k: 0 | 1 | 2 | 3): { d: string; wide: string; light: string }[] {
  const by = new Map<string, string>(), third = (Math.PI * 2) / 3;
  for (const s of STARS) {
    const first = Math.floor(s.at * 3) % 3, on = s.at * Math.PI * 2 - first * third, a = Math.sin(third - on) / Math.sin(third), b = Math.sin(on) / Math.sin(third);
    const light = k === 0 ? 0.625 - 0.375 * (a + b) : 0.75 * (k - 1 === first ? a : k - 1 === (first + 1) % 3 ? b : 0); if (light < 0.05) continue;
    const key = `${s.s} ${(Math.max(1, Math.round(light * 6)) / 6).toFixed(2)}`; by.set(key, `${by.get(key) ?? ""}M${s.l} ${s.t}h.01`);
  }
  return [...by].map(([key, d]) => ({ d, wide: key.split(" ")[0]!, light: key.split(" ")[1]! }));
}
/** The sheets reach as far down as there are stars, and no further: a phone keeps a picture of each. */
const LOWEST_STAR = 59, SHEETS = ([0, 1, 2, 3] as const).map((k) => sheetOf(k));

/** How much more sky there is above and below the window, in window heights: it slides when the picture climbs or goes underground. */
const SPARE = 0.4;
/** The sky follows the picture, and the sun stands where the country says it stands. `h` is the window's height. Called for every picture: what has not moved is not touched, and nothing here may ask the page for a measure, because it would have to lay itself out for the answer. */
export function moveSky(el: HTMLElement, s: SkyNow, h: number) {
  const by = ((s.up * 34 - s.down * 40) * h) / 100, was = put.get(el), at = was ?? { sky: "", sun: "", disc: el.querySelector<HTMLElement>(".fsky-sun") }; if (!was) put.set(el, at);
  const sky = `translate3d(0,${by.toFixed(1)}px,0)`, sun = `translate(-50%,-50%) translate3d(${s.sunX.toFixed(1)}px,${(s.sunY + SPARE * h - by).toFixed(1)}px,0)`;
  if (sky !== at.sky) { at.sky = sky; el.style.transform = sky; } if (at.disc && sun !== at.sun) { at.sun = sun; at.disc.style.transform = sun; }
}
const put = new WeakMap<HTMLElement, { sky: string; sun: string; disc: HTMLElement | null }>();

export function Sky({ grey = false, box }: { grey?: boolean; box?: Ref<HTMLDivElement> }) {
  return (
    <div className="fsky" ref={box} data-grey={grey || undefined} aria-hidden="true">
      <svg className="fsky-bands" viewBox="0 0 1600 1000" preserveAspectRatio="none">{BANDS.map(([seed, y, amp, fill]) => <path key={seed} d={EDGE(seed, y, amp)} fill={fill} />)}</svg>
      {SHEETS.map((dots, k) => <svg key={`s${k}`} className={`fsky-stars s${k}`} viewBox={`0 0 100 ${LOWEST_STAR}`} preserveAspectRatio="none">{dots.map((q, i) => <path key={i} d={q.d} strokeWidth={q.wide} opacity={q.light} vectorEffect="non-scaling-stroke" />)}</svg>)}
      <div className="fsky-sun" />
      {CLOUDS.map(([d, w, h], i) => <svg key={i} className={`fsky-cloud c${i}`} viewBox={`0 0 ${w} ${h}`}><path d={d} /></svg>)}
      {CLOUDS.slice(0, 2).map(([d, w, h], i) => <svg key={`b${i}`} className={`fsky-cloud d${i}`} viewBox={`0 0 ${w} ${h}`}><path d={d} /></svg>)}
    </div>
  );
}
