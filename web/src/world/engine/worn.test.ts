/** What somebody wears: that all of it is there, fits, costs what it may, never hides the eyes, and leaves the hands free. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Vector3, Vector4, type Mesh } from "three";
import { drawn, lookFrom, WORN, type WornWord } from "../look";
import type { Move } from "./moves";
import { NAMES, realBody, somebody } from "./test-body";
import { cut, holds } from "./worn";
import { Lag } from "./worn-lag";

const AIR: readonly string[] = WORN.air, THINGS = Object.values(WORN).flat().filter((w) => !AIR.includes(w)) as WornWord[];
/** Triangles of the thing itself. Its ink is the same ones once more. */
const cost = (w: WornWord, body: (typeof NAMES)[number]) => { const g = cut(w, realBody(body))!.geo, m = g.getAttribute("aMark"), ix = g.index!; let n = 0; for (let i = 0; i < ix.count; i += 3) if (m.getW(ix.getX(i)) === 0) n++; return n; };

test("all 25 things are there, for every body, each in one piece and within its budget", () => {
  assert.equal(THINGS.length + AIR.length, 25);
  for (const body of NAMES) for (const w of THINGS) {
    const c = cut(w, realBody(body)); assert.ok(c, `${w} for ${body}`); assert.equal(c.geo.groups.length, 0);
    const n = cost(w, body); assert.ok(n > 100 && n <= 1500, `${w} on ${body}: ${n} triangles`);
    assert.ok((c.joints?.length ?? 0) <= 8, `${w}: too many joints`);
    const p = c.geo.getAttribute("position").array; for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]), `${w} on ${body}: a point is nowhere`);
  }
});

test("a thing is cut once for each body, however many wear it", () => {
  assert.equal(cut("wizard", realBody("robin")), cut("wizard", realBody("robin"))); assert.notEqual(cut("wizard", realBody("robin")), cut("wizard", realBody("wren")));
});

test("nothing on the head comes down over the eyes, and every lens sits before one", () => {
  for (const body of NAMES) {
    const b = realBody(body), f = b.face, eyes = [f.eR, f.eL];
    for (const w of [...WORN.head, ...WORN.face]) {
      const p = cut(w, b)!.geo.getAttribute("position"); let before = 0; const near = [9, 9];
      for (let i = 0; i < p.count; i++) for (const [k, [x, y]] of eyes.entries()) { const dx = p.getX(i) - x, dy = p.getY(i) - y, d = Math.hypot(dx, dy); if (p.getZ(i) > f.z - 0.01) { near[k] = Math.min(near[k]!, d); if (Math.abs(dx) < 0.014 && Math.abs(dy) < 0.013) before++; } }
      if ((WORN.head as readonly string[]).includes(w)) assert.equal(before, 0, `${w} hides an eye of ${body}`); else assert.ok(w === "monocle" ? near[1]! < 0.004 : w === "visor" ? before > 0 : Math.max(...near) < 0.004, `${w} misses the eyes of ${body}: ${near}`);
    }
  }
});

test("held things are put away for anything the hands are needed for", () => {
  for (const m of ["throw", "catch", "air", "flip", "roll", "aim", "loose", "wave", "fold", "carry", "pickup", "dance", "stretch"] as Move[]) for (const s of ["L", "R"] as const) assert.equal(holds(s, m), false, `${m} ${s}`);
  for (const m of ["idle", "walk", "sit", "lean", "talk"] as Move[]) for (const s of ["L", "R"] as const) assert.equal(holds(s, m), true, `${m} ${s}`);
  // The right hand goes to the chin, the left one may go on holding.
  for (const m of ["think", "ponder", "listen"] as Move[]) { assert.equal(holds("R", m), false); assert.equal(holds("L", m), true); }
});

const run = (a: ReturnType<typeof somebody>, secs: number) => { for (let t = 0; t < secs; t += 1 / 60) { a.root.updateMatrixWorld(true); a.step(1 / 60); } };
const held = (a: ReturnType<typeof somebody>, i = 0) => a.root.children.filter((q) => (q as Mesh).isMesh && !(q as { isSkinnedMesh?: boolean }).isSkinnedMesh)[i] as Mesh;

test("a staff is in the right hand, upright and on the ground; it goes when the hand is sent for, and comes back", () => {
  for (const body of NAMES) {
    const a = somebody(body, ["staff"]); a.play("idle", { soft: 0.01 }); a.still(); run(a, 1.2); const m = held(a), p = new Vector3(), up = new Vector3();
    assert.ok(m.visible); p.setFromMatrixPosition(m.matrix); assert.ok(p.distanceTo(a.grip.R.position) < 1e-4, `${body}: it left the hand`); up.setFromMatrixColumn(m.matrix, 1).normalize(); assert.ok(up.y > 0.93, `${body}: it leans ${up.y}`);
    const q = m.geometry.getAttribute("position"), v = new Vector3(); let low = 9; for (let i = 0; i < q.count; i++) low = Math.min(low, v.fromBufferAttribute(q, i).applyMatrix4(m.matrix).y); assert.ok(Math.abs(low + 0.5) < 0.035, `${body}: its foot is at ${low}`);
    a.hand("R", new Vector3(0.1, 0.4, 0.3)); run(a, 0.5); assert.equal(m.visible, false, "it stayed in a hand that is wanted"); a.hand("R", null); run(a, 1); assert.equal(m.visible, true, "it did not come back"); a.dispose();
  }
});

test("putting on and taking off leaves nothing behind", () => {
  const a = somebody("john"), bare = a.root.children.length, all: WornWord[] = ["wizard", "glasses", "backpack", "lantern", "fox", "embers"], look = { body: "john" as const, dyes: {}, face: a.face.look };
  a.wear({ ...look, worn: all }); assert.deepEqual([...a.worn.words].sort(), [...all].sort()); assert.equal(a.root.children.length, bare + 6); run(a, 0.3);
  a.wear({ ...look, worn: ["owl"] }); assert.deepEqual(a.worn.words, ["owl"]); assert.equal(a.root.children.length, bare + 1); a.wear({ ...look, worn: [] }); assert.equal(a.root.children.length, bare);
});

test("a fox walks after whoever it belongs to and sits down when they stop", () => {
  const a = somebody("wren", ["fox"]), fox = held(a), at = new Vector3(), there = () => at.setFromMatrixPosition(new Matrix4().multiplyMatrices(a.root.matrixWorld, fox.matrix)); run(a, 0.5);
  a.play("walk"); const v = a.pace("walk"); for (let i = 0; i < 180; i++) { a.root.position.z += v / 60; a.root.updateMatrixWorld(true); a.step(1 / 60); const d = there().distanceTo(a.root.position); assert.ok(d < 1.5, `it was left behind by ${d}`); }
  a.play("idle"); run(a, 2); assert.ok(Math.abs(there().z - a.root.position.z) < 0.2); assert.ok(Math.abs(at.y - (a.root.position.y - 0.5)) < 0.02, "its feet are on the ground");
});

test("what trails behind swings, comes to rest, and never turns further than it may", () => {
  const j = { bone: "head", at: [0, 40, 0] as [number, number, number], to: [0, 52, 0] as [number, number, number], k: 20, d: 0.15, g: 3, most: 0.7 }, lag = new Lag(j), m = new Matrix4(), out = new Vector4(), still = new Vector3(), turn = () => 2 * Math.acos(Math.min(1, Math.abs(out.w)));
  lag.step(1 / 60, m, still, 0, out); let most = 0; for (let i = 0; i < 90; i++) { m.makeTranslation(Math.sin(i * 0.3) * 0.6, 0, 0); lag.step(1 / 60, m, still, i / 60, out); most = Math.max(most, turn()); assert.ok(turn() < 0.72, `turned by ${turn()}`); } assert.ok(most > 0.2, `it hardly moved: ${most}`);
  for (let i = 0; i < 240; i++) lag.step(1 / 60, m, still, 2 + i / 60, out); assert.ok(turn() < 0.06, `it never came to rest: ${turn()}`);
});

test("whatever a born agent wears reaches the one who draws it", () => {
  let some = 0; for (let i = 1; i < 60; i++) { const l = lookFrom(i); assert.deepEqual(drawn(l).worn, l.worn); some += l.worn.length; } assert.ok(some > 5);
});
