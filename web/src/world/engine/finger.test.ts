import assert from "node:assert/strict";
import { test } from "node:test";
import { ENOUGH, Patience, Reader, REST, THROWN, type Means, type Zone } from "./finger";

/** Plays a gesture through: what the finger meant, in order, each word once. */
type Step = [t: number, x: number, y: number, zone?: Zone];
function play(steps: Step[], o: { up?: boolean; hover?: boolean } = {}) {
  const r = new Reader(), said: Means[] = [], hear = (m: Means | null) => { if (m && said.at(-1) !== m) said.push(m); }, zone = (x: number, y: number): Zone => (Math.hypot(x / 0.17, (y - 0.36) / 0.2) < 1 ? "head" : Math.abs(x) < 0.21 && y > -0.56 && y < 0.34 ? "body" : y > 0.42 ? "sky" : Math.abs(x) < 0.4 ? "near" : "far");
  const [t0, x0, y0, z0] = steps[0]!; if (!o.hover) hear(r.press(t0, x0, y0, z0 ?? zone(x0, y0)));
  for (let i = 1; i < steps.length; i++) { const [a, ax, ay] = steps[i - 1]!, [b, bx, by, z] = steps[i]!; for (let t = a + 1 / 60; t <= b + 1e-9; t += 1 / 60) { const k = (t - a) / (b - a), x = ax + (bx - ax) * k, y = ay + (by - ay) * k; if (Math.hypot(bx - ax, by - ay) > 0) hear(r.move(t, x, y, z ?? zone(x, y))); hear(r.tick(t)); } }
  if (o.up !== false && !o.hover) hear(r.release(steps.at(-1)![0])); return { said, r };
}
/** To and fro about a place. */
const rub = (x: number, y: number, by: number, each: number, n: number): Step[] => Array.from({ length: n }, (_, i) => [i * each, x + (i % 2 ? by : -by), y + (i % 3) * 0.004] as Step);

test("a tap on him is a poke, and he gives way before anybody knows that", () => { assert.deepEqual(play([[0, 0.05, 0.1], [0.08, 0.05, 0.1]]).said, ["press", "poke"]); });
test("held for a third of a second it takes him by the hood; let go it drops him", () => { assert.deepEqual(play([[0, 0, 0.1], [0.5, 0, 0.1], [0.9, 0, 0.5], [1.6, 0, 0.5]]).said, ["press", "lift", "drop"]); });
test("pulled away without waiting it lifts him too", () => { assert.deepEqual(play([[0, 0, 0.1], [0.15, 0, 0.5], [1.2, 0, 0.6], [1.6, 0, 0.6]]).said, ["press", "lift", "drop"]); });
test("a finger that he has caught may rest there; pulled away it takes him along, and the next one is an ordinary finger", () => {
  const r = new Reader(), rest = (from: number, to: number) => { for (let t = from; t < to; t += 1 / 60) { const m = r.tick(t); if (m) return m; } return null; };
  r.press(0, 0, 0.1, "body"); r.kept = true; assert.equal(rest(0, 3), null); assert.equal(r.release(3), "leave"); r.press(4, 0, 0.1, "body"); r.kept = true; assert.equal(rest(4, 5), null); assert.equal(r.move(5.1, 0, 0.5, "sky"), "lift"); assert.equal(r.release(6), "drop"); r.press(7, 0, 0.1, "body"); assert.equal(rest(7, 8), "lift");
});
test("let go in a swing it throws him, let go at rest it does not", () => {
  const swung = play([[0, 0, 0.1], [0.4, 0, 0.1], [0.8, -0.3, 0.5], [0.9, 0.2, 0.55]]); assert.equal(swung.said.at(-1), "throw"); assert.ok(0.5 / 0.1 > THROWN);
  assert.equal(play([[0, 0, 0.1], [0.4, 0, 0.1], [0.8, -0.3, 0.5], [0.9, 0.2, 0.55], [1.3, 0.2, 0.55]]).said.at(-1), "drop");
});
test("slowly over his hair is stroking, to and fro as well", () => {
  assert.deepEqual(play([[0, -0.1, 0.42], [0.9, 0.1, 0.42]]).said, ["press", "stroke", "leave"]); assert.deepEqual(play([[0, -0.12, 0.42], [0.6, 0.12, 0.42], [1.2, -0.12, 0.42], [1.8, 0.12, 0.42]]).said, ["press", "stroke", "leave"]);
});
test("quick to and fro is a tickle, wherever on him", () => { assert.ok(play(rub(0, -0.05, 0.06, 0.08, 12)).said.includes("tickle")); assert.ok(play(rub(0, 0.38, 0.1, 0.07, 14)).said.includes("tickle")); assert.ok(!play(rub(0, -0.05, 0.06, 0.08, 12)).said.includes("lift")); });
test("a tickle that stops is over, though the finger stays", () => { const steps = rub(0, -0.05, 0.06, 0.08, 12), [t, x, y] = steps.at(-1)!; const { said } = play([...steps, [t + 0.8, x, y]], { up: false }); assert.equal(said.filter((m) => m === "leave").length, 1); });
test("round his head is a circle, with a mouse that only passes too; to and fro never is", () => {
  const ring: Step[] = Array.from({ length: 80 }, (_, i) => [i * 0.03, Math.cos(i * 0.22) * 0.36, 0.36 + Math.sin(i * 0.22) * 0.36, "sky"] as Step); assert.ok(play(ring).said.includes("circle")); assert.ok(play(ring, { hover: true }).said.includes("circle")); assert.ok(!play(rub(0, 0.38, 0.1, 0.07, 60)).said.includes("circle"));
});
test("beside him: one tap is a place to go, two are a race; close by two are a clap", () => {
  const two = (x: number) => { const r = new Reader(), z: Zone = x > 0.4 ? "far" : "near"; r.press(0, x, -0.4, z); const a = r.release(0.06); r.press(0.25, x, -0.4, z); return [a, r.release(0.31)]; }; assert.deepEqual(two(0.6), ["walk", "race"]); assert.deepEqual(two(0.3), ["tap", "clap"]);
});
test("a finger that rests in the sky is something to aim beside, a tap on the oak shakes it", () => { assert.ok(play([[0, 0.2, 0.9], [0.9, 0.2, 0.9]]).said.includes("leaf")); const r = new Reader(); r.press(0, -0.9, 0.5, "oak"); assert.equal(r.release(0.06), "acorn"); });
test("taken away by a call or a scroll he is put down, never thrown", () => { const { r } = play([[0, 0, 0.1], [0.4, 0, 0.1], [0.8, -0.3, 0.5], [0.9, 0.2, 0.55]], { up: false }); assert.equal(r.off(), "drop"); assert.equal(r.down, false); assert.equal(r.release(1), null); });

test("twenty seconds of one toy are enough, then it rests for a minute; another one is not touched by that", () => {
  const p = new Patience(); let t = 0, full = false; while (!full && t < 60) { t += 0.1; full = p.spend("tickle", 0.1, t); } assert.ok(Math.abs(t - ENOUGH) < 0.2); assert.ok(p.tired("tickle", t + 1)); assert.ok(!p.tired("poke", t + 1)); assert.ok(!p.tired("tickle", t + REST + 0.1));
});
test("changing toys gives him his patience back", () => { const p = new Patience(); let t = 0; for (let i = 0; i < 150; i++) assert.equal(p.spend("tickle", 0.1, (t += 0.1)), false); p.spend("poke", 0.1, (t += 0.1)); for (let i = 0; i < 150; i++) assert.equal(p.spend("tickle", 0.1, (t += 0.1)), false); });
