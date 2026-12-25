import assert from "node:assert/strict";
import test from "node:test";
import { clock, day, exactly, isToday, shortDay, when } from "./at";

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
test("a clock that runs slow never says a day to come", () => { assert.equal(when(at(2027, 1, 24, 0, 1), now), "00:01"); });
