/** The jump on results: which close belongs to a filing, how far is far, what is held, and four mornings with the whole program. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MINUTE, opening, session } from "./calendar";
import { closesOf, events, jump, sessionOf, weights } from "./results";
import { live, nothing, type Prices } from "./world-fixture";

test("the first close after a filing: after the bell it is the next day's, on a half day the bell is at one", () => {
  assert.deepEqual(["2026-10-28T19:59:00Z", "2026-10-28T20:00:00Z", "2026-10-30T21:00:00Z", "2026-11-27T17:59:00Z", "2026-11-27T18:00:00Z"].map(sessionOf), ["2026-10-28", "2026-10-29", "2026-11-02", "2026-11-27", "2026-11-30"]);
  assert.deepEqual(events(["2026-11-20T21:30:00Z", "2026-10-28T20:04:00Z", "2026-10-30T21:00:00Z"]).map((x) => x.e), ["2026-10-29", "2026-11-23"], "a second one within ten sessions belongs to the first");
});
test("a jump is measured in usual days against the index, and not at all with a price missing", () => {
  const days = Array.from({ length: 80 }, (_, i) => session("2026-06-01", i + 1)), e = days.at(-1)!;
  const chart = (last: number, leave = -1) => { let c = 100; const close = days.map((_, i) => (c *= i === 79 ? 1 + last : 1 + (i % 2 ? 0.01 : -0.01))); return { chart: { result: [{ timestamp: days.map((d) => opening(d) / 1_000), indicators: { quote: [{ close: close.map((x, i) => (i === leave ? null : x)) }] } }] } }; };
  assert.ok(Math.abs(jump(closesOf(chart(0.05)), closesOf(chart(0.01)), e) - 4) < 0.02);
  assert.ok(Number.isNaN(jump(closesOf(chart(0.05, 78)), closesOf(chart(0.01)), e)), "no close of the day before");
  assert.ok(Number.isNaN(jump(closesOf(chart(0.05)), closesOf(chart(0.01, 79)), e)), "no close of the index");
});
test("a quarter of the money a share, less with more than two on a side, and the index against the rest", () => {
  const s = (market: number, dir: number) => ({ market, dir });
  assert.deepEqual(weights([]), {});
  assert.deepEqual(weights([s(10, 1)]), { 10: 0.25, 26: -0.25 });
  assert.deepEqual(weights([s(10, 1), s(11, -1)]), { 10: 0.25, 11: -0.25, 26: 0 });
  assert.deepEqual(weights([s(10, 1), s(11, 1), s(12, 1), s(13, 1)]), { 10: 0.125, 11: 0.125, 12: 0.125, 13: 0.125, 26: -0.5 });
});

/** AAPL files on the evening of the 11th and jumps on the 12th. */
const E = "2027-01-12", WORLD: Prices = { price: (id) => (id === 10 ? 200 : 100), filed: { 320193: ["2027-01-11T21:30:00.000Z"] }, closes: (name, day) => (name === "AAPL" ? 100 + (day >= E ? 8 : 0) : 100) + (Date.parse(day) / 86_400_000) % 2 };
const morning = (kept: ReturnType<typeof nothing>, n: number, w: Prices = WORLD, late = 0) => { const t = opening(session(E, n)); return live(kept, w, ["results"], t - 20 * MINUTE + late, t + 25 * MINUTE + late); };
test("in at the opening after the jump, held for three, out at the third opening after it, though the program is gone in between", async () => {
  const kept = nothing(), held: unknown[] = [];
  for (const n of [1, 2, 3, 4]) { const { ledgers } = await morning(kept, n); const { s } = ledgers.results!; held.push(Object.fromEntries(Object.entries(s.accounts.big.units).map(([m, u]) => [m, Math.round(u * 100) / 100]))); }
  assert.deepEqual(held, [{ 10: 1.25, 26: -2.5 }, { 10: 1.25, 26: -2.5 }, { 10: 1.25, 26: -2.5 }, {}]);
  const { s } = (await morning(kept, 5)).ledgers.results!;
  assert.deepEqual([[...s.rounds.values()], s.signals.map((x) => [x.name, x.e, x.go, x.dir, x.first])], [Array(5).fill("round"), [["AAPL", E, true, 1, session(E, 1)]]]);
  assert.ok(s.accounts.big.worth < 1_000 && s.accounts.big.worth > 998, "what it cost at the book, and funding");
});
test("an entry that was not made at its own opening is missed for good, and says so", async () => {
  const kept = nothing(), { ledgers } = await morning(kept, 1, { ...WORLD, silent: (u) => u.includes("market_id=10&") });
  assert.deepEqual(ledgers.results!.s.accounts.big.units, {}, "the hedge that was bought for it is gone again");
  const kinds = kept.rows.results!.map((r) => JSON.parse(r.line)).filter((l) => l.kind === "note").map((l) => l.say);
  assert.deepEqual(kinds, ["the entry in AAPL could not be made at the opening: missed for good"]);
  assert.deepEqual((await morning(kept, 2)).ledgers.results!.s.accounts.big.units, {});
});
test("a morning nobody was there is missed, and what should have been sold is sold when somebody is there again", async () => {
  const kept = nothing();
  await morning(kept, 1);
  const { s } = (await morning(kept, 4, WORLD, 60 * MINUTE)).ledgers.results!;
  assert.deepEqual([...s.rounds.values()], ["round", "missed", "missed", "missed"]);
  assert.deepEqual(s.accounts.big.units, {});
  assert.ok([...s.done].some((x) => x.startsWith("after a pause")));
});
