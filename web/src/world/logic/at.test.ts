import assert from "node:assert/strict";
import test from "node:test";
import { byNight, clock, day, exactly, isToday, shortDay, when, yearBare } from "./at";
import { comma, gap, stop } from "./line";
import { agoWords } from "./when";

const at = (y: number, m: number, d: number, h: number, min: number) => new Date(y, m - 1, d, h, min, 5).getTime();
const now = at(2027, 1, 23, 14, 30);

test("a time is said the way a person says it", () => {
  assert.equal(clock(at(2027, 1, 23, 4, 7)), "04:07");
  assert.equal(when(at(2027, 1, 23, 14, 10), now), "14:10");
  assert.equal(when(at(2027, 1, 22, 23, 59), now), "yesterday, 23:59", "yesterday is a night ago, not 24 hours");
  assert.equal(when(at(2027, 1, 21, 14, 10), now), "21 January, 14:10");
  assert.equal(when(at(2026, 12, 30, 9, 5), now), "30 December 2026, 09:05");
  assert.equal(day(at(2027, 2, 6, 0, 0), now), "6 February"); assert.equal(shortDay(at(2027, 1, 23, 0, 0)), "23 Jan");
  assert.equal(isToday(at(2027, 1, 23, 0, 0), now), true); assert.equal(isToday(at(2027, 1, 22, 23, 59), now), false);
  assert.match(exactly(at(2027, 1, 23, 14, 10)), /^23 January 2027.*14:10:05$/);
});
test("a clock that runs slow does not say that what has just happened is still to come", () => {
  const late = at(2027, 1, 23, 23, 58); assert.equal(when(at(2027, 1, 24, 0, 1), late), "00:01"); assert.equal(isToday(at(2027, 1, 24, 0, 1), late), true);
});
test("how long something still lasts is counted by midnights: its last day is today, however many hours it has", () => {
  // Core rounds whole days up, so two hours left and 23 hours left were both "tomorrow".
  const left = (end: number, days = 1) => byNight({ expiresSoon: { days }, state: "live" }, end, now).expiresSoon?.days;
  assert.equal(left(at(2027, 1, 23, 16, 30)), 0); assert.equal(left(at(2027, 1, 23, 23, 59)), 0); assert.equal(left(at(2027, 1, 24, 0, 1)), 1); assert.equal(left(at(2027, 1, 24, 23, 0), 2), 1); assert.equal(left(at(2027, 1, 25, 0, 30), 2), 2);
  const none = { expiresSoon: null }, soon = { expiresSoon: { days: 2 } }; assert.equal(byNight(none, at(2027, 1, 24, 0, 1), now), none, "what is not soon stays unsaid"); assert.equal(byNight(soon, null, now), soon);
});
test("what is to come says which day", () => {
  assert.equal(when(at(2027, 1, 23, 20, 0), now), "20:00"); assert.equal(when(at(2027, 1, 24, 1, 0), now), "tomorrow, 01:00"); assert.equal(when(at(2027, 1, 26, 9, 5), now), "26 January, 09:05");
  assert.equal(isToday(at(2027, 1, 24, 1, 0), now), false);
});

test("a Russian year does not bring a second full stop to the end of a sentence", () => {
  const written = new Intl.DateTimeFormat("ru", { day: "numeric", month: "long", year: "numeric" }).format(at(2027, 1, 6, 12, 0));
  assert.equal(`до ${yearBare(written)}.`, "до 6 января 2027."); assert.equal(yearBare("6 January 2027"), "6 January 2027"); assert.equal(yearBare("2 г."), "2 г.", "a gram is no year");
});

test("what is put together here follows the reader's own language: its signs, its spaces, and no capital in the middle of a sentence", () => {
  const had = (globalThis as { document?: unknown }).document, as = <T,>(lang: string, f: () => T): T => { (globalThis as { document?: unknown }).document = { documentElement: { lang } }; try { return f(); } finally { if (had === undefined) delete (globalThis as { document?: unknown }).document; else (globalThis as { document?: unknown }).document = had; } };
  const yesterday = at(2027, 1, 22, 16, 33);
  assert.equal(when(yesterday, now), "yesterday, 16:33"); assert.equal(as("ja", () => when(yesterday, now)), "昨日 16:33"); assert.equal(as("vi", () => when(yesterday, now)), "hôm qua, 16:33");
  assert.deepEqual([comma(), stop(), gap()], [", ", ".", " "]); assert.deepEqual(as("ja", () => [comma(), stop(), gap()]), ["、", "。", ""]); assert.deepEqual(as("zh-CN", () => [comma(), stop(), gap()]), ["，", "。", ""]);
  assert.equal(as("zh-CN", () => agoWords(now, now)), "刚刚", "it has just happened, it is not happening"); assert.equal(agoWords(now, now), "just now");
});
