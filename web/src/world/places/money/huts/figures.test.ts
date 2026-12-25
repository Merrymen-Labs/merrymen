/** SUMS OF THE HUTS: what was not reported is never a nought, a sum with a missing part is no sum, and nothing is said more exactly or more loudly than it is known. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dollarsOf, exact, moved, number, per, price, sumOf } from "./figures";

describe("money as the worker writes it", () => {
  it("is millionths as text, and everything else is unknown", () => {
    assert.equal(dollarsOf("25000000"), 25); assert.equal(dollarsOf("-430000"), -0.43); assert.equal(dollarsOf("0"), 0);
    for (const no of [null, undefined, "", " ", "1.5", "1e6", "0x10", "NaN", "12 ", "9".repeat(41), "9007199254740993"]) assert.equal(dollarsOf(no as string), null, String(no));
  });
  it("adds up exactly, or not at all", () => {
    assert.equal(sumOf(["1", "2", "-4"]), "-1"); assert.equal(sumOf([]), "0"); assert.equal(sumOf(["9007199254740993", "1"]), "9007199254740994");
    assert.equal(sumOf(["1", null]), null); assert.equal(sumOf(["1", undefined, "2"]), null); assert.equal(sumOf(["1", "2.5"]), null);
  });
  it("shows which way it went, and a nought has no way", () => { assert.equal(moved(1.24), "+$1.24"); assert.ok(moved(-0.43).includes("0.43") && !moved(-0.43).includes("+")); assert.ok(!/[+]/.test(moved(0))); assert.ok(!/\d/.test(moved(null)), "unknown has no digit"); });
});

describe("prices and shares", () => {
  it("has cents only where they matter, and never a nought for a price nobody knows", () => {
    assert.equal(price(97_118.4), "$97,118"); assert.equal(price(201.154), "$201.15"); assert.ok(price(0.002314).startsWith("$0.0023")); for (const no of [null, NaN, Infinity]) assert.equal(price(no as number), "—");
  });
  it("a small distance is never said to be none", () => { assert.equal(per(19.6), "20%"); assert.equal(per(4.94), "4.9%"); assert.equal(per(0.04), "<0.1%"); assert.equal(per(0), "0%"); assert.equal(per(null), "—"); });
  it("a recorded number loses only noughts that say nothing", () => { assert.equal(exact("95240.0"), "95,240"); assert.equal(exact("0.00100"), "0.001"); assert.equal(exact("1234567.891"), "1,234,567.891"); assert.equal(exact("1e5"), "1e5", "what is no plain number stays as it was written"); });
  it("empty text is no number", () => { for (const no of ["", "  ", null, undefined, "abc"]) assert.equal(number(no), null); assert.equal(number("0"), 0); });
});
