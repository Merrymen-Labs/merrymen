/** A public answer as bytes: written once, pressed once, and honest about its age. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import type { Shared } from "./shared-answer";
import { ownJson, sharedJson, unreadJson } from "./shared-json";

const CACHE = "public, max-age=5, s-maxage=5";
const asking = (accept?: string) => new Request("https://app.example.test/api/x", accept === undefined ? {} : { headers: { "accept-encoding": accept } });
const fresh = <T,>(value: T, ageMs = 0): Shared<T> & { value: T } => ({ value, ageMs, state: "fresh" });
const long = () => ({ rows: Array.from({ length: 400 }, (_, i) => ({ id: i, words: "the same words again" })) });
const body = async (res: Response) => Buffer.from(await res.arrayBuffer());

test("it is sent in the smallest form the caller can read, and reads the same in each", async () => {
  const value = long();
  const plain = await sharedJson(asking(), fresh(value), CACHE);
  const text = await body(plain);
  assert.equal(plain.headers.get("content-encoding"), null);
  assert.deepEqual(JSON.parse(text.toString()), value);
  for (const [accept, way, open] of [
    ["gzip, deflate, br, zstd", "br", brotliDecompressSync], ["gzip", "gzip", gunzipSync],
    ["br;q=0, gzip;q=0.5", "gzip", gunzipSync], ["br;q=1.0", "br", brotliDecompressSync],
  ] as const) {
    const res = await sharedJson(asking(accept), fresh(value), CACHE);
    assert.equal(res.headers.get("content-encoding"), way, accept);
    const sent = await body(res);
    assert.equal(res.headers.get("content-length"), String(sent.length));
    assert.ok(sent.length < text.length / 10, `${sent.length} of ${text.length}`);
    assert.deepEqual(open(sent), text);
    assert.equal(res.headers.get("vary"), "Accept-Encoding", "an edge must not hand pressed bytes to who cannot read them");
    assert.equal(res.headers.get("content-type"), "application/json");
    assert.equal(res.headers.get("cache-control"), CACHE);
  }
  assert.equal((await sharedJson(asking("identity"), fresh(value), CACHE)).headers.get("content-encoding"), null);
  assert.equal((await sharedJson(asking("br"), fresh({ a: 1 }), CACHE)).headers.get("content-encoding"), null, "a few bytes are not worth it");
});

test("a thousand askers cost one writing", async () => {
  let written = 0;
  const value = { ...long(), toJSON() { written += 1; return { rows: "x".repeat(5_000) }; } };
  await Promise.all(Array.from({ length: 1_000 }, () => sharedJson(asking("br"), fresh(value), CACHE)));
  assert.equal(written, 1);
});

test("it says how old it is, and a late one is stored by nobody", async () => {
  const value = { rows: [1] };
  assert.equal((await sharedJson(asking(), fresh(value), CACHE)).headers.get("age"), null);
  assert.equal((await sharedJson(asking(), fresh(value, 3_400), CACHE)).headers.get("age"), "3");
  const late = await sharedJson(asking(), { value, ageMs: 300_900, state: "old" }, CACHE);
  assert.equal(late.headers.get("cache-control"), "no-store");
  assert.deepEqual(await late.json(), { rows: [1], readAgoS: 300 });
  assert.deepEqual(await (await sharedJson(asking(), fresh(value), CACHE)).json(), { rows: [1] }, "the answer itself was not changed by it");
  const unread = await sharedJson(asking(), { value, ageMs: 0, state: "unread" }, CACHE);
  assert.equal(unread.headers.get("cache-control"), "no-store");
});

test("one person's answer may be stored by nobody", async () => {
  const res = await ownJson(asking("br"), long(), 200);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  assert.equal(res.headers.get("content-encoding"), "br");
});

test("nothing to say is a 503 with a word for the page, a sentence for the reader and a time to ask again", async () => {
  const res = unreadJson("market-unread", "The market could not be read.");
  assert.equal(res.status, 503);
  assert.equal(res.headers.get("retry-after"), "5");
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), { error: "The market could not be read.", code: "market-unread" });
});
