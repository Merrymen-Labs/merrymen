/** Every movement there is: whole, smooth where it comes round again, and the same for everybody however long their legs are. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { FPS, Moves, sample } from "./moves";
import { file, NAMES, realBody, realMoves } from "./test-body";

const M = realMoves(), B = M.bones.length;
/** How far one turn is from another, in degrees. */
const between = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number) => { let d = 0; for (let k = 0; k < 4; k++) d += a[i + k]! * b[j + k]!; return (2 * Math.acos(Math.min(1, Math.abs(d))) * 180) / Math.PI; };

test("there are sixty of them, and every frame of each is a pose somebody could stand in", () => {
  assert.equal(M.names.length, 60); assert.equal(new Set(M.names).size, 60); assert.equal(B, 52);
  for (const n of M.names) {
    const c = M.neutral(n); assert.equal(c.n, Math.round(M.secs(n) * FPS) + 1, n); assert.equal(c.turns.length, c.n * B * 4); assert.equal(c.hips.length, c.n * 3); assert.ok(c.secs > 0.1 && c.secs < 20, `${n} takes ${c.secs} s`);
    for (let i = 0; i < c.turns.length; i += 4) assert.ok(Math.abs(Math.hypot(c.turns[i]!, c.turns[i + 1]!, c.turns[i + 2]!, c.turns[i + 3]!) - 1) < 1e-4, `${n}: a turn that also stretches`);
    for (const h of c.hips) assert.ok(Math.abs(h) <= 3.95, `${n}: the hips are ${h} legs away`);
  }
});

test("what repeats ends as it began", () => {
  const round = M.names.filter((n) => M.neutral(n).loop); for (const n of ["idle", "talk", "walk", "jog", "sit", "sprint"]) assert.ok(round.includes(n as never), n); for (const n of ["throw", "wave", "flip", "sitDown"]) assert.ok(!round.includes(n as never), n);
  for (const n of round) { const c = M.neutral(n), end = (c.n - 1) * B * 4; for (let b = 0; b < B; b++) assert.ok(between(c.turns, b * 4, c.turns, end + b * 4) < 0.5, `${n}: ${M.bones[b]} jumps`); for (let k = 0; k < 3; k++) assert.ok(Math.abs(c.hips[k]! - c.hips[(c.n - 1) * 3 + k]!) < 0.002, n); }
});

test("between two frames lies what is between them; before the start and after the end it stands still", () => {
  const t = new Float32Array(B * 4), h = new Float32Array(3), u = new Float32Array(B * 4), once = M.neutral("throw"), last = (once.n - 1) * B * 4;
  for (const [s, at] of [[-3, 0], [0, 0], [99, last]] as const) { sample(once, s, t, h, B); for (let b = 0; b < B; b++) assert.ok(between(t, b * 4, once.turns, at + b * 4) < 0.1); }
  sample(once, 10.5 / FPS, t, h, B); for (let b = 0; b < B; b++) { const i = (10 * B + b) * 4, whole = between(once.turns, i, once.turns, i + B * 4); assert.ok(Math.abs(between(t, b * 4, once.turns, i) - whole / 2) < 0.2, M.bones[b]); }
  const walk = M.neutral("walk"); for (const s of [0.31, -0.42]) { sample(walk, s, t, h, B); sample(walk, s + walk.secs * 3, u, h, B); for (let b = 0; b < B; b++) assert.ok(between(t, b * 4, u, b * 4) < 0.1, "three rounds later it is the same step"); }
});

test("asked twice it is worked out once, for each body with its own bones and its own legs", () => {
  assert.equal(M.neutral("walk"), M.neutral("walk"));
  for (const n of NAMES) { const b = realBody(n), c = b.fitted.get("walk"); assert.equal(b.fitted.get("walk"), c); assert.notEqual(c.turns, M.neutral("walk").turns); for (let i = 0; i < 9; i++) assert.ok(Math.abs(c.hips[i]! - M.neutral("walk").hips[i]! * b.leg) < 1e-6); for (let i = 0; i < c.turns.length; i += 4) assert.ok(Math.abs(Math.hypot(c.turns[i]!, c.turns[i + 1]!, c.turns[i + 2]!, c.turns[i + 3]!) - 1) < 1e-3); }
});

test("a movement nobody has is said so by name", () => { assert.equal(M.has("walk"), true); assert.equal(M.has("swim"), false); assert.equal(M.secs("swim" as never), 0); assert.throws(() => M.neutral("swim" as never), /no movement called swim/); assert.throws(() => new Moves(file("robin.bin")), /expected MOV1/); });
