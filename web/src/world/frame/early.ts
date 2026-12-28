/**
 * ASKED FOR BEFORE ANYBODY NEEDS IT. What the country takes longest to get is not drawn but fetched: its script, and the
 * body, the paint and the movements of whoever stands there. One after the other they are a second and a half on a phone.
 * So all of them are asked for in the very first moment this page has script of its own, while React still puts it together.
 */
import { soon, soonMoves } from "../engine/post";
import { ask } from "@/lib/shell";
import { ahead, REAL } from "../logic/ahead";
import { draftLook, keptHere, lookSoon } from "../logic/looks";
import { hereOf } from "../logic/place";
import { lookOf, type Look } from "../look";

/** Written down when the country was lost, so that the painted one stands there for a while. */
export const LOST = "merrymen.world.lost";
/** Whose agent stood here last, so that somebody who comes back sees their own at once and never a stranger who turns into him. */
const LAST = "merrymen.last.agent";
export const lastHere = () => { try { return localStorage.getItem(LAST); } catch { return null; } };
export const stoodHere = (slug: string | null) => { try { if (slug) localStorage.setItem(LAST, slug); else localStorage.removeItem(LAST); } catch { /* then he is found anew each time */ } };

/** Before anything else, whether it is worth trying: no country on a phone that saves data, or where it was lost a moment ago. Whether there is a graphics card shows when it is asked to draw. */
export function canDraw(): boolean {
  try { const at = Number(sessionStorage.getItem(LOST)); if (at && Date.now() - at < 10 * 60_000) return false; } catch { /* no memory, no matter */ }
  const net = (navigator as { connection?: { saveData?: boolean } }).connection; if (net?.saveData) return false;
  return typeof WebGL2RenderingContext !== "undefined";
}

type Engine = typeof import("../engine/world");
let engine: Promise<Engine> | null = null;
/** The script that draws the country, fetched once. */
export const theEngine = (): Promise<Engine> => (engine ??= import("../engine/world").catch((e: unknown) => { engine = null; throw e; }));

/** Who will stand there, as far as this browser knows. Nobody is guessed: whoever is signed in and new here is known a moment later. */
export function whoStands(stranger: boolean): Look | null { const last = lastHere(); return last ? keptHere(last) ?? lookOf(last) : stranger ? draftLook() ?? lookOf("") : null; }

/** One of our own, for when no real agent can be read. */
export const OUR_LOOK = lookOf("merrymen");
/** On a stranger's first page stands whoever traded real money last: that list first, then how they look, then their body. Where nobody did it is one of ours. */
async function whoTraded(): Promise<Look> {
  const list = ((await (await ahead(REAL)).clone().json()) as { theses?: Record<string, unknown>[] }).theses, last = Array.isArray(list) ? list.find((t) => t?.outcome === "landed" && (t.action === "buy" || t.action === "sell") && typeof t.slug === "string" && t.slug) : null;
  return last ? lookSoon(last.slug as string) : OUR_LOOK;
}
let asked = false;
export function early(stranger: boolean) {
  if (asked || typeof window === "undefined" || !canDraw()) return; asked = true; theEngine().catch(() => { /* asked for again when it is needed */ }); soonMoves();
  const here = hereOf(window.location.pathname, window.location.hash, window.location.search);
  if (stranger && here.place === "home" && !here.page) { whoTraded().catch(() => OUR_LOOK).then((who) => soon(who.body)); return; }
  const who = whoStands(stranger); if (who) soon(who.body);
}

/** He stands there: the first pictures are painted, and the line is free for what comes next. */
let told: () => void = () => {}; export const standing = new Promise<void>((ok) => { told = ok; }), nowStands = () => told();
// Once for a page: our phone app takes its start picture away.
void standing.then(() => ask({ ask: "ready" }));
