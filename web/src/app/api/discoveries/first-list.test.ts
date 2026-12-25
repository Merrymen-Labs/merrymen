/**
 * THE FIRST LIST OF COINS AFTER A START. It asks the outside world for a
 * quarter of a minute, and everybody who opened the app just then was kept
 * waiting for all of it, or for nothing when nobody outside answered.
 */
import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import { openTestInstall, type TestInstall } from "@/lib/route-testing";

let it: TestInstall;
before(async () => { it = await openTestInstall(); });
after(() => { it.close(); mock.restoreAll(); });

test("nobody waits for it: the answer is that they are still being looked up, and when to ask again", async () => {
  mock.method(globalThis, "fetch", () => new Promise<never>(() => {}));
  const { GET } = await import("./route");
  const began = performance.now();
  const all = await Promise.all(Array.from({ length: 20 }, () => GET(it.request("/api/discoveries", null))));
  assert.ok(performance.now() - began < 8_000, "about two seconds, on a busy machine");
  for (const res of all) {
    assert.deepEqual([res.status, res.headers.get("cache-control"), res.headers.get("retry-after")], [503, "no-store", "5"]);
    const { code, error } = (await res.json()) as { code: string; error: string };
    assert.equal(code, "coins-unread");
    assert.doesNotMatch(error, /no coins|nothing/i);
  }
});
