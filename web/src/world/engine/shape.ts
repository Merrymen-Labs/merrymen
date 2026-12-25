/**
 * THINGS MADE BY HAND: boxes, sticks, pots and cloth put together into one piece of geometry, so a whole tent
 * costs one or two draws. Every corner is nudged a little, because nothing in a forest is straight.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix3, Matrix4, Quaternion, Shape as Outline, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from "three";

export type Paint = string | ((at: Vector3, facing: Vector3) => string | Color);
export const seeded = (seed: number) => { let a = (seed * 2654435761) | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) - 0.5; };
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Soft bumps, the same every time: -1 to 1. */
export function noise(x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z), u = smooth(x - xi), v = smooth(z - zi), h = (a: number, b: number) => hash(a, b, 3.1) * 2;
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
}

const V = new Vector3(), N = new Vector3(), M = new Matrix4(), M3 = new Matrix3(), Q = new Quaternion(), E = new Euler(), C = new Color(), S = new Vector3(), P = new Vector3();

export class Shape {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private w: number[] = []; private i: number[] = [];
  private m = new Matrix4(); private stack: Matrix4[] = [];
  /** How far corners are nudged, and how much what is added next bends in the wind. */
  constructor(public rough = 0.006, public sway = 0) {}
  get count() { return this.p.length / 3; }
  /** Moves the hand: everything until the matching `up` is placed from here. */
  down(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): this { this.stack.push(this.m.clone()); this.m.multiply(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz))); return this; }
  up(): this { this.m = this.stack.pop() ?? new Matrix4(); return this; }
  add(g: BufferGeometry, paint: Paint, o: { rough?: number; sway?: number | ((at: Vector3) => number) } = {}): this {
    const pos = g.getAttribute("position"), nor = g.getAttribute("normal"), at = this.count, r = o.rough ?? this.rough, sw = o.sway ?? this.sway;
    M3.getNormalMatrix(this.m); const flip = this.m.determinant() < 0;
    for (let k = 0; k < pos.count; k++) {
      V.fromBufferAttribute(pos, k); if (r) { const x = V.x, y = V.y, z = V.z; V.set(x + hash(x, y, z) * r * 2, y + hash(y, z, x) * r * 2, z + hash(z, x, y) * r * 2); }
      N.fromBufferAttribute(nor, k); const col = typeof paint === "string" ? C.set(paint) : C.set(paint(V, N) as Color);
      this.c.push(col.r, col.g, col.b); this.w.push(typeof sw === "number" ? sw : sw(V));
      V.applyMatrix4(this.m); N.applyMatrix3(M3).normalize(); this.p.push(V.x, V.y, V.z); this.n.push(N.x, N.y, N.z);
    }
    const ix = g.index; const push = (a: number, b: number, c: number) => (flip ? this.i.push(at + a, at + c, at + b) : this.i.push(at + a, at + b, at + c));
    if (ix) for (let k = 0; k < ix.count; k += 3) push(ix.getX(k), ix.getX(k + 1), ix.getX(k + 2)); else for (let k = 0; k < pos.count; k += 3) push(k, k + 1, k + 2);
    g.dispose(); return this;
  }
  box(w: number, h: number, d: number, paint: Paint, seg = 1) { return this.add(new BoxGeometry(w, h, d, seg, seg, seg), paint); }
  /** A stick: thinner or thicker at one end, open or closed. */
  stick(r0: number, r1: number, h: number, paint: Paint, sides = 8, rows = 1) { return this.add(new CylinderGeometry(r1, r0, h, sides, rows).translate(0, h / 2, 0), paint); }
  ball(r: number, paint: Paint, w = 10, h = 8) { return this.add(new SphereGeometry(r, w, h), paint); }
  /** A very small ball that bends with what it stands on. */
  bud(r: number, paint: Paint, sway: number) { return this.add(new SphereGeometry(r, 6, 4), paint, { rough: 0, sway }); }
  /** Turned on a wheel: [radius, height] pairs from the bottom up. */
  pot(line: [number, number][], paint: Paint, sides = 14) { return this.add(new LatheGeometry(line.map(([x, y]) => new Vector2(x, y)), sides), paint); }
  /** Rope, root, branch: through these points. */
  rope(points: [number, number, number][], r: number | ((t: number) => number), paint: Paint, sides = 6, seg = Math.max(6, points.length * 4)) {
    const curve = new CatmullRomCurve3(points.map((q) => new Vector3(...q))), g = new TubeGeometry(curve, seg, 1, sides), pos = g.getAttribute("position") as BufferAttribute, c = new Vector3();
    for (let a = 0; a <= seg; a++) { curve.getPointAt(a / seg, c); const k = typeof r === "number" ? r : r(a / seg); for (let b = 0; b <= sides; b++) { const j = a * (sides + 1) + b; V.fromBufferAttribute(pos, j).sub(c).multiplyScalar(k).add(c); pos.setXYZ(j, V.x, V.y, V.z); } }
    return this.add(g, paint);
  }
  /** A flat outline given some thickness. */
  plate(draw: (o: Outline) => void, thick: number, paint: Paint, bevel = 0, curve = 8) { const o = new Outline(); draw(o); return this.add(new ExtrudeGeometry(o, { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: curve, steps: 1 }).translate(0, 0, -thick / 2), paint); }
  /** A sheet through a grid of points: cloth, a wall of earth, a hill. */
  sheet(cols: number, rows: number, at: (u: number, v: number) => [number, number, number], paint: Paint, o: { sway?: number | ((at: Vector3) => number) } = {}) {
    const pos: number[] = [], ix: number[] = []; for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) pos.push(...at(c / cols, r / rows));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1; ix.push(a, b, d, b, e, d); }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals();
    return this.add(g, paint, { rough: 0, ...o });
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry(), n = this.count, soft = new Float32Array(n * 3), sum = new Map<string, [number, number, number]>(), key = (k: number) => `${Math.round(this.p[k * 3]! * 500)},${Math.round(this.p[k * 3 + 1]! * 500)},${Math.round(this.p[k * 3 + 2]! * 500)}`;
    // The ink line follows the average of the faces that meet at a corner, or it would tear open there.
    for (let k = 0; k < n; k++) { const q = key(k), s = sum.get(q) ?? [0, 0, 0]; for (let a = 0; a < 3; a++) s[a as 0]! += this.n[k * 3 + a]!; sum.set(q, s); }
    for (let k = 0; k < n; k++) { const s = sum.get(key(k))!, l = Math.hypot(...s) || 1; for (let a = 0; a < 3; a++) soft[k * 3 + a] = s[a as 0]! / l; }
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute("aSoft", new BufferAttribute(soft, 3)); g.setAttribute("aSway", new BufferAttribute(new Float32Array(this.w), 1));
    g.setIndex(n > 65535 ? new BufferAttribute(new Uint32Array(this.i), 1) : new BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere();
    return g;
  }
}
