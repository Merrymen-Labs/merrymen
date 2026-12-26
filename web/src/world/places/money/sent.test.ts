/** WHAT THEY SENT AWAY THEMSELVES is remembered in this tab, so that nobody is asked whether it was them. */
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { rememberSent, wasSent } from "./sent";

const BOX = "0x7a1f2b9c4d5e6f708192a3b4c5d6e7f8091a2b3c", kept = new Map<string, string>(), AT = Date.UTC(2027, 0, 13);
Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
beforeEach(() => kept.clear());
it("the same dollars, soon after, from the same account", () => { rememberSent(BOX, [{ symbol: "USDG", amount: "11.4" }, { symbol: "MOSS", amount: "88200" }], AT); assert.equal(wasSent({ usd: 11.4, atMs: AT + 5 * 60_000 }, BOX.toUpperCase().replace("0X", "0x")), true); assert.equal(wasSent({ usd: 11.39, atMs: AT + 5 * 60_000 }, BOX), true); });
it("another sum, another account, or hours later is asked about", () => { rememberSent(BOX, [{ symbol: "USDG", amount: "11.4" }], AT); assert.equal(wasSent({ usd: 9, atMs: AT + 60_000 }, BOX), false); assert.equal(wasSent({ usd: 11.4, atMs: AT + 60_000 }, "0x99"), false); assert.equal(wasSent({ usd: 11.4, atMs: AT + 3 * 3_600_000 }, BOX), false); assert.equal(wasSent({ usd: 11.4, atMs: AT }, null), false); });
it("nothing sent, and anything broken in there, is no excuse", () => { rememberSent(BOX, [{ symbol: "MOSS", amount: "88200" }, { symbol: "USDG", amount: "unknown" }], AT); assert.equal(kept.size, 0); for (const bad of ["{", "7", "[null,3,{\"usd\":\"11\"}]"]) { kept.set("merrymen.money.sent", bad); assert.equal(wasSent({ usd: 11.4, atMs: AT }, BOX), false); } });
