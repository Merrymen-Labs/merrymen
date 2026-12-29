/** The whole program on a clock that jumps: it begins, keeps its rounds, says what it missed, survives being killed anywhere, and stops when a record is dead. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { HOUR, MINUTE } from "./calendar";
import { Ledger, type Row, type Said } from "./lines";
import { seed } from "./memory";
import { deadBy } from "./run";
import { START } from "./tape";
import { live, nothing, type Kept, type Prices } from "./world-fixture";

const flat: Prices = { price: (id) => (id === 1 ? 50_000 : 100 + id / 100) }, said = (kept: Kept, k: "patient" | "day") => (kept.rows[k] ?? []).map((r) => JSON.parse(r.line));
const first = seed(), T = START + (first.hour + 1) * HOUR; // The first round the seed can serve: 04:00 UTC.

test("patient, killed and begun again: every line follows the one before, nothing is bought twice, and a round nobody heard is missed", async () => {
  const kept = nothing(), run = (from: number, to: number, p = flat) => live(kept, p, ["patient"], from, to, () => first);
  await run(T - 50 * MINUTE, T + 5 * MINUTE);
  const bought = () => said(kept, "patient").filter((l) => l.kind === "fill" && l.in.endsWith("coins"));
  assert.ok(bought().length > 3, "it holds what is large enough for an order");
  assert.deepEqual(said(kept, "patient").filter((l) => l.kind === "round").map((l) => l.round), ["2026-12-28T04:00Z coins"]);
  assert.ok(kept.memory.has("patient-1"));
  const n = bought().length;
  await run(T + 6 * MINUTE, T + 15 * MINUTE);
  assert.equal(bought().length, n, "the same round is not made again");
  const { ledgers } = await run(T + 9 * HOUR, T + 9 * HOUR + 10 * MINUTE), { s } = ledgers.patient!;
  assert.deepEqual([...s.rounds], [["2026-12-28T04:00Z coins", "round"], ["2026-12-28T08:00Z coins", "missed"], ["2026-12-28T12:00Z coins", "missed"]]);
  assert.ok(said(kept, "patient").some((l) => l.kind === "funding" && l.pays.big), "the hours in between are paid for");
});
test("killed after any line, it goes on from there", async () => {
  const whole = nothing();
  await live(whole, flat, ["patient"], T - 30 * MINUTE, T + 5 * MINUTE, () => first);
  const rows = whole.rows.patient!, at = rows.findIndex((r) => r.kind === "fill" && r.line.includes("coins"));
  for (const cut of [1, 2, at + 1, at + 2]) {
    const kept: Kept = { rows: { patient: rows.slice(0, cut) }, memory: new Map() }, { ledgers } = await live(kept, flat, ["patient"], T - 10 * MINUTE + (cut > 3 ? 11 * MINUTE : 0), T + 15 * MINUTE, () => first);
    const big = ledgers.patient!.s.accounts.big.units, all = rows.reduce((l, r) => { l.read([r]); return l; }, new Ledger("patient", Date.now, () => {})).s.accounts.big.units;
    assert.deepEqual(Object.keys(big).sort(), Object.keys(all).sort());
    for (const m in all) assert.ok(Math.abs(big[m]! / all[m]! - 1) < 0.02, `after ${cut} lines: ${m} ${big[m]} ${all[m]}`);
    assert.deepEqual([ledgers.patient!.s.accounts.spy.trades, ledgers.patient!.s.rounds.size], [1, 1]);
  }
});
test("without prices the round is missed and nothing is invented", async () => {
  const kept = nothing();
  await live(kept, { ...flat, silent: (u) => u.includes("candles") }, ["patient"], T + 3.4 * HOUR, T + 4.4 * HOUR, () => first);
  assert.deepEqual(said(kept, "patient").filter((l) => l.kind !== "mark" && l.kind !== "begin" && l.in !== "only held").map((l) => [l.kind, l.why]), [["missed", "the prices were not there in time"]]);
  assert.equal(kept.memory.has("patient-1"), false);
});
test("a market that stays closed for two days is settled at its last price", async () => {
  const kept = nothing(), shut: Prices = { ...flat, closed: (id, ms) => id === 26 && ms > T + 10 * MINUTE };
  await live(kept, shut, ["day"], T, T + 5 * MINUTE);
  for (const h of [1, 48, 50]) await live(kept, shut, ["day"], T + h * HOUR, T + h * HOUR + 3 * MINUTE);
  const settled = said(kept, "day").filter((l) => l.kind === "settle");
  assert.deepEqual(settled.map((l) => [l.account, l.name, l.at.slice(0, 13)]), [["spy", "SPY", "2026-12-30T06"]]);
});

const record = (key: "patient" | "results", worths: number[], more: Said[] = []) => {
  const rows: Row[] = [], l = new Ledger(key, () => T, (r) => rows.push(r));
  l.open();
  for (const x of more) l.add(x);
  for (const big of worths) l.add({ kind: "mark", px: {}, worth: { big, small: 300, spy: 1_000, btc: 1_000 } });
  return l;
};
test("a record is dead at its fall, or when it brought too little for what was tested, and not before", () => {
  const YEAR = 365.25 * 24 * HOUR, fill: Said = { kind: "fill", in: "r", account: "big", market: 1, name: "BTC", side: "buy", wanted: 1, filled: 1, got: [[1, 1]], mark: 1, why: "" }, trades = Array(1_000).fill(fill) as Said[];
  assert.equal(deadBy("patient", record("patient", [1_100, 903]).s, T), null);
  assert.equal(deadBy("patient", record("patient", [1_100, 901]).s, T)?.why, "fall");
  assert.equal(deadBy("patient", record("patient", [930], trades).s, T + 0.99 * YEAR), null, "less than a year");
  assert.equal(deadBy("patient", record("patient", [930], trades).s, T + 1.01 * YEAR)?.why, undefined);
  assert.equal(deadBy("patient", record("patient", [930], trades).s, T + 1.8 * YEAR)?.why, "too-little");
  const jumps = Array.from({ length: 40 }, (_, k): Said => ({ kind: "signal", name: `S${k}`, market: 1, e: "2027-01-05", filed: "", x: 4, go: true, dir: 1, first: "2027-01-06" }));
  assert.equal(deadBy("results", record("results", [970], jumps.slice(1)).s, T), null);
  assert.equal(deadBy("results", record("results", [970], jumps).s, T)?.why, "too-little");
});
test("a dead record gives back what it holds, makes no round any more and is still valued", async () => {
  const kept = nothing();
  await live(kept, flat, ["patient"], T - 30 * MINUTE, T + 5 * MINUTE, () => first);
  const l = new Ledger("patient", () => T + 20 * MINUTE, (r) => { kept.rows.patient!.push(r); });
  l.read(kept.rows.patient!);
  l.add({ kind: "mark", px: {}, worth: { big: 1, small: 1, spy: 1_000, btc: 1_000 } });
  const { ledgers } = await live(kept, flat, ["patient"], T + HOUR, T + 4 * HOUR + 30 * MINUTE, () => first), { s } = ledgers.patient!;
  assert.equal(s.dead?.why, "fall");
  assert.deepEqual([s.accounts.big.units, s.accounts.small.units, s.rounds.size], [{}, {}, 1]);
  assert.ok(s.accounts.spy.units[26] && s.curve.length > 3);
});
test("when the venue begins to take a fee, every order pays it", async () => {
  const kept = nothing(), { ledgers } = await live(kept, { ...flat, fee: "0.0500" }, ["patient"], T - 30 * MINUTE, T + 5 * MINUTE, () => first), fills = said(kept, "patient").filter((l) => l.kind === "fill");
  assert.ok(fills.length > 3 && fills.every((l) => Math.abs(l.fee / l.got.reduce((s: number, [p, q]: [number, number]) => s + p * q, 0) - 0.0005) < 1e-6));
  const { big } = ledgers.patient!.s.accounts, paid = fills.filter((l) => l.account === "big").reduce((s, l) => s + l.fee, 0);
  assert.ok(paid > 0 && big.cost > paid && big.worth < big.start - paid);
});
