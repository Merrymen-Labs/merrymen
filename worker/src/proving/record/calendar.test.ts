import assert from "node:assert/strict";
import { test } from "node:test";
import { closing, isOpen, minutesOf, newYork, opening, session, utc } from "./calendar";

test("the exchange opens at half past nine in New York, in winter and in summer", () => {
  assert.deepEqual(["2026-12-28", "2027-03-12", "2027-03-15", "2027-11-05", "2027-11-08"].map((d) => utc(opening(d)).slice(11, 16)), ["14:30", "14:30", "13:30", "13:30", "14:30"]);
  assert.deepEqual(newYork(Date.UTC(2027, 0, 1, 4, 59)), { day: "2026-12-31", minute: 1_439, time: "23:59" });
});
test("closed days, half days and the sessions between them", () => {
  assert.deepEqual(["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-28"].map(isOpen), [true, false, false, true]);
  assert.deepEqual([minutesOf("2027-11-26"), utc(closing("2027-11-26")).slice(11, 16)], [210, "18:00"]);
  assert.deepEqual([session("2026-12-24", 1), session("2026-12-28", -1), session("2026-12-26", 0), session("2026-12-31", 2)], ["2026-12-28", "2026-12-24", "2026-12-28", "2027-01-05"]);
});
test("after its last day the calendar says nothing instead of guessing", () => { assert.throws(() => isOpen("2029-01-02"), /ends on 2028-12-31/); });
