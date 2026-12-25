/**
 * THINGS MADE BY HAND: boxes, sticks, pots and cloth put together into one piece of geometry, so a whole tent
 * costs one or two draws. Every corner is nudged a little, because nothing in a forest is straight.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix3, Matrix4, Quaternion, Shape as Outline, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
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

/** One channel of a colour as it is written down, 0 to 255, and as the light works with it. Reading a written colour letter by letter, some hundred thousand times at every start, took longer than everything else together. */
const LINEAR = Float64Array.from({ length: 256 }, (_, i) => C.setRGB(i / 255, 0, 0, SRGBColorSpace).r), HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const digit = (c: number) => (c < 58 ? c - 48 : (c | 32) - 87), pair = (s: string, i: number) => LINEAR[(digit(s.charCodeAt(i)) << 4) | digit(s.charCodeAt(i + 1))]!;
/** The colour that is written there. */
export function tint(c: string | Color, out: Color): Color { if (typeof c !== "string") return out.copy(c); if (c.length !== 7 || c.charCodeAt(0) !== 35) return out.set(c); out.r = pair(c, 1); out.g = pair(c, 3); out.b = pair(c, 5); return out; }
const A = new Color(), B = new Color(), part = (a: number, b: number, k: number) => { const v = a + (b - a) * k; return HEX[Math.round(Math.max(0, Math.min(255, (v < 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 0.41666) - 0.055) * 255)))]!; };
/** One colour some of the way to another, 0 to 1, written down again. */
export function blend(a: string, b: string, k: number): string { const x = tint(a, A), y = tint(b, B), t = Math.max(0, Math.min(1, k)); return `#${part(x.r, y.r, t)}${part(x.g, y.g, t)}${part(x.b, y.b, t)}`; }

/** Numbers in a row that grows. */
class Row { a = new Float64Array(384); n = 0; /** Makes room for so many more, and says where they begin. */ more(k: number) { const at = this.n; this.n += k; if (this.n > this.a.length) { const b = new Float64Array(Math.max(this.n, this.a.length * 2)); b.set(this.a); this.a = b; } return at; } get all() { return this.a.subarray(0, this.n); } }

export class Shape {
  private readonly p = new Row(); private readonly n = new Row(); private readonly c = new Row(); private readonly w = new Row(); private readonly i = new Row();
  private m = new Matrix4(); private stack: Matrix4[] = [];
  /** How far corners are nudged, and how much what is added next bends in the wind. */
  constructor(public rough = 0.006, public sway = 0) {}
  get count() { return this.w.n; }
  /** Moves the hand: everything until the matching `up` is placed from here. */
  down(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): this { this.stack.push(this.m.clone()); this.m.multiply(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz))); return this; }
  up(): this { this.m = this.stack.pop() ?? new Matrix4(); return this; }
  add(g: BufferGeometry, paint: Paint, o: { rough?: number; sway?: number | ((at: Vector3) => number) } = {}): this {
    const pos = g.getAttribute("position").array, nor = g.getAttribute("normal").array, many = pos.length / 3, at = this.count, r = o.rough ?? this.rough, sw = o.sway ?? this.sway, flat = typeof paint === "string", bends = typeof sw === "number" ? null : sw;
    M3.getNormalMatrix(this.m); const flip = this.m.determinant() < 0, e = this.m.elements, q = M3.elements; if (flat) tint(paint, C);
    let j = this.p.more(many * 3); this.n.more(many * 3); this.c.more(many * 3); this.w.more(many); const p = this.p.a, n = this.n.a, c = this.c.a, w = this.w.a;
    for (let k = 0; k < many; k++, j += 3) {
      let x = pos[k * 3]!, y = pos[k * 3 + 1]!, z = pos[k * 3 + 2]!; if (r) { const a = x + hash(x, y, z) * r * 2, b = y + hash(y, z, x) * r * 2, d = z + hash(z, x, y) * r * 2; x = a; y = b; z = d; }
      const nx = nor[k * 3]!, ny = nor[k * 3 + 1]!, nz = nor[k * 3 + 2]!;
      if (!flat || bends) { V.set(x, y, z); N.set(nx, ny, nz); if (!flat) tint((paint as (at: Vector3, facing: Vector3) => string | Color)(V, N), C); }
      c[j] = C.r; c[j + 1] = C.g; c[j + 2] = C.b; w[at + k] = bends ? bends(V) : (sw as number);
      p[j] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!; p[j + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!; p[j + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!;
      const a = q[0]! * nx + q[3]! * ny + q[6]! * nz, b = q[1]! * nx + q[4]! * ny + q[7]! * nz, d = q[2]! * nx + q[5]! * ny + q[8]! * nz, l = 1 / (Math.sqrt(a * a + b * b + d * d) || 1); n[j] = a * l; n[j + 1] = b * l; n[j + 2] = d * l;
    }
    const ix = g.index?.array, tris = ix ? ix.length : many, one = flip ? 2 : 1, two = flip ? 1 : 2; let t = this.i.more(tris - (tris % 3)); const i = this.i.a;
    for (let k = 0; k + 2 < tris; k += 3, t += 3) { i[t] = at + (ix ? ix[k]! : k); i[t + 1] = at + (ix ? ix[k + one]! : k + one); i[t + 2] = at + (ix ? ix[k + two]! : k + two); }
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
    const g = new BufferGeometry(), n = this.count, soft = new Float32Array(n * 3), p = this.p.a, nor = this.n.a;
    // The ink line follows the average of the faces that meet at a corner, or it would tear open there. Corners meet when they are less than a five hundredth apart: each is looked up by its three whole numbers in a table that has room for twice as many.
    let room = 64; while (room < n * 2) room *= 2; const slot = new Int32Array(room), cell = new Int32Array(n * 3), first = new Int32Array(n), sum = new Float64Array(n * 3);
    for (let k = 0; k < n; k++) {
      const j = k * 3, x = (cell[j] = Math.round(p[j]! * 500)), y = (cell[j + 1] = Math.round(p[j + 1]! * 500)), z = (cell[j + 2] = Math.round(p[j + 2]! * 500)); let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = (h ^ (h >>> 15)) & (room - 1);
      let q = slot[h]!; while (q) { const o = (q - 1) * 3; if (cell[o] === x && cell[o + 1] === y && cell[o + 2] === z) break; h = (h + 1) & (room - 1); q = slot[h]!; } if (!q) { slot[h] = k + 1; q = k + 1; }
      first[k] = q - 1; const o = (q - 1) * 3; sum[o]! += nor[j]!; sum[o + 1]! += nor[j + 1]!; sum[o + 2]! += nor[j + 2]!;
    }
    for (let k = 0; k < n; k++) { const o = first[k]! * 3, a = sum[o]!, b = sum[o + 1]!, c = sum[o + 2]!, l = Math.hypot(a, b, c) || 1; soft[k * 3] = a / l; soft[k * 3 + 1] = b / l; soft[k * 3 + 2] = c / l; }
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p.all), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n.all), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(this.c.all), 3));
    g.setAttribute("aSoft", new BufferAttribute(soft, 3)); g.setAttribute("aSway", new BufferAttribute(new Float32Array(this.w.all), 1));
    g.setIndex(n > 65535 ? new BufferAttribute(new Uint32Array(this.i.all), 1) : new BufferAttribute(new Uint16Array(this.i.all), 1)); g.computeBoundingSphere();
    return g;
  }
}
