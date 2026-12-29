/**
 * A PUBLIC ANSWER AS BYTES: written out once, handed to everybody.
 *
 * The answers every open page asks for are the largest we send (the feed is
 * fifty kilobytes and the board more). Writing one out for each of a thousand
 * askers a second is much of what a request costs once the reading is shared
 * (shared-answer.ts). So the text is kept beside the answer itself, and goes
 * when it goes.
 *
 * NEVER PRESS AN ANSWER HERE. Next takes `Content-Encoding` off whatever a
 * route hands it (send-response.js, FORBIDDEN_HEADERS), so bytes that were
 * pressed in a route arrive without the word that says so, and every browser
 * reads rubbish while curl and a test on the Response see nothing wrong. Next
 * presses it itself on the way out, for the routes that next.config.mjs names
 * in `JSON_ROUTES`: that list is what makes the board seven kilobytes instead
 * of fifty, and shared-json.test.ts holds every caller of this file to it.
 *
 * AN ANSWER THAT IS OLDER THAN IT SHOULD BE SAYS SO. When no new reading could
 * be had, the last good one is sent with `readAgoS`, how many seconds ago it
 * was read, and nobody may store it. A page can then say "as it was five
 * minutes ago" instead of passing it off as now. An answer that is not late
 * never carries the field, so a page that does not know it loses nothing.
 */
import type { Shared } from "./shared-answer";

interface Written { text: Buffer; late?: { s: number; written: Written } }
const kept = new WeakMap<object, Written>();

const write = (value: unknown): Written => ({ text: Buffer.from(JSON.stringify(value)) });

function writtenOf(value: object): Written {
  let w = kept.get(value);
  if (!w) { w = write(value); kept.set(value, w); }
  return w;
}

const bytes = (w: Written, status: number, headers: Record<string, string>): Response =>
  new Response(new Uint8Array(w.text), { status, headers: { ...headers, "Content-Type": "application/json" } });

/**
 * A shared answer as a response. `cache` is what a browser and an edge may do
 * with it while it is what it should be; `Age` takes off what it has already
 * lived. A late one, and one that could not be read, is stored by nobody.
 * `shape` narrows the answer for this question (the first five of twenty);
 * give back the answer itself where nothing is narrowed, so its bytes are used.
 */
export function sharedJson<T extends object>(got: Shared<T> & { value: T }, cache: string, headers: Record<string, string> = {}): Response {
  const agoS = Math.floor(got.ageMs / 1_000);
  if (got.state === "unread") return bytes(write(got.value), 200, { ...headers, "Cache-Control": "no-store" });
  const w = writtenOf(got.value);
  if (got.state === "old") {
    const s = Math.max(1, agoS);
    if (w.late?.s !== s) w.late = { s, written: write({ ...got.value, readAgoS: s }) };
    return bytes(w.late.written, 200, { ...headers, "Cache-Control": "no-store" });
  }
  return bytes(w, 200, { ...headers, "Cache-Control": cache, ...(agoS > 0 && !/no-store/.test(cache) ? { Age: String(agoS) } : {}) });
}

/** One person's own answer: kept by nobody. */
export function ownJson(value: unknown, status = 200): Response {
  return bytes(write(value), status, { "Cache-Control": "private, no-store" });
}

/**
 * Nothing could be read and there is nothing good left to say instead. A 503
 * with a word a page can act on and when to ask again, never an empty list.
 */
export function unreadJson(code: string, error: string, retryS = 5): Response {
  return Response.json({ error, code }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": String(retryS) } });
}
