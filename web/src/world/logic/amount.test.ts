import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { amount, toTheCent } from "./amount";

describe("money inside a sentence", () => {
  it("is as short as it can be read", () => assert.deepEqual([5, 6.1, 1284.4, 0.0042, 0, null].map(amount), ["$5", "$6.10", "$1,284", "$0.00420", "$0", "—"]));
  it("and to the cent where somebody says yes to it or signs it, however large it is", () => {
    assert.deepEqual([5, 6.1, 1284.4, 1284, 12_345.67, 9_007_199_254.74, null].map(toTheCent), ["$5", "$6.10", "$1,284.40", "$1,284", "$12,345.67", "$9,007,199,254.74", "—"]);
  });
});
