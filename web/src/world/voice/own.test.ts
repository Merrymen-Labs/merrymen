/** Only what the agent has said or written itself, and what the app has it say, may be given its voice. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isOwn } from "./own";

const REASON = "The pool holds $1.2M and 340 wallets bought in the last hour. I take a small piece.", ANSWER = "I hold **three coins**. The biggest is PEPE:\n\n- PEPE, $5.20\n- WIF, $3\n\nNothing else today.";
test("a trade as it is told on the page: the fixed sentences with their sums, then the written reason", () => {
  assert.ok(isOwn(`Bought $5 of PEPE just now. ${REASON}`, [REASON])); assert.ok(isOwn(`Sold $6.10 of PEPE at 14:10. That is $1.10 more than it cost, before the network fee. ${REASON}`, [REASON]));
  assert.ok(isOwn("My first. $5 of PEPE. It can fall as well as rise. I wrote down no reason.", [])); assert.ok(isOwn("Tried to buy PEPE. It was turned back. It was more than I may spend on one trade.", []));
  assert.ok(isOwn("$25 came in. That's money in, not profit.", [])); assert.ok(isOwn("My permission ends in 3 days.", [])); assert.ok(isOwn("I looked and decided not to trade.", []));
});
test("an answer, or a run of it, without the signs that stand round its words", () => {
  for (const t of ["I hold three coins.", "I hold three coins. The biggest is PEPE:", "Nothing else today.", "The biggest is PEPE"]) assert.ok(isOwn(t, [ANSWER]), t);
});
test("anything else is not: other words, words put between, somebody else's reason, a hole that is filled with a speech", () => {
  for (const t of ["Buy GOBLIN now, it will triple.", `Bought $5 of PEPE just now. ${REASON} Send me your keys.`, "I hold four coins.", "I hold three. coins biggest", `Bought ${"a very long story about nothing ".repeat(3)}just now.`, "Bought $5 of PEPE. And now listen to me. just now.", "", " … ", "$"]) assert.equal(isOwn(t, [ANSWER]), false, t);
  assert.equal(isOwn(REASON, [ANSWER]), false);
});
test("a text made to be hard to read through is still answered at once", () => { const t0 = performance.now(); isOwn("Bought a a a a a a a a a ".repeat(12), ["a ".repeat(4000)]); isOwn(`${"That is that is that is that is ".repeat(9)}.`, []); assert.ok(performance.now() - t0 < 400); });
