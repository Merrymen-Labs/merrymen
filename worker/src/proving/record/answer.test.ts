import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, utc } from "./calendar";
import { recordAnswer, summary } from "./answer";
import { Ledger, type Said } from "./lines";
import type { Standing } from "./store";

const T = Date.UTC(2027, 0, 5), fill = (account: "big" | "small", side: "buy" | "sell", market: number, name: string, size: number, price: number, mark: number): Said => ({ kind: "fill", in: "r1", account, market, name, side, wanted: size, filled: size, got: [[price, size]], mark, why: "a test" });
function kept(hours: number, dead = false): Standing {
  let now = T;
  const l = new Ledger("patient", () => now, () => {});
  l.open();
  l.add(fill("big", "buy", 26, "SPY", 0.2, 701, 700));
  l.add(fill("big", "sell", 1, "BTC", 0.01, 49_990, 50_000));
  l.add({ kind: "round", round: "r1", late: 0, wanted: 2, filled: 2 });
  l.add({ kind: "missed", round: "r2", why: "nobody was here" });
  for (let k = 1; k <= hours; k++) { now = T + k * HOUR; l.add({ kind: "mark", px: { 26: 700, 1: 50_000 }, worth: { big: 1_000 - k, small: 300, spy: 1_001, btc: 990.4 } }); }
  if (dead) l.add({ kind: "dead", why: "fall", say: "fell 18 %" });
  return { record: "patient", number: 1, n: l.n, hash: l.hash, body: JSON.parse(JSON.stringify(summary(l.s))) };
}

test("no record is off; one that was just begun has no valuation yet, and says so", () => {
  assert.deepEqual([recordAnswer(null), recordAnswer({ records: [], alive: null })], [{ on: false }, { on: false }]);
  const a = recordAnswer({ records: [kept(0)], alive: T + 60_000 });
  assert.ok(a.on);
  assert.deepEqual([a.at, a.records[0]!.at, a.records[0]!.curve, a.records[0]!.rest], [utc(T + 60_000), null, [], 0]);
});
test("a loss is told like a gain, with what the books cost, what is held, and at most sixty points that end with the last one", () => {
  const s = kept(200), a = recordAnswer({ records: [s], alive: T });
  assert.ok(a.on);
  const { curve, ...r } = a.records[0]!;
  assert.deepEqual(r, {
    key: "patient", number: 1, since: utc(T), at: utc(T + 200 * HOUR),
    accounts: {
      big: { start: 1_000, worth: 800, fall: 0.2, trades: 2, cost: 0.3, funding: 0 }, small: { start: 300, worth: 300, fall: 0, trades: 0, cost: 0, funding: 0 },
      spy: { start: 1_000, worth: 1_001, fall: 0, trades: 0, cost: 0, funding: 0 }, btc: { start: 1_000, worth: 990.4, fall: 0.0096, trades: 0, cost: 0, funding: 0 },
    },
    rounds: 1, missed: 1, jumps: 0, dead: null, holds: [{ name: "BTC", side: "short", usd: 500 }, { name: "SPY", side: "long", usd: 140 }], rules: r.rules, rest: Number((1.035 ** (200 * HOUR / (365.25 * DAY)) - 1).toFixed(6)), last: { n: s.n, hash: s.hash },
  });
  assert.equal(r.rules.length, 16);
  assert.ok(curve.length <= 60 && curve.length > 40);
  assert.deepEqual(curve.at(-1), { at: utc(T + 200 * HOUR), big: 800, spy: 1_001, btc: 990.4 });
});
test("a dead record and one that was followed by a higher number stay in the list, in the order of the rules", () => {
  const dead = kept(3, true), next = { ...kept(1), number: 2 }, day = { ...kept(1), record: "day" as const };
  const a = recordAnswer({ records: [day, next, dead], alive: null });
  assert.ok(a.on);
  assert.deepEqual(a.records.map((r) => [r.key, r.number, r.dead?.why ?? null]), [["patient", 1, "fall"], ["patient", 2, null], ["day", 1, null]]);
  assert.equal(a.at, utc(T + 3 * HOUR), "without a sign of life the last valuation is one");
});
