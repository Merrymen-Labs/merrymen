/** What this browser remembers of a first visit: a page and a wish, never an act. */
import assert from "node:assert/strict";
import test from "node:test";
import { askedOf, dayOf, dollars, fits, MOST, NAME_MAX, NOTHING, readKept, tidy, WALK } from "./kept";

const BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", write = (o: object) => readKept(JSON.stringify(o));
test("what cannot be read is a first visit from the start", () => { for (const raw of [null, "", "{", "null", "3", '"x"', "[]"]) assert.deepEqual({ ...readKept(raw) }, NOTHING, String(raw)); });
test("name, page, number, day and account come back as they were", () => assert.deepEqual(write({ name: "Hob", step: "yes", number: 10, day: 50, list: ["AAPL", "QQQ"], made: BOX }), { name: "Hob", step: "yes", number: 10, day: 50, list: ["AAPL", "QQQ"], made: BOX.toLowerCase() }));
test("a list is only names of things that can be bought, each once, and no list means new coins", () => {
  assert.equal(write({ name: "Hob" }).list, null); assert.equal(write({ list: "AAPL" }).list, null); assert.deepEqual(write({ list: [] }).list, [], "a list with nothing on it stays a list: they picked that way"); assert.deepEqual(write({ list: ["AAPL", "AAPL", "<b>", 3, "", "aapl", "BRK.B"] }).list, ["AAPL", "BRK.B"]);
});
test("an address opens one of these pages or none, and never one that signs, pays or shows a key", () => { for (const w of [...WALK, "coins"]) assert.equal(askedOf(w), w); for (const w of [null, "", "hoops", "sign", "key", "stones", "money", "landed", "yes "]) assert.equal(askedOf(w), null, String(w)); });
test("a page nobody knows is the first one, and no page is one that signs", () => {
  assert.equal(write({ step: "sign" }).step, "meet"); assert.equal(write({ step: "hoops" }).step, "meet"); assert.equal(write({ step: "key" }).step, "meet"); assert.equal(write({ step: "coins" }).step, "coins");
});
test("only an amount that its field would take is kept", () => {
  for (const bad of ["10", -5, 0, Number.NaN, 1e12, 10.123456789]) assert.equal(write({ number: bad }).number, null, String(bad));
  assert.equal(write({ number: 10, day: 5 }).day, null, "a day below one buy is no day"); assert.equal(write({ day: 50 }).day, null, "a day without a number is no day");
});
test("a day is five times the number until somebody says another", () => { assert.equal(dayOf({ number: 10, day: null }), 50); assert.equal(dayOf({ number: 0.5, day: null }), 2.5); assert.equal(dayOf({ number: 10, day: 30 }), 30); assert.equal(dayOf({ number: null, day: 30 }), null); });
test("both have to fit where they are signed", () => { assert.ok(fits(10, 50)); assert.ok(!fits(null, 50)); assert.ok(!fits(10, null)); assert.ok(!fits(10, 5)); assert.ok(fits(MOST, MOST * 5)); assert.ok(!fits(MOST * 2, MOST * 10)); });
test("a name is one line of at most 24 letters without any that hide", () => {
  assert.equal(tidy("  Little\n\tJohn  "), "Little John "); assert.equal([...tidy("x".repeat(80))].length, NAME_MAX); assert.equal(tidy("a\u200b\u202eb"), "a b"); assert.equal([...tidy("🏹".repeat(40))].length, NAME_MAX); assert.equal(write({ name: "  Hob " }).name, "Hob");
});
test("a limit is written exactly as it is signed", () => { assert.equal(dollars(10), "$10"); assert.equal(dollars(2.75), "$2.75"); assert.equal(dollars(1250.5), "$1,250.50"); assert.equal(dollars(0), "$0"); });
