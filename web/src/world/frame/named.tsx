/**
 * WHAT THE FIRST PICTURE NEEDS IS NAMED IN THE PAGE ITSELF. A browser asks at once for whatever a page names; what only a
 * script knows about waits until all the script has come and run. On a phone that was more than a second in which the
 * country could already have been on its way.
 *
 * Next names the pieces of a page that it splits off as well, but without the word our security policy wants to hear of
 * every script (the nonce), so the browser turns them down. Here they are named with it. The list is Next's own; should it
 * lie somewhere else one day, nothing is named and everything comes as late as before.
 */
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";
import { preload } from "react-dom";
import { ART } from "../engine/art";
import type { PlaceId } from "../engine/api";
import { REAL } from "../logic/ahead";
import { hereOf } from "../logic/place";

/** File and address of an `import()`, the way Next writes them down. `named.test.ts` holds that each of them is still there. */
export const PLACES = (id: PlaceId): string[] => (id === "home" ? [] : [`world/frame/places.ts -> ../places/${id}`]);
export const SCENERY: Record<PlaceId, string[]> = { home: [], agents: ["world/engine/world.ts -> ./scenery/fire"], market: ["world/engine/world.ts -> ./scenery/market"], money: ["world/engine/world.ts -> ./scenery/soil"], settings: ["world/engine/world.ts -> ./scenery/tent"] };
export const ENGINE = "world/frame/early.ts -> ../engine/world", STRANGER = "world/places/home/index.tsx -> ../first/visitor", MAKING = "world/frame/places.ts -> ../places/first";

type Kept = { route?: string; assetPrefix?: string; reactLoadableManifest?: Readonly<Record<string, { readonly files: readonly string[] }>> };
/** The addresses of the scripts, in the order they are needed: first what the page is, then what draws it. */
export function scripts(kept: Kept | undefined, stranger: boolean): string[] {
  const list = kept?.reactLoadableManifest; if (!list) return []; const here = hereOf((kept.route ?? "").replace(/\/\([^)]*\)/g, "") || "/");
  const page = here.place === "home" ? (here.page === "create" ? [MAKING] : !here.page && stranger ? [STRANGER] : []) : PLACES(here.place), all = [...page, ENGINE, ...SCENERY[here.place]];
  return [...new Set(all.flatMap((k) => list[k]?.files ?? []))].filter((f) => f.endsWith(".js")).map((f) => `${kept.assetPrefix ?? ""}/_next/${f.split("/").map(encodeURIComponent).join("/")}`);
}
/** Whoever trades real money and spoke last stands on a stranger's first page: that list is asked for in the same moment. */
export const lists = (kept: Kept | undefined, stranger: boolean): string[] => { const here = hereOf((kept?.route ?? "").replace(/\/\([^)]*\)/g, "") || "/"); return stranger && here.place === "home" && !here.page ? [REAL] : []; };

/** `light`: their machine asked for as little as possible. Nothing is drawn there, so nothing is named. */
export function Named({ nonce, stranger, light }: { nonce?: string; stranger: boolean; light: boolean }) {
  if (light) return null; const kept = workAsyncStorage.getStore() as Kept | undefined;
  for (const at of lists(kept, stranger)) preload(at, { as: "fetch", crossOrigin: "anonymous" });
  for (const at of scripts(kept, stranger)) preload(at, { as: "script", nonce, fetchPriority: "low" });
  // Everybody moves by the same file, whoever will stand there.
  preload(ART.moves, { as: "fetch", crossOrigin: "anonymous", fetchPriority: "low" }); return null;
}
