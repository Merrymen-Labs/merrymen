/** The rules stand as they were written (rules.ts), and the learning program says what it said when it was tested (learner.ts). */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TRENCHER_FAST } from "../strategies/trencher";
import { THRIFT } from "../thrift";
import { TRENCH_H1_VOLUME_MIN, TRENCH_VOLUME_MIN } from "../trencher-brain";
import { expects, loadTrees, SIGNS, signsOf, type Moment } from "./learner";
import { isWayId, LONG, LOOK_SEC, RULES, WAY_KEYS, wayId } from "./rules";

/**
 * A CHANGED RULE IS A NEW WAY. When this fails, the rule named here begins again with a hundred dollars and no days, and
 * the old one counts as one more try for good. If that is what is meant, write today's date into the rule and its new
 * print in here.
 */
test("every rule is the one that was written on its day", () => {
  assert.deepEqual(RULES.map((r) => `${r.written} ${wayId(r)}`), [
    "2026-12-25 trencher.3cd8b59403",
    "2026-12-25 trencher-thrift.18156b68a2",
    "2026-12-25 sharp-fall.c6762c0dbe",
    "2026-12-25 learner.48484bdb1c",
    "2026-12-25 coin-flip.611949b7d1",
  ]);
  assert.deepEqual(RULES.map((r) => r.key), [...WAY_KEYS]);
  assert.ok(RULES.every((r) => isWayId(wayId(r))));
  assert.ok(RULES.every((r) => r.out.every === r.every && r.out.looks % r.every === 0 && (r.every === 1 || r.every === LONG)));
});

test("the hunt on paper has the numbers of the hunt", () => {
  for (const key of ["trencher", "trencher-thrift"]) {
    const { numbers: n, out, stake } = RULES.find((r) => r.key === key)!;
    assert.deepEqual([n.minDepth, n.minFdv, n.minAgeSec], [TRENCHER_FAST.minLiquidityUsd, TRENCHER_FAST.minFdvUsd, TRENCHER_FAST.minAgeSec]);
    assert.deepEqual([n.dayVolume, n.hourVolume], [TRENCH_VOLUME_MIN, TRENCH_H1_VOLUME_MIN]);
    assert.deepEqual([out.up, out.down, out.drained], [TRENCHER_FAST.takeProfitBps / 10_000, TRENCHER_FAST.stopLossBps / 10_000, 1 - TRENCHER_FAST.liquidityDrainFraction]);
    // It lets go at the first look after its half hour.
    assert.ok((out.looks - 1) * LOOK_SEC <= TRENCHER_FAST.maxHoldSec && out.looks * LOOK_SEC > TRENCHER_FAST.maxHoldSec);
    assert.equal(stake, 2.5);
  }
  const { numbers: n, inADay } = RULES.find((r) => r.key === "trencher-thrift")!;
  assert.deepEqual([n.maxPoolFee, n.overPoolFee, n.thriftAgeSec, Number(n.networkAtMost) * 10_000, inADay], [THRIFT.maxPoolFee, THRIFT.overPoolFee, THRIFT.minAgeSec, THRIFT.maxNetworkBps, THRIFT.maxBuys]);
});

const trees = loadTrees();
test("the learning program's trees are the ones its rule names", () => {
  const file = readFileSync(new URL("./learner.json", import.meta.url));
  assert.equal(createHash("sha256").update(file).digest("hex").slice(0, 10), RULES.find((r) => r.key === "learner")!.numbers.trees);
  assert.equal(trees.trees.length, 250);
});
test("it says of 60 real looks what the program said that was tested", () => {
  const kept = JSON.parse(readFileSync(new URL("./learner.sample.json", import.meta.url), "utf8")) as [(number | null)[], number][];
  for (const [signs, said] of kept) assert.ok(Math.abs(expects(trees, signs.map((x) => x ?? Number.NaN)) - said) < 1e-5);
  const bar = Number(RULES.find((r) => r.key === "learner")!.numbers.bar), buys = kept.filter(([, said]) => said >= bar).length;
  assert.ok(buys >= 1 && buys < 10, "it would buy few of them");
});
test("the signs of a quiet coin, of a sharp fall, and of a look that was missed", () => {
  const about = { ageHours: 400, fee: 10_000, etherHour: 0, etherDay: 0, hourUtc: 12 }, m = (price: number): Moment => ({ price, own: price, liquidity: 5, depth: 60_000 });
  const quiet = signsOf(Array.from({ length: 361 }, () => m(2)), about);
  assert.equal(quiet.length, SIGNS.length);
  assert.deepEqual(quiet.slice(2, 10), [0, 0, 0, 0, 0, 0, 0, 0]);
  const falling: (Moment | null)[] = Array.from({ length: 30 }, (_, k) => m(k < 25 ? 1 : 1 - (k - 24) * 0.05));
  falling[24] = null;
  const s = signsOf(falling, about);
  assert.ok(Number.isNaN(s[3]) && Number.isNaN(s[5]), "an hour ago and a day ago are not known");
  assert.ok(Math.abs(s[4]! + 0.25) < 1e-9 && Math.abs(s[6]! + 0.25) < 1e-9);
});
