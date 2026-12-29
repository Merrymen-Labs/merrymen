/** WHAT A COIN'S WEBSITE SAID, as a sentence made of what was counted there, never of its own words. Null: nobody looked, or nothing is known. */
import type { Research } from "../../logic/useAlpha";
import type { Say } from "../../words";
import type { SCOUT } from "./words-scout";

export function siteSaid(f: Research | null, say: Say<typeof SCOUT>): string | null {
  if (!f) return null; if (f.publishedNothing === true) return say("nothing"); if (f.siteReachable === false) return say("down"); if (f.siteReachable !== true) return null;
  const n = f.siteHypeWords, away = f.siteOutboundDomains, what = [
    f.siteNamesContract === null ? "" : say(f.siteNamesContract ? "names" : "never"),
    n === null ? "" : n === 0 ? say("loudNone") : n === 1 ? say("loudOne") : say("loud", { n }),
    away === null ? "" : away === 0 ? say("linksNone") : away === 1 ? say("linksOne") : say("links", { n: away }),
  ].filter(Boolean), last = what.pop();
  return last === undefined ? say("up") : say("upWith", { what: what.length ? say("last", { first: what.join(", "), last }) : last });
}
