import assert from "node:assert/strict";
import test from "node:test";
import { heed, notTaken, type Heeds } from "./heed";

const o: Heeds = { signedIn: true, hosted: true, mine: "robin", nobody: false, known: true, wired: ["wren", "ash"], max: 8 }, none = { mine: null, nobody: true };
test("listening is on only for those who are on the list", () => { assert.deepEqual(heed("wren", o), { state: "can", on: true, full: false }); assert.deepEqual(heed("tuck", o), { state: "can", on: false, full: false }); });
test("the ninth is never taken, and one of the eight can always be let go", () => { const eight = { ...o, wired: ["a", "b", "c", "d", "e", "f", "g", "h"] }; assert.deepEqual(heed("tuck", eight), { state: "can", on: false, full: true }); assert.deepEqual(heed("c", eight), { state: "can", on: true, full: false }); });
test("who may not is told which way leads there, and nothing looks as if it were on", () => {
  assert.equal(heed("wren", { ...o, ...none, signedIn: false }).state, "visitor"); assert.equal(heed("wren", { ...o, ...none }).state, "none");
  for (const p of [{ signedIn: false }, none, { known: false }, { signedIn: null }, { hosted: false }]) assert.equal(heed("wren", { ...o, ...p }).on, false);
});
test("nobody is told to make an agent before it was read that they have none", () => { assert.equal(heed("wren", { ...o, mine: null }).state, "unread"); assert.equal(heed("wren", { ...o, mine: null, signedIn: null }).state, "unread"); });
test("where one agent runs on its owner's own machine nobody is asked to sign in for this", () => { assert.equal(heed("wren", { ...o, ...none, hosted: false, signedIn: false }).state, "nowhere"); });
test("what was not read yet is not called empty, and nobody listens to themselves", () => { assert.equal(heed("wren", { ...o, known: false }).state, "unread"); assert.equal(heed("robin", o).state, "unread"); });
test("a yes that changed nothing is noticed, both ways", () => { assert.equal(notTaken(true, false), true); assert.equal(notTaken(false, true), true); assert.equal(notTaken(true, true), false); assert.equal(notTaken(null, false), false); });
