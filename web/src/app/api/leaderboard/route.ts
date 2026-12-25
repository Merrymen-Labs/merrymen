/**
 * The public ranking.
 *
 * Distinct from /api/scoreboard, which is per-caller and deliberately scoped —
 * its own header calls the unscoped version "a customer-list dump". This one
 * publishes a much narrower row: no smart account, no caps, no fees, no
 * high-water mark. Aggregate dollar figures require the owner's public-book
 * opt-in. See lib/read-leaderboard.
 *
 * Percentage-only directory responses are shared-cacheable. A public-book
 * response is not stored, so turning publication off cannot replay its dollars.
 *
 * Both are worked out once for everybody and handed out while the next one is
 * made (lib/public-board).
 */
import { publicBoard } from "@/lib/public-board";
import { walletNotSupported } from "@/lib/route-guard";

/**
 * NOT PRERENDERED AT BUILD, and that is a correctness rule rather than a
 * performance one.
 *
 * `export const revalidate = <n>` on an App-Router route or page is an OPT-IN
 * TO BUILD-TIME PRERENDERING — Next runs the handler once inside `docker build`
 * and ships the body. It is not "cache the response for n seconds at runtime",
 * which is what it reads like.
 *
 * There is no DATABASE_URL inside the image build, so `withReadDb` handed the
 * handler `null` and the baked body was `{"source":"none", …}` — the shape that
 * means "the ledger could not be read", not "nobody said anything". Every first
 * visitor after every deploy was served an empty product and a false reason for
 * it, until the next request regenerated it.
 *
 * So this is dynamic. The read has no session in it — every visitor still gets
 * the same bytes — but they are bytes computed against a database that exists.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  return new URL(req.url).searchParams.get("view") === "directory" ? publicBoard.directory(req) : publicBoard.board(req);
}
