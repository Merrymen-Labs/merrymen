/** The day rule: its lines, its sides, its size, and one morning with the whole program. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MINUTE, opening, session } from "./calendar";
import { decide, digest, grid, type Lines, type Past } from "./day";
import type { Candle } from "./venue";
import { live, nothing } from "./world-fixture";

const DAY = "2027-01-28", days = Array.from({ length: 20 }, (_, i) => session(DAY, i - 20));
const minutes = (day: string, price: (m: number) => number, leave: number[] = []): Candle[] => Array.from({ length: 390 }, (_, m): Candle => [opening(day) + m * MINUTE, price(m), price(m), price(m), price(m), 100]).filter((_, m) => !leave.includes(m));
/** Twenty days that end 1 % away from their opening, up and down by turns. */
const past: Past = Object.fromEntries(days.map((d, i) => [d, digest(grid(minutes(d, (m) => 100 * (1 + ((i % 2 ? 1 : -1) * 0.01 * m) / 389)), d)!, d)]));
const today = (price: (m: number) => number, k: number, p: Past = past) => decide(p, grid(minutes(DAY, price), DAY, k)!, DAY, k) as Lines;

test("above the line and above the day's average: long; below both: short; between them nothing", () => {
  const up = today((m) => 101 + 0.02 * m, 60), down = today((m) => 101 - 0.05 * m, 60), quiet = today(() => 101, 60);
  assert.deepEqual([up.dir, down.dir, quiet.dir], [1, -1, 0]);
  assert.equal(up.first, 101);
  assert.ok(Math.abs(up.upper / 101 - 1 - 0.01 * (59 / 389)) < 1e-9, "as far as it usually was at that minute");
  const back = today((m) => (m < 50 ? 103 : 102), 60);
  assert.equal(back.dir, 0, "above the line, but below the average");
});
test("the size is 2 % by the usual swing, and never more than four times", () => {
  assert.ok(Math.abs(today(() => 101, 60).lever - 1) < 0.05);
  const still: Past = Object.fromEntries(days.map((d, i) => [d, { ...past[d]!, c: 100 + 0.01 * (i % 2) }]));
  assert.equal(today(() => 101, 60, still).lever, 4);
});
test("a day missing among the last fifteen, or yesterday: it says why and stays out", () => {
  const without = (d: string) => { const { [d]: _, ...rest } = past; return rest; };
  assert.deepEqual([today(() => 101, 60, without(days.at(-1)!)), today(() => 101, 60, without(days.at(-5)!)), today(() => 101, 60, Object.fromEntries(Object.entries(past).slice(-10)))].map((x) => (x as unknown as { why: string }).why), ["yesterday is missing", "a day of the last fifteen is missing", "too few days"]);
});
test("a minute without a trade carries the last price and no weight; a day without any is no day", () => {
  const g = grid(minutes(DAY, (m) => 100 + m, [0, 3]), DAY, 5)!;
  assert.deepEqual(g.map((x) => [x[3], x[4]]), [[101, 0], [101, 100], [102, 100], [102, 0], [104, 100]]);
  assert.equal(grid([], DAY), null);
});

test("a morning at the venue: what broke out is bought, what is silent stands aside, and nothing is left overnight", async () => {
  const kept = nothing(), open = opening(DAY), price = (id: number, ms: number) => { const m = (ms - open) / MINUTE; return 100 * (1 + 0.004 * Math.sin(ms / 7e6 + id)) * (id === 26 && m > 0 ? 1 + 0.0004 * m : 1); };
  const { ledgers: first } = await live(kept, { price, silent: (u, ms) => ms > open && u.includes("market_id=40&") }, ["day"], open - 40 * MINUTE, open + 61 * MINUTE);
  const s = first.day!.s, lines = kept.rows.day!.map((r) => JSON.parse(r.line)).filter((l) => l.kind === "round");
  assert.deepEqual([...s.rounds.keys()], [`${DAY} 10:00`, `${DAY} 10:30`]);
  assert.ok(s.accounts.big.units[26]! > 0 && s.accounts.big.units[40] === undefined);
  assert.equal(typeof lines[0].said.XAU, "string");
  await live(kept, { price, silent: (u, ms) => ms > open + 65 * MINUTE && u.includes("resolution=1m") }, ["day"], open + 80 * MINUTE, open + 95 * MINUTE);
  const mute = kept.rows.day!.map((r) => JSON.parse(r.line)).find((l) => l.kind === "missed" && l.round === `${DAY} 11:00`);
  assert.match(mute?.why, /it was tried, and could not be made/, "nobody answered for any of the five: that look is missed");
  const { ledgers } = await live(kept, { price }, ["day"], open + 389 * MINUTE, open + 395 * MINUTE), d = ledgers.day!.s;
  assert.deepEqual([d.rounds.get(`${DAY} 11:00`), d.rounds.get(`${DAY} close`), d.accounts.big.units, d.accounts.small.units], ["missed", "round", {}, {}]);
});
