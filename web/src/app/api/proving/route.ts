/**
 * THE PROVING GROUND, FOR ANYBODY: where each way of trading stands on paper, beside a thousand coin-flippers that bought
 * at the same moments, and what the gate said of it last. `{ on: false }` where there is no proving ground at work.
 *
 * The rows are the worker's (worker/src/proving/store.ts), and what is made of them is worked out there as well
 * (answer.ts); this only opens the ledger and hands the answer on. NOTHING IN HERE KNOWS WHO ASKS: no session, no wallet
 * and no agent of anybody, because there is none in those tables. So one reading serves everybody.
 *
 * NOT READ IS NOT OFF. "Off" is said when the ledger was read and holds no proving ground. When it could not be read, the
 * last good answer stands in for up to an hour and says how old it is, and after that this answers 503.
 *
 * `force-dynamic` and not `revalidate`, which would run it once while the image is built, where there is no database.
 */
import { withReadDb } from "@/lib/ledger";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedAnswer } from "@/lib/shared-answer";
import { sharedJson, unreadJson } from "@/lib/shared-json";
import { provingAnswer, type ProvingAnswer } from "../../../../../worker/src/proving/answer";
import { readDays } from "../../../../../worker/src/proving/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** It changes every four minutes at the most, and the page asks every five. */
const answer = sharedAnswer<ProvingAnswer>({
  read: () => withReadDb(async (db) => provingAnswer(db && (await readDays(db)), Date.now() / 1_000), "spot"),
  ok: () => true,
  freshMs: 60_000,
  staleMs: 5 * 60_000,
  keepMs: 60 * 60_000,
  ours: true,
});

export async function GET(req: Request): Promise<Response> {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const got = await answer.get();
  if (!got.value) return unreadJson("proving-unread", "The proving ground could not be read just now.", 30);
  return sharedJson({ ...got, value: got.value }, "public, max-age=60, s-maxage=60, stale-while-revalidate=240");
}
