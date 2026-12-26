/**
 * THE TAILOR'S TABLE. Hats, wings, foxes and swords are cut here, in centimetres of a body that is a hundred tall, and
 * come out as one piece of geometry with its ink line already in it, so that each thing worn costs one draw.
 *
 * A colour is a name, not a number: the look says what `accent` is, so another scarf means other wings as well.
 */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, LatheGeometry, SphereGeometry, Vector2, Vector3 } from "three";
import type { Body } from "./body";
import { Shape, type Paint } from "./shape";

export type P3 = [number, number, number];
/** The seven the look gives, and what never changes: wood is wood. */
export const TONES = ["hair", "tips", "skin", "cloth", "accent", "legs", "light", "ink", "wood", "bark", "leather", "steel", "gold", "paper", "dark", "flame", "leaf", "rose", "fox"] as const;
export type Tone = (typeof TONES)[number];
export const FIXED: Partial<Record<Tone, string>> = { ink: "#1a1020", wood: "#a8683f", bark: "#6b4038", leather: "#8a5638", steel: "#a9b3cb", gold: "#e2a63a", paper: "#fff1d9", dark: "#2c2438", flame: "#ffcf6b", leaf: "#7fae5a", rose: "#c98a86", fox: "#e07a35" };
/** What is drawn inside the outline: ribs of wool, barbs of a feather, the grain of wood. The numbers are the shader's. */
export const MARK = { none: 0, knit: 1, barb: 2, grain: 3, stitch: 4, stars: 5, edge: 6, eye: 7, steel: 8, lens: 9, fur: 10, dots: 11, glow: 12, scale: 13, shade: 14, visor: 15, ribs: 16, emblem: 17, steam: 18, halo: 19, split: 20 } as const;
export type Mark = keyof typeof MARK;

/** A part that moves by itself: on which bone it sits, where it is fixed and where its end hangs, how stiff and how lazy it is. In centimetres. */
export type Joint = { bone: string; at: P3; to: P3; /** Pull back to where it rests. */ k: number; /** How much the air slows it. */ d: number; /** Its weight. */ g: number; /** How much wind it takes. */ wind?: number; /** Never further from its rest than this, in radians. */ most?: number };

const T = new Vector3(), S = new Vector3(), O = new Vector3(), F = new Vector3(), A = new Vector3(), B = new Vector3(), N = new Vector3(), CODE = new Color();
/** Runs a line smoothly through points; `t` from 0 to 1 by length. */
export const through = (pts: P3[]) => { const c = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))); return (t: number, out: Vector3) => c.getPointAt(Math.min(1, Math.max(0, t)), out); };
export const cm = 0.01;

/** What a maker says about the thing it has cut. */
export type Made = { joints?: Joint[]; /** Parts of it can be seen through. */ glass?: boolean };
type Side = { rows?: number; /** Which way the flat of it looks. */ flat?: P3; /** How far each part follows its joint: 0 where it is fixed, 1 at the end. */ bend?: number | ((t: number) => number); mark?: Mark; /** How often the mark repeats across and along. */ across?: number; along?: number };

export class Cut extends Shape {
  private readonly extra: number[] = []; private readonly skin: number[] = [];
  private uv: ((i: number) => [number, number]) | null = null; private follow: ((t: number) => number) | null = null;
  private joint = 0; private marked = 0; private wide = 1; private bones: number[] = [0]; private scaleU = 1; private scaleV = 1;
  constructor(private readonly names: readonly string[] = ["root"]) { super(0, 0); }

  /** What is cut next hangs on this joint, all of it unless something else is said: 0 for none, 1 for the first. */
  on(joint: number): this { this.joint = joint; this.sway = joint ? 1 : 0; return this; }
  /** What is cut next goes along with this bone, or with whatever part of the body it lies on (`cling`). */
  bone(name: string): this { this.bones = [Math.max(0, this.names.indexOf(name))]; return this; }
  cling(): this { this.bones = [-1]; return this; }
  mark(m: Mark, across = 1, along = 1): this { this.parted = null; this.marked = MARK[m]; this.scaleU = across; this.scaleV = along; return this; }
  /** Two colours with one clean edge between them, where `f` of a place (before it is put anywhere) goes through zero: the bib of a fox, its socks. */
  split(f: ((at: Vector3) => number) | null): this { this.parted = f; this.marked = f ? MARK.split : 0; this.scaleU = this.scaleV = 1; return this; }
  private parted: ((at: Vector3) => number) | null = null;
  /** The ink round what is cut next, against the ink round a person. 0 for none. */
  inked(px: number): this { this.wide = px; return this; }

  /** Paint by name: how light, and which second colour its mark is drawn in. */
  static dab(tone: Tone, light = 1, second: Tone = tone): Paint { const a = TONES.indexOf(tone), b = TONES.indexOf(second); return () => CODE.setRGB(a, light, b); }
  /** Paint that changes along the piece. */
  static by(f: (at: Vector3) => [Tone, number?, Tone?]): Paint { return (at) => { const [t, light = 1, s = t] = f(at); return CODE.setRGB(TONES.indexOf(t), light, TONES.indexOf(s)); }; }

  override add(g: BufferGeometry, paint: Paint, o: { rough?: number; sway?: number | ((at: Vector3) => number) } = {}): this {
    const from = this.count, uv = g.getAttribute("uv"), n = g.getAttribute("position").count, read = this.uv, U = this.scaleU, W = this.scaleV, at: number[] = [];
    for (let i = 0; i < n; i++) { const [u, v] = read ? read(i) : uv ? [uv.getX(i), uv.getY(i)] : [0, 0]; at.push(this.parted ? this.parted(A.fromBufferAttribute(g.getAttribute("position"), i)) : u * U, v * W); }
    const f = this.follow; let k = 0; super.add(g, paint, { rough: 0, ...o, ...(f && uv ? { sway: () => f(at[k++ * 2]! / U) } : {}) });
    for (let i = from; i < this.count; i++) { this.extra.push(this.joint, at[(i - from) * 2]!, at[(i - from) * 2 + 1]!, this.marked, this.wide); this.skin.push(this.bones[0]!); }
    return this;
  }
  override sheet(cols: number, rows: number, at: (u: number, v: number) => P3, paint: Paint, o: { sway?: number | ((at: Vector3) => number) } = {}) {
    this.uv = (i) => [(i % (cols + 1)) / cols, Math.floor(i / (cols + 1)) / rows]; super.sheet(cols, rows, at, paint, o); this.uv = null; return this;
  }
  /** A sheet that says itself where each of its points lies in the drawing on it. */
  pane(cols: number, rows: number, at: (u: number, v: number) => P3, uv: (u: number, v: number) => [number, number], paint: Paint) {
    this.uv = (i) => uv((i % (cols + 1)) / cols, Math.floor(i / (cols + 1)) / rows); super.sheet(cols, rows, at, paint); this.uv = null; return this;
  }
  /** A shine that always faces whoever looks: a soft disc round a point. */
  halo(at: P3, r: number, paint: Paint) {
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([...at, ...at, ...at, ...at]), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.uv = (i) => [[-r, -r], [r, -r], [r, r], [-r, r]][i] as [number, number]; this.add(g, paint); this.uv = null; return this;
  }
  /** Turned on a wheel; `bend` by height. */
  override pot(line: [number, number][], paint: Paint, sides = 14, bend?: (y: number) => number) { return this.add(new LatheGeometry(line.map(([x, y]) => new Vector2(x, y)), sides), paint, bend ? { sway: (at) => bend(at.y) } : {}); }
  /** Something egg-shaped. */
  pebble(rx: number, ry: number, rz: number, paint: Paint, fine = 1, bend?: (at: Vector3) => number) { return this.add(new SphereGeometry(1, [6, 9, 13, 16][fine]!, [4, 6, 9, 12][fine]!).scale(rx, ry, rz), paint, bend ? { sway: bend } : {}); }
  /** A ball of wool or fur: every other point of it stands out, so its edge is ragged from wherever one looks. */
  fluff(r: number, much: number, paint: Paint, fine = 2) {
    const w = [10, 14, 18][fine]!, h = [6, 8, 9][fine]!, g = new SphereGeometry(r, w, h), p = g.getAttribute("position"), n = g.getAttribute("normal");
    for (let i = 0; i < p.count; i++) { const row = Math.floor(i / (w + 1)), col = (i % (w + 1)) % w, out = row === 0 || row === h ? 1 : 1 + much * ((row + col) % 2 ? 1 : -1) * (0.8 + 0.4 * Math.sin(col * 2.4 + row * 1.7)); A.fromBufferAttribute(p, i); N.copy(A).normalize(); n.setXYZ(i, N.x, N.y, N.z); p.setXYZ(i, A.x * out, A.y * out, A.z * out); }
    return this.add(g, paint);
  }
  /** A coin's shape, looking along +z. */
  disc(r: number, thick: number, paint: Paint, sides = 14) { return this.add(new CylinderGeometry(r * 0.93, r, thick, sides).rotateX(Math.PI / 2).translate(0, 0, thick / 2), paint); }
  /** Wire, cord, chain. `bend` by how far along it. */
  wire(pts: P3[], r: number, paint: Paint, bend: 0 | ((t: number) => number) = 0, seg = Math.max(4, pts.length * 3), sides = 5) { this.follow = bend || null; super.rope(pts, r, paint, sides, seg); this.follow = null; return this; }
  private raw(pos: number[], nor: number[], uv: number[], ix: number[], bend: number[], paint: Paint) {
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(ix);
    let i = 0; this.uv = (k) => [uv[k * 2]!, uv[k * 2 + 1]!]; this.add(g, paint, { sway: () => bend[i++]! }); this.uv = null; return this;
  }
  /** The frame of a line at `t`: along it, across it, and out of its flat side. */
  private frame(line: (t: number, out: Vector3) => Vector3, t: number, flat: Vector3) { line(Math.max(0, t - 0.01), A); line(Math.min(1, t + 0.01), T).sub(A).normalize(); S.crossVectors(flat, T).normalize(); O.crossVectors(T, S).normalize(); line(t, A); }
  /** Something flat and pointed along a line: a feather, a blade, a leaf, an ear, a strip of cloth. Thicker in the middle than at its edges. */
  vane(pts: P3[], width: (t: number) => number, thick: number | ((t: number) => number), paint: Paint, o: Side & { /** Two hard faces instead of one round one. */ crisp?: boolean } = {}): this {
    const rows = o.rows ?? 7, line = through(pts), pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], bend: number[] = [], b = o.bend ?? this.sway; F.set(...(o.flat ?? [0, 0, 1])).normalize();
    const cols = o.crisp ? [-1, 0, 0, 1] : [-1, 0, 1], C = cols.length;
    for (const face of [1, -1]) for (let r = 0; r <= rows; r++) {
      const t = r / rows; this.frame(line, t, F); const w = Math.max(0.004, width(t)), th = typeof thick === "number" ? thick : thick(t);
      cols.forEach((c, k) => { const lean = o.crisp ? (k < 2 ? -0.62 : 0.62) : c * 0.45; B.copy(A).addScaledVector(S, c * w).addScaledVector(O, c ? 0 : face * th); N.copy(O).multiplyScalar(face).addScaledVector(S, lean).normalize(); pos.push(B.x, B.y, B.z); nor.push(N.x, N.y, N.z); uv.push(c * 0.5 + 0.5, t); bend.push(typeof b === "number" ? b : b(t)); });
    }
    const half = (rows + 1) * C; for (const face of [0, 1]) for (let r = 0; r < rows; r++) for (let k = 0; k + 1 < C; k++) { if (o.crisp && k === 1) continue; const a = face * half + r * C + k, q = a + 1, d = a + C, e = d + 1; if (face) ix.push(a, q, d, q, e, d); else ix.push(a, d, q, q, d, e); }
    return this.raw(pos, nor, uv, ix, bend, paint);
  }
  /** Something round along a line: a body, a tail, a branch, a horn. `size` gives half its width and half its depth. */
  loft(pts: P3[], size: (t: number) => number | [number, number], paint: Paint, o: Side & { sides?: number; /** 1 is round, less is squarer. */ square?: number; /** Closes its end, or its start, or both, with a dome: like a sausage and not like a pipe. */ dome?: "end" | "start" | "both" } = {}): this {
    const rows = o.rows ?? 7, sides = o.sides ?? 8, sq = o.square ?? 1, bent = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p, line = through(pts), pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], bend: number[] = [], b = o.bend ?? this.sway; F.set(...(o.flat ?? [0, 0, 1])).normalize();
    const two = (t: number) => { const q = size(t); return typeof q === "number" ? [q, q] as const : q; }; let all = 0;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows; this.frame(line, t, F); const [w, d] = two(t), [w0] = two(Math.max(0, t - 0.03)), [w1] = two(Math.min(1, t + 0.03)); line(Math.max(0, t - 0.03), B); const run = B.distanceTo(line(Math.min(1, t + 0.03), N)) || 1, slope = Math.max(-3, Math.min(3, (w0 - w1) / run));
      const ring = (shrink: number, along: number) => {
        for (let k = 0; k <= sides; k++) { const a = (k / sides) * Math.PI * 2, c = bent(Math.cos(a), sq), s = bent(Math.sin(a), sq), m = 2 / sq - 1; B.copy(A).addScaledVector(S, c * w * shrink).addScaledVector(O, s * d * shrink).addScaledVector(T, along * Math.min(w, d)); N.set(0, 0, 0).addScaledVector(S, bent(c, m) / Math.max(w, 0.01)).addScaledVector(O, bent(s, m) / Math.max(d, 0.01)).normalize().multiplyScalar(along ? shrink : 1).addScaledVector(T, along ? along * 1.4 : slope).normalize(); pos.push(B.x, B.y, B.z); nor.push(N.x, N.y, N.z); uv.push(k / sides, t); bend.push(typeof b === "number" ? b : b(t)); } all++; };
      if ((o.dome === "start" || o.dome === "both") && r === 0) { ring(0.02, -0.72); ring(0.7, -0.5); } ring(1, 0); if ((o.dome === "end" || o.dome === "both") && r === rows) { ring(0.7, 0.5); ring(0.02, 0.72); }
    }
    for (let r = 0; r < all - 1; r++) for (let k = 0; k < sides; k++) { const a = r * (sides + 1) + k, q = a + 1, d = a + sides + 1, e = d + 1; ix.push(a, q, d, q, e, d); }
    return this.raw(pos, nor, uv, ix, bend, paint);
  }
  /** A strap or a belt: a flat band with some thickness, its outside looking the way `out` says at every point. */
  strap(line: P3[], out: P3[], width: number, thick: number, paint: Paint, o: { closed?: boolean } = {}): this {
    const n = line.length, pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], row: [number, number, number, number][] = [[-1, 0, -1, 0], [-1, 1, -0.7, 0.7], [-0.72, 1.25, 0, 1], [0.72, 1.25, 0, 1], [1, 1, 0.7, 0.7], [1, 0, 1, 0]], C = row.length;
    for (let i = 0; i < n; i++) {
      const p = line[i]!, a = line[o.closed ? (i + n - 1) % n : Math.max(0, i - 1)]!, b = line[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); O.set(...out[i]!); O.addScaledVector(T, -O.dot(T)).normalize(); S.crossVectors(O, T).normalize();
      for (const [x, y, nx, ny] of row) { pos.push(p[0] + S.x * x * width + O.x * y * thick, p[1] + S.y * x * width + O.y * y * thick, p[2] + S.z * x * width + O.z * y * thick); N.set(0, 0, 0).addScaledVector(S, nx).addScaledVector(O, ny).normalize(); nor.push(N.x, N.y, N.z); uv.push(x * 0.5 + 0.5, i / Math.max(1, n - 1)); }
    }
    for (let i = 0; i < (o.closed ? n : n - 1); i++) for (let k = 0; k + 1 < C; k++) { const a = i * C + k, q = a + 1, d = ((i + 1) % n) * C + k, e = d + 1; ix.push(a, d, q, q, d, e); }
    return this.raw(pos, nor, uv, ix, new Array(pos.length / 3).fill(0), paint);
  }

  /**
   * Sewn up. The ink is the same piece once more with every face kept that has any: the drawing turns it inside out and
   * a hair larger. `body` is needed when something clings: each point then moves as the point of the body under it does.
   */
  finish(body?: Body, scale = cm): BufferGeometry {
    const g = super.geometry(), n = this.count, ix = g.index!, pos = g.getAttribute("position") as BufferAttribute, nor = g.getAttribute("normal"), col = g.getAttribute("color"), soft = g.getAttribute("aSoft"), sway = g.getAttribute("aSway");
    const inked: number[] = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); if (this.extra[a * 5 + 4]! > 0) inked.push(a, ix.getX(i + 1), ix.getX(i + 2)); }
    const twice = new Int32Array(n).fill(-1), from: number[] = []; for (const i of inked) if (twice[i]! < 0) { twice[i] = n + from.length; from.push(i); }
    const all = n + from.length, src = (i: number) => (i < n ? i : from[i - n]!), out = new BufferGeometry(), P = new Float32Array(all * 3), Q = new Float32Array(all * 3), J = new Float32Array(all * 2), C = new Float32Array(all * 3), M = new Float32Array(all * 4), bi = new Uint8Array(all * 4), bw = new Uint8Array(all * 4), under = this.skin.includes(-1) && body ? nearest(body) : null;
    for (let i = 0; i < all; i++) {
      const s = src(i), e = s * 5, hull = i >= n; for (let k = 0; k < 3; k++) { P[i * 3 + k] = pos.getComponent(s, k) * scale; Q[i * 3 + k] = (hull ? soft : nor).getComponent(s, k); C[i * 3 + k] = col.getComponent(s, k); }
      J[i * 2] = this.extra[e]!; J[i * 2 + 1] = sway.getX(s); M[i * 4] = this.extra[e + 1]!; M[i * 4 + 1] = this.extra[e + 2]!; M[i * 4 + 2] = this.extra[e + 3]!; M[i * 4 + 3] = hull ? this.extra[e + 4]! : 0;
      const bone = this.skin[s]!; if (bone >= 0 || !under) { bi[i * 4] = Math.max(0, bone); bw[i * 4] = 255; } else { const q = under(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!); for (let k = 0; k < 4; k++) { bi[i * 4 + k] = q.ji.getComponent(q.i, k); bw[i * 4 + k] = Math.round(q.jw.getComponent(q.i, k) * 255); } }
    }
    out.setAttribute("position", new BufferAttribute(P, 3)); out.setAttribute("normal", new BufferAttribute(Q, 3)); out.setAttribute("aJoint", new BufferAttribute(J, 2)); out.setAttribute("aTone", new BufferAttribute(C, 3)); out.setAttribute("aMark", new BufferAttribute(M, 4));
    out.setAttribute("skinIndex", new BufferAttribute(bi, 4)); out.setAttribute("skinWeight", new BufferAttribute(bw, 4, true));
    const I = new Uint16Array(ix.count + inked.length); for (let i = 0; i < ix.count; i++) I[i] = ix.getX(i); inked.forEach((v, i) => { I[ix.count + i] = twice[v]!; }); out.setIndex(new BufferAttribute(I, 1)); out.computeBoundingSphere(); g.dispose();
    return out;
  }
}

/** Finds the point of a body that lies under a place. Hair and hands do not count: nothing is strapped to them. */
function nearest(body: Body) {
  const g = body.lite, p = g.getAttribute("position").array as Float32Array, ji = g.getAttribute("skinIndex"), jw = g.getAttribute("skinWeight"), ok: number[] = [];
  for (let i = 0; i < p.length / 3; i++) if (firm(body.names[ji.getComponent(i, 0)]!)) ok.push(i);
  return (x: number, y: number, z: number) => { let i = ok[0] ?? 0, best = 1e9; for (const q of ok) { const dx = p[q * 3]! - x, dy = p[q * 3 + 1]! - y, dz = p[q * 3 + 2]! - z, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; i = q; } } return { i, ji, jw }; };
}
const trunk = (bone: string) => /^(hips|spine|chest|upperChest|shoulder|cape|neck)/.test(bone), firm = (bone: string) => /^(hips|spine|chest|upperChest|shoulder)/.test(bone);
/**
 * The line of a head at one height, hair and hood and all, but not the ponytail: `who` tells which bones count. Pulled
 * tight like the strap below, so a band made from it lies on the hair everywhere and hangs in the air nowhere.
 */
export function girth(body: Body, o: { at: P3; tilt: number; from: number; to: number; steps: number; who: (bone: string) => boolean }): [number, number][] {
  const g = body.lite, p = g.getAttribute("position").array as Float32Array, ji = g.getAttribute("skinIndex"), c = Math.cos(o.tilt), q = Math.sin(o.tilt), pts: [number, number][] = [];
  for (let i = 0; i < p.length / 3; i++) { if (!o.who(body.names[ji.getComponent(i, 0)]!)) continue; const x = p[i * 3]! / cm - o.at[0], y = p[i * 3 + 1]! / cm - o.at[1], z = p[i * 3 + 2]! / cm - o.at[2], h = y * c - z * q; if (h >= o.from && h <= o.to) pts.push([x, y * q + z * c]); }
  // A single lock that stands out does not count: the third furthest point says where the hair is.
  const far = Array.from({ length: o.steps }, (_, i) => { const a = (i / o.steps) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), l = pts.map(([u, v]) => u * x + v * z).sort((m, n) => n - m); return l[Math.min(2, l.length - 1)] ?? 0; });
  const even = far.map((_, i) => [-2, -1, 0, 1, 2].reduce((m, k) => m + far[(i + k + o.steps) % o.steps]! * [0.1, 0.2, 0.4, 0.2, 0.1][k + 2]!, 0)), d = (Math.PI * 2) / o.steps;
  return even.map((h, i) => { const a = i * d, k = (even[(i + 1) % o.steps]! - even[(i + o.steps - 1) % o.steps]!) / (2 * d); return [h * Math.sin(a) + k * Math.cos(a), h * Math.cos(a) - k * Math.sin(a)]; });
}

/**
 * The way a strap takes round a body: where a slanting cut through the chest meets the outside of the clothes, all the
 * way round, pulled tight over the hollows as leather would be. In centimetres.
 */
export function round(body: Body, o: { /** A point the cut goes through, and which way it faces. */ at: P3; facing: P3; lift?: number; steps?: number; near?: number }): { line: P3[]; out: P3[] } {
  const g = body.lite, p = g.getAttribute("position").array as Float32Array, ji = g.getAttribute("skinIndex"), steps = o.steps ?? 36, n = new Vector3(...o.facing).normalize(), c = new Vector3(...o.at).multiplyScalar(cm), side = new Vector3(0, 0, 1).cross(n).normalize(), up = new Vector3().crossVectors(n, side).normalize(), v = new Vector3(), near = (o.near ?? 1.4) * cm;
  // The outside of the cut, as the furthest point in each direction …
  const pts: [number, number][] = []; for (let i = 0; i < p.length / 3; i++) { if (!trunk(body.names[ji.getComponent(i, 0)]!)) continue; v.fromArray(p, i * 3).sub(c); if (Math.abs(v.dot(n)) > near) continue; pts.push([v.dot(side), v.dot(up)]); }
  const wide = (a: number) => { const x = Math.cos(a), y = Math.sin(a); let m = 0; for (const [q, r] of pts) m = Math.max(m, q * x + r * y); return m; };
  // … which is exactly how far a tight band stands from the middle: the outline of the smallest shape without hollows round all of it.
  const reach = Array.from({ length: steps }, (_, i) => wide((i / steps) * Math.PI * 2)), line: P3[] = [], out: P3[] = [], lift = (o.lift ?? 0.3) * cm;
  for (let i = 0; i < steps; i++) { const a = (i / steps) * Math.PI * 2, d = Math.PI * 2 / steps, h = reach[i]!, h2 = (reach[(i + 1) % steps]! - reach[(i + steps - 1) % steps]!) / (2 * d), x = h * Math.cos(a) - h2 * Math.sin(a), y = h * Math.sin(a) + h2 * Math.cos(a), nx = Math.cos(a), ny = Math.sin(a); v.copy(c).addScaledVector(side, x + nx * lift).addScaledVector(up, y + ny * lift).multiplyScalar(1 / cm); line.push([v.x, v.y, v.z]); v.set(0, 0, 0).addScaledVector(side, nx).addScaledVector(up, ny); out.push([v.x, v.y, v.z]); }
  return { line, out };
}
/** How far the clothes stand out behind (`way` -1) or in front (1) over a piece of the trunk, in centimetres. */
export function surface(body: Body, x0: number, x1: number, y0: number, y1: number, way: 1 | -1 = -1): number {
  const g = body.lite, p = g.getAttribute("position").array as Float32Array, ji = g.getAttribute("skinIndex"); let m = -1e9;
  for (let i = 0; i < p.length / 3; i++) { const x = p[i * 3]! / cm, y = p[i * 3 + 1]! / cm; if (x < x0 || x > x1 || y < y0 || y > y1 || !/^(hips|spine|chest|upperChest|shoulder|cape|hood)/.test(body.names[ji.getComponent(i, 0)]!)) continue; m = Math.max(m, (p[i * 3 + 2]! / cm) * way); }
  return m * way;
}
