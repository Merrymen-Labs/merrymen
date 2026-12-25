import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D, Vector3 } from "three";
import { Puppet, type By } from "./puppet";

const flat = () => 0, HOME = new Vector3(0, 0.5, 0);
function him(ground: (x: number, z: number) => number = flat) { const root = new Object3D(); root.position.copy(HOME); root.rotation.y = 0.3; const p = new Puppet(root, ground); p.take(); return { root, p }; }
const run = (p: Puppet, secs: number, each?: (t: number) => void, dt = 1 / 60) => { for (let t = 0; t < secs; t += dt) { p.step(dt); each?.(t); } };
/** The lowest of his soles and his crown over the ground, whichever way he hangs. */
const low = (root: Object3D) => { root.updateMatrixWorld(true); return Math.min(...[-0.5, 0.45].map((y) => root.localToWorld(new Vector3(0, y, 0)).y)); };

test("being taken and given back moves nothing", () => { const { root, p } = him(); p.step(1 / 60); assert.ok(root.position.distanceTo(HOME) < 1e-6); p.give(); assert.ok(root.position.distanceTo(HOME) < 1e-6); assert.equal(root.rotation.order, "XYZ"); assert.ok(Math.abs(root.rotation.y - 0.3) < 1e-6); });
test("holding him by another point never makes him jump", () => {
  const { root, p } = him(), was = new Vector3(); let most = 0; const look = () => { most = Math.max(most, was.distanceTo(root.position)); was.copy(root.position); }; was.copy(root.position);
  p.hang(); p.pull.set(0.1, 1.2, 0); run(p, 1, look); p.fly(1, 1, 0, 1); run(p, 0.2, look); p.hang(); p.pull.set(0, 1.1, 0); run(p, 0.5, look); p.fly(0, 0, 0); run(p, 1.2, look); assert.ok(most < 0.16, `a step of ${most}`);
});
test("he hangs under what holds him, swings after it, and comes to rest", () => {
  const { root, p } = him(), at = new Vector3(); p.hang(); let wild = 0; run(p, 6, (t) => { p.pull.set(t < 1.2 ? Math.sin(t * 9) * 0.3 : 0, 1.3, -0.05); wild = Math.max(wild, Math.abs(p.tz.x)); }); assert.ok(wild > 0.3 && wild < 1.31, `swung ${wild}`); assert.ok(Math.abs(p.tz.x) < 0.05, `still at ${p.tz.x}`); p.spot("hood" as By, at); assert.ok(at.distanceTo(p.pull) < 0.02); assert.ok(root.position.y < at.y);
});
test("nobody pushes him into the ground", () => { const { root, p } = him(); p.hang(); p.pull.set(0, -2, 0); run(p, 1.5, () => assert.ok(low(root) > -0.03)); });
test("let go he falls, is pressed flat and stands", () => { const { root, p } = him(); let hit = 0; p.landed = (v) => { hit = v; }; p.hang(); p.pull.set(0, 1.7, 0); run(p, 1); p.fly(0, 0, 0); let most = 0; run(p, 2.5, () => { most = Math.max(most, p.flat.x); }); assert.ok(hit > 2, `met the ground with ${hit}`); assert.ok(most > 0.03 && most < 0.3, `flat ${most}`); assert.equal(p.mode, "stand"); assert.ok(Math.abs(root.position.y - 0.5) < 0.01); assert.ok(p.still); });
test("turned over in the air he comes down on his feet, whichever way and however slow the pictures", () => { for (const way of [1, -1]) for (const dt of [1 / 60, 1 / 20]) { const { root, p } = him(); p.hang(); p.pull.set(0, 1.5, 0); run(p, 0.8, undefined, dt); p.fly(way * 1.4, 1.8, 0, -way); run(p, 2.6, undefined, dt); assert.equal(p.mode, "stand"); assert.ok(Math.abs(p.tz.x) < 0.02, `leans ${p.tz.x}`); assert.ok(Math.sign(root.position.x) === way && Math.abs(root.position.x) < 1.6); assert.ok(Math.abs(root.position.y - 0.5) < 0.01); } });
test("he walks to a place and stops there; on a slope he stays on it", () => { const slope = (x: number) => x * 0.1, { root, p } = him(slope); p.go(0.8, -0.2, 0.9); run(p, 3); assert.equal(p.mode, "stand"); assert.ok(Math.hypot(p.p.x - 0.8, p.p.z + 0.2) < 1e-6); assert.ok(Math.abs(root.position.y - 0.58) < 0.01); });
test("from anywhere he is home within a third of a second", () => {
  const starts: ((p: Puppet) => void)[] = [(p) => { p.hang(); p.pull.set(0.6, 1.8, 0); run(p, 0.7); }, (p) => { p.fly(2, 2.4, 0, 1); run(p, 0.3); }, (p) => { p.go(1.2, 0, 2); run(p, 0.6); }, (p) => { p.slide(0.9, 0.9); run(p, 0.4); }];
  for (const start of starts) { const { root, p } = him(); start(p); const from = root.position.distanceTo(HOME); assert.ok(from > 0.1); p.home(HOME, 0.3); assert.ok(Math.abs(root.position.distanceTo(HOME) - from) < 0.02, "no jump at the start"); run(p, 0.27); assert.ok(root.position.distanceTo(HOME) < 0.02, `${root.position.distanceTo(HOME)} away`); p.give(); assert.ok(Math.abs(root.rotation.z) < 1e-9); }
});
