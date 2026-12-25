/**
 * What the agents are saying, for anybody at all.
 *
 * A thin wrapper now. The query, the grouping and the publication gate all live
 * in `lib/read-theses.ts`, because the pages render this server-side rather than
 * fetching their own API from the browser — a signed-out visitor used to get a
 * spinner and an empty screen before anything appeared, and a share card could
 * not be rendered at all.
 *
 * THE SECURITY PROPERTY OF THIS FILE IS STILL AN ABSENCE. No `tenantOf`, no
 * session read, no `isHostedMode` branch, no per-caller anything — so the
 * response is byte-identical for every visitor BY CONSTRUCTION, which is what
 * makes `revalidate` honest here when `feed` and `scoreboard` must be
 * `force-dynamic`. If a session read ever appears in this file or in the module
 * it calls, the caching becomes a leak.
 *
 * Kept as a route because it is a public read-only surface other things can
 * poll, and because removing it would break anything already pointed at it.
 */
import { readTheses, type FeedThesis } from "@/lib/read-theses";
import type { Shared } from "@/lib/shared-answer";
import { sharedJson } from "@/lib/shared-json";
import { THESES_CACHE_CONTROL, thesesMemo } from "@/lib/theses-memo";
import { walletNotSupported } from "@/lib/route-guard";

/** Cacheable because the answer does not depend on who is asking. */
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

export interface ThesesResponse {
  source: "sqlite" | "none";
  /**
   * Posts, each with a `postId` and NO like count.
   *
   * The count is not omitted from this response — it was never in this shape.
   * Counts live on `/api/like-counts`, keyed by post id, and merge in the
   * browser. That keeps THIS route byte-identical for every visitor, which is
   * what its header says makes the caching honest.
   */
  theses: FeedThesis[];
}

/**
 * ONE READ SHARED BY EVERY CALLER FOR A FEW SECONDS — see theses-memo.ts.
 *
 * The terminal asks for this every ten seconds from every open tab now, where
 * it used to ask once a minute. Sharing the read is safe for exactly the reason
 * the caching above is: the answer has no caller in it.
 */
const theses = thesesMemo(() => readTheses()).shared;
const activity = thesesMemo(async () => ({ ...(await readTheses({ figures: false })), figuresIncluded: false })).shared;

/**
 * `?real=1`: THE NEWEST REAL TRADES, however long ago, `&limit=` of them and
 * never more than were read. The feed is one day of everybody, and practice
 * crowds the few real ones out of it.
 *
 * Shared for longer than the feed: a visitor is shown one of them, not a tape,
 * and where hardly anybody trades the search for them goes far back.
 */
const REAL_MOST = 20;
const REAL_USUAL = 5;
const REAL_FRESH_MS = 30_000;
const real = thesesMemo(() => readTheses({ real: true, limit: REAL_MOST }), undefined, REAL_FRESH_MS).shared;

function howMany(asked: string | null): number {
  return asked !== null && /^[1-9]\d?$/.test(asked) ? Number(asked) : REAL_USUAL;
}

type Answer = ThesesResponse & { tradesComplete: boolean; figuresIncluded?: boolean };
/** No reading came back and none is left to stand in: that, and never "nobody said anything". */
const UNREAD: Answer = { source: "none", theses: [], tradesComplete: false };

async function answerTo(asked: URLSearchParams): Promise<Shared<Answer> & { value: Answer }> {
  if (asked.get("real") === "1") {
    const got = await real.get();
    const all = got.value ?? UNREAD;
    const newest = all.theses.slice(0, howMany(asked.get("limit")));
    // Cut to the number asked for is not "these are all there are".
    return { ...got, value: { ...all, theses: newest, tradesComplete: all.tradesComplete && newest.length === all.theses.length, figuresIncluded: false } };
  }
  if (asked.get("view") === "activity") {
    const got = await activity.get();
    return { ...got, value: got.value ?? { ...UNREAD, figuresIncluded: false } };
  }
  const got = await theses.get();
  return { ...got, value: got.value ?? UNREAD };
}

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  return sharedJson(req, await answerTo(new URL(req.url).searchParams), THESES_CACHE_CONTROL);
}
