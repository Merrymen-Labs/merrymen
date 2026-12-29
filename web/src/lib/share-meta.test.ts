import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { SHARE_WORDS, shareMeta } from "./share-meta";

test("a link to an agent carries its own name and still brings the picture along", () => {
  const m = shareMeta("Robin — merrymen", "A trading agent on Robinhood Chain. See what it did, and why.", "/a/robin"), open = m.openGraph as { title: string; url: string; images: { url: string; width: number; height: number }[] }, x = m.twitter as { title: string; images: string[] };
  assert.equal(m.title, "Robin — merrymen"); assert.equal(open.title, m.title); assert.equal(x.title, m.title); assert.equal(open.url, "/a/robin");
  assert.deepEqual([open.images[0]!.width, open.images[0]!.height], [1200, 630]); assert.ok(existsSync(new URL(`../../public${open.images[0]!.url}`, import.meta.url))); assert.deepEqual(x.images, [open.images[0]!.url]);
});
test("what is said about us promises nothing", () => {
  assert.doesNotMatch(SHARE_WORDS, /profit|earn|guarantee|safe|risk-free|smart|24\/7|never sleeps|follow|copy|free/i);
});
