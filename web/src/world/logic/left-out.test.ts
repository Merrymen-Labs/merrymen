import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { forgetOut, leaveOut, leftOut } from "./left-out";

const ACCOUNT = `0x${"aB".repeat(20)}`, OTHER = `0x${"cd".repeat(20)}`, TO = `0x${"12".repeat(20)}`, NOW = 1_800_000_000_000;
const kept = new Map<string, string>(), box = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } };
const store = (s: unknown) => Object.defineProperty(globalThis, "localStorage", { value: s, configurable: true, writable: true });

describe("a withdrawal on its way is remembered over a reload", () => {
  store(box); afterEach(() => { kept.clear(); store(box); });
  it("where it was sent, for this account alone, however its address is written", () => {
    leaveOut(ACCOUNT, TO, NOW); assert.equal(leftOut(ACCOUNT.toLowerCase(), NOW + 1), TO); assert.equal(leftOut(OTHER, NOW + 1), null); assert.equal(leftOut(null, NOW), null); assert.equal(leftOut(undefined, NOW), null);
  });
  it("until an answer settles it, or ten minutes are over, before or behind", () => {
    leaveOut(ACCOUNT, TO, NOW); assert.equal(leftOut(ACCOUNT, NOW + 10 * 60_000), TO); assert.equal(leftOut(ACCOUNT, NOW + 10 * 60_000 + 1), null); assert.equal(kept.size, 0);
    leaveOut(ACCOUNT, TO, NOW); assert.equal(leftOut(ACCOUNT, NOW - 3_600_000), null, "a clock that was set back"); leaveOut(ACCOUNT, TO, NOW); forgetOut(ACCOUNT); assert.equal(leftOut(ACCOUNT, NOW), null);
  });
  it("what cannot be read says nothing, and a browser that keeps nothing is no trouble", () => {
    for (const junk of ["", "null", "{}", "[1]", "{", JSON.stringify({ at: NOW, to: "Robin" }), JSON.stringify({ at: "now", to: TO })]) { kept.set(`merrymen.out.sent.${ACCOUNT.toLowerCase()}`, junk); assert.equal(leftOut(ACCOUNT, NOW), null, junk); }
    const no = () => { throw new Error("SecurityError"); }; store({ getItem: no, setItem: no, removeItem: no }); leaveOut(ACCOUNT, TO); forgetOut(ACCOUNT); assert.equal(leftOut(ACCOUNT), null);
  });
});
