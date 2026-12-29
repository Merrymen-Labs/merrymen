/** What he does when nothing happens: small, never the same twice, gone at once when anybody wants him, and everything he borrowed is given back. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, Quaternion, Vector3 } from "three";
import { Idle, JOBS, Order, type Job } from "./idle";
import { ground } from "./scenery/land";
import { NAMES, somebody } from "./test-body";
import { bareStage, HOME, inside, jointOf, YAW } from "./test-stage";

const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function camp(name: (typeof NAMES)[number], order?: Order) {
  const st = bareStage(390, 592), me = somebody(name), land = new Group(), is = { over: 0 }; me.headSize = 1.34; me.root.position.copy(HOME); me.root.rotation.y = YAW; me.play("idle"); me.still(); st.scene.add(me.root, land);
  const idle = new Idle({ me, stage: st, land, stand: () => ({ at: HOME.toArray() as [number, number, number], yaw: YAW }), over: () => { is.over++; me.play("idle", { soft: 0.22 }); me.feel("calm"); } }, order), rest = st.scene.children.length;
  const step = (may = true, dt = 1 / 60) => { idle.step(dt, may); me.root.rotation.y += ((idle.yaw ?? YAW) - me.root.rotation.y) * Math.min(1, dt * 7); me.lookAt(idle.sees ?? st.cam.position); me.step(dt); };
  const free = (why: string) => {
    const s = inside(me); assert.equal(idle.busy, false, why); assert.equal(idle.sees, null, why); assert.equal(idle.yaw, null, why); assert.equal(st.scene.children.length, rest, `${why}: something was left lying about`); for (const [bone, b] of s.bends) for (const k of ["x", "y", "z"] as const) assert.equal(b[k].to, 0, `${why}: ${bone} is still bent`);
    for (const q of ["L", "R"] as const) { assert.equal(s.reach[q].w.to, 0, `${why}: a hand is still held out`); assert.equal(s.hold[q].to, 0, `${why}: a fist`); } assert.equal(me.face.say.to, 0, why); assert.equal(me.attend.to, 1, why); assert.ok(me.root.position.distanceTo(HOME) < 1e-9, why);
  };
  return { idle, me, st, land, is, step, free };
}

test("all of them have their turn before one comes again, none follows itself, and between them lie twelve to twenty-five seconds", () => {
  for (let seed = 1; seed < 60; seed++) { const o = new Order(dice(seed * 7919)); let last: Job | null = null; for (let round = 0; round < 5; round++) { const had = new Set<Job>(); for (let i = 0; i < JOBS.length; i++) { const n = o.next(), w = o.wait(); assert.notEqual(n, last); had.add((last = n)); assert.ok(w >= 12 && w <= 25, `${w}`); } assert.equal(had.size, JOBS.length); } }
});
test("nothing of it aims, hunts, counts money or sleeps", () => { for (const j of JOBS) assert.doesNotMatch(j, /aim|shoot|bow|hunt|count|coin|money|sleep|trade/); });

for (const name of NAMES) test(`every small job to its end, with ${name}: on the ground, at his place, and nothing is left lying about`, () => {
  for (const job of JOBS) {
    const C = camp(name), why = `${job} with ${name}`; C.idle.start(job); assert.ok(C.idle.busy); let secs = 0, low = 1, held = 0; const was = { L: new Vector3(), R: new Vector3() }; let quick = 0;
    while (C.idle.busy) { C.step(); secs += 1 / 60; assert.ok(secs < 9, `${why}: it never ends`); assert.ok(C.me.root.position.distanceTo(HOME) < 1e-9, `${why}: he walked away`); for (const f of ["footL", "footR", "handL", "handR", "head"]) { const j = jointOf(C.me, f); assert.ok(Number.isFinite(j.x + j.y + j.z), `${why}: ${f} is nowhere`); low = Math.min(low, j.y - ground(j.x, j.z)); } for (const q of ["L", "R"] as const) { const h = jointOf(C.me, `hand${q}`); if (secs > 0.05) quick = Math.max(quick, h.distanceTo(was[q])); was[q].copy(h); } held = Math.max(held, C.st.scene.children.length); }
    assert.ok(secs > 2.5, `${why}: over before it began (${secs} s)`); assert.ok(low > -0.03, `${why}: ${low} under the ground`); assert.ok(quick < 0.075, `${why}: a hand jumps ${quick}`); assert.equal(C.is.over, 1, why); C.free(why); for (let t = 0; t < 1.5; t += 1 / 60) C.step(); assert.ok(C.me.root.quaternion.angleTo(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), YAW)) < 0.02, `${why}: he stands askew`); C.idle.dispose();
  }
});
for (const name of NAMES) test(`whoever wants ${name} has them at once, in the middle of whatever it is`, () => {
  for (const job of JOBS) for (const at of [0.02, 0.3, 0.9, 1.6, 2.4, 3.1, 3.7, 4.4]) { const C = camp(name), why = `${job} after ${at} s`; C.idle.start(job); for (let t = 0; t < at; t += 1 / 60) C.step(); const busy = C.idle.busy; C.step(false); C.free(why); if (busy) assert.equal(C.is.over, 0, `${why}: nobody has to be told, somebody took him`); C.idle.dispose(); }
});
test("he begins by himself only after a while, only when he may, and starts to wait anew when something came between", () => {
  const C = camp("wren", new Order(dice(5))); let t = 0; while (!C.idle.busy) { C.step(); t += 1 / 60; assert.ok(t < 25.1); } assert.ok(t >= 11.9, `${t}`); C.step(false); C.free("taken"); for (let i = 0; i < 60 * 60; i++) { C.step(false); assert.equal(C.idle.busy, false); } t = 0; while (!C.idle.busy) { C.step(); t += 1 / 60; assert.ok(t < 25.1); } assert.ok(t >= 11.9, `${t}`); C.idle.dispose();
});
test("the flower is a little further every time, until it is out, and it stays where it is", () => {
  const C = camp("robin"), size: number[] = []; for (let i = 0; i < 5; i++) { C.idle.start("water"); while (C.idle.busy) C.step(); assert.equal(C.land.children.length, 1); const m = C.land.children[0]!.children[0] as unknown as { geometry: { computeBoundingBox(): void; boundingBox: { max: Vector3 } } }; m.geometry.computeBoundingBox(); size.push(m.geometry.boundingBox.max.y); } assert.ok(size[0]! < size[1]! && size[1]! < size[2]!, `${size}`); assert.equal(size[3], size[2]); assert.equal(size[4], size[2]); C.idle.dispose(); assert.equal(C.land.children.length, 0);
});
test("whoever comes back finds him at work, and is seen", () => {
  const C = camp("robin"); C.step(); C.idle.back(); for (let i = 0; i < 38; i++) C.step(true, 1 / 30); assert.ok(C.idle.busy); assert.notEqual(C.idle.sees, null, "his eyes are on his work"); let t = 0; while (C.idle.sees) { C.step(); t += 1 / 60; assert.ok(t < 0.9, "he does not look up"); } while (C.idle.busy) C.step(); C.free("shown"); C.idle.dispose();
});
