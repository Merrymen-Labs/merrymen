/**
 * FOR A WATCHER OUTSIDE (lib/health.ts): is everything there?
 *
 * 200 when it is, 503 when it is not, so that any watcher that looks at the
 * status alone hears it. Asked of the database at most every ten seconds,
 * however many ask, and answered within two seconds when the database is away.
 *
 * NOBODY MAY KEEP IT. An "all is well" that an edge hands out while this server
 * is gone is the very silence it is here to end. For the same reason the last
 * good answer never stands in for one that could not be read.
 *
 * NOT FOR THE CHECK THAT LETS A NEW BUILD IN: that one would keep a repaired
 * build out for as long as the agents are quiet. /api/version is the one for it.
 */
import { NextResponse } from "next/server";
import { isHostedMode, sessionSecret } from "@merrymen/core";
import { beginTheList } from "@/lib/begin-list";
import { healthOf, readHealth, type HealthRead } from "@/lib/health";
import { withReadDb } from "@/lib/ledger";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedAnswer } from "@/lib/shared-answer";

export const dynamic = "force-dynamic";

const KEEP_MS = 10_000;
const health = sharedAnswer<HealthRead>({
  read: () => withReadDb((db) => {
    if (!db) throw new Error("there is no ledger to read");
    return readHealth(db);
  }, "spot"),
  ok: () => true,
  freshMs: KEEP_MS,
  staleMs: KEEP_MS,
  keepMs: KEEP_MS,
  hangMs: 5_000,
  ours: true,
});

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  beginTheList();
  const read = healthOf((await health.get()).value, Math.floor(Date.now() / 1000));
  // Without its secret a hosted server lets nobody in, while every page and the database answer as ever: only this says so.
  const said = isHostedMode() && !sessionSecret() ? { ...read, ok: false, signIn: false } : read;
  return NextResponse.json(said, { status: said.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
