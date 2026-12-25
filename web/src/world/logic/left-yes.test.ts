/** What was said yes to outlives the page that sent it, until somebody knows what came of it. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { ACT_ANSWER_MS } from "@/terminal/order-follow";
import { forgetYes, leaveYes, leftYes, thisTab, waitFor } from "./left-yes";

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const g = globalThis as { localStorage?: unknown; sessionStorage?: unknown }, ME = `0x${"aB".repeat(20)}`, OTHER = `0x${"1".repeat(40)}`, T0 = 1_760_000_000_000;
beforeEach(() => { g.localStorage = store(); g.sessionStorage = store(); });

test("it is kept as it went out, for the one who gave it, until it is answered", () => {
  leaveYes(ME, { side: "sell", symbol: "PEPE", usdgAmount: 1234.5, token: OTHER }, T0);
  assert.deepEqual(leftYes(ME.toLowerCase(), T0 + 5), { at: T0, tab: thisTab(), asked: { side: "sell", amount: "$1,234.50", coin: "PEPE" } });
  assert.equal(leftYes(OTHER, T0), null); assert.equal(leftYes(null, T0), null); forgetYes(OTHER); assert.ok(leftYes(ME, T0)); forgetYes(ME); assert.equal(leftYes(ME, T0), null);
});
test("after a day the trades have told it, and what cannot be read is nothing", () => {
  leaveYes(null, { side: "buy", symbol: "PEPE", usdgAmount: 5 }, T0); assert.ok(leftYes(null, T0 + 80_000_000)); assert.equal(leftYes(null, T0 + 90_000_000), null); assert.equal(leftYes(null, T0), null, "and it is gone");
  for (const odd of ["{", "null", "7", "{}", '{"at":"now"}']) { (g.localStorage as Storage).setItem("merrymen.order.sent.self", odd); assert.equal(leftYes(null, T0), null, odd); }
  leaveYes(null, { side: "hold", symbol: 7 }, T0); assert.deepEqual(leftYes(null, T0)?.asked, null, "an order it cannot name is looked for all the same");
});
test("the window that sent it looks at once; every other waits until that one must have heard", () => {
  const l = { at: T0, tab: "a", asked: null }, long = ACT_ANSWER_MS + 5_000;
  assert.equal(waitFor(l, "a", T0 + 10), 0); assert.equal(waitFor(l, "b", T0 + 1_000), long - 1_000); assert.equal(waitFor(l, null, T0 + long + 1), 0);
  assert.equal(waitFor(l, "b", T0 - 3_600_000), long, "a clock that was set back is not waited for"); assert.equal(waitFor({ ...l, tab: null }, null, T0), long);
});
test("a browser that keeps nothing still places its orders", () => {
  g.localStorage = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); }, removeItem() { throw new Error("no"); } }; g.sessionStorage = undefined;
  leaveYes(ME, { side: "buy", symbol: "PEPE", usdgAmount: 5 }); assert.equal(leftYes(ME), null); forgetYes(ME); assert.equal(thisTab(), null);
});
