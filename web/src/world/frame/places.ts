/**
 * THE FIVE PLACES AS SCRIPT. Home is part of the page: nearly everybody comes in there, and while its few lines were a
 * piece of their own nothing on the page answered until they had come too. Each of the others is one; those we are not in
 * are fetched as soon as he stands there, and from then on a tap opens them in the same picture.
 */
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import Home from "../places/home";
import { standing } from "./early";

const LOAD = { market: () => import("../places/market"), agents: () => import("../places/agents"), money: () => import("../places/money"), settings: () => import("../places/settings"), first: () => import("../places/first") };
type Fetched = keyof typeof LOAD;
export type PlaceKey = "home" | Fetched;
const FETCHES: Record<Fetched, ComponentType> = { market: dynamic(LOAD.market), agents: dynamic(LOAD.agents), money: dynamic(LOAD.money), settings: dynamic(LOAD.settings), first: dynamic(LOAD.first) };
/** What has come. `dynamic` shows nothing at all for a moment the first time, however long ago its script arrived: so what lies here is drawn directly. */
const HERE: Partial<Record<Fetched, ComponentType>> = {};

export const fetchPlace = (k: Fetched): Promise<void> => LOAD[k]().then((m) => { HERE[k] = m.default; });
/** The place to draw. Ask once for as long as it stands: whoever stood in it while it was fetched must not be built a second time. */
export const placeOf = (k: PlaceKey): ComponentType => (k === "home" ? Home : HERE[k] ?? FETCHES[k]);

/** At the latest after so long, in milliseconds, whether or not anybody stands there; and so long after he does, because he comes running first. */
const LATEST = 4000, SOON = 1000;
const wait = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms); });
/** All places, one after the other so that none of them holds up a finger. `next` goes first: for somebody who is not signed in that is nearly always the page where one is made. */
export async function fetchPlaces(next: Fetched | null, off: () => boolean): Promise<void> {
  await Promise.race([standing.then(() => wait(SOON)), wait(LATEST)]);
  for (const k of [...(next ? [next] : []), ...(Object.keys(LOAD) as Fetched[])]) { if (off()) return; if (!HERE[k]) await fetchPlace(k).catch(() => { /* `dynamic` asks for it again when somebody goes there */ }); }
}
