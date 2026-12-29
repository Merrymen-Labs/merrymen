/**
 * The worker's real sentences are rendered here and read back. A reworded one
 * over there fails here, instead of an agent going quiet for "no reason".
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { MODE_EMPTIED_REMEDY, modeEmptiedFact } from "../../../worker/src/idle-notice";
import { renderWhy, type Why } from "../../../worker/src/strategies/reasons";
import { TRENCH_FEED_DOWN_NOTICE, TRENCH_FEED_OUTAGE_NOTICE, TRENCH_NOTHING_PASSES_NOTICE } from "../../../worker/src/trencher-brain";
import { OPENINGS, reasonIn, standing, stocksShut, type StillSo } from "./why-quiet-said";
import type { WhyCode } from "./why-quiet";

const WORKER = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../worker/src");
const WEDNESDAY = Date.UTC(2026, 11, 23, 15) / 1000;
const SATURDAY = Date.UTC(2026, 11, 26, 15) / 1000;
const HOUR = 3600;

const IDLE: ReadonlyArray<[Why, WhyCode | null]> = [
  [{ code: "all-legs-stale", legs: 24, paused: 0, marketShut: true }, "market-shut"],
  [{ code: "all-legs-stale", legs: 1, paused: 1, marketShut: true }, "market-shut"],
  [{ code: "all-legs-stale", legs: 3, paused: 0, marketShut: false }, "prices-stuck"],
  [{ code: "all-legs-stale", legs: 3, paused: 2 }, "prices-old"],
  [{ code: "budget-spent", capRaw: 25_000_000n }, "day-spent"],
  [{ code: "budget-spent", capRaw: 25_000_000n, waits: true }, "day-spent"],
  [{ code: "ops-spent" }, "trades-spent"],
  [{ code: "holding-unread", holdings: 1 }, "coin-unread"],
  [{ code: "holding-unread", holdings: 3 }, "coin-unread"],
  [{ code: "funding-unproved" }, "first-money-checked"],
  [{ code: "legs-locked", legs: 1, locked: 1 }, "coins-locked"],
  [{ code: "legs-locked", legs: 5, locked: 2 }, "coins-locked"],
  [{ code: "under-one-buy", cashRaw: 3_000_000n, needRaw: 5_000_000n, vaultRaw: 0n }, "too-little-cash"],
  [{ code: "under-one-buy", cashRaw: 3_000_000n, needRaw: 5_000_000n, vaultRaw: 9_000_000n }, "fetching-cash"],
  [{ code: "model-held", held: 4, considered: 4, dropped: 0 }, "looked-and-held"],
  [{ code: "model-held", held: 1, considered: 3, dropped: 2 }, "looked-and-held"],
  [{ code: "model-held", held: 0, considered: 2, dropped: 2 }, "turned-back"],
  [{ code: "trench-saving", no: "day-done", max: 2 }, "savings-day"],
  [{ code: "trench-saving", no: "day-done", max: 1 }, "savings-day"],
  [{ code: "trench-saving", no: "network-dear", max: 2 }, "savings-network"],
  [{ code: "trench-saving", no: "day-unread", max: 2 }, "savings-unread"],
  [{ code: "trench-saving", no: "network-unread", max: 2 }, "savings-unread"],
  [{ code: "trench-saving", no: "coins", max: 2 }, "savings-coins"],
  // Its end is written as well, so attention.ts judges the pair.
  [{ code: "breaker-tripped", limitBps: 2_000 }, null],
];

test("every reason a strategy gives for buying nothing is recognised, in both of its wordings", () => {
  for (const [reason, code] of IDLE) {
    for (const audience of ["owner", "public"] as const) {
      const line = renderWhy(reason, audience);
      assert.equal(reasonIn(line), code, line);
      assert.ok(OPENINGS.some((o) => line.startsWith(o)), line);
    }
  }
  for (const mode of ["stocks", "crypto"] as const) {
    const line = `${modeEmptiedFact(mode, (m) => (m === "all" ? 2 : 0))}. ${MODE_EMPTIED_REMEDY}`;
    assert.equal(reasonIn(line), "nothing-fits", line);
    assert.ok(OPENINGS.some((o) => line.startsWith(o)), line);
  }
});

/** Both ways: a reason added to a strategy and not above, or above and no longer given. */
test("the reasons above are the ones strategies give, all of them", () => {
  const given = new Set<string>();
  const files = [...["steady-basket", "even-keel", "dip-hunter", "weekend-gap", "trencher", "types"].map((f) => `strategies/${f}.ts`), "strategist/strategy.ts"];
  for (const file of files) {
    const text = readFileSync(path.join(WORKER, file), "utf8");
    // Handed back at once, chosen between first, or the reasons every strategy shares.
    for (const part of text.matchAll(/\bidle: \{\s*code: "[a-z-]+"|const idle: Why \| undefined =.*?return idle|export function (?:entryBrake|breakerIdle)\b.*?\n\}/gs)) {
      for (const [, code] of part[0].matchAll(/code: "([a-z-]+)"/g)) given.add(code!);
    }
  }
  assert.deepEqual([...given].sort(), [...new Set(IDLE.map(([reason]) => reason.code))].sort());
});

test("the coin hunter's own notices are recognised, and are still written as they are here", () => {
  assert.equal(reasonIn(`Trencher: ${TRENCH_NOTHING_PASSES_NOTICE}`), "no-coin-passed");
  assert.equal(reasonIn(`Trencher: ${TRENCH_FEED_OUTAGE_NOTICE}`), "some-coins-unread");
  assert.equal(reasonIn(`Trencher: ${TRENCH_FEED_DOWN_NOTICE}`), "coins-unread");
  const worker = readFileSync(path.join(WORKER, "index.ts"), "utf8");
  assert.match(worker, /addEvent\(agentId, "warn", `Trencher: \$\{message\}`\)/);
  for (const [notice, code] of [
    ["Autonomous discovery could not verify its pool or custody data. Retrying; no new token authorized.", "coins-unread"],
    ["Brain is not connected, so new buys are paused. Automatic exits remain active.", "thinking-failed"],
    ["Reading autonomous Trencher holdings and verifying discovered pools before valuing the portfolio.", "getting-ready"],
  ] as const) {
    assert.ok(worker.includes(notice), notice);
    assert.equal(reasonIn(`Trencher: ${notice}`), code);
  }
});

test("a line this does not know is no reason at all", () => {
  for (const line of ["", "nothing bought", "nothing bought — the moon is full", "Telegram: paused by chat 5", "Trencher: hello", "I said: nothing bought — today's buying budget is spent"]) {
    assert.equal(reasonIn(line), null, line);
    assert.equal(standing({ at: WEDNESDAY, message: line }, { now: WEDNESDAY, assetMode: "all", cash: null }), null);
  }
  assert.equal(standing(null, { now: WEDNESDAY, assetMode: "all", cash: null }), null);
});

test("stocks are shut when the worker says they are", () => {
  // The worker's own rule, still written this way (snapshot.ts).
  const rule = readFileSync(path.join(WORKER, "snapshot.ts"), "utf8");
  assert.match(rule, /const marketShut = \(\(\) => \{\s*const d = new Date\(now \* 1000\);\s*const day = d\.getUTCDay\(\);\s*if \(day === 0 \|\| day === 6\) return true;\s*const minutes = d\.getUTCHours\(\) \* 60 \+ d\.getUTCMinutes\(\);\s*return minutes < 13 \* 60 \+ 30 \|\| minutes >= 20 \* 60;/);
  const at = (day: number, h: number, m: number) => stocksShut(Date.UTC(2026, 11, day, h, m) / 1000);
  assert.deepEqual([at(23, 13, 29), at(23, 13, 30), at(23, 19, 59), at(23, 20, 0), at(26, 15, 0), at(27, 15, 0), at(28, 15, 0)], [true, false, false, true, true, true, false]);
});

const line = (reason: Why, at: number) => ({ at, message: renderWhy(reason) });
const still = (now: number, over: Partial<StillSo> = {}): StillSo => ({ now, assetMode: "all", cash: null, ...over });

test("the market is not still shut on Wednesday afternoon because it was on Saturday", () => {
  const shut = line({ code: "all-legs-stale", legs: 4, paused: 0, marketShut: true }, SATURDAY);
  assert.deepEqual(standing(shut, still(SATURDAY + 20 * HOUR)), { code: "market-shut", at: SATURDAY });
  assert.deepEqual(standing(shut, still(SATURDAY + 40 * HOUR)), { code: "market-shut", at: SATURDAY }, "Monday morning, still before it opens");
  assert.equal(standing(shut, still(SATURDAY + 48 * HOUR)), null, "Monday, open");
  const open = line({ code: "all-legs-stale", legs: 4, paused: 0, marketShut: false }, WEDNESDAY);
  assert.equal(standing(open, still(WEDNESDAY + HOUR))?.code, "prices-stuck");
  assert.equal(standing(open, still(WEDNESDAY + 6 * HOUR)), null, "nobody can say the market is open after it closed");
});

test("a day's money and a day's trades are back after a day, a first deposit after an hour", () => {
  for (const reason of [{ code: "budget-spent", capRaw: 1n }, { code: "ops-spent" }] as Why[]) {
    assert.ok(standing(line(reason, WEDNESDAY), still(WEDNESDAY + 24 * HOUR)));
    assert.equal(standing(line(reason, WEDNESDAY), still(WEDNESDAY + 24 * HOUR + 1)), null);
  }
  assert.ok(standing(line({ code: "funding-unproved" }, WEDNESDAY), still(WEDNESDAY + HOUR)));
  assert.equal(standing(line({ code: "funding-unproved" }, WEDNESDAY), still(WEDNESDAY + HOUR + 1)), null);
});

test("too little money is over once a newer reading covers one buy, and only then", () => {
  const short = line({ code: "under-one-buy", cashRaw: 3_000_000n, needRaw: 1_250_000_000n, vaultRaw: 0n }, WEDNESDAY);
  const week = WEDNESDAY + 6 * 24 * HOUR;
  const says = (cash: StillSo["cash"]) => standing(short, still(week, { cash }))?.code ?? null;
  assert.equal(says({ at: WEDNESDAY + 60, usdg: 1249.99 }), "too-little-cash");
  assert.equal(says({ at: WEDNESDAY + 60, usdg: 1250 }), null);
  assert.equal(says({ at: WEDNESDAY - 60, usdg: 5000 }), "too-little-cash", "an older reading says nothing about now");
  assert.equal(says(null), "too-little-cash", "unread money is not money");
});

test("a basket the owner's choice emptied stays empty while the choice stands", () => {
  const empty = { at: WEDNESDAY, message: `${modeEmptiedFact("stocks", (m) => (m === "all" ? 2 : 0))}. ${MODE_EMPTIED_REMEDY}` };
  const later = WEDNESDAY + 5 * 24 * HOUR;
  assert.equal(standing(empty, still(later, { assetMode: "stocks" }))?.code, "nothing-fits");
  assert.equal(standing(empty, still(later, { assetMode: undefined }))?.code, "nothing-fits", "settings that were not read change nothing");
  for (const assetMode of ["all", "crypto", null]) assert.equal(standing(empty, still(later, { assetMode })), null);
});
