/**
 * WHAT A NEW AGENT IS ALLOWED TODAY: `{ level, asOf, why }`, and what one costs, `plan`, only while the house asks a flat price.
 *
 * Asked before anybody signs in, so that nobody is told "it will trade for
 * real" by a page that cannot know. It reads no session and is the same for
 * every visitor. lib/opening.ts says where the answer comes from and why it is
 * "unknown" rather than a guess. When the word itself could not be read, the
 * answer is a 503 that carries "unknown" too.
 */
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
import { withReadDb } from "@/lib/ledger";
import { openingFrom, openingHere, openingUnread, type Opening } from "@/lib/opening";
import { offerPart } from "@/lib/plan-answer";
import { walletNotSupported } from "@/lib/route-guard";
import { PART_MS, tooLate, whileItAnswers } from "@/lib/within";
import { readFleetHeartbeats } from "../../../../../worker/src/fleet-heartbeat";

export const dynamic = "force-dynamic";

/** The orchestrator speaks once a minute, so half of one is never far behind. */
const CACHE = "public, max-age=30, s-maxage=30";

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  let opening: Opening;
  if (!isHostedMode()) {
    opening = openingHere(process.env);
  } else {
    try {
      opening = await whileItAnswers(PART_MS, withReadDb(async (db) => openingFrom(db ? await readFleetHeartbeats(db, Math.floor(Date.now() / 1000)) : []), "spot"), tooLate);
    } catch {
      return NextResponse.json(
        { ...openingUnread, ...offerPart(), error: "What a new agent may do today could not be read. Try again in a moment.", code: "opening-unread" },
        { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "5" } },
      );
    }
  }
  // An answer nobody had is not kept: the next visitor asks again.
  return NextResponse.json({ ...opening, ...offerPart() }, { headers: { "Cache-Control": opening.level === "unknown" ? "no-store" : CACHE } });
}
