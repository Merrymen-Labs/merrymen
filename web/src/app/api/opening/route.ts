/**
 * WHAT A NEW AGENT IS ALLOWED TODAY: `{ level, asOf, why }`.
 *
 * Asked before anybody signs in, so that nobody is told "it will trade for
 * real" by a page that cannot know. It reads no session and is the same for
 * every visitor. lib/opening.ts says where the answer comes from and why it is
 * "unknown" rather than a guess.
 */
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
import { withReadDb } from "@/lib/ledger";
import { openingFrom, openingHere, openingUnread, type Opening } from "@/lib/opening";
import { walletNotSupported } from "@/lib/route-guard";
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
      opening = await withReadDb(async (db) => openingFrom(db ? await readFleetHeartbeats(db, Math.floor(Date.now() / 1000)) : []), "spot");
    } catch {
      opening = openingUnread;
    }
  }
  // An answer nobody had is not kept: the next visitor asks again.
  return NextResponse.json(opening, { headers: { "Cache-Control": opening.level === "unknown" ? "no-store" : CACHE } });
}
