/**
 * Draws every icon of the web app and of the desktop app from one drawing: the mark, its nineteen bars lying across the evening sun like thin
 * clouds, a dark hill under it.
 *
 * Run: node scripts/pwa-icons.mjs
 *
 * What it writes is committed; run it again only when the drawing changes. Three shapes are needed and they are not
 * interchangeable:
 *   any       : its own rounded corners.
 *   maskable  : full to the edges, because Android cuts it to a circle, a squircle or a drop. The sun and the mark stay
 *               inside the middle 80%, which nobody cuts.
 *   apple     : full to the edges too. iOS ignores the manifest and rounds the corners itself.
 * In a browser's tab there is room for sixteen dots across: there the sun is larger and the stars are gone.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "web", "public");
/** The mark: x, y, width, height of each bar on a field of 940 by 630. The ends are round. The same bars as in the app (web/src/world/kit). */
const BARS = [[280, 1, 324, 47], [403, 72, 258, 49], [138, 137, 51, 54], [473, 137, 227, 54], [742, 137, 50, 54], [64, 212, 199, 48], [516, 212, 204, 48], [766, 212, 109, 48], [0, 288, 126, 48], [161, 288, 582, 48], [812, 288, 128, 48], [64, 366, 199, 47], [518, 366, 202, 47], [766, 366, 109, 47], [138, 436, 51, 48], [473, 436, 227, 48], [742, 436, 51, 48], [403, 510, 259, 48], [280, 582, 324, 47]];

/** `tab`: for the sizes of a browser's tab. `round`: the drawing brings its own corners. */
function drawing({ tab = false, round = true } = {}) {
  const sun = tab ? 226 : 192, wide = tab ? 392 : 330, k = wide / 940, y = tab ? 252 : 246;
  const bars = BARS.map(([bx, by, w, h]) => `<rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="${h / 2}"/>`).join("");
  const stars = tab ? "" : `<g fill="#fff6e6"><circle cx="58" cy="66" r="4.5"/><circle cx="124" cy="36" r="3"/><circle cx="392" cy="34" r="3"/><circle cx="456" cy="78" r="4.5"/><circle cx="34" cy="152" r="3"/><circle cx="478" cy="164" r="3"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${round ? `<defs><clipPath id="r"><rect width="512" height="512" rx="112"/></clipPath></defs><g clip-path="url(#r)">` : "<g>"}`
    + `<path d="M0 0H512V512H0Z" fill="#33347f"/>${stars}`
    + `<path d="M0 214Q62 190 128 212T256 208T390 216T512 200V512H0Z" fill="#6b4296"/><path d="M0 336Q80 306 170 330T342 326T512 322V512H0Z" fill="#c4568a"/><path d="M0 418Q70 398 150 412T316 408T512 404V512H0Z" fill="#f58268"/>`
    + `<circle cx="256" cy="${y}" r="${sun + (tab ? 0 : 22)}" fill="#ffc05e" opacity=".38"/><circle cx="256" cy="${y}" r="${sun}" fill="#ffc05e"/><circle cx="256" cy="${y}" r="${sun - 18}" fill="#ffd27a"/>`
    + `<path d="M0 ${tab ? 470 : 452}Q92 ${tab ? 430 : 412} 214 ${tab ? 454 : 436}T404 ${tab ? 446 : 428}T512 ${tab ? 466 : 448}V512H0Z" fill="#2c1a3f"/>`
    + `<g fill="#3a2450" transform="translate(${256 - wide / 2} ${+(y - 315 * k).toFixed(2)}) scale(${+k.toFixed(5)})">${bars}</g></g></svg>\n`;
}
const png = (svg, size) => sharp(Buffer.from(svg), { density: Math.max(72, Math.ceil((size / 512) * 72 * 2)) }).resize(size, size).png({ compressionLevel: 9, palette: false }).toBuffer();
/** An .ico is a short list of pictures; each may be a PNG as it is. */
function ico(pictures) {
  const head = Buffer.alloc(6 + 16 * pictures.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(pictures.length, 4); let at = head.length;
  pictures.forEach(({ size, data }, i) => { const o = 6 + 16 * i; head[o] = size; head[o + 1] = size; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(data.length, o + 8); head.writeUInt32LE(at, o + 12); at += data.length; });
  return Buffer.concat([head, ...pictures.map((p) => p.data)]);
}
const put = (name, data) => { writeFileSync(path.join(OUT, name), data); console.log(`[icons] ${name} (${data.length} bytes)`); };

const own = drawing(), full = drawing({ round: false }), small = drawing({ tab: true });
put("favicon.svg", small);
put("logo.svg", own);
put("mcp-icon.svg", own);
for (const [name, svg, size] of [["icon-192.png", own, 192], ["icon-512.png", own, 512], ["mcp-icon-512.png", own, 512], ["merrymenlogo.png", own, 1024], ["icon-maskable-192.png", full, 192], ["icon-maskable-512.png", full, 512], ["apple-touch-icon.png", full, 180]]) put(name, await png(svg, size));
// The desktop app (window, Dock, installer). A Mac's own icons stand on a tile with air around it: 824 of 1024.
writeFileSync(path.join(ROOT, "desktop", "build", "icon.png"), await sharp({ create: { width: 1024, height: 1024, channels: 4, background: "#0000" } }).composite([{ input: await png(own, 824), left: 100, top: 100 }]).png({ compressionLevel: 9 }).toBuffer());
put("favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(small, size) })))));
