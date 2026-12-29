/**
 * THE THREE RECORDS, FOR ANYBODY: what each rule did with pretend money at the venue's real order books, losses shown like
 * gains. `{ on: false }` where nobody keeps one. The rows and the answer are the worker's (worker/src/proving/record); in
 * those tables there is nobody's wallet, so one reading serves everybody, as in ../route.ts beside this one.
 *
 * NOT READ IS NOT OFF: a ledger that cannot be read is answered by the last good reading for up to an hour, then by a 503.
 */
import { withReadDb } from "@/lib/ledger";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedAnswer } from "@/lib/shared-answer";
import { sharedJson, unreadJson } from "@/lib/shared-json";
import { recordAnswer, type RecordAnswer } from "../../../../../../worker/src/proving/record/answer";
import { readStanding } from "../../../../../../worker/src/proving/record/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const answer = sharedAnswer<RecordAnswer>({
  read: () => withReadDb(async (db) => recordAnswer(db && (await readStanding(db))), "spot"),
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
  if (!got.value) return unreadJson("record-unread", "The records could not be read just now.", 30);
  return sharedJson({ ...got, value: got.value }, "public, max-age=60, s-maxage=60, stale-while-revalidate=240");
}
