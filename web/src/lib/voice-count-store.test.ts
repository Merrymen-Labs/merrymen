import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, test } from "node:test";
import { takeVoiceTurn } from "./voice-count-store";

const saved = { home: process.env.MERRYMEN_HOME, url: process.env.DATABASE_URL };
const NOON = new Date("2026-12-25T12:00:00Z");
const NEXT = new Date("2026-12-26T00:00:01Z");
let home: string;
before(() => {
  delete process.env.DATABASE_URL;
});
beforeEach(() => {
  if (home) rmSync(home, { recursive: true, force: true });
  home = mkdtempSync(path.join(os.tmpdir(), "merrymen-voice-count-"));
  process.env.MERRYMEN_HOME = home;
});
after(() => {
  rmSync(home, { recursive: true, force: true });
  if (saved.home === undefined) delete process.env.MERRYMEN_HOME;
  else process.env.MERRYMEN_HOME = saved.home;
  if (saved.url !== undefined) process.env.DATABASE_URL = saved.url;
});
const rows = () => {
  const raw = new DatabaseSync(path.join(home, "voice-days.sqlite"), { readOnly: true });
  try {
    return raw.prepare("SELECT day, who, n FROM voice_days ORDER BY day, who").all().map((r) => Object.values(r).join(" "));
  } finally {
    raw.close();
  }
};

test("each owner has a day's worth, and one who is full takes nothing from the others", async () => {
  const limits = { owner: 2, everyone: 10 };
  assert.deepEqual(await takeVoiceTurn("0xAA", limits, NOON), { ok: true });
  assert.deepEqual(await takeVoiceTurn("0xaa", limits, NOON), { ok: true });
  for (let i = 0; i < 5; i++) assert.deepEqual(await takeVoiceTurn("0xaa", limits, NOON), { ok: false, full: "owner" });
  assert.deepEqual(await takeVoiceTurn("0xbb", limits, NOON), { ok: true });
  assert.deepEqual(rows(), ["2026-12-25 * 3", "2026-12-25 0xaa 2", "2026-12-25 0xbb 1"]);
});

test("everybody together has a day's worth too", async () => {
  const limits = { owner: 5, everyone: 2 };
  assert.deepEqual(await takeVoiceTurn("0xaa", limits, NOON), { ok: true });
  assert.deepEqual(await takeVoiceTurn("0xbb", limits, NOON), { ok: true });
  assert.deepEqual(await takeVoiceTurn("0xcc", limits, NOON), { ok: false, full: "everyone" });
});

test("a limit of none lets nobody through, not one", async () => {
  assert.deepEqual(await takeVoiceTurn("0xaa", { owner: 0, everyone: 5 }, NOON), { ok: false, full: "owner" });
  assert.deepEqual(await takeVoiceTurn("0xaa", { owner: 5, everyone: 0 }, NOON), { ok: false, full: "everyone" });
});

test("many presses at once still stop at the limit", async () => {
  const got = await Promise.all(Array.from({ length: 12 }, () => takeVoiceTurn("0xaa", { owner: 4, everyone: 100 }, NOON)));
  assert.equal(got.filter((t) => t.ok).length, 4);
});

test("a new day starts fresh and forgets who spoke the day before", async () => {
  const limits = { owner: 1, everyone: 10 };
  await takeVoiceTurn("0xaa", limits, NOON);
  assert.deepEqual(await takeVoiceTurn("0xaa", limits, NEXT), { ok: true });
  assert.deepEqual(rows(), ["2026-12-26 * 1", "2026-12-26 0xaa 1"]);
});
