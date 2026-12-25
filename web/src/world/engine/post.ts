/**
 * WHAT IS FETCHED FOR THE COUNTRY. The page knows who will stand there long before anything can draw them, and the line lies
 * idle while the page is put together: so it asks early (`soon`), and whoever needs a file later takes what has come.
 * Everything is fetched and unpacked beside the page. No drawing library in here, because the page itself reads this file.
 */
import { wideOf } from "./api";
import { ART } from "./art";
import type { BodyName } from "./body";

const come = new Map<string, Promise<unknown>>();
async function load<T>(url: string, read: (r: Response) => Promise<T>): Promise<T> { const r = await fetch(url); if (!r.ok) throw new Error("a file did not arrive"); return read(r); }
/** What was asked for early is handed over once; if it never came, it is asked for again. */
function take<T>(url: string, read: (r: Response) => Promise<T>): Promise<T> { const had = come.get(url) as Promise<T> | undefined; come.delete(url); return had ? had.catch(() => load(url, read)) : load(url, read); }
const early = (url: string, read: (r: Response) => Promise<unknown>) => { if (come.has(url)) return; const p = load(url, read); p.catch(() => {}); come.set(url, p); };

const raw = (r: Response) => r.arrayBuffer(), open = async (r: Response) => createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
export const bytes = (url: string): Promise<ArrayBuffer> => take(url, raw);
/** A picture whose points lie ready. The graphics card takes it as it is; handed a picture as it came over the line, it lets the whole page wait until it is unpacked. */
export async function points(url: string): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") try { return await take(url, open); } catch { /* a browser that cannot do this gets it the slow way */ }
  return new Promise((ok, no) => { const im = new Image(); im.decoding = "async"; im.onload = () => ok(im); im.onerror = () => no(new Error("a picture did not arrive")); im.src = url; });
}

/** The three files of a body in this window. A narrow one mixes his colours at half the side, so it is sent paint of that size. */
export const filesOf = (name: BodyName, lite: boolean) => { const a = ART[name]; return { shape: lite ? a.lite : a.shape, paint: wideOf() ? a.paint : a.small, parts: a.parts }; };
/** Whoever this is will stand in the picture in a moment. */
export function soon(name: BodyName, lite = !wideOf()) { const f = filesOf(name, lite); early(f.shape, raw); if (typeof createImageBitmap === "function") for (const p of [f.paint, f.parts]) early(p, open); soonMoves(); }
/** Everybody moves by the same file. */
export const soonMoves = () => early(ART.moves, raw);
