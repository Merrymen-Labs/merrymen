import assert from "node:assert/strict";
import test from "node:test";
import { byNight, clock, day, exactly, isToday, shortDay, when } from "./at";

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
