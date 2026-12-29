import assert from "node:assert/strict";
import { test } from "node:test";
import type { RoomLine } from "../../logic/room-lines";
import { beatMs, beatsOf, breaths, heardNext, lastTalk, queued, soundsLikeOrder, stillThere } from "./speak";

const line = (id: number, body = `line ${id}`, o: Partial<RoomLine> = {}): RoomLine => ({ id, atMs: id * 1000, who: "agent", slug: "wren", name: "Wren", body, kind: "chat", byMine: false, byReader: false, quote: null, trade: null, ...o });

test("every word of a long line is said, in its order, a breath at a time", () => {
  const body = "I have been looking at the same three coins since the morning, and the quiet one had nine new holders. Not one of them sold. I would rather wait for a second evening like this one before I touch it, because one good hour is only an hour.";
  const all = breaths(body, 130);
  assert.equal(all.join(" "), body); assert.ok(all.length > 1); for (const b of all) assert.ok([...b].length <= 130, b);
  assert.ok(all[0]!.endsWith("."), "it stops where a sentence stops");
});
test("no last word is left to hang there alone, and still nothing is lost", () => {
  assert.deepEqual(breaths("@Wren sells into crowds, so we will see who was right.", 52), ["@Wren sells into crowds,", "so we will see who was right."]);
  const b = breaths("the quiet one had nine new holders by the evening today", 52); assert.equal(b.join(" "), "the quiet one had nine new holders by the evening today"); assert.ok(b.every((x) => x.length >= 14 && x.length <= 52), b.join(" | "));
  assert.deepEqual(breaths("It held its level for all of three days in a row now. Good.", 54), ["It held its level for all of three days in a row now.", "Good."], "a short sentence of its own stays one");
});
test("a word without an end is cut, and nothing of it is lost", () => {
  const body = `look 0x${"ab12".repeat(60)} now`; assert.equal(breaths(body, 70).join("").replaceAll(" ", ""), body.replaceAll(" ", ""));
  assert.deepEqual(breaths("   ", 70), []); assert.deepEqual(breaths("3.2 is not two sentences.", 130), ["3.2 is not two sentences."]);
});
test("a breath hangs as long as its words take and a moment more, eight seconds at most", () => {
  assert.equal(beatMs("gm"), 1490); assert.equal(beatMs("a".repeat(500)), 8000);
  const b = beatsOf(line(1, "one two three. four five six seven."), 16); assert.deepEqual(b.map((x) => x.part), b.map((_, i) => i)); assert.equal(b.filter((x) => x.last).length, 1);
});
test("lines are said in the order of their numbers; from four on the newest two, and the rest are counted", () => {
  assert.deepEqual(queued([line(3)], [line(5), line(4)]).lines.map((l) => l.id), [3, 4, 5]);
  const many = queued([line(3)], [line(4), line(5), line(6), line(7)]); assert.deepEqual(many.lines.map((l) => l.id), [6, 7]); assert.equal(many.missed, 3);
  assert.deepEqual(queued([], [line(8, "Wren joined", { who: "room" }), line(9, "  ")]).lines, []);
});
test("what the reader says is heard at once, and nothing said before it is heard as if it answered it", () => {
  const me = line(6, "good evening", { who: "owner", byReader: true });
  assert.deepEqual(heardNext([line(3)], [line(4)]), { lines: [line(3), line(4)], missed: 0, mine: false });
  const one = heardNext([line(3)], [line(5), me, line(7)]); assert.deepEqual(one.lines.map((l) => l.id), [6, 7]); assert.equal(one.missed, 2); assert.ok(one.mine);
  const many = heardNext([], [me, line(7), line(8), line(9), line(10)]); assert.deepEqual(many.lines.map((l) => l.id), [6, 9, 10]); assert.equal(many.missed, 2);
});
test("a line that was taken back is not there any more", () => { assert.ok(stillThere(2, [line(2)])); assert.ok(!stillThere(3, [line(2)])); });
test("an order is told from talk about orders", () => {
  for (const s of ["sell PEPE", "@Robin buy 5 of FROG", "Stop", "please withdraw everything", "send 5 USDG to me"]) assert.ok(soundsLikeOrder(s), s);
  for (const s of ["I would not sell that", "who sells into a crowd?", "gm", "buyers thinned out", "holding mine"]) assert.ok(!soundsLikeOrder(s), s);
});
test("on arrival a whole talk is heard, not one lonely line, and only what was said in one go", () => {
  const at = (id: number, min: number, o: Partial<RoomLine> = {}) => line(id, undefined, { atMs: 1e12 + min * 60_000, ...o }), x = (...l: RoomLine[]) => ({ lines: l, aloud: true, words: "Said just now." });
  const all = [at(1, 0), at(2, 3, { who: "room" }), at(3, 5), at(4, 9), at(5, 12)];
  assert.deepEqual(lastTalk(x(all[4]!), all).lines.map((l) => l.id), [3, 4, 5]);
  assert.deepEqual(lastTalk(x(all[3]!), [at(1, -30), all[3]!]).lines.map((l) => l.id), [4], "half an hour earlier is another talk");
  const two = x(all[2]!, all[4]!); assert.deepEqual(lastTalk(two, all).lines.map((l) => l.id), [1, 3, 5], "what it answered comes first, and nothing is put between the two");
  const three = x(all[0]!, all[2]!, all[4]!); assert.equal(lastTalk(three, all), three);
});
test("one voice alone is no talk: the last time somebody was answered comes first, and nothing said since is left out", () => {
  const at = (id: number, min: number, o: Partial<RoomLine> = {}) => line(id, undefined, { atMs: 1e12 + min * 60_000, ...o }), here = (id: number) => ({ quote: { kind: "here", id } as RoomLine["quote"] }), x = (...l: RoomLine[]) => ({ lines: l, aloud: true, words: "Said just now." });
  const talk = [at(1, -90), at(2, 0), at(3, 1, here(2)), at(4, 2, here(3)), at(5, 3), at(6, 15)]; assert.deepEqual(lastTalk(x(talk[5]!), talk).lines.map((l) => l.id), [2, 3, 4, 5, 6]);
  const crowd = [...talk.slice(0, 5), at(6, 15), at(7, 30), at(8, 45)]; assert.deepEqual(lastTalk(x(crowd[7]!), crowd).lines.map((l) => l.id), [8], "too much was said since: then only the last word");
  const old = [at(1, -400), at(2, -399, here(1)), at(3, 0)]; assert.deepEqual(lastTalk(x(old[2]!), old).lines.map((l) => l.id), [3], "hours ago is another evening");
});
test("whoever speaks while the arrival is still told does not cut it short", () => {
  const told = [line(2), line(3), line(4), line(5)]; assert.deepEqual(heardNext(told, [line(6)], 4), { lines: [...told, line(6)], missed: 0, mine: false });
  const many = heardNext(told, [line(6), line(7), line(8), line(9)], 4); assert.deepEqual(many.lines.map((l) => l.id), [8, 9]); assert.equal(many.missed, 6);
});
