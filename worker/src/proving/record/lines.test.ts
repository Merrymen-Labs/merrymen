import assert from "node:assert/strict";
import { test } from "node:test";
import { Ledger, misfit, type Row, type Said } from "./lines";

function record() {
  const rows: Row[] = [];
  let now = Date.UTC(2027, 0, 5);
  const l = new Ledger("patient", () => (now += 1_000), (row) => rows.push(row));
  l.open();
  return { l, rows, later: () => { now += 3_600_000; } };
}
const fill = (account: "big" | "small", side: "buy" | "sell", got: [number, number][], mark: number): Said => ({ kind: "fill", in: "r", account, market: 1, name: "BTC", side, wanted: 1, filled: 1, got, mark, why: "a test" });

test("the accounts are what the lines say: money, units, what the book cost, and the deepest fall", () => {
  const { l } = record(), worth = (big: number): Said => ({ kind: "mark", px: { 1: big }, worth: { big, small: 300, spy: 1_000, btc: 1_000 } });
  l.add(fill("big", "buy", [[100, 1], [102, 1]], 100));
  l.add({ kind: "funding", market: 1, name: "BTC", from: 0, upto: 3_600, rows: [], pays: { big: 0.5 } });
  l.add(fill("big", "sell", [[99, 2]], 100));
  const { big } = l.s.accounts;
  assert.deepEqual([big.cash, big.units, big.trades, big.cost, big.funding, big.traded], [1_000 - 202 - 0.5 + 198, {}, 2, 4, 0.5, 400]);
  for (const x of [1_100, 990, 1_050]) l.add(worth(x));
  assert.deepEqual([big.worth, big.top, Number(big.fall.toFixed(6)), l.s.curve.length], [1_050, 1_100, 0.1, 3]);
});
test("a fee the venue takes is paid from the money and is part of what the book cost", () => {
  const { l } = record();
  l.add({ ...fill("big", "buy", [[100, 1]], 100), fee: 0.05 } as Said);
  l.add({ ...fill("big", "sell", [[100, 1]], 100), fee: 0.05 } as Said);
  assert.deepEqual([l.s.accounts.big.cash, l.s.accounts.big.cost].map((x) => Number(x.toFixed(9))), [999.9, 0.1]);
});
test("a round in which nothing it wanted was to be had is missed, and one that wanted nothing is not", () => {
  const { l } = record();
  for (const [round, wanted, filled] of [["a", 3, 0], ["b", 0, 0], ["c", 3, 1]] as const) l.add({ kind: "round", round, late: 0, wanted, filled });
  assert.deepEqual([...l.s.rounds.values()], ["missed", "round", "round"]);
});
test("a chain read again is the same record; a changed, a missing and a foreign line are found", () => {
  const { l, rows } = record();
  for (let k = 0; k < 3; k++) l.add({ kind: "note", say: `n${k}` });
  const read = (r: Row[]) => { const x = new Ledger("patient", Date.now, () => {}); x.read(r); return [x.n, x.hash]; };
  assert.deepEqual(read(rows), [l.n, l.hash]);
  const changed = { ...rows[1]!, line: rows[1]!.line.replace("n0", "n9") };
  assert.throws(() => read([rows[0]!, changed]), /line 2 is not what its fingerprint says/);
  assert.throws(() => read([rows[0]!, rows[2]!]), /line 3 does not fit/);
  assert.match(misfit({ ...rows[1]!, record: "day" }, { n: 1, hash: rows[0]!.hash })!, /does not fit/);
});
test("a record that began with other rules is not gone on with", () => {
  const { rows } = record(), began = { ...JSON.parse(rows[0]!.line), rules: "0".repeat(64) }, kept: Row[] = [];
  const old = new Ledger("patient", Date.now, (r) => kept.push(r));
  old.add({ kind: "begin", accounts: began.accounts, rules: began.rules });
  const l = new Ledger("patient", Date.now, () => {});
  l.read(kept);
  assert.throws(() => l.open(), /a changed rule begins a new number/);
});
