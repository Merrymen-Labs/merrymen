/**
 * THE ART, FOR A SERVER THAT PAINTS. A browser fetches it by address; here it is read from the disk, once, and kept.
 *
 * Where it lies depends on who started the server and from where, so it is looked for beside this very program first, then
 * where the build stood, then where the server was started. `next.config.mjs` names these files for whoever packs a build.
 */
import { stat, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp, { type Sharp } from "sharp";
import type { Pix } from "../engine/easel-ink";

const FOLDER = "src/world/art", ONE = "moves.bin";
/** Every folder from here up to the root, each with where the art would be in it. */
function above(from: string): string[] { const all: string[] = []; for (let at = from; ; at = path.dirname(at)) { all.push(path.join(at, FOLDER), path.join(at, "web", FOLDER)); if (at === path.dirname(at)) return all; } }
function places(): string[] {
  const here = typeof __dirname === "string" ? above(__dirname) : []; let built: string[] = [];
  try { built = [path.join(path.dirname(fileURLToPath(import.meta.url)), "../art")]; } catch { /* packed in a way that has no address of its own */ }
  return [...here, ...built, path.join(process.cwd(), "src/world/art"), path.join(process.cwd(), "web/src/world/art")];
}
let folder: Promise<string> | null = null;
async function find(): Promise<string> { for (const at of places()) if (await stat(path.join(at, ONE)).then((s) => s.isFile(), () => false)) return at; throw new Error("the art is not where this server runs"); }

export async function artFile(name: string): Promise<ArrayBuffer> {
  const at = await (folder ??= find().catch((e) => { folder = null; throw e; })), b = await readFile(path.join(at, name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}
/** A picture as plain numbers, `side` points wide and high. */
export async function artPoints(name: string, side: number): Promise<Pix> { return pointsOf(sharp(Buffer.from(await artFile(name))).resize(side, side, { fit: "fill", kernel: "linear" })); }
export async function pointsOf(im: Sharp): Promise<Pix> { const { data, info } = await im.ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { w: info.width, h: info.height, d: data }; }
