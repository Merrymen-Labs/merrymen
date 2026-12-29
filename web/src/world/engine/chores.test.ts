import assert from "node:assert/strict";
import { test } from "node:test";
import { atOnce, Chores, type Work } from "./chores";

/** A clock that only goes on when work is done. */
const at = { now: 0 }, clock = () => at.now;
const work = function* (n: number, ms: number, log?: string[], name = ""): Work<string> { for (let i = 0; i < n; i++) { at.now += ms; log?.push(name + i); yield; } return name; };

test("a turn never takes much longer than it was given, however long the steps are", () => {
  for (const ms of [0.5, 2, 5, 9]) { const c = new Chores(clock); c.do(work(60, ms)); let turns = 0; while (!c.idle) { const t = at.now; c.turn(6); turns++; assert.ok(at.now - t <= Math.max(6, ms) + 0.001 || turns === 1, `${at.now - t} ms with steps of ${ms}`); assert.ok(turns < 200); } }
});

test("once a step was long, the next one waits for a picture with room for it", () => {
  const c = new Chores(clock); c.do((function* (): Work<void> { for (;;) { at.now += 4; yield; } })()); c.turn(6); const t = at.now; c.turn(6); assert.equal(at.now - t, 4);
});

test("what somebody waits for goes first, and the rest is done one after the other", () => {
  const c = new Chores(clock), log: string[] = []; c.do(work(3, 1, log, "a")); c.do(work(3, 1, log, "b")); const late = c.do(work(2, 1, log, "c")); c.turn(0); assert.deepEqual(log, ["a0"]);
  late.wanted = true; assert.ok(c.wanted); while (!c.idle) c.turn(0); assert.deepEqual(log, ["a0", "c0", "c1", "a1", "a2", "b0", "b1", "b2"]); assert.ok(!c.wanted);
});

test("only what is waited for is done where nothing else may be", () => {
  const c = new Chores(clock), log: string[] = []; c.do(work(3, 1, log, "a")); assert.equal(c.turn(5, false), false); assert.deepEqual(log, []);
});

test("whoever waits for the graphics card lets the others go on, and takes its turn when it is ready", () => {
  const c = new Chores(clock), log: string[] = []; let ready = false; c.do((function* (): Work<void> { log.push("ask"); yield () => ready; log.push("go"); })(), true); c.do(work(2, 1, log, "b"), true);
  for (let i = 0; i < 6; i++) c.turn(0); assert.deepEqual(log, ["ask", "b0", "b1"]); assert.ok(c.wanted); assert.equal(c.turn(5), false); ready = true; c.turn(5); assert.deepEqual(log, ["ask", "b0", "b1", "go"]); c.turn(5); assert.ok(c.idle);
});

test("work that breaks is told of and does not stop the rest", () => {
  const c = new Chores(clock), log: string[] = [], said: unknown[] = []; c.do((function* (): Work<void> { yield; throw new Error("no"); })(), false, (e) => said.push((e as Error).message)); c.do(work(1, 1, log, "b")); for (let i = 0; i < 6; i++) c.turn(1); assert.deepEqual(said, ["no"]); assert.deepEqual(log, ["b0"]); assert.ok(c.idle);
});

test("all at once gives what the steps give", () => assert.equal(atOnce(work(5, 1, undefined, "x")), "x"));
