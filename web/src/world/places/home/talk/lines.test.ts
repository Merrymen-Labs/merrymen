import assert from "node:assert/strict";
import test from "node:test";
import type { ChatMessage } from "@/terminal/account";
import { wordOf } from "@/merryman/mood";
import { BIGGEST, COLD_MS, answerOf, dayOf, inkOf, isCold, plainAnswer, stateKey, turnsOf, YES } from "./lines";
import { HOMETALK } from "./words";

const NOW = new Date(2026, 11, 25, 14, 0).getTime(), HOUR = 3_600_000;
let n = 0; const m = (role: ChatMessage["role"], text: string, o: Partial<ChatMessage> = {}): ChatMessage => ({ id: `m${++n}`, role, at: NOW - 60_000, text, ...o });
const order = (id: string, status?: "filled" | "refused") => ({ order: { id, receipt: status ? { status, side: "buy" as const, symbol: "PEPE", token: null, usdgActual: null, txHash: null, rejectRule: null } : null } });

test("a turn begins with somebody's words and holds everything that came after them", () => {
  const t = turnsOf([m("owner", "why"), m("agent", "Because."), m("event", "$5.00 PEPE · Filled"), m("owner", "and now"), m("agent", "It broke off.", { failed: "cut-off", retry: "and now" })]);
  assert.deepEqual(t.map((x) => [x.ask?.text, x.pieces.map((p) => p.kind)]), [["why", ["said", "trade"]], ["and now", ["lost"]]]);
});
test("what stands before anybody said a word is a turn without words", () => {
  const t = turnsOf([m("event", "$5.00 PEPE · Filled")]); assert.equal(t.length, 1); assert.equal(t[0]!.ask, null);
});
test("an order stands once, where it was last heard of", () => {
  const t = turnsOf([m("owner", "buy $5 of pepe"), m("agent", "Say yes below."), m("owner", YES), m("agent", "Placed it.", order("aa")), m("owner", "why"), m("agent", "Because."), m("agent", "Bought.", order("aa", "filled"))]);
  assert.deepEqual(t.map((x) => [x.ask?.text ?? null, x.pieces.map((p) => p.kind)]), [["buy $5 of pepe", ["said"]], ["why", ["said", "order"]]]); assert.equal(t[1]!.pieces[1]!.m.text, "Bought.");
});
test("a yes is not written out: its order, or what was done, says it", () => {
  const t = turnsOf([m("owner", "at most $10"), m("agent", "This would change."), m("owner", YES), m("agent", "Done. $10 at most.")]);
  assert.deepEqual(t.map((x) => x.ask?.text ?? null), ["at most $10", null]); assert.equal(t[1]!.pieces[0]!.m.text, "Done. $10 at most.");
});
test("after some hours the hill is clean again, but never while an order is open", () => {
  const old = turnsOf([m("owner", "why", { at: NOW - COLD_MS - HOUR }), m("agent", "Because.", { at: NOW - COLD_MS - HOUR + 5000 })]), fresh = turnsOf([m("owner", "why"), m("agent", "Because.")]);
  assert.equal(isCold(old, NOW, false), true); assert.equal(isCold(old, NOW, true), false); assert.equal(isCold(fresh, NOW, false), false); assert.equal(isCold([], NOW, false), true);
  assert.equal(isCold(turnsOf([m("owner", "why", { at: null })]), NOW, false), false, "without a time nobody says it is old");
});
test("a day is written where another one begins, and never today's alone", () => {
  const at = (h: number) => ({ at: NOW - h * HOUR }), t = turnsOf([m("owner", "a", at(50)), m("owner", "b", at(49)), m("owner", "c", at(1))]);
  assert.deepEqual(t.map((_, i) => dayOf(t, i, NOW) !== null), [true, false, true]); const today = turnsOf([m("owner", "a", at(1))]); assert.equal(dayOf(today, 0, NOW), null);
});

test("the first sentence is big, the rest is read", () => {
  assert.deepEqual(answerOf("It costs $5.00 now. I would wait."), { head: "It costs $5.00 now.", rest: ["I would wait."] });
  assert.deepEqual(answerOf("Quiet morning! Nothing moved.\n\nI hold **PEPE**."), { head: "Quiet morning!", rest: ["Nothing moved.", "I hold **PEPE**."] });
  assert.deepEqual(answerOf("No. I can't do that."), { head: "No.", rest: ["I can't do that."] });
  assert.deepEqual(answerOf("买了。现在等一等。"), { head: "买了。", rest: ["现在等一等。"] });
});
test("a dot that ends nothing does not cut a sentence", () => {
  assert.equal(answerOf("I sell at 9 a.m. today. Then I rest.").head, "I sell at 9 a.m. today."); assert.equal(answerOf("Coins, e.g. PEPE, fell. I held.").head, "Coins, e.g. PEPE, fell."); assert.equal(answerOf("U.S. stocks are closed. I wait.").head, "U.S. stocks are closed."); assert.equal(answerOf("It was No. 5 today. I passed.").head, "It was No. 5 today.");
});
test("what is too long to be said big is only read", () => {
  const long = `${"word ".repeat(40)}end. Short.`; assert.ok(long.length > BIGGEST); assert.equal(answerOf(long).head, ""); assert.deepEqual(answerOf(long).rest, [long.trim()]);
  assert.equal(answerOf("- one\n- two").head, ""); assert.deepEqual(answerOf(""), { head: "", rest: [] }); assert.equal(answerOf("Still on its w").head, "Still on its w");
});
test("signs that only mean heavy are not shown, also while half of them is still on its way", () => {
  assert.equal(answerOf("**Sold.** All of it.").head, "Sold."); assert.equal(answerOf("I **bou").head, "I bou"); assert.equal(answerOf("## Today\nQuiet.").head, "Today");
  assert.deepEqual(inkOf("- I hold **PEPE** and `MOSS`"), { item: true, words: [{ text: "I hold ", heavy: false }, { text: "PEPE", heavy: true }, { text: " and MOSS", heavy: false }] }); assert.deepEqual(inkOf("a **b"), { item: false, words: [{ text: "a b", heavy: false }] });
  assert.equal(plainAnswer("**Sold.**\n- all of `PEPE`"), "Sold.\n- all of PEPE");
});

test("what the agent did by itself does not keep an old talk open", () => {
  const night = turnsOf([m("owner", "why", { at: NOW - 9 * 3_600_000 }), m("agent", "because", { at: NOW - 9 * 3_600_000 }), m("event", "", { at: NOW - 60_000, tradeKey: "tx:0xaa" })]);
  assert.equal(isCold(night, NOW, false), true); assert.equal(night.length, 1, "it stands in the turn it came after"); assert.equal(isCold(turnsOf([m("event", "", { at: NOW })]), NOW, false), true);
});

test("the word for how he is, is the one the old screens say", () => {
  for (const state of ["live", "paper", "checking", "not-running", "blocked", "idle", "something new", null] as const) for (const recovery of [true, false]) for (const expired of [true, false]) for (const needsOwner of [true, false])
    assert.equal(HOMETALK[stateKey(state, { recovery, expired, needsOwner })], wordOf(state as never, { recovery, expired, needsOwner }), `${state} ${recovery} ${expired} ${needsOwner}`);
});
