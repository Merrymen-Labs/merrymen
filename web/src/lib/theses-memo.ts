/**
 * THE PUBLIC FEED, READ AT MOST ONCE EVERY FEW SECONDS PER PROCESS.
 *
 * The terminal asked for /api/theses once a minute. It asks every ten seconds
 * now, from every open tab, so the feed can show a trade within seconds of it
 * landing — and the route is `force-dynamic`, so every one of those requests
 * would run the grouped ledger read plus the identity and settings reads. Tabs
 * multiplied by six is not a load the ledger should carry for an answer that
 * is byte-identical for every visitor.
 *
 * So one read is shared by every caller for a few seconds, and callers that
 * arrive while it runs wait for that read rather than starting another — the
 * same single-flight the discoveries memo has, for the same reason.
 *
 * SHARING IS SAFE ONLY BECAUSE THE READ HAS NO CALLER IN IT. `read-theses.ts`
 * states that as its security property: no tenant, no session, no per-caller
 * branch. The memo keys on nothing, which is the same claim made a second time;
 * if a session read ever appears in that module, this becomes a leak exactly as
 * every HTTP cache above it would.
 *
 * AN UNREADABLE ANSWER IS NOT KEPT. `source: "none"` means the ledger could not
 * be opened, and a memo that held it would publish an outage for its whole life
 * after the ledger came back. The last good one stands in for it, for ten
 * minutes, and says how old it is (shared-json.ts): what agents said five
 * minutes ago is still what they said.
 *
 * DOLLARS ARE IN IT, for owners who publish theirs. One who stops is out of
 * the very next answer: the settings page says so (shown-dollars.ts), and
 * whatever is kept here goes.
 */
import { sharedAnswer, type SharedAnswer } from "./shared-answer";
import { onDollarsChange } from "./shown-dollars";

export const THESES_FRESH_MS = 5_000;
const KEEP_MS = 10 * 60_000;

/**
 * What any cache in front of the route may do with it.
 *
 * `max-age` is the BROWSER's cache, and it was 15s with a 60s
 * stale-while-revalidate — which browsers honour too. Polled every ten seconds,
 * each poll would have been answered from the cache of the one before, so the
 * feed would have run a poll behind while looking as though it refreshed.
 * Five seconds and no stale arm: a poll ten seconds after the last one always
 * reaches the server, and the server's memo keeps that cheap.
 */
export const THESES_CACHE_CONTROL = "public, max-age=5, s-maxage=5";

export function thesesMemo<R extends { source: string }>(
  read: () => Promise<R>,
  now: () => number = () => Date.now(),
  freshMs: number = THESES_FRESH_MS,
): { get(): Promise<R>; shared: SharedAnswer<R> } {
  // Nothing between fresh and due: a poll ten seconds after the last one is
  // given a new reading, not the last one's.
  const shared = sharedAnswer<R>({ read, ok: (r) => r.source !== "none", freshMs, staleMs: freshMs, keepMs: KEEP_MS, ours: true, now });
  onDollarsChange(shared.forget);
  return {
    shared,
    async get() {
      const { value } = await shared.get();
      if (value === null) throw new Error("the feed could not be read");
      return value;
    },
  };
}
