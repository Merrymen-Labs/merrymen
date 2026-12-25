import { sharedRead } from "@/lib/read-discoveries";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedJson, unreadJson } from "@/lib/shared-json";
import { OUTSIDE_MS, within } from "@/lib/within";

/**
 * What is trading on this chain, over HTTP.
 *
 * The read itself lives in lib/read-discoveries so a server component can call
 * it directly and share the single-flight memo, rather than fetching this
 * route and paying a second trip upstream. Everything of substance — what is
 * fetched, what is refused, what "degraded" means — is documented there.
 */
// Dynamic, with an in-process single-flight memo below instead of ISR: this
// route must be able to REFUSE to cache a degraded render, which a fixed
// revalidate cannot do.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  // The very first list after a start takes the outside world a quarter of a
  // minute. Nobody is kept waiting for it: it goes on being made, and the page
  // asks again in a few seconds.
  const payload = await within(OUTSIDE_MS, sharedRead(), () => null);
  if (!payload) return unreadJson("coins-unread", "The coins are still being looked up. Try again in a moment.");
  return sharedJson(req, { value: payload, ageMs: 0, state: "fresh" },
    // Mirrors the memo above for any cache in front of us.
    payload.degraded ? "public, s-maxage=10, stale-while-revalidate=0" : "public, s-maxage=120, stale-while-revalidate=240");
}
