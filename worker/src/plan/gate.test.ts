/** Whether an agent is paid for, as the worker reads it, and what follows: new trades rest, everything else goes on. */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { claimCap, countsAsEntry, ENERGY_OFF, energyPlan, shouldTellOwner, shouldTellOwnerSpent } from "../energy";
import { energyEntriesSpent } from "../strategies/types";
import { atRest, dropPlanWord, PLAN_WORD_ENV, planGateNow, planGateOf, writePlanWord, type PlanGate } from "./gate";

const NOW = 1_800_000_000;

describe("the house's word about one agent", () => {
  const word = (o: object) => JSON.stringify({ state: "resting", until: NOW - 60, at: NOW - 100, ...o });
  const table: [string, string | null, PlanGate][] = [
    ["no word at all", null, "paid"],
    ["half a file", '{"state":"resti', "paid"],
    ["no object", '"resting"', "paid"],
    ["null", "null", "paid"],
    ["a word nobody knows", word({ state: "blocked" }), "paid"],
    ["resting, fresh, and the end has come", word({}), "resting"],
    ["to the second", word({ until: NOW }), "resting"],
    ["resting, and the end has not come", word({ until: NOW + 1 }), "paid"],
    ["resting without an end", word({ until: null }), "paid"],
    ["resting with an end that is no number", word({ until: "yesterday" }), "paid"],
    ["resting, an hour old", word({ at: NOW - 3_600 }), "resting"],
    ["resting, older than an hour", word({ at: NOW - 3_601 }), "paid"],
    ["resting, from tomorrow", word({ at: NOW + 86_400 }), "paid"],
    ["resting, nobody says when that was written", word({ at: undefined }), "paid"],
    ["free", word({ state: "free", until: NOW + 100 }), "free"],
    ["free without an end", word({ state: "free", until: null }), "free"],
    ["paid", word({ state: "paid", until: NOW + 100 }), "paid"],
  ];
  for (const [name, raw, want] of table) it(name, () => assert.equal(planGateOf(raw, NOW), want));

  it("without the house's switch it is paid, and no file is looked for", () => {
    const never = () => { throw new Error("read"); };
    for (const env of [{}, { [PLAN_WORD_ENV]: "" }, { [PLAN_WORD_ENV]: "0" }, { MERRYMEN_PLAN: "on" }]) assert.equal(planGateNow("/nowhere", env, NOW, never), "paid");
  });
  it("with it, the word is read from the agent's own home", () => {
    const home = mkdtempSync(path.join(os.tmpdir(), "merrymen-plan-"));
    try {
      const env = { [PLAN_WORD_ENV]: "1" };
      assert.equal(planGateNow(home, env, NOW), "paid");
      writePlanWord(home, { state: "resting", until: NOW - 1, at: NOW });
      assert.equal(planGateNow(home, env, NOW), "resting");
      dropPlanWord(home);
      dropPlanWord(home);
      assert.equal(planGateNow(home, env, NOW), "paid");
    } finally { rmSync(home, { recursive: true, force: true }); }
  });
});

describe("an agent at rest", () => {
  const full = energyPlan({ mode: "enforce", level: "full", counters: { reviews: 3, entries: 1, toldAt: null }, reviewsAllowed: 0, entriesAllowed: 0, nowSec: NOW });
  const low = energyPlan({ mode: "enforce", level: "low", counters: { reviews: 3, entries: 1, toldAt: null }, reviewsAllowed: 288, entriesAllowed: 2, nowSec: NOW });
  const seen = energyPlan({ mode: "observe", level: "low", counters: null, reviewsAllowed: 288, entriesAllowed: 2, nowSec: NOW });

  it("paid or free, the plan is the very same object", () => {
    for (const p of [ENERGY_OFF, full, low, seen]) for (const g of ["paid", "free"] as const) assert.equal(atRest(p, g), p);
  });
  it("opens nothing new, whatever its energy is", () => {
    for (const p of [ENERGY_OFF, full, low, seen]) {
      const r = atRest(p, "resting");
      assert.equal(r.enforce && !r.entries.open, true); // what every producer of a new trade asks (index.ts)
      assert.equal(claimCap(r, "entries", NOW), 0);     // and what the one door for all of them asks
    }
  });
  it("looks at what it holds exactly as before", () => {
    for (const p of [ENERGY_OFF, full, low]) {
      const r = atRest(p, "resting");
      assert.deepEqual(r.reviews, p.reviews);
      assert.equal(claimCap(r, "reviews", NOW), claimCap(p, "reviews", NOW));
    }
    assert.equal(claimCap(atRest(seen, "resting"), "reviews", NOW), null); // observing refuses nobody
  });
  it("says nothing about energy, which is not the reason", () => {
    const r = atRest(low, "resting");
    const hint = { energy: { entriesLeft: r.entries.left! } };
    assert.equal(energyEntriesSpent(hint), true);
    assert.equal(hint.energy.entriesLeft < 0, true);
    assert.equal(low.entries.left! >= 0, true);
    assert.equal(shouldTellOwner(r, true) || shouldTellOwnerSpent(r), false);
  });
  it("a payment ends the rest, also when the energy could not be read in between", () => {
    for (const p of [ENERGY_OFF, full, low, seen]) {
      assert.equal(atRest(atRest(p, "resting"), "paid"), p);
      assert.equal(atRest(atRest(atRest(p, "resting"), "resting"), "free"), p);
    }
  });
  it("a sale, a close, a stop and money put aside are no new trade: the gate is not asked about them", () => {
    assert.equal(countsAsEntry("swap", true), false);
    assert.equal(countsAsEntry("perp-order", true), false);
    assert.equal(countsAsEntry("curve-trade", false, true), false);
    assert.equal(countsAsEntry("vault-deposit", false), false);
    assert.equal(countsAsEntry("swap", false), true);
  });
});
