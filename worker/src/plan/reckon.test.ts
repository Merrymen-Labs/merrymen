/** The flat price's arithmetic and its settings, as a table: what was paid, and until when that lasts. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { reckon, runningAfter, type PlanFacts, type PlanRules } from "./reckon";
import { DAY, dayOf, planBootLine, planSettingsOf, usd6Of } from "./settings";

const T0 = 1_800_000_000; // the first real buy, unless a case says otherwise
const day = (n: number) => T0 + n * DAY;
const usd = (n: number) => BigInt(Math.round(n * 1e6));
let nr = 0;
const pay = (atDay: number, dollars: number) => ({ at: day(atDay), block: 1_000 + nr, logIndex: nr++, usd6: usd(dollars) });
const facts = (o: Partial<PlanFacts> = {}): PlanFacts => ({ firstBuyAt: T0, knownSince: T0 - DAY, payments: [], ...o });
const rules = (o: Partial<PlanRules> = {}): PlanRules => ({ freeDays: 7, noticeDays: 30, since: null, prices: [{ from: 0, usd6: usd(15), days: 30 }], standstills: [], ...o });

describe("paid until when", () => {
  const table: [string, PlanFacts, PlanRules, number, { state: string; until: number | null; periods?: number; credit?: number }][] = [
    ["before the first real buy the free days have not begun", facts({ firstBuyAt: null }), rules(), 400, { state: "free", until: null }],
    ["the first week costs nothing", facts(), rules(), 3, { state: "free", until: day(7) }],
    ["to the second", facts(), rules(), 7, { state: "resting", until: day(7) }],
    ["nobody paid", facts(), rules(), 8, { state: "resting", until: day(7) }],
    ["paid in the free week: it goes on from the week's end", facts({ payments: [pay(2, 15)] }), rules(), 20, { state: "paid", until: day(37), periods: 1 }],
    ["paid before the first buy: it begins after the free week", facts({ payments: [pay(-3, 15)] }), rules(), 20, { state: "paid", until: day(37), periods: 1 }],
    ["paid after the end: from the payment on, not from the end", facts({ payments: [pay(12, 15)] }), rules(), 13, { state: "paid", until: day(42), periods: 1 }],
    ["paid early: nothing is lost", facts({ payments: [pay(2, 15), pay(30, 15)] }), rules(), 31, { state: "paid", until: day(67), periods: 2 }],
    ["it ends, and one that has paid once rests like any other", facts({ payments: [pay(2, 15)] }), rules(), 37, { state: "resting", until: day(37), periods: 1 }],
    ["less than a period is credit", facts({ payments: [pay(2, 14.99)] }), rules(), 8, { state: "resting", until: day(7), periods: 0, credit: 14.99 }],
    ["and the rest makes it whole, from then on", facts({ payments: [pay(2, 14.99), pay(9, 0.01)] }), rules(), 10, { state: "paid", until: day(39), periods: 1, credit: 0 }],
    ["more than a period: whole ones, the rest stays", facts({ payments: [pay(2, 40)] }), rules(), 8, { state: "paid", until: day(67), periods: 2, credit: 10 }],
    ["a payment of a time to come is not counted yet", facts({ payments: [pay(20, 15)] }), rules(), 10, { state: "resting", until: day(7), periods: 0, credit: 0 }],

    ["an agent from before the start day is free until then and the notice", facts({ knownSince: day(-90), firstBuyAt: day(-80) }), rules({ since: day(0) }), 29, { state: "free", until: day(30) }],
    ["and no longer", facts({ knownSince: day(-90), firstBuyAt: day(-80) }), rules({ since: day(0) }), 30, { state: "resting", until: day(30) }],
    ["one that first buys near the end of the notice has its whole week", facts({ knownSince: day(-90), firstBuyAt: day(28) }), rules({ since: day(0) }), 31, { state: "free", until: day(35) }],
    ["one that came after the start day has its week", facts({ knownSince: day(1), firstBuyAt: day(2) }), rules({ since: day(0) }), 8, { state: "free", until: day(9) }],
    ["one of which nobody knows since when it is there has its week", facts({ knownSince: null }), rules({ since: day(-1) }), 8, { state: "resting", until: day(7) }],

    ["the price went up while the payment was on its way: it counts at the old one", facts({ payments: [pay(10.01, 15)] }), rules({ prices: [{ from: 0, usd6: usd(15), days: 30 }, { from: day(10), usd6: usd(20), days: 30 }] }), 11, { state: "paid", until: day(40.01), periods: 1, credit: 0 }],
    ["three days later it is credit", facts({ payments: [pay(13, 15)] }), rules({ prices: [{ from: 0, usd6: usd(15), days: 30 }, { from: day(10), usd6: usd(20), days: 30 }] }), 14, { state: "resting", until: day(7), periods: 0, credit: 15 }],
    ["what was paid at the old price stays paid", facts({ payments: [pay(2, 30)] }), rules({ prices: [{ from: 0, usd6: usd(15), days: 30 }, { from: day(10), usd6: usd(20), days: 30 }] }), 60, { state: "paid", until: day(67), periods: 2 }],
    ["the price went down: the credit covers it from that day on", facts({ payments: [pay(2, 12)] }), rules({ prices: [{ from: 0, usd6: usd(15), days: 30 }, { from: day(10), usd6: usd(10), days: 30 }] }), 11, { state: "paid", until: day(40), periods: 1, credit: 2 }],
    ["another length at the same price: the one with more days for the money", facts({ payments: [pay(10.01, 15)] }), rules({ prices: [{ from: 0, usd6: usd(15), days: 30 }, { from: day(10), usd6: usd(15), days: 20 }] }), 11, { state: "paid", until: day(40.01), periods: 1 }],

    ["three days of standstill in a paid time are added", facts({ payments: [pay(2, 15)] }), rules({ standstills: [{ from: day(15), to: day(18) }] }), 38, { state: "paid", until: day(40) }],
    ["in the free week too", facts(), rules({ standstills: [{ from: day(3), to: day(5) }] }), 8, { state: "free", until: day(9) }],
    ["one from before the payment adds nothing to it", facts({ payments: [pay(12, 15)] }), rules({ standstills: [{ from: day(9), to: day(11) }] }), 13, { state: "paid", until: day(42) }],
    ["one that is still going on keeps everybody where they are", facts({ payments: [pay(2, 15)] }), rules({ standstills: [{ from: day(36), to: day(50) }] }), 50, { state: "paid", until: day(51) }],
    ["two that overlap are one", facts({ payments: [pay(2, 15)] }), rules({ standstills: [{ from: day(15), to: day(18) }, { from: day(16), to: day(19) }] }), 38, { state: "paid", until: day(41) }],
    ["one after the end does not wake anybody", facts(), rules({ standstills: [{ from: day(8), to: day(9) }] }), 10, { state: "resting", until: day(7) }],
  ];
  for (const [name, f, r, at, want] of table) {
    it(name, () => {
      const got = reckon(f, r, day(at));
      assert.equal(got.state, want.state);
      assert.equal(got.until, want.until);
      if (want.periods !== undefined) assert.equal(got.periods, want.periods);
      if (want.credit !== undefined) assert.equal(got.creditUsd6, usd(want.credit));
    });
  }
  it("the same payments in any order come to the same day", () => {
    const p = [pay(2, 7), pay(9, 8), pay(20, 15), pay(21, 3)];
    const one = reckon(facts({ payments: p }), rules(), day(30));
    assert.deepEqual(reckon(facts({ payments: [...p].reverse() }), rules(), day(30)), one);
  });
  it("running time leaves a standstill out, also one that had begun before", () => {
    assert.equal(runningAfter(100, 50, [{ from: 90, to: 110 }, { from: 120, to: 140 }]), 180);
    assert.equal(runningAfter(100, 50, []), 150);
  });
});

describe("the settings of the flat price", () => {
  const TO = "0x1111111111111111111111111111111111111111";
  const env = (o: Record<string, string> = {}) => ({ MERRYMEN_HOSTED: "1", DATABASE_URL: "postgres://x", MERRYMEN_PLAN: "on", MERRYMEN_PLAN_ADDRESS: TO, MERRYMEN_PLAN_SINCE: "2027-02-01", ...o });
  it("is off unless somebody turns it on, and says nothing then", () => {
    for (const e of [{}, { MERRYMEN_PLAN: "" }, { MERRYMEN_PLAN: "off" }]) {
      const s = planSettingsOf({ ...env(), MERRYMEN_PLAN: undefined, ...e });
      assert.equal(s.mode, "off");
      assert.equal(planBootLine(s), null);
    }
  });
  it("reads what is set, and has a usual figure for what is not", () => {
    const s = planSettingsOf(env());
    assert.deepEqual({ ...s, priceUsd6: Number(s.priceUsd6) }, { mode: "on", why: null, priceUsd6: 15_000_000, days: 30, freeDays: 7, noticeDays: 30, since: Date.UTC(2027, 1, 1) / 1000, addresses: [TO] });
    const t = planSettingsOf(env({ MERRYMEN_PLAN: " Watch ", MERRYMEN_PLAN_USD: "19.99", MERRYMEN_PLAN_DAYS: "28", MERRYMEN_PLAN_FREE_DAYS: "0", MERRYMEN_PLAN_NOTICE_DAYS: "60", MERRYMEN_PLAN_SINCE: "" }));
    assert.deepEqual([t.mode, t.priceUsd6, t.days, t.freeDays, t.noticeDays, t.since], ["watch", 19_990_000n, 28, 0, 60, null]);
  });
  it("on without a start day only watches", () => {
    for (const since of ["", "2027-02-30", "tomorrow"]) {
      const s = planSettingsOf(env({ MERRYMEN_PLAN_SINCE: since }));
      assert.equal(s.mode, "watch");
      assert.match(planBootLine(s)!, /watch/);
    }
  });
  it("a value nobody can read turns it off and says which one, never what it was", () => {
    const wrong: [string, string][] = [["MERRYMEN_PLAN", "yes"], ["MERRYMEN_PLAN_USD", "free"], ["MERRYMEN_PLAN_USD", "0"], ["MERRYMEN_PLAN_USD", "1500"], ["MERRYMEN_PLAN_DAYS", "0"], ["MERRYMEN_PLAN_FREE_DAYS", "-1"],
      ["MERRYMEN_PLAN_NOTICE_DAYS", "a month"], ["MERRYMEN_PLAN_ADDRESS", ""], ["MERRYMEN_PLAN_ADDRESS", "0x12"], ["MERRYMEN_PLAN_ADDRESS", `0x${"0".repeat(40)}`], ["MERRYMEN_PLAN_ADDRESS", "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168"],
      // One wrong letter in an address that says how it is spelled.
      ["MERRYMEN_PLAN_ADDRESS", "0x5FC5360D0400a0Fd4f2af552ADD042D716F1d169"]];
    for (const [name, value] of wrong) {
      const s = planSettingsOf(env({ [name]: value }));
      assert.equal(s.mode, "off", `${name}=${value}`);
      assert.match(planBootLine(s)!, new RegExp(name));
    }
  });
  it("is off for whoever runs their own, whatever is set", () => {
    assert.equal(planSettingsOf(env({ MERRYMEN_HOSTED: "0" })).mode, "off");
    assert.equal(planSettingsOf(env({ DATABASE_URL: "" })).mode, "off");
  });
  it("an earlier address still counts, new payments go to the first", () => {
    const old = "0x2222222222222222222222222222222222222222";
    assert.deepEqual(planSettingsOf(env({ MERRYMEN_PLAN_ADDRESS: `${TO}, ${old},${TO}` })).addresses, [TO, old]);
  });
  it("knows prices and days", () => {
    assert.deepEqual(["15", "0.01", "15.5", "15.1234567", "1e3", "-1", ""].map(usd6Of), [15_000_000n, 10_000n, 15_500_000n, null, null, null, null]);
    assert.equal(dayOf("2027-02-01"), Date.UTC(2027, 1, 1) / 1000);
    assert.equal(dayOf("2027-13-01"), null);
  });
});
