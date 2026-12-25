/** How he is turned by a finger: along with it, with some swing left, and back to the mirror after a while. */
import assert from "node:assert/strict";
import { it } from "node:test";
import { ROUND_PX, Turning } from "./turning";

const run = (t: Turning, secs: number, dt = 1 / 60) => { let on = true; for (let i = 0; i < secs / dt && on; i++) on = t.step(dt); return on; };

it("one pull across is one whole round, and he goes along with the finger", () => {
  const seen: number[] = [], t = new Turning((x) => seen.push(x)); t.grab(0); t.drag(ROUND_PX / 2, 200); assert.ok(Math.abs(t.x - Math.PI) < 1e-9); t.drag(ROUND_PX, 400); assert.ok(Math.abs(t.x - Math.PI * 2) < 1e-9); assert.equal(seen.at(-1), t.x);
});
it("let go in a swing he turns on, comes to rest, waits, and looks into the mirror again", () => {
  const t = new Turning(() => {}); t.grab(0); for (let i = 1; i <= 10; i++) t.drag(i * 10, i * 16); const at = t.x; t.drop(170); run(t, 0.5); assert.ok(t.x > at + 0.3, "keeps some of the swing"); run(t, 2); const rest = t.x; run(t, 1); assert.equal(t.x, rest, "stands still to be looked at"); assert.equal(run(t, 3), false); assert.equal(t.x, 0); assert.ok(t.still);
});
it("held still before letting go, he stays where he was put", () => { const t = new Turning(() => {}); t.grab(0); t.drag(80, 100); const at = t.x; t.drop(400); run(t, 1); assert.equal(t.x, at); });
it("the back of him needs no more words from the page: he is sent to the mirror once, by the short way", () => { const seen: number[] = [], t = new Turning((x) => seen.push(x)); t.grab(0); t.drag(ROUND_PX * 3, 100); t.drop(400); seen.length = 0; run(t, 4); assert.deepEqual(seen, [0]); });
it("where nothing moves a turn is there at once", () => { const t = new Turning(() => {}); t.calm = true; t.nudge(0.8); assert.equal(t.x, 0.8); t.grab(0); t.drag(50, 10); t.drop(12); assert.equal(t.v, 0); });
it("a finger stops a turn that is on its way", () => { const t = new Turning(() => {}); t.go(6, 1); run(t, 0.4); const at = t.x; t.grab(0); run(t, 1); assert.equal(t.x, at); });
