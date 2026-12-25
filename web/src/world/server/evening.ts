/** THE EVENING BEHIND SOMEBODY'S PICTURE: the sky of the page (`frame/Sky.tsx`) with its low sun, and before it the empty land of Home. Painted once and kept. */
import sharp from "sharp";
import { artFile } from "./art-files";
import { svg } from "./pen";

const EDGE = (seed: number, y: number, amp: number) => { let d = `M0 ${y}`; for (let i = 1; i <= 9; i++) { const x = (i / 9) * 1200, py = y + (Math.sin(i * 1.3 + seed) * 0.6 + Math.sin(i * 2.9 + seed * 2) * 0.4) * amp; d += `Q${(x - 1200 / 18).toFixed(0)} ${(y + Math.sin(i * 1.3 - 0.7 + seed) * amp * 1.4).toFixed(1)} ${x.toFixed(0)} ${py.toFixed(1)}`; } return `${d}V630H0Z`; };
const BANDS: readonly (readonly [number, number, number, string])[] = [[1, 172, 9, "#6b4296"], [4, 262, 15, "#c4568a"], [2.2, 372, 12, "#f58268"]];
const PUFF = "M22 78c-16 0-20-22-4-27-2-20 24-29 36-14 8-24 46-24 52 2 14-9 34 0 32 18 18 2 16 21 0 21z", WISP = "M14 50c-14-1-13-19 3-19 1-17 27-20 34-6 10-10 30-4 30 10 14-1 16 15 2 15z";
const DICE = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return s - Math.floor(s); };
/** Where the sun stands: behind whoever is in the picture. */
const SUN = { x: 912, y: 292, r: 214 };
function sky(w: number, h: number): string {
  const { x, y, r } = SUN, stars = Array.from({ length: 58 }, (_, i) => `<circle cx="${(DICE(i, 1) * w).toFixed(1)}" cy="${(6 + DICE(i, 2) ** 1.4 * 300).toFixed(1)}" r="${(0.9 + DICE(i, 3) * 1.5).toFixed(2)}" opacity="${(0.35 + DICE(i, 4) * 0.6).toFixed(2)}"/>`).join("");
  return svg(w, h, `<defs><radialGradient id="s" cx="50%" cy="45%" r="55%"><stop offset=".3" stop-color="#ffd596"/><stop offset=".7" stop-color="#ffb468"/><stop offset="1" stop-color="#ffa45f"/></radialGradient><radialGradient id="g"><stop offset=".5" stop-color="#ff9f5e" stop-opacity=".5"/><stop offset="1" stop-color="#ff9f5e" stop-opacity="0"/></radialGradient></defs>
<path d="M0 0H${w}V${h}H0Z" fill="#33347f"/>${BANDS.map(([s, at, amp, c]) => `<path d="${EDGE(s, at, amp)}" fill="${c}"/>`).join("")}<g fill="#fff6e6">${stars}</g>
<g><path transform="translate(1040 58)" d="${PUFF}" fill="#8d6bb4" opacity=".8"/><path transform="translate(560 34) scale(.9)" d="${WISP}" fill="#5a4a9c"/></g>
<circle cx="${x}" cy="${y}" r="${r * 1.72}" fill="url(#g)"/><circle cx="${x}" cy="${y}" r="${r + 54}" fill="#ffb26b" opacity=".13"/><circle cx="${x}" cy="${y}" r="${r + 24}" fill="#ffb26b" opacity=".22"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#s)"/>`);
}
/** Which piece of the empty picture is used, in points of its file: the meadow, the hills and the tent, with no tree behind the words. */
const LAND = { left: 610, top: 414, width: 890, height: 467 };
export type Ground = { w: number; h: number; d: Buffer };
let kept: Promise<Ground> | null = null;
export function evening(w: number, h: number): Promise<Ground> {
  return (kept ??= (async () => {
    const land = await sharp(Buffer.from(await artFile("still-home.avif"))).extract(LAND).resize(w, h, { fit: "fill", kernel: "cubic" }).png({ compressionLevel: 1 }).toBuffer();
    const { data } = await sharp(Buffer.from(sky(w, h))).composite([{ input: land }]).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { w, h, d: data };
  })().catch((e) => { kept = null; throw e; }));
}
