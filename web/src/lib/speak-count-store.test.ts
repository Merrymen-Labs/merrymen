/** LETTERS A DAY: counted before they are paid for, and never past the limit. */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, test } from "node:test";
import { takeLetters } from "./speak-count-store";

const saved = { home: process.env.MERRYMEN_HOME, url: process.env.DATABASE_URL };
const NOON = new Date("2026-12-25T12:00:00Z"), NEXT = new Date("2026-12-26T00:00:01Z");
let home: string;
before(() => { delete process.env.DATABASE_URL; });
beforeEach(() => { if (home) rmSync(home, { recursive: true, force: true }); home = mkdtempSync(path.join(os.tmpdir(), "merrymen-speak-count-")); process.env.MERRYMEN_HOME = home; });
after(() => { rmSync(home, { recursive: true, force: true }); if (saved.home === undefined) delete process.env.MERRYMEN_HOME; else process.env.MERRYMEN_HOME = saved.home; if (saved.url !== undefined) process.env.DATABASE_URL = saved.url; });
const rows = () => { const raw = new DatabaseSync(path.join(home, "speak-days.sqlite"), { readOnly: true }); try { return raw.prepare("SELECT day, who, letters FROM speak_days ORDER BY day, who").all().map((r) => Object.values(r).join(" ")); } finally { raw.close(); } };

test("letters add up, to the last one that is allowed and no further, and whoever is full takes nothing from the others", async () => {
  const limits = { owner: 300, everyone: 1_000 };
  assert.deepEqual(await takeLetters("0xAA", 180, limits, NOON), { ok: true });
  assert.deepEqual(await takeLetters("0xaa", 121, limits, NOON), { ok: false, full: "owner" }, "one too many");
  assert.deepEqual(await takeLetters("0xaa", 120, limits, NOON), { ok: true }, "just enough");
  assert.deepEqual(await takeLetters("0xaa", 1, limits, NOON), { ok: false, full: "owner" });
  assert.deepEqual(await takeLetters("0xbb", 40, limits, NOON), { ok: true });
  assert.deepEqual(rows(), ["2026-12-25 * 340", "2026-12-25 0xaa 300", "2026-12-25 0xbb 40"]);
});
test("everybody together has a day's worth too, and none is none", async () => {
  assert.deepEqual(await takeLetters("0xaa", 60, { owner: 300, everyone: 100 }, NOON), { ok: true }); assert.deepEqual(await takeLetters("0xbb", 60, { owner: 300, everyone: 100 }, NOON), { ok: false, full: "everyone" });
  assert.deepEqual(await takeLetters("0xcc", 1, { owner: 300, everyone: 0 }, NOON), { ok: false, full: "everyone" });
});
test("many sentences at once still stop at the limit", async () => {
  const got = await Promise.all(Array.from({ length: 12 }, () => takeLetters("0xaa", 50, { owner: 210, everyone: 9_999 }, NOON))); assert.equal(got.filter((t) => t.ok).length, 4);
});
test("a new day begins with nothing, and the day before it is gone", async () => {
  await takeLetters("0xaa", 200, { owner: 200, everyone: 999 }, NOON); assert.deepEqual(await takeLetters("0xaa", 200, { owner: 200, everyone: 999 }, NEXT), { ok: true }); assert.deepEqual(rows(), ["2026-12-26 * 200", "2026-12-26 0xaa 200"]);
});
test("a count that cannot be kept throws, and so do letters that are no number", async () => {
  await assert.rejects(takeLetters("0xaa", Number.NaN, { owner: 5, everyone: 5 }, NOON)); await assert.rejects(takeLetters("0xaa", 0, { owner: 5, everyone: 5 }, NOON));
  process.env.MERRYMEN_HOME = "/dev/null/no-such-place"; await assert.rejects(takeLetters("0xaa", 1, { owner: 5, everyone: 5 }, NOON));
});
