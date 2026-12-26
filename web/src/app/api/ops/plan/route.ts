/**
 * THE FLAT PRICE, FOR THE OPERATOR AND NOBODY ELSE: how many agents are paid for, free or at rest, and what came in
 * over the last thirty days (worker/src/plan/answers.ts). It reads and changes nothing.
 *
 * `?who=1` adds each owner's address and until when they are paid: public addresses and sums that anybody can see on
 * the chain, and still for the operator only. It is what the switch's middle position (`watch`) is for: who would be
 * paid until when, before anybody is asked for anything.
 *
 * Behind the operator's token (ops-door.ts): without one set, this route does not exist.
 */
import { NextResponse } from "next/server";
import { withReadDb } from "@/lib/ledger";
import { OPS_NO_STORE, opsDoor } from "@/lib/ops-door";
import { walletNotSupported } from "@/lib/route-guard";
import { fleetPlan } from "../../../../../../worker/src/plan/answers";
import { planSettingsOf } from "../../../../../../worker/src/plan/settings";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const door = opsDoor(req);
  if (door) return door;
  const now = Math.floor(Date.now() / 1000), who = new URL(req.url).searchParams.get("who") === "1";
  try {
    const plan = await withReadDb((db) => fleetPlan(db, planSettingsOf(process.env), now, who), "spot");
    return NextResponse.json({ now, ...plan }, { headers: OPS_NO_STORE });
  } catch {
    // Not zero agents: nobody could look.
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: OPS_NO_STORE });
  }
}
