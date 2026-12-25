/**
 * WORDS ON A PICTURE THAT A SERVER PAINTS, as outlines: a server may have no font at all, and a picture without its words
 * would be called a success. The outlines are the ones the picture of a sale is written with (`worker/src/pnl-glyphs.ts`).
 */
import { PNL_GLYPHS, PNL_GLYPH_EM, SAY_GLYPHS, type PnlGlyph } from "../../../../worker/src/pnl-glyphs";

type Face = Readonly<Record<string, PnlGlyph>>;
/** One line the outlines leave out, and names like it. */
const BIG: Face = { ...PNL_GLYPHS, _: { a: 520, d: "M20 40L500 40L500 104L20 104Z" } }, SAY: Face = SAY_GLYPHS;
const n = (x: number, d = 2) => Number(x.toFixed(d));

/** How letters that are not there are written by hand with those that are. */
const LIKE: Readonly<Record<string, string>> = { ß: "ss", ẞ: "SS", æ: "ae", Æ: "AE", ø: "o", Ø: "O", œ: "oe", Œ: "OE", ł: "l", Ł: "L", đ: "d", Đ: "D", ð: "d", Ð: "D", þ: "th", Þ: "Th", ı: "i", "‘": "'", "’": "'", "“": '"', "”": '"', "‐": "-", "‑": "-", "−": "-", "⁄": "/" };
/**
 * A name as these letters can write it: an accent is left off, a little picture in it too. Null when a single letter of it
 * cannot be written: half a name is somebody else's name.
 */
export function spelled(name: string): string | null {
  const plain = [...name.normalize("NFKD")].map((c) => LIKE[c] ?? c).join("").replace(/[\p{M}\p{Cf}\p{Cc}]/gu, "").replace(/\s+/gu, " ");
  let out = ""; for (const c of plain) { if (BIG[c]) out += c; else if (/[\p{L}\p{N}]/u.test(c)) return null; }
  out = out.replace(/ +/g, " ").trim(); return /[A-Za-z0-9]/.test(out) ? out : null;
}

function wide(text: string, size: number, face: Face): number { let w = 0; for (const c of text) w += ((face[c]?.a ?? 0) * size) / PNL_GLYPH_EM; return w; }
/** One path for each letter: one long path for all of them is cut off somewhere without a word. */
function laid(text: string, x: number, y: number, size: number, face: Face, fill: string, more = ""): string {
  const k = size / PNL_GLYPH_EM, out: string[] = []; let at = x;
  for (const c of text) { const g = face[c]; if (!g) continue; if (g.d) out.push(`<path transform="translate(${n(at)} ${n(y)}) scale(${n(k, 5)})" d="${g.d}" fill="${fill}"${more}/>`); at += g.a * k; }
  return out.join("");
}

export const CREAM = "#fff1c2", PINK = "#c9527f", NIGHT = "#2a1840";
const edge = (width: number, size: number) => ` stroke="${NIGHT}" stroke-width="${n((width * PNL_GLYPH_EM) / size)}" stroke-linejoin="round"`;
/** Big cream letters that throw a pink shadow; a thin dark edge keeps them apart from whatever evening is behind them. */
export function big(lines: readonly string[], x: number, first: number, size: number, step: number): string {
  const all = (dx: number, dy: number, fill: string, more = "") => lines.map((l, i) => laid(l, x + dx, first + dy + i * step, size, BIG, fill, more)).join(""), off = Math.max(3, size * 0.045);
  return all(off, off, NIGHT, edge(size * 0.05, size)) + all(0, 0, NIGHT, edge(size * 0.05, size)) + all(off, off, PINK) + all(0, 0, CREAM);
}
/** What is said beside them: cream, with a dark line round it. */
export const small = (text: string, x: number, y: number, size: number): string => laid(text, x, y, size, SAY, NIGHT, edge(size * 0.26, size)) + laid(text, x, y, size, SAY, "#fff6e6");
export const smallWide = (text: string, size: number): number => wide(text, size, SAY);

/** As large as the room allows: in one line, or in two where that makes them larger. */
export function fitted(text: string, room: number, most: { one: number; two: number }): { lines: string[]; size: number } {
  const as = (lines: string[], top: number) => ({ lines, size: Math.min(top, Math.floor((top * room) / Math.max(...lines.map((l) => wide(l, top, BIG))))) }); let best = as([text], most.one); const words = text.split(" ");
  for (let i = 1; i < words.length; i++) { const two = as([words.slice(0, i).join(" "), words.slice(i).join(" ")], most.two); if (two.size > best.size) best = two; }
  return best;
}
