import assert from "node:assert/strict";
import test from "node:test";
import { change, changeSaid, DASH, ends, heaps, many, price, short, tone } from "./figures";

test("what was not read is a dash and never a nought", () => {
  for (const f of [short, many, change, price]) for (const n of [null, undefined, NaN, Infinity]) assert.equal(f(n as number), DASH, `${f.name}(${n})`);
  assert.equal(changeSaid(null, { up: "up {by}", down: "down {by}", same: "no change", unread: "not read" }), "not read"); assert.equal(tone(null), undefined);
});
test("a change always has its sign, more and less in the same manner", () => {
  assert.deepEqual([42.3, -42.3, 9.94, -3.41, 0, 0.04, 12345, -99.99].map(change), ["+42%", "−42%", "+9.9%", "−3.4%", "0%", "0%", "+12,345%", "−100%"]); assert.deepEqual([3, -3, 0.01].map(tone), ["more", "less", undefined]);
});
test("a price is never rounded to nothing, and never gains a nought", () => {
  assert.deepEqual([141.09, 1, 0.9999, 0.0123456, 0.00001234, 0.0000000005].map(price), ["$141.09", "$1.00", "$0.9999", "$0.01235", "$0.00001234", "$0.0000000005"]);
  for (let e = 1; e < 14; e++) { const n = 1.234 * 10 ** -e, read = Number(price(n).replace(/[$,]/g, "")); assert.ok(Math.abs(read / n - 1) < 0.001, `${n} is shown as ${price(n)}`); }
});
test("a short sum says which size it is", () => {
  assert.deepEqual([0, 0.42, 7.5, 912, 1234, 9960, 84_300, 145_700, 1_180_000, 2.3e6, 98e9].map(short), ["$0", "$0.42", "$7.50", "$912", "$1.2K", "$10K", "$84K", "$146K", "$1.2M", "$2.3M", "$98B"]);
  for (const n of [1234, 56_789, 999_999, 1.5e6, 7.7e8]) { const [, d, u] = /^\$([\d.,]+)([KMBT]?)$/.exec(short(n))!, back = Number(d!.replace(/,/g, "")) * { "": 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[u as "K"]; assert.ok(Math.abs(back / n - 1) < 0.06, `${n} is shown as ${short(n)}`); }
});
test("both ends of an address are always there", () => { assert.equal(ends("0x12ab00000000000000000000000000000089ef00"), "0x12ab…ef00"); });
test("three heaps, and what is not known is in none of them", () => { assert.deepEqual(heaps([1, null, 5, 9], 0), [1, 0, 2, 3]); assert.deepEqual(heaps([null, null], 1), [1, 1]); assert.deepEqual(heaps([4, 4, 4], 0), [1, 1, 1]); });
