/**
 * THE PICTURE BESIDE A PASTED LINK: an agent in our evening with its name. It stands in other people's timelines for a week
 * and longer, so it says only what stays true: who this is, and what an agent does. No amount, no result, no state.
 */
import sharp from "sharp";
import type { Look } from "../look";
import { evening } from "./evening";
import { big, fitted, small, spelled } from "./letters";
import { svg } from "./pen";
import { figure, poseOf, type Pose, type Turns } from "./portrait";

export const SHARE_W = 1200, SHARE_H = 630;
export const SHARE_LINE = "trades by itself, and says why";
const X = 60, ROOM = 560;
/** The mark, as on the app's own icon (`public/logo.svg`): 940 wide and 629 high. */
const BARS = [[280, 1, 324, 47], [403, 72, 258, 49], [138, 137, 51, 54], [473, 137, 227, 54], [742, 137, 50, 54], [64, 212, 199, 48], [516, 212, 204, 48], [766, 212, 109, 48], [0, 288, 126, 48], [161, 288, 582, 48], [812, 288, 128, 48], [64, 366, 199, 47], [518, 366, 202, 47], [766, 366, 109, 47], [138, 436, 51, 48], [473, 436, 227, 48], [742, 436, 51, 48], [403, 510, 259, 48], [280, 582, 324, 47]] as const;
const mark = (x: number, y: number, w: number) => `<g transform="translate(${x} ${y}) scale(${(w / 940).toFixed(5)})" fill="#fff6e6">${BARS.map(([a, b, c, d]) => `<rect x="${a}" y="${b}" width="${c}" height="${d}" rx="24"/>`).join("")}</g>`;

/** Every word on it, as a drawing. A name these letters cannot write is left to the title under the picture, and the line is written large instead. */
export function wordsOn(name: string): string {
  const own = spelled(name), brand = mark(X, 46, 62) + small("merrymen", X + 78, 79, 34); if (!own) return brand + big(["Trades by itself,", "and says why."], X, 292, 84, 96);
  const { lines, size } = fitted(own, ROOM, { one: 190, two: 132 }), step = size * 0.94, last = 338 + (lines.length - 1) * step * 0.42;
  return brand + big(lines, X, last - (lines.length - 1) * step, size, step) + small(SHARE_LINE, X + 2, last + Math.max(62, size * 0.27 + 44), 36);
}

export async function sharePicture(look: Look, name: string, turns: Turns, pose: Pose = poseOf(look)): Promise<Buffer> {
  const [ground, f] = await Promise.all([evening(SHARE_W, SHARE_H), figure(look, { w: SHARE_W, h: SHARE_H, unit: 1130, x: 890, top: 30 }, turns, pose)]); if (!f) throw new Error("nobody is in the picture");
  const over = (inner: string) => ({ input: Buffer.from(svg(SHARE_W, SHARE_H, inner)), left: 0, top: 0 });
  return sharp(ground.d, { raw: { width: ground.w, height: ground.h, channels: 3 } }).composite([over(f.behind), { input: Buffer.from(f.d.buffer, f.d.byteOffset, f.d.byteLength), raw: { width: f.w, height: f.h, channels: 4 }, left: f.x, top: f.y }, over(f.before), over(wordsOn(name))]).jpeg({ quality: 90, chromaSubsampling: "4:4:4", mozjpeg: false }).toBuffer();
}
