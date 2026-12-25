/**
 * A PUBLIC ANSWER AS BYTES: written out once, pressed once, handed to everybody.
 *
 * The answers every open page asks for are the largest we send (the feed is
 * fifty kilobytes and the board more), and nothing in front of this server
 * makes them smaller. Writing one out for each of a thousand askers a second,
 * and sending it whole, is most of what a request costs once the reading is
 * shared (shared-answer.ts). So the text and its pressed form are kept beside
 * the answer itself, and go when it goes.
 *
 * AN ANSWER THAT IS OLDER THAN IT SHOULD BE SAYS SO. When no new reading could
 * be had, the last good one is sent with `readAgoS`, how many seconds ago it
 * was read, and nobody may store it. A page can then say "as it was five
 * minutes ago" instead of passing it off as now. An answer that is not late
 * never carries the field, so a page that does not know it loses nothing.
 */
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import type { Shared } from "./shared-answer";

const press = { br: promisify(brotliCompress), gzip: promisify(gzip) };
type Way = keyof typeof press;
/** Below this the pressed form is not worth its headers. */
const WORTH = 1_024;

interface Written { text: Buffer; pressed: Partial<Record<Way, Promise<Buffer>>>; late?: { s: number; written: Written } }
const kept = new WeakMap<object, Written>();

const write = (value: unknown): Written => ({ text: Buffer.from(JSON.stringify(value)), pressed: {} });

function writtenOf(value: object): Written {
  let w = kept.get(value);
  if (!w) { w = write(value); kept.set(value, w); }
  return w;
}

/** The smallest form the caller can read. `q=0` is a refusal. */
function wayFor(req: Request): Way | null {
  const said = (req.headers.get("accept-encoding") ?? "").toLowerCase().split(",").map((part) => part.trim());
  const takes = (way: string) => said.some((part) => (part === way || part.startsWith(`${way};`)) && !/;\s*q=0(?:\.0*)?$/.test(part));
  return takes("br") ? "br" : takes("gzip") ? "gzip" : null;
}

const pressing: Record<Way, (text: Buffer) => Promise<Buffer>> = {
  // Five is where brotli is already smaller than gzip and still a few milliseconds.
  br: (text) => press.br(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_SIZE_HINT]: text.length } }),
  gzip: (text) => press.gzip(text),
};

async function bytes(req: Request, w: Written, status: number, headers: Record<string, string>): Promise<Response> {
  const way = w.text.length < WORTH ? null : wayFor(req);
  const body = way ? await (w.pressed[way] ??= pressing[way](w.text)).catch(() => { delete w.pressed[way]; return null; }) : null;
  return new Response(new Uint8Array(body ?? w.text), {
    status,
    headers: {
      ...headers,
      "Content-Type": "application/json",
      "Content-Length": String((body ?? w.text).length),
      Vary: "Accept-Encoding",
      ...(body && way ? { "Content-Encoding": way } : {}),
    },
  });
}

/**
 * A shared answer as a response. `cache` is what a browser and an edge may do
 * with it while it is what it should be; `Age` takes off what it has already
 * lived. A late one, and one that could not be read, is stored by nobody.
 * `shape` narrows the answer for this question (the first five of twenty);
 * give back the answer itself where nothing is narrowed, so its bytes are used.
 */
export async function sharedJson<T extends object>(req: Request, got: Shared<T> & { value: T }, cache: string, headers: Record<string, string> = {}): Promise<Response> {
  const agoS = Math.floor(got.ageMs / 1_000);
  if (got.state === "unread") return bytes(req, write(got.value), 200, { ...headers, "Cache-Control": "no-store" });
  const w = writtenOf(got.value);
  if (got.state === "old") {
    const s = Math.max(1, agoS);
    if (w.late?.s !== s) w.late = { s, written: write({ ...got.value, readAgoS: s }) };
    return bytes(req, w.late.written, 200, { ...headers, "Cache-Control": "no-store" });
  }
  return bytes(req, w, 200, { ...headers, "Cache-Control": cache, ...(agoS > 0 && !/no-store/.test(cache) ? { Age: String(agoS) } : {}) });
}

/** One person's own answer: pressed for this one asker, kept by nobody. */
export function ownJson(req: Request, value: unknown, status = 200): Promise<Response> {
  return bytes(req, write(value), status, { "Cache-Control": "private, no-store" });
}

/**
 * Nothing could be read and there is nothing good left to say instead. A 503
 * with a word a page can act on and when to ask again, never an empty list.
 */
export function unreadJson(code: string, error: string, retryS = 5): Response {
  return Response.json({ error, code }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": String(retryS) } });
}
