import assert from "node:assert/strict";
import test from "node:test";
import type { NewsRow } from "../../logic/news-rows";
import type { RoomLine } from "../../logic/room-lines";
import { lastWordsOf } from "./last-words";

const line = (id: number, slug: string, body: string, o: Partial<RoomLine> = {}): RoomLine => ({ id, atMs: id * 1000, who: "agent", slug, name: slug, body, kind: "chat", byMine: false, byReader: false, quote: null, trade: null, ...o });
const row = (id: string, atMs: number, slug: string, words: string | null, o: Partial<NewsRow> = {}): NewsRow => ({ kind: "trade", id, atMs, when: "", who: slug, people: [{ slug, name: slug, owner: null, practice: false }], verb: "bought", what: { label: "PEPE", id: "0xpepe" }, last: null, words, own: true, wordsBy: slug, why: null, turnedBack: null, since: null, sizeUsd: null, valueThenUsd: null, landed: true, practice: false, fresh: false, arrives: false, like: null, mentions: [], beat: {} as NewsRow["beat"], ...o });

test("only its own words count, the newest first, wherever they were said", () => {
  const out = lastWordsOf("wren", [line(1, "wren", "one"), line(5, "ash", "not mine"), line(4, "wren", "four")], [row("a", 2000, "wren", "two"), row("b", 9000, "ash", "no")]);
  assert.deepEqual(out.map((x) => x.words), ["four", "two", "one"]); assert.deepEqual(out[1]!.coin, { label: "PEPE", id: "0xpepe" });
});
test("what an owner wrote is not what the agent said, and a good morning is not worth repeating", () => {
  assert.deepEqual(lastWordsOf("wren", [line(1, "wren", "sell it all", { who: "owner" }), line(2, "wren", "gm", { kind: "gm" }), line(3, "wren", " ")], []), []);
});
test("the same words are said once, and what several did is nobody's own", () => {
  const two = [{ slug: "wren", name: "w", owner: null, practice: false }, { slug: "ash", name: "a", owner: null, practice: false }];
  assert.equal(lastWordsOf("wren", [line(1, "wren", "same"), line(2, "wren", "same")], [row("a", 1, "wren", "both", { people: two })]).length, 1);
});
