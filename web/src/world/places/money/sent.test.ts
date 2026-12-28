/** WHAT THEY SENT AWAY THEMSELVES is remembered in this tab, so that nobody is asked whether it was them. */
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { rememberSent, sentSince, tookLately, wasSent } from "./sent";

const BOX = "0x7a1f2b9c4d5e6f708192a3b4c5d6e7f8091a2b3c", kept = new Map<string, string>(), AT = Date.UTC(2027, 0, 13);
Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
beforeEach(() => kept.clear());
it("the same dollars, soon after, from the same account", () => { rememberSent(BOX, [{ symbol: "USDG", amount: "11.4" }, { symbol: "MOSS", amount: "88200" }], AT); assert.equal(wasSent({ usd: 11.4, atMs: AT + 5 * 60_000 }, BOX.toUpperCase().replace("0X", "0x")), true); assert.equal(wasSent({ usd: 11.39, atMs: AT + 5 * 60_000 }, BOX), true); });
it("another sum, another account, or hours later is asked about", () => { rememberSent(BOX, [{ symbol: "USDG", amount: "11.4" }], AT); assert.equal(wasSent({ usd: 9, atMs: AT + 60_000 }, BOX), false); assert.equal(wasSent({ usd: 11.4, atMs: AT + 60_000 }, "0x99"), false); assert.equal(wasSent({ usd: 11.4, atMs: AT + 3 * 3_600_000 }, BOX), false); assert.equal(wasSent({ usd: 11.4, atMs: AT }, null), false); });
it("nothing sent, and anything broken in there, is no excuse", () => { rememberSent(BOX, [{ symbol: "MOSS", amount: "88200" }, { symbol: "USDG", amount: "unknown" }], AT); assert.equal(kept.size, 0); for (const bad of ["{", "7", "[null,3,{\"usd\":\"11\"}]"]) { kept.set("merrymen.money.sent", bad); assert.equal(wasSent({ usd: 11.4, atMs: AT }, BOX), false); } });
it("a part comes off a worth that was counted before it, never off a later one, nor where nobody knows when it was counted; everything and a payment never do", () => {
  const usdg = (amount: string) => [{ symbol: "USDG", amount }]; rememberSent(BOX, usdg("4"), AT, "part"); rememberSent(BOX, usdg("2.5"), AT + 1_000, "part"); rememberSent(BOX, usdg("15"), AT + 2_000); rememberSent(BOX, usdg("9"), AT + 3_000, "all");
  assert.deepEqual([sentSince(BOX, AT - 1), sentSince(BOX, AT), sentSince(BOX, AT + 1_000), sentSince(BOX, null), sentSince("0x99", AT - 1)], [6.5, 2.5, 0, 0, 0]);
});
it("what they took out is told for a while, and a payment is not that", () => {
  rememberSent(BOX, [{ symbol: "USDG", amount: "4" }], AT, "part"); rememberSent(BOX, [{ symbol: "USDG", amount: "15" }], AT + 1_000); assert.equal(tookLately(BOX, AT + 60_000)?.usd, 4); assert.equal(tookLately(BOX, AT + 3 * 3_600_000), null); assert.equal(tookLately("0x99", AT), null); assert.equal(tookLately(null, AT), null);
});
