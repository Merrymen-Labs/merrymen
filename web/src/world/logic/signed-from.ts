/**
 * WHERE SOMEBODY STOOD WHEN THEY WENT TO SIGN. A signature always starts on a page that was really loaded, so nothing else
 * remembers it; whoever signed for one coin they were asked about wants to be back at that question. This tab only, for an
 * hour at most, and only a page of ours. The page of the permission itself is no place to be sent back to.
 */
import { isScreenPath } from "@/terminal/navigate";

const KEY = "merrymen:signing-from", LONG_MS = 60 * 60_000;

export function signingFrom(href: string, nowMs = Date.now()) { try { sessionStorage.setItem(KEY, JSON.stringify({ href, at: nowMs })); } catch { /* then it leads home, as ever */ } }

/** They have gone back: the next signature starts from wherever it starts. */
export function backFromSigning() { try { sessionStorage.removeItem(KEY); } catch { /* it ends by itself within the hour */ } }
/** The page to go back to after a signature, or null: Home. */
export function signedFrom(nowMs = Date.now()): string | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { href?: unknown; at?: unknown } | null, href = kept?.href, at = kept?.at;
    if (typeof href !== "string" || typeof at !== "number" || nowMs < at || nowMs - at > LONG_MS) return null;
    return /^\/(?![/\\])/.test(href) && isScreenPath(href) && !/^\/(grant|home)\/?(\?[^#]*)?$|^\/grant\b/.test(href) ? href : null;
  } catch { return null; }
}
