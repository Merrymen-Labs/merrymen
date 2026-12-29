/**
 * IS THERE ANYTHING NEWER THAN WHAT I HAVE? An open page asks this every three seconds, and reads the owner's book again
 * only when `seq` is above the number in the book it has (/api/feed `newsSeq`). One row for one owner, by its key, and
 * nothing else is touched.
 *
 * The orchestrator counts it up behind every copy that brought something the owner sees (worker/src/ledger-copies.ts),
 * so what is new can be read by the time this says so.
 *
 * NULL IS NOT "NOTHING NEW". It means that nobody counts here: signed out, on somebody's own machine, or an orchestrator
 * from before this. The page then goes on asking for the book once a minute, as it does in any case.
 */
import { isHostedMode } from "@merrymen/core";
import { tenantOf } from "@/lib/auth";
import { withReadDb } from "@/lib/ledger";
import { orNotYet } from "@/lib/not-yet";
import { ownAnswer, perRouteLimiter, walletNotSupported } from "@/lib/route-guard";
import { PART_MS, tooLate, whileItAnswers } from "@/lib/within";
import { newsOf } from "../../../../../worker/src/ledger-copies";

export const dynamic = "force-dynamic";

export interface NewsResponse {
  seq: number | null;
}

/** Six pages open side by side. */
const often = perRouteLimiter(120);

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const who = isHostedMode() ? tenantOf(req) : null;
  if (!who) return ownAnswer({ seq: null } satisfies NewsResponse);
  const turn = often(who);
  if (!turn.ok) return ownAnswer({ error: "That was asked very often. Try again in a moment.", code: "news-too-often" }, { status: 429, headers: { "Retry-After": String(turn.retryAfterSec) } });
  try {
    const seq = await whileItAnswers(PART_MS, withReadDb(async (db) => (db ? orNotYet(newsOf(db, who), null) : null), "spot"), tooLate);
    return ownAnswer({ seq } satisfies NewsResponse);
  } catch {
    return ownAnswer({ error: "Nobody could look just now.", code: "news-unread" }, { status: 503 });
  }
}
