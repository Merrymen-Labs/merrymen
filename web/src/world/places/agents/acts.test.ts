import assert from "node:assert/strict";
import test from "node:test";
import type { NewsRow, PracticeFold } from "../../logic/news-rows";
import { actOf, actsOf, tagOf } from "./acts";
import { after } from "./filter";

const row = (id: string, slug: string, o: Partial<NewsRow> = {}): NewsRow => ({ kind: "trade", id, atMs: 0, when: "4 min ago", who: slug, people: [{ slug, name: slug, owner: null, practice: false }], verb: "bought", what: { label: "PEPE", id: "0xpepe" }, last: null, words: "It held.", own: false, wordsBy: slug, why: null, turnedBack: null, since: null, sizeUsd: null, valueThenUsd: null, landed: true, practice: false, fresh: false, arrives: false, like: null, mentions: [], beat: {} as NewsRow["beat"], ...o });
const fold = (...rows: NewsRow[]): PracticeFold => ({ kind: "practice", id: "p", atMs: 0, when: "", words: "", told: { names: [], more: 0, buys: 0, sales: 0, tries: 0 }, rows });

test("only a trade that happened is held up as a coin", () => {
  assert.deepEqual(actOf(row("a", "wren"), 60)!.coin, { tag: "PEPE", seed: "0xpepe" });
  assert.equal(actOf(row("a", "wren", { landed: false }), 60)!.coin, null); assert.equal(actOf(row("a", "wren", { kind: "idea" }), 60)!.coin, null);
  assert.equal(actOf(row("a", "wren", { landed: false, words: null }), 60), null, "who did nothing and said nothing does not walk in");
  assert.equal(actOf(row("a", "wren", { people: [{ slug: "a", name: "a", owner: null, practice: false }, { slug: "b", name: "b", owner: null, practice: false }] }), 60), null);
});
test("practice walks in only when nobody did anything real, and is known as practice", () => {
  const wood = row("w", "tuck", { practice: true });
  assert.deepEqual(actsOf([fold(wood), row("a", "wren")], 5, 60).map((a) => a.row.id), ["a"]);
  const only = actsOf([fold(wood)], 5, 60); assert.equal(only[0]!.practice, true);
});
test("each agent comes once, the newest of theirs, and at most so many", () => {
  const all = [row("1", "wren"), row("2", "wren"), row("3", "ash"), row("4", "tuck")];
  assert.deepEqual(actsOf(all, 5, 60).map((a) => a.row.id), ["1", "3", "4"]); assert.equal(actsOf(all, 2, 60).length, 2);
});
test("the letters on the coin are its own, and a coin without a name has none", () => {
  assert.equal(tagOf("a coin called NVDA"), "NVDA"); assert.equal(tagOf("PEPE"), "PEPE"); assert.equal(tagOf("a coin we can't name"), "?");
});
test("a tap goes one word on, and after the last comes the first", () => { assert.equal(after(["a", "b"], "a"), "b"); assert.equal(after(["a", "b"], "b"), "a"); });
