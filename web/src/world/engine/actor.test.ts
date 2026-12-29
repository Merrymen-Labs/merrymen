/** Somebody whole, moved by hand without a graphics card: nothing breaks in any movement, and what is asked of them they do. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { faceLines, type Actor } from "./actor";
import { NAMES, realMoves, somebody } from "./test-body";

const small = { face: 64, dye: 8 }, run = (a: Actor, secs: number, each?: () => void) => { for (let i = 0; i < Math.round(secs * 60); i++) { a.step(1 / 60); each?.(); } };
/** Where a joint is, from what is sent to the graphics card. */
const joint = (a: Actor, bone: string) => { const i = a.body.at(bone), m = a.mesh.skeleton.boneMatrices!, o = i * 16, [x, y, z] = a.body.pos.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number]; return new Vector3(m[o]! * x + m[o + 4]! * y + m[o + 8]! * z + m[o + 12]!, m[o + 1]! * x + m[o + 5]! * y + m[o + 9]! * z + m[o + 13]!, m[o + 2]! * x + m[o + 6]! * y + m[o + 10]! * z + m[o + 14]!); };

test("sixty movements on three bodies, one after the other: no broken number, nobody sinks into the ground, nobody comes apart", () => {
  for (const n of NAMES) {
    const a = somebody(n, ["feather", "quiver", "staff"], small), arm = joint(a, "foreL").distanceTo(joint(a, "handL"));
    for (const m of realMoves().names) {
      void a.play(m, { again: true, soft: 0.05 }); let lowest = 9; const T = Math.min(3, realMoves().secs(m));
      for (let t = 0; t < T; t += 1 / 30) {
        a.step(1 / 30); for (const v of a.mesh.skeleton.boneMatrices!) if (!Number.isFinite(v)) assert.fail(`${n} ${m} at ${t.toFixed(2)} s`);
        lowest = Math.min(lowest, joint(a, "toeL").y, joint(a, "toeR").y); assert.ok(Math.abs(joint(a, "foreL").distanceTo(joint(a, "handL")) - arm) < 1e-3, `${n} ${m}: an arm keeps its length`);
      }
      assert.ok(lowest > -0.56, `${n} ${m}: a foot goes ${(-0.5 - lowest).toFixed(3)} into the ground`);
    }
    a.dispose();
  }
});

test("whoever stands has both feet on the ground", () => { for (const n of NAMES) { const a = somebody(n, [], small); for (const m of ["idle", "talk", "think", "fold", "listen", "palms", "lantern", "proud"] as const) { void a.play(m, { again: true }); run(a, 1.5, () => { for (const f of ["toeL", "toeR"]) { const y = joint(a, f).y; assert.ok(y > -0.52 && y < -0.42, `${n} ${m}: ${f} at ${y.toFixed(3)}`); } }); } a.dispose(); } });

test("a movement that ends says so, one that repeats is under way at once, and the next one never leaves the last unanswered", async () => {
  const a = somebody("robin", [], small); let over = 0; const wave = a.play("wave").then(() => { over++; }); run(a, realMoves().secs("wave") * 0.6); await Promise.resolve(); assert.equal(over, 0); run(a, realMoves().secs("wave") * 0.6); await wave; assert.equal(over, 1);
  await a.play("idle"); assert.equal(a.playing, "idle"); const cut = a.play("throw"); run(a, 0.1); void a.play("idle"); await cut; const top = a.also("yes", "head"); assert.equal(a.above, "yes"); void a.also(null); await top; assert.equal(a.above, null); a.dispose();
});

test("a hand goes where it is sent, as far as the arm is long, and comes back", () => {
  for (const n of NAMES) for (const s of ["L", "R"] as const) {
    const a = somebody(n, [], small), out = s === "L" ? 1 : -1, to = new Vector3(out * 0.24, 0.2, 0.2), rest = joint(a, `hand${s}`); a.hand(s, to); run(a, 1.5); const there = a.grip[s].getWorldPosition(new Vector3()); assert.ok(there.distanceTo(to) < 0.09, `${n} ${s}: ${there.toArray().map((v) => v.toFixed(2)).join()}`);
    a.hand(s, new Vector3(out * 5, 0, 0)); run(a, 1.5); assert.ok(joint(a, `hand${s}`).length() < 0.75, `${n}: an arm does not get longer`); a.hand(s, null); run(a, 2); assert.ok(joint(a, `hand${s}`).distanceTo(rest) < 0.06, `${n}: back where it hung`); a.dispose();
  }
});

test("they turn their head to what they look at, and not further than a neck goes", () => {
  const a = somebody("wren", [], small), side = () => { const q = a.head.getWorldQuaternion(a.head.quaternion.clone()); return new Vector3(0, 0, 1).applyQuaternion(q); }; run(a, 1); const ahead = side().x; a.lookAt(new Vector3(3, 0.4, 3)); run(a, 1.5); const left = side().x; a.lookAt(new Vector3(-3, 0.4, 3)); run(a, 1.5); const right = side().x; assert.ok(left > ahead + 0.25 && right < ahead - 0.25, `${right} ${ahead} ${left}`);
  a.lookAt(new Vector3(0, 0.3, -4)); run(a, 2); assert.ok(side().z > -0.1, "nobody's head goes round to the back"); a.lookAt(null); run(a, 2); assert.ok(Math.abs(side().x - ahead) < 0.12); a.dispose();
});

test("put down somewhere else, hair and cloth come along instead of being drawn across the land", () => {
  const a = somebody("robin", ["feather"], small); a.wind.set(0.7, 0, 0.1); run(a, 1); const far = () => Math.max(...a.body.names.map((b) => joint(a, b).distanceTo(new Vector3()))), was = far(); a.root.position.set(12, 0, -4); a.still(); a.step(1 / 60); assert.ok(far() < was + 0.1, `${far()}`); for (let i = 0; i < 90; i++) { a.root.position.x += 0.02; a.step(1 / 60); assert.ok(far() < 0.9, `running, at ${i}: ${far()}`); }
  // A tab that was asleep for a minute wakes up with one long step.
  a.step(60); assert.ok(far() < 0.9); a.dispose();
});

test("a hand that is held open closes round something, and opens again", () => {
  for (const n of NAMES) {
    const a = somebody(n, [], small), gap = () => joint(a, "middle3R").distanceTo(joint(a, "handR")), open = realMoves().secs("palms") * 0.4, show = () => { void a.play("palms", { again: true, from: open, speed: 0, soft: 0.02 }); }; show(); run(a, 1); const was = gap();
    a.close("R", 1); run(a, 1); assert.ok(gap() < was * 0.86, `${n}: ${was.toFixed(3)} to ${gap().toFixed(3)}`); a.close("R", 0); run(a, 1.5); assert.ok(Math.abs(gap() - was) < 0.004); a.dispose();
  }
});

test("far away they are drawn with a third of the triangles, and with heavier lines in the face", () => {
  const a = somebody("john", [], small), many = a.mesh.geometry.index!.count; a.detail(false); assert.ok(a.mesh.geometry.index!.count * 3 <= many * 1.02); assert.equal(a.line.geometry, a.mesh.geometry, "the ink goes round the same shape"); a.detail(true); assert.equal(a.mesh.geometry.index!.count, many); a.dispose();
  assert.equal(faceLines(200), 1); assert.equal(faceLines(52), 1); let was = 1; for (let h = 50; h >= 4; h -= 2) { const w = faceLines(h); assert.ok(w >= was); was = w; } assert.equal(was, 1.75);
});

test("another look goes on the same person", () => { const a = somebody("robin", [], small); assert.equal(a.wears.worn?.length, 0); const next = { ...a.wears, worn: ["beanie"] as const, face: { ...a.wears.face, iris: "#3fa58a" } }; a.wear(next); run(a, 0.5); assert.equal(a.wears, next); assert.equal(a.face.look.iris, "#3fa58a"); a.dispose(); assert.equal(a.root.parent, null); });
