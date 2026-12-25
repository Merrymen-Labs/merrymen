/**
 * THE GROUND THE DESK'S CHARTS ARE DRAWN ON: the app's evening, and a sheet of paper lying in it.
 *
 * Shapes and letter outlines only, no picture and no font: the worker's container has neither (see pnl-card.ts).
 */
import { PNL_GLYPH_EM, PNL_GLYPHS, SAY_GLYPHS, type PnlGlyph } from "../pnl-glyphs";

export const W = 1200;
export const H = 675;

/** On the evening: cream and lilac. On the paper: ink and plum. Green is more and rose is less, darker on paper. */
export const C = {
  cream: "#fff1c2",
  lilac: "#cfbde8",
  soft: "#e6dcf3",
  more: "#8edb5c",
  less: "#ff8a94",
  ink: "#120f12",
  plum: "#5b4680",
  rule: "#ecd6ac",
  up: "#47912f",
  down: "#cf3d57",
  gold: "#ffc93c",
  ema20: "#e08a00",
  ema50: "#6b4296",
  paper: "#fff3dc",
} as const;

const EDGE = "#1c1240";
/** Where the sheet lies. Everything measured is drawn inside it. */
export const SHEET = { left: 22, top: 108, right: W - 22, bottom: H - 40 } as const;

export const r2 = (v: number) => Math.round(v * 100) / 100;
type Anchor = "start" | "middle" | "end";
type Face = Readonly<Record<string, PnlGlyph>>;

export function textWidth(text: string, size: number, face: Face = SAY_GLYPHS): number {
  let w = 0;
  for (const ch of text) {
    const g = face[ch];
    if (g) w += (g.a * size) / PNL_GLYPH_EM;
  }
  return w;
}

/** A string as glyph paths. One <path> per glyph: librsvg drops very long `d` attributes. Characters with no outline are skipped, not boxed. */
export function textSvg(text: string, x: number, baseline: number, size: number, fill: string, anchor: Anchor = "start", face: Face = SAY_GLYPHS, more = ""): string {
  const width = textWidth(text, size, face);
  let cursor = anchor === "end" ? x - width : anchor === "middle" ? x - width / 2 : x;
  const scale = size / PNL_GLYPH_EM;
  const out: string[] = [];
  for (const ch of text) {
    const g = face[ch];
    if (!g) continue;
    if (g.d) out.push(`<path transform="translate(${r2(cursor)} ${r2(baseline)}) scale(${Number(scale.toFixed(5))})" d="${g.d}" fill="${fill}"${more}/>`);
    cursor += g.a * scale;
  }
  return out.join("");
}

/** Words in the sky, with a dark edge all round so that they can be read on any of its colours. They shrink to `max` and never grow. */
export function skySvg(text: string, x: number, baseline: number, size: number, fill: string, max: number, anchor: Anchor = "start", face: Face = PNL_GLYPHS, edge = 8): string {
  const width = textWidth(text, size, face);
  const s = width > max ? Math.max(12, Math.floor((size * max) / width)) : size;
  const line = ` stroke="${EDGE}" stroke-width="${r2((edge * PNL_GLYPH_EM) / s)}" stroke-linejoin="round"`;
  return textSvg(text, x, baseline, s, EDGE, anchor, face, line) + textSvg(text, x, baseline, s, fill, anchor, face);
}

/** A small label cut out of paper by hand. */
export function tagSvg(x: number, y: number, w: number, h: number, fill: string): string {
  return `<path d="M${r2(x + 3)} ${r2(y)}L${r2(x + w)} ${r2(y + 1)}L${r2(x + w - 3)} ${r2(y + h)}L${r2(x)} ${r2(y + h - 1)}Z" fill="${fill}"/>`;
}

/** The nineteen bars of the mark, 40 points wide. */
const BARS: readonly (readonly [number, number, number])[] = [
  [11.9, 0, 13.8], [17.1, 3.1, 11], [5.9, 5.8, 2.2], [20.1, 5.8, 9.7], [31.6, 5.8, 2.1], [2.7, 9, 8.5], [22, 9, 8.7], [32.6, 9, 4.6], [0, 12.3, 5.4], [6.9, 12.3, 24.8],
  [34.6, 12.3, 5.4], [2.7, 15.6, 8.5], [22, 15.6, 8.6], [32.6, 15.6, 4.6], [5.9, 18.6, 2.2], [20.1, 18.6, 9.7], [31.6, 18.6, 2.2], [17.1, 21.7, 11], [11.9, 24.8, 13.8],
];

/** Always the same grass, stars and torn edge: a chart may not look different because it was drawn twice. */
function dice(seed: number): () => number {
  let a = seed;
  return () => (a = (a * 16807) % 2147483647) / 2147483647;
}

/** The upper edge of a band of the sky, rising and falling. */
function swell(y: number, high: number, long: number, from: number, fill: string): string {
  let d = `M0 ${H}`;
  for (let x = 0; x <= W; x += 40) d += `L${x} ${r2(y + Math.sin(x / long + from) * high + Math.sin(x / (long * 0.37) + from * 2) * high * 0.4)}`;
  return `<path d="${d}L${W} ${H}Z" fill="${fill}"/>`;
}

function fir(x: number, foot: number, tall: number): string {
  const w = tall * 0.2;
  return `<path d="M${x} ${r2(foot - tall)}L${r2(x + w * 0.62)} ${r2(foot - tall * 0.55)}L${r2(x + w * 0.36)} ${r2(foot - tall * 0.55)}L${r2(x + w)} ${foot}L${r2(x - w)} ${foot}L${r2(x - w * 0.36)} ${r2(foot - tall * 0.55)}L${r2(x - w * 0.62)} ${r2(foot - tall * 0.55)}Z" fill="#4a2a63"/>`;
}

/** The sheet's outline: nearly straight above and at the sides, torn along its foot. */
function torn(): string {
  const r = dice(23);
  const { left, top, right, bottom } = SHEET;
  let d = `M${left} ${top + 5}L${r2(left + (right - left) * 0.36)} ${top}L${r2(left + (right - left) * 0.72)} ${top + 5}L${right} ${top + 1}L${right - 3} ${r2((top + bottom) / 2)}L${right} ${bottom - 12}`;
  for (let x = right - 34; x > left + 20; x -= 30 + r() * 34) d += `L${r2(x)} ${r2(bottom - r() * 13)}`;
  return `${d}L${left} ${bottom - 8}L${left + 3} ${r2((top + bottom) / 2)}Z`;
}

/** The whole picture: the sky with a sun going down behind the sheet, the hill in front, the mark and the stamp on it. */
export function eveningSvg(inner: string, stamp: string): string {
  const r = dice(7);
  const stars = Array.from({ length: 34 }, () => `<circle cx="${r2(r() * W)}" cy="${r2(r() * 78)}" r="${r2(0.8 + r() * 1.1)}"/>`).join("");
  const sun = [[150, 0.16], [118, 0.3], [90, 1]].map(([radius, o]) => `<circle cx="640" cy="122" r="${radius}" fill="#ffc05e" fill-opacity="${o}"/>`).join("");
  const sheet = torn();
  let grass = `M0 ${H}`;
  for (let x = 0; x < W; ) {
    const w = 5 + r() * 6;
    const y = H - 36 + Math.sin(x / 190) * 3;
    grass += `L${r2(x)} ${r2(y)}L${r2(x + w / 2 + r() * 6 - 2)} ${r2(y - 6 - r() * 13)}L${r2(x + w)} ${r2(y)}`;
    x += w + (r() < 0.4 ? r() * 30 : r() * 4);
  }
  const mark = `<g transform="translate(26 ${H - 31})" fill="${C.cream}">${BARS.map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="2" rx="1"/>`).join("")}</g>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="#33347f"/><g fill="#fff6e6">${stars}</g>` +
    swell(66, 5, 210, 0.4, "#6b4296") + swell(96, 4, 170, 2.1, "#c4568a") + sun +
    fir(474, 116, 44) + fir(500, 116, 30) + fir(786, 116, 50) + fir(816, 116, 32) + swell(330, 6, 230, 1, "#f58268") +
    `<path d="${sheet}" fill="#24152f" transform="translate(3 7)"/><path d="${sheet}" fill="${C.paper}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>` +
    inner +
    `<path d="${grass}L${W} ${H - 36}L${W} ${H}Z" fill="#3a2450"/>${mark}${textSvg(stamp, W - 28, H - 11, 17, C.lilac, "end")}</svg>`
  );
}
