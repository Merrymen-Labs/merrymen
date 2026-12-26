/**
 * WHAT NOBODY CAN SEE IS NOT SENT TO THE CARD, AND NOTHING THAT CAN BE SEEN IS MISSING. The first half makes a phone
 * quick, the second is what would be noticed. So both are held here: with the land itself, and with every camera on the way
 * from one end of it to the other.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Frustum, Group, Matrix4, Mesh, PerspectiveCamera, Vector3, type BufferGeometry, type InstancedBufferGeometry } from "three";
import { WORN } from "../look";
import { HIM, himself, long, SHADE, slices } from "./reach";
import { Land } from "./scenery/land";
import { Shape } from "./shape";
import { nearest, settle, type Order } from "./stage";
import { paper, somebody } from "./test-body";
import { bareStage } from "./test-stage";

paper(); Object.defineProperty(globalThis, "window", { value: { innerWidth: 390, innerHeight: 664, devicePixelRatio: 2 }, configurable: true });
const eyeAt = (x: number, y: number, tall: number, wide = 390, high = 330) => { const cam = new PerspectiveCamera(28, wide / high, 0.1, 120), d = tall / 2 / Math.tan((14 * Math.PI) / 180); cam.position.set(x, y + d * 0.13, d); cam.lookAt(x, y, 0); cam.updateMatrixWorld(true); return { cam, eye: new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)) }; };
const corner = (g: BufferGeometry, i: number, v: Vector3) => v.fromBufferAttribute(g.getAttribute("position"), g.index!.getX(i));
/** Triangles whose every corner is in the picture. */
const inside = (g: BufferGeometry, eye: Frustum) => { const out: number[] = [], v = new Vector3(); for (let t = 0; t < g.index!.count; t += 3) if ([0, 1, 2].every((k) => eye.containsPoint(corner(g, t + k, v)))) out.push(t); return out; };

test("a long piece keeps every triangle it had, only in another order, and each slice knows how much room it takes", () => {
  const s = new Shape(0.001); for (let i = 0; i < 300; i++) s.ball(0.05, "#fff", 6, 4).down(((i * 37) % 100) / 5 - 10, 0, 0).ball(0.04, "#f00", 5, 3).up(); const g = s.geometry(), sum = () => { const n: string[] = [], a = g.index!.array; for (let t = 0; t < a.length; t += 3) n.push([a[t], a[t + 1], a[t + 2]].join()); return n.sort().join(" "); }, before = sum();
  const { from, room } = slices(g, 1); assert.equal(sum(), before); assert.equal(from[0], 0); assert.equal(from.at(-1), g.index!.count); assert.equal(room.length + 1, from.length); const v = new Vector3();
  room.forEach((b, i) => { for (let k = from[i]!; k < from[i + 1]!; k++) assert.ok(b.containsPoint(corner(g, k, v)), `corner ${k} is outside slice ${i}`); });
  // Whatever is as thin as a line, or has one triangle only, is one slice.
  const one = new Shape(0.001).ball(0.02, "#fff", 6, 4).geometry(); assert.equal(slices(one, 5).room.length, 1);
});

test("from every place on the way across the land, all that is in the picture is ordered, and most of the rest is not", () => {
  const stage = bareStage(390, 330), land = new Land(stage.light, stage.air), all: Mesh[] = []; land.group.updateMatrixWorld(true); land.group.traverse((q) => { if (Object.hasOwn(q, "intersectsFrustum")) all.push(q as Mesh); });
  const strips = all.filter((m) => !(m.geometry as InstancedBufferGeometry).isInstancedBufferGeometry), whole = strips.reduce((a, m) => a + m.geometry.index!.count / 3, 0); assert.ok(strips.length >= 5, `${strips.length} long pieces`); assert.ok(whole > 40_000);
  for (let x = -12; x <= 12; x += 1.5) for (const y of [-0.4, 0.6]) {
    const { eye } = eyeAt(x, y, 1.9); let sent = 0; for (const m of strips) { const shown = m.intersectsFrustum(eye), g = m.geometry, a = shown ? g.drawRange.start : 0, b = shown ? a + g.drawRange.count : 0; sent += (b - a) / 3; for (const t of inside(g, eye)) assert.ok(t >= a && t < b, `a triangle that is in the picture at ${x} is left out`); }
    assert.ok(sent < whole * 0.6, `${sent} of ${whole} triangles are sent at ${x}, ${y}`);
  }
});

test("grass and leaves are told where they stand, blade by blade", () => {
  const stage = bareStage(390, 330), land = new Land(stage.light, stage.air), grass: Mesh[] = []; land.group.updateMatrixWorld(true); land.group.traverse((q) => { const g = (q as Mesh).geometry as InstancedBufferGeometry | undefined; if (g?.isInstancedBufferGeometry && Object.hasOwn(q, "intersectsFrustum")) grass.push(q as Mesh); }); assert.ok(grass.length >= 4, `${grass.length} pieces of grass and leaves`);
  const v = new Vector3(); let left = 0; for (const m of grass) { const at = m.geometry.getAttribute("iAt") ?? m.geometry.getAttribute("iPos"); assert.ok(at, Object.keys(m.geometry.attributes).join()); for (let x = -12; x <= 12; x += 1.5) { const { eye } = eyeAt(x, 0.5, 1.9), shown = m.intersectsFrustum(eye); if (!shown) left++; else continue; for (let i = 0; i < at.count; i += 7) assert.ok(!eye.containsPoint(v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld)), `something growing in the picture at ${x} is left out`); } }
  assert.ok(left > grass.length * 4, "hardly anything is ever left out");
});

test("a line and what it goes round are cut in the same place, and an empty run is not drawn at all", () => {
  const g = new Shape(0.001).down(-4, 0, 0).ball(0.2, "#fff", 8, 6).up().down(4, 0, 0).ball(0.2, "#fff", 8, 6).up().geometry(), fill = new Mesh(g), line = new Mesh(g); long([fill, line]); const { eye } = eyeAt(4, 0, 1); assert.ok(fill.intersectsFrustum(eye)); const was = { ...g.drawRange }; assert.ok(line.intersectsFrustum(eye)); assert.deepEqual({ ...g.drawRange }, was); assert.ok(was.start > 0 && was.start + was.count === g.index!.count); assert.equal(fill.intersectsFrustum(eyeAt(0, 0, 1).eye), false); assert.equal(fill.intersectsFrustum(eyeAt(0, 40, 1).eye), false);
});

test("nobody works out every corner of a person to know where their middle is", () => {
  const a = somebody("robin", [WORN.back[0]!], { face: 64, dye: 8 }); let people = 0; a.root.traverse((q) => { const m = q as Mesh & { isSkinnedMesh?: boolean; boundingSphere?: { radius: number } | null }; if (m.isSkinnedMesh) { people++; assert.ok(m.boundingSphere, "three would count its corners in every picture"); assert.equal(m.frustumCulled, false); } }); assert.ok(people >= 2);
});

test("the sun sees his body and what he wears, but not the line round him, which has the same shape", () => {
  const a = somebody("wren", [WORN.back[0]!, WORN.head[0]!], { face: 64, dye: 8 }); himself(a); assert.ok(a.mesh.layers.isEnabled(SHADE)); assert.ok(!a.line.layers.isEnabled(SHADE)); assert.ok(a.line.layers.isEnabled(HIM), "the second look at his eyes needs his line"); let more = 0; a.root.traverse((q) => { if ((q as Mesh).isMesh && q !== a.line && q !== a.mesh) { more++; assert.ok(q.layers.isEnabled(SHADE) && q.layers.isEnabled(HIM)); } }); assert.ok(more);
});

test("what stands in front is painted first, and the ground and the hills behind it last", () => {
  const thing = (name: string, renderOrder: number, z: number, groupOrder = 0) => ({ name, renderOrder, z, groupOrder, id: name.length }) as Order & { name: string };
  const all = [thing("hills", -5, 0.99), thing("ground", -2, 0.5), thing("oak", 0, 0.6), thing("him", 0, 0.4), thing("on top of all", 3, 0.7), thing("the light", -100, 0.9), thing("stones", -1, 0.3)];
  assert.deepEqual(all.sort(nearest).map((q) => q.name), ["the light", "him", "oak", "on top of all", "stones", "ground", "hills"]);
});

test("places that wait are left alone, and stand right in the very picture they are shown in", () => {
  const all = new Group(), here = new Group(), there = new Group(), a = new Group(), b = new Group(), fixed = new Group(); all.add(here, there); here.add(a); there.add(b, fixed); there.visible = false; fixed.matrixAutoUpdate = false; fixed.matrix.makeTranslation(1, 0, 0);
  a.position.x = 2; b.position.x = 3; all.position.y = 1; settle(all); const at = (g: Group) => new Vector3().setFromMatrixPosition(g.matrixWorld).toArray(); assert.deepEqual(at(a), [2, 1, 0]); assert.deepEqual(at(b), [0, 0, 0], "somebody worked out a place that nobody sees");
  there.position.x = 10; there.visible = true; settle(all); assert.deepEqual(at(b), [13, 1, 0]); assert.deepEqual(at(fixed), [11, 1, 0]);
});
