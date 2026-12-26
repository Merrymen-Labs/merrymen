/**
 * A STEADY PACE FOR WHAT COSTS SOMETHING EVERY TIME IT IS ASKED: an answer from
 * a model, a signature to check, a price from somebody else's server.
 *
 * WHO IS COUNTED. Whoever is signed in counts as themselves, wherever they are.
 * Only a visitor without a session is counted by the address they come from,
 * and a home, an office or a whole mobile network can share one, so those
 * numbers are several times as high. Each route says its own numbers and why.
 *
 * WHAT IS NEVER HELD UP is an owner on the way out: a sale has a count of its
 * own that no number of purchases can use up (app/api/orders/route.ts).
 *
 * THE COUNTS LIVE IN THIS PROCESS, because the web runs as one. A restart
 * begins the minute anew, which for a minute is no loss.
 */
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
// Relative, for the reason route-guard.ts gives.
import { tenantOf } from "./auth";
import { SLOW_DOWN, SLOW_PAGE } from "./pace-words";
import { NO_STORE_HEADERS, perRouteLimiter } from "./route-guard";

export interface Pace {
  /** So many a minute for one owner. On an owner's own machine: for that machine. */
  owner: number;
  /** So many a minute for one address without a session. Left out where nobody is answered without one. */
  address?: number;
  /** What the refusal says. */
  words?: string;
}

/**
 * The address a visitor comes from, as the proxy in front of this server saw
 * it and never as the visitor writes it: the proxy sets X-Real-IP itself, over
 * whatever came in, and the last entry of X-Forwarded-For. Whoever has IPv6
 * has a whole /64 of addresses, so there the /64 is the address. Null when the
 * proxy names none.
 */
export function visitorAddress(req: Pick<Request, "headers">): string | null {
  const seen = (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").at(-1) || "").trim();
  if (isIP(seen) === 4) return seen;
  if (isIP(seen) !== 6) return null;
  const inside = /^::ffff:(\d+(?:\.\d+){3})$/i.exec(seen)?.[1];
  if (inside) return inside;
  // An IPv4 address written at the end stands for two groups.
  const groups = (part = "") => part.split(":").filter(Boolean).flatMap((g) => (g.includes(".") ? ["0", "0"] : [g]));
  const [front, back] = seen.replace(/%.*$/, "").split("::");
  const first = groups(front), last = groups(back);
  const all = [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill("0"), ...last];
  return `${all.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":")}::/64`;
}

let saidSo = false;

/**
 * Asks, before the work begins, whether this one may go on: null when it may,
 * and the finished answer when it may not. `who` is the session, for a route
 * that has read it already.
 */
export function steadyPace({ owner, address = owner, words = SLOW_PAGE }: Pace, now?: () => number) {
  const owners = perRouteLimiter(owner, now), visitors = perRouteLimiter(address, now);
  return (req: Request, who: string | null = isHostedMode() ? tenantOf(req) : null): NextResponse | null => {
    let taken: ReturnType<typeof owners>;
    if (!isHostedMode()) taken = owners("here");
    else if (who) taken = owners(who.toLowerCase());
    else {
      const from = visitorAddress(req);
      // Without an address everybody would be one visitor, and a few would shut out all the others. So nobody is counted.
      if (!from) {
        if (!saidSo) console.warn("[pace] the proxy names no visitor address: whoever is signed out is not counted");
        saidSo = true;
        return null;
      }
      taken = visitors(from);
    }
    if (taken.ok) return null;
    return NextResponse.json({ error: words, code: SLOW_DOWN }, { status: 429, headers: { ...NO_STORE_HEADERS, "Retry-After": String(taken.retryAfterSec) } });
  };
}
