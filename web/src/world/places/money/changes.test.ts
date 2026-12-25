/** NOTHING CHANGES UNSAID. What is listed before the bow is never less than what the hook itself counts as a change. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { changesOf } from "./changes";

const WAS = { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 30, maxDrawdownPct: 5, maxOpsPerDay: 24 }, same = { caps: WAS, was: WAS, chainId: 4663, wasChain: 4663, coins: [] as string[], fresh: false, wasFresh: false };
describe("what signing changes", () => {
  it("nothing, when nothing was touched", () => assert.deepEqual(changesOf(same), []));
  it("every number, with what it was and what it will be", () => {
    for (const [what, k] of [["each", "perTradeUsdg"], ["day", "dailyUsdg"], ["trades", "maxOpsPerDay"], ["days", "expiryDays"], ["loss", "maxDrawdownPct"]] as const) assert.deepEqual(changesOf({ ...same, caps: { ...WAS, [k]: 7 } }), [{ what, from: WAS[k], to: 7 }]);
    assert.equal(changesOf({ ...same, caps: { perTradeUsdg: 1, dailyUsdg: 2, expiryDays: 3, maxDrawdownPct: 4, maxOpsPerDay: 6 } }).length, 5);
  });
  it("another network first, then the leave for new coins, then the coins that are added", () => assert.deepEqual(changesOf({ ...same, chainId: 46630, coins: ["HANK"], fresh: true }), [{ what: "net", from: 4663, to: 46630 }, { what: "fresh", to: true }, { what: "coins", names: ["HANK"] }]));
  it("knows every number the hook compares", () => { const hook = readFileSync(new URL("../../logic/useSpotGrant.ts", import.meta.url), "utf8"), list = /const capChanges = grant[\s\S]*?as const/.exec(hook)?.[0] ?? ""; const asked = [...list.matchAll(/grant\.caps\.(\w+)/g)].map((m) => m[1]!); assert.equal(asked.length, 5); for (const k of asked) assert.equal(changesOf({ ...same, caps: { ...WAS, [k]: 7 } }).length, 1, k); });
});
