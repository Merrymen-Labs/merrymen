/**
 * THINGS OF HIS CAMP AND OF THE BURROW: what he uses with his hands. Every one is drawn into a `Shape`, stands on
 * y = 0 and looks along +z, so a place only says where it goes. One unit is as tall as a person.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CustomBlending, DoubleSide, ExtrudeGeometry, FrontSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, Shape as Outline, ShaderMaterial, SrcColorFactor, Vector2, Vector3, type Vector4, WebGLRenderTarget, ZeroFactor, type Object3D, type WebGLRenderer,
} from "three";
import type { Actor } from "../actor";
import { SHADOW, type Light } from "../ink";
import { BUMPS, inkLine, paint, type Air } from "../paper";
import { seeded, Shape, type Paint } from "../shape";
import { clamp } from "../turn";

export type P3 = [number, number, number];
/** Once round. An ellipse drawn a hair further than this is no ellipse at all. */
const TURN = Math.PI * 2;
const C1 = new Color(), C2 = new Color();
export const mixed = (a: string, b: string, k: number) => "#" + C1.set(a).lerp(C2.set(b), Math.max(0, Math.min(1, k))).getHexString();
export const WOOD = { dark: "#6b4059", mid: "#8d5546", warm: "#a5654a", light: "#c4855a", end: "#e3b48a" }, IRON = { dark: "#3b3552", mid: "#5d5678", light: "#8f86ad" }, BRASS = { dark: "#b9692f", mid: "#eda43f", light: "#ffd57c" };

// ── how a shape gets into the picture ────────────────────────────────────

const few = (n: number, least: number) => (n > 36 ? n : Math.max(Math.min(n, least), Math.round(n * 0.7)));
/** The same drawings with fewer edges on everything round. */
class Few extends Shape {
  override stick(r0: number, r1: number, h: number, paint: Paint, sides = 8, rows = 1) { return super.stick(r0, r1, h, paint, few(sides, 5), rows); }
  override ball(r: number, paint: Paint, w = 10, h = 8) { return super.ball(r, paint, few(w, 6), few(h, 4)); }
  override pot(line: [number, number][], paint: Paint, sides = 14) { return super.pot(line, paint, few(sides, 8)); }
  override rope(points: [number, number, number][], r: number | ((t: number) => number), paint: Paint, sides = 6, seg = Math.max(6, points.length * 4)) { return super.rope(points, r, paint, few(sides, 4), few(seg, 5)); }
  override plate(draw: (o: Outline) => void, thick: number, paint: Paint, bevel = 0, curve = 8) { return super.plate(draw, thick, paint, bevel, few(curve, 5)); }
}
/** Paints shapes with the light of this evening. Things near the eye get ink, small far ones do not. */
export class Bench {
  /** `few`: for a small picture, where nobody can count the edges of a round thing. */
  constructor(readonly light: Light, readonly air: Air, private readonly few = false) {}
  shape(rough?: number, sway?: number): Shape { return this.few ? new Few(rough, sway) : new Shape(rough, sway); }
  put(s: Shape, into: Object3D, o: { ink?: number; glow?: number; shadow?: boolean; fog?: number; casts?: boolean; own?: ShaderMaterial } = {}): Mesh {
    const g = s.geometry(), m = new Mesh(g, o.own ?? paint(this.light, this.air, { shadow: o.shadow, fog: o.fog, glow: o.glow })); into.add(m);
    if (o.ink !== 0) { const l = new Mesh(g, inkLine(this.light, this.air, o.ink ?? 1.25)); into.add(l); if (o.casts) l.layers.enable(1); }
    return m;
  }
  /** A part that moves by itself, in a group of its own. */
  part(into: Object3D, at: P3, draw: (s: Shape) => void, o: Parameters<Bench["put"]>[2] & { rough?: number } = {}): Group {
    const g = new Group(), s = this.shape(o.rough ?? 0.003); draw(s); this.put(s, g, o); g.position.set(...at); into.add(g); return g;
  }
}
/** How strong the light of a glow is, 0 to 1 and a little more. */
export const much = (m: Object3D, k: number) => { ((m as Mesh).material as ShaderMaterial).uniforms.uMuch!.value = k; };

const SUN: P3 = [-0.45, 0.62, 0.64];
/**
 * The long shade things throw over the grass: their own outline pressed flat along the light. Every triangle lies a
 * hair deeper than the one before it, so a place where many parts lie over each other is darkened only once.
 */
export function shadeOf(shapes: { g: BufferGeometry; at?: P3; turn?: number; size?: number }[], ground: (x: number, z: number) => number, o: { tint?: string; long?: number; sun?: P3 } = {}): Mesh {
  const out: number[] = [], sun = o.sun ?? SUN, long = o.long ?? 1, dx = (-sun[0] / sun[1]) * long, dz = (-sun[2] / sun[1]) * long, V = [new Vector3(), new Vector3(), new Vector3()], e = new Vector3(), f = new Vector3();
  let k = 0; for (const { g, at = [0, 0, 0], turn = 0, size = 1 } of shapes) {
    const p = g.getAttribute("position"), ix = g.index!, c = Math.cos(turn) * size, s = Math.sin(turn) * size;
    for (let i = 0; i < ix.count; i += 3) {
      for (let j = 0; j < 3; j++) { const q = ix.getX(i + j), x = p.getX(q), y = p.getY(q) * size, z = p.getZ(q), X = at[0] + x * c + z * s, Z = at[2] - x * s + z * c, h = Math.max(0, at[1] + y - ground(X, Z)); V[j]!.set(X + dx * h, 0, Z + dz * h); }
      e.subVectors(V[1]!, V[0]!); f.subVectors(V[2]!, V[0]!); if (e.z * f.x - e.x * f.z <= 1e-7) continue; k++;
      for (const v of V) out.push(v.x, ground(v.x, v.z) + 0.013 - k * 1.6e-6, v.z);
    }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(out), 3));
  const m = new ShaderMaterial({ uniforms: { uTint: { value: new Color(o.tint ?? "#c0aedd") } }, side: FrontSide, transparent: true, depthWrite: true, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `uniform vec3 uTint; void main(){ gl_FragColor = vec4(uTint, 1.0);\n#include <colorspace_fragment>\n}` });
  const mesh = new Mesh(g, m); mesh.renderOrder = -2; return mesh;
}
/** A soft dark place under something that stands in a room without a sun. */
export function puddle(tint = "#6d5a86", w = 1, d = 1): Mesh {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-w, 0, -d, w, 0, -d, w, 0, d, -w, 0, d]), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const m = new ShaderMaterial({ uniforms: { uTint: { value: new Color(tint) }, uMuch: { value: 1 } }, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `uniform vec3 uTint; uniform float uMuch; varying vec2 vU; void main(){ float d = length(vU), a = smoothstep(1.0, 0.86, d) * 0.55 + smoothstep(0.86, 0.72, d) * 0.45; gl_FragColor = vec4(mix(vec3(1.0), uTint, a * uMuch), 1.0);\n#include <colorspace_fragment>\n}` });
  const mesh = new Mesh(g, m); mesh.renderOrder = -2; return mesh;
}

// ── how things are made ──────────────────────────────────────────────────

/** Cloth, paper, thin board: a sheet with a front, a back and a rim, so that ink can run round it. */
export function slab(s: Shape, cols: number, rows: number, at: (u: number, v: number) => P3, thick: number, paint: Paint, o: { sway?: number | ((at: Vector3) => number); back?: Paint } = {}): Shape {
  const h = thick / 2, du = new Vector3(), dv = new Vector3(), n = new Vector3(), e = 1e-3, side = (k: number) => (u: number, v: number): P3 => {
    const u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e), a = at(u0, v), b = at(u1, v), c = at(u, v0), d = at(u, v1), p = at(u, v);
    du.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); dv.set(d[0] - c[0], d[1] - c[1], d[2] - c[2]); n.crossVectors(dv, du).normalize(); return [p[0] + n.x * h * k, p[1] + n.y * h * k, p[2] + n.z * h * k];
  };
  const F = side(1), B = side(-1); s.sheet(cols, rows, F, paint, o); s.sheet(cols, rows, (u, v) => B(1 - u, v), o.back ?? paint, o);
  s.sheet(cols, 1, (u, v) => (v < 0.5 ? B(u, 0) : F(u, 0)), paint, o); s.sheet(cols, 1, (u, v) => (v < 0.5 ? F(u, 1) : B(u, 1)), paint, o); s.sheet(rows, 1, (u, v) => (v < 0.5 ? F(0, u) : B(0, u)), paint, o); s.sheet(rows, 1, (u, v) => (v < 0.5 ? B(1, u) : F(1, u)), paint, o);
  return s;
}
/** A piece of wood that somebody sawed: a darker underside, pale ends, a few strokes of grain on the side one sees. `long` is the way it runs. */
export function plank(s: Shape, w: number, h: number, d: number, colour: string, o: { long?: "x" | "y"; seed?: number; grain?: number; nails?: boolean } = {}): Shape {
  const r = seeded((o.seed ?? 1) * 7 + 3), lie = (o.long ?? (w > h ? "x" : "y")) === "x", L = lie ? w : h, W = lie ? h : w, dark = mixed(colour, "#4a2a4c", 0.42);
  s.box(w, h, d, (_p, f) => ((lie ? Math.abs(f.x) : Math.abs(f.y)) > 0.9 ? mixed(colour, WOOD.end, 0.55) : f.y > 0.9 || f.z > 0.9 ? colour : mixed(colour, "#5a3350", 0.18)));
  const was = s.rough; s.rough = 0;
  for (let i = 0; i < (o.grain ?? 2); i++) { const l = L * (0.22 + r() * 0.42), a = (r() - 0.5) * (L - l) * 0.9, b = (r() - 0.5) * W * 0.66; s.down(lie ? a : b, lie ? b : a, d / 2 + 0.0012).box(lie ? l : 0.0052, lie ? 0.0052 : l, 0.0022, dark).up(); }
  if (o.nails) for (const e of [-1, 1]) for (const q of W > 0.09 ? [-0.27, 0.27] : [0]) s.down(lie ? e * (L / 2 - 0.035) : q * W, lie ? q * W : e * (L / 2 - 0.035), d / 2 + 0.001, 0, 0, 0, 1, 1, 0.5).ball(0.0085, IRON.dark, 6, 4).up();
  s.rough = was; return s;
}
/** A round pole with a pale sawn end. */
export function pole(s: Shape, r0: number, r1: number, h: number, colour = WOOD.warm, sides = 9): Shape {
  return s.stick(r0, r1, h, (p, f) => (Math.abs(f.y) > 0.9 ? (Math.hypot(p.x, p.z) < 0.001 ? mixed(WOOD.end, WOOD.warm, 0.5) : WOOD.end) : mixed(colour, "#5a3350", 0.22 + 0.2 * Math.sin(Math.atan2(p.x, p.z) * 5 + p.y * 9))), sides, 3);
}
export function rivet(s: Shape, x: number, y: number, z: number, r = 0.011, colour = IRON.light): Shape { return s.down(x, y, z, 0, 0, 0, 1, 1, 0.55).ball(r, colour, 7, 5).up(); }
/** A cord that hangs between two points. */
export function cord(s: Shape, a: P3, b: P3, sag: number, r = 0.006, colour = "#e6c79c", seg = 14): Shape {
  return s.rope([a, [a[0] + (b[0] - a[0]) * 0.25, a[1] + (b[1] - a[1]) * 0.25 - sag * 0.75, a[2] + (b[2] - a[2]) * 0.25], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2], [a[0] + (b[0] - a[0]) * 0.75, a[1] + (b[1] - a[1]) * 0.75 - sag * 0.75, a[2] + (b[2] - a[2]) * 0.75], b], r, colour, 5, seg);
}
/** Where such a cord is, for hanging things on it. */
export const onCord = (a: P3, b: P3, sag: number, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
/** A flat piece with corners, one triangle for each side less two. For what is only a colour on something else. */
export function flat(p: P3[]): BufferGeometry { const g = new BufferGeometry(), ix: number[] = []; g.setAttribute("position", new BufferAttribute(new Float32Array(p.flat()), 3)); for (let i = 1; i + 1 < p.length; i++) ix.push(0, i, i + 1); g.setIndex(ix); g.computeVertexNormals(); return g; }
/** A pebble cut out of paper: a crooked round of two tones, looking along +z. */
export function chip(s: Shape, x: number, y: number, z: number, R: number, c: string, turn: number, k = 1.3): Shape {
  const round = (cx: number, cy: number, a0: number, b0: number, n: number, w: number): P3[] => Array.from({ length: n }, (_, j) => { const a = turn * w + (j / n) * TURN, e = 1 - 0.16 * w * Math.max(0, Math.sin(j * 5 + turn * 9)); return [cx + Math.cos(a) * a0 * e, cy + Math.sin(a) * b0 * e, z + (w ? 0 : 0.002)]; });
  return s.add(flat(round(x, y, R * k, R * 0.8, 8, 1)), c, { rough: 0 }).add(flat(round(x - R * 0.2, y + R * 0.24, R * 0.72, R * 0.3, 7, 0)), mixed(c, "#fff0e0", 0.13), { rough: 0 });
}
/** A pointed leaf, for carving. */
const leaf = (s: Shape, l: number, w: number, thick: number, colour: string) => s.plate((o) => { o.moveTo(0, 0); o.quadraticCurveTo(w, l * 0.42, 0, l); o.quadraticCurveTo(-w, l * 0.42, 0, 0); }, thick, colour, 0.004, 5);

// ── light ────────────────────────────────────────────────────────────────

/** An iron lantern with four panes. Its light is a glow that is put behind it, the panes are drawn apart so that they can shine. */
export function ironLantern(s: Shape, panes: Shape | null, k = 1, warm = "#ffa64a"): Shape {
  s.down(0, 0, 0, 0, 0, 0, k); s.pot([[0, -0.1], [0.066, -0.1], [0.072, -0.086], [0.056, -0.074], [0, -0.074]], IRON.dark, 8);
  s.pot([[0.06, 0.066], [0.074, 0.072], [0.044, 0.108], [0.016, 0.126], [0, 0.128]], IRON.mid, 8); s.down(0, 0.147, 0).rope([[-0.022, -0.02, 0], [-0.026, 0.012, 0], [0, 0.032, 0], [0.026, 0.012, 0], [0.022, -0.02, 0]], 0.0062, IRON.dark, 5, 10).up();
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.785; s.down(Math.cos(a) * 0.053, -0.08, Math.sin(a) * 0.053).stick(0.0068, 0.0068, 0.152, IRON.dark, 5).up(); } s.up();
  if (panes) panes.down(0, 0, 0, 0, 0, 0, k).pot([[0.045, -0.076], [0.05, 0], [0.045, 0.068]], warm, 8).up(); return s;
}

// ── the tent and what lies round it ──────────────────────────────────────

/** A shirt, a pair of socks, a hood, a scarf: hung on a line at the height 0, moving more the lower they hang. */
export function washing(s: Shape, what: "shirt" | "socks" | "hood" | "scarf" | "trousers", x: number, y: number, z: number, turn: number, a: string, b: string): Shape {
  const was = s.sway, r = s.rough; s.rough = 0.002; s.down(x, y, z, 0, turn, 0); const low = (p: Vector3) => Math.max(0, -p.y) * 0.42, thin = 0.014;
  const cut = (pts: [number, number][], c: string) => { s.sway = 0; s.add(plateOf(pts, thin), c, { sway: low }); };
  if (what === "shirt") { cut([[-0.09, 0], [-0.19, -0.05], [-0.235, -0.17], [-0.165, -0.2], [-0.125, -0.125], [-0.13, -0.33], [0.13, -0.33], [0.125, -0.125], [0.165, -0.2], [0.235, -0.17], [0.19, -0.05], [0.09, 0], [0.045, -0.03], [-0.045, -0.03]], a); cut2(s, [[-0.132, -0.29], [0.132, -0.29], [0.132, -0.312], [-0.132, -0.312]], thin + 0.004, b, low); }
  if (what === "trousers") { cut([[-0.1, 0], [-0.115, -0.38], [-0.03, -0.385], [0, -0.14], [0.03, -0.385], [0.115, -0.38], [0.1, 0]], a); cut2(s, [[-0.101, 0], [0.101, 0], [0.102, -0.035], [-0.102, -0.035]], thin + 0.004, b, low); }
  if (what === "scarf") slab(s, 3, 9, (u, v) => [(u - 0.5) * 0.115 + 0.012 * Math.sin(v * 7), -v * 0.46, 0.012 * Math.sin(v * 9 + u * 2)], thin, (p) => (Math.floor(-p.y / 0.052) % 4 === 3 ? b : a), { sway: low });
  if (what === "hood") cut([[-0.13, 0], [-0.17, -0.26], [-0.1, -0.31], [0, -0.285], [0.1, -0.31], [0.17, -0.26], [0.13, 0], [0, -0.075]], a);
  if (what === "socks") for (const q of [-0.055, 0.05]) { s.down(q, 0, 0); cut([[-0.028, 0], [-0.032, -0.13], [-0.03, -0.18], [0.05, -0.185], [0.056, -0.145], [0.03, -0.125], [0.028, 0]], a); cut2(s, [[-0.029, -0.0], [0.029, 0], [0.029, -0.034], [-0.03, -0.034]], thin + 0.004, b, low); s.up(); }
  s.rough = 0; for (const q of what === "scarf" ? [0] : what === "socks" ? [-0.055, 0.05] : [-0.085, 0.085]) s.down(q, 0.008, 0.008).box(0.013, 0.042, 0.016, "#f3cfa3").up(); s.up(); s.sway = was; s.rough = r; return s;
}
const plateOf = (pts: [number, number][], thick: number) => { const o = new Outline(); pts.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); o.closePath(); return new ExtrudeGeometry(o, { depth: thick, bevelEnabled: false, steps: 1 }).translate(0, 0, -thick / 2); };
const cut2 = (s: Shape, pts: [number, number][], thick: number, c: string, sway: (p: Vector3) => number) => s.add(plateOf(pts, thick), c, { sway });

/** A travelling trunk with iron bands. The lid is a part of its own: `trunkLid`, hinged at the back edge. */
export function trunk(s: Shape, o: { w?: number; h?: number; d?: number; cloth?: string } = {}): Shape {
  const w = o.w ?? 0.62, h = o.h ?? 0.25, d = o.d ?? 0.34, t = 0.024, c = o.cloth ?? "#7a5a9c";
  for (const [x, z, W, D, i] of [[0, d / 2 - t / 2, w, t, 1], [0, -d / 2 + t / 2, w, t, 2]] as const) for (let k = 0; k < 2; k++) s.down(x, h * (0.25 + k * 0.5), z).box(W, h / 2 - 0.004, D, k ? WOOD.warm : mixed(WOOD.warm, WOOD.dark, 0.2 * i)).up();
  for (const q of [-1, 1]) s.down(q * (w / 2 - t / 2), h / 2, 0).box(t, h, d - t * 2, WOOD.mid).up(); s.down(0, 0.02, 0).box(w - t, 0.03, d - t, "#4a2a4a").up();
  for (const x of [-w * 0.34, w * 0.34]) { s.down(x, h / 2, 0).box(0.05, h + 0.008, d + 0.014, c).up(); for (const y of [0.22, 0.78]) rivet(s, x, h * y, d / 2 + 0.008, 0.009, BRASS.light); }
  for (const q of [-1, 1]) s.down(q * (w / 2 + 0.008), h * 0.62, 0).rope([[0, 0.02, -0.055], [q * 0.022, -0.012, -0.03], [q * 0.024, -0.018, 0.03], [0, 0.02, 0.055]], 0.009, "#5a3350", 5, 8).up(); return s;
}
export function trunkLid(s: Shape, w = 0.62, d = 0.34, c = "#7a5a9c"): Shape {
  const arch = (u: number, k = 0): [number, number] => { const a = Math.PI * u; return [-Math.cos(a) * (d / 2 + k), Math.sin(a) * (0.085 + k)]; };
  for (let i = 0; i < 5; i++) slab(s, 1, 2, (u, v) => { const [z, y] = arch((i + v * 0.97) / 5); return [(u - 0.5) * w, y, d / 2 + z]; }, 0.02, i % 2 ? WOOD.warm : WOOD.light);
  for (const x of [-w * 0.34, w * 0.34]) slab(s, 1, 9, (u, v) => { const [z, y] = arch(v, 0.012); return [x + (u - 0.5) * 0.05, y, d / 2 + z]; }, 0.012, c); s.down(0, -0.02, d + 0.012).box(0.075, 0.075, 0.022, BRASS.mid).up(); return s;
}
/** A cat that has gone to sleep. It is drawn round its middle, so it can breathe by being made a little larger. */
export function sleepingCat(s: Shape, fur = "#e58f52", belly = "#fbe0bd", dark = "#b9602f"): Shape {
  s.down(0, 0.062, 0, 0, 0, 0, 1.28, 0.74, 1).ball(0.098, (p) => (p.y > 0.03 && Math.sin(p.x * 78 + p.z * 22) > 0.45 ? dark : p.z > 0.07 && p.y < 0.02 ? belly : fur), 20, 14).up();
  s.rope([[0.105, 0.036, -0.05], [0.142, 0.03, 0.026], [0.095, 0.032, 0.094], [0.01, 0.034, 0.118], [-0.05, 0.034, 0.112]], (t) => 0.024 * (1 - t * 0.35), (p) => (p.x < -0.02 ? belly : Math.sin(p.x * 70 + p.z * 60) > 0.4 ? dark : fur), 7, 18);
  s.down(-0.092, 0.075, 0.052, 0.1, -0.35, 0.16); s.down(0, 0, 0, 0, 0, 0, 1.1, 0.9, 0.94).ball(0.054, (p) => (p.z > 0.03 && p.y < 0.004 ? belly : p.y > 0.03 && Math.abs(Math.sin(p.x * 120)) > 0.7 ? dark : fur), 14, 10).up();
  for (const q of [-1, 1]) s.down(q * 0.032, 0.036, 0.004, -0.15, 0, q * -0.28).add(new Cone(0.021, 0.042), (p) => (p.y > 0.005 ? dark : fur)).up();
  const r = s.rough; s.rough = 0; for (const q of [-1, 1]) s.rope([[q * 0.012, 0.004, 0.0505], [q * 0.021, -0.003, 0.0495], [q * 0.03, 0.005, 0.045]], 0.0026, "#3a1c26", 4, 6); s.down(0, -0.008, 0.052).ball(0.0052, "#c65a66", 6, 4).up(); s.rough = r; return s.up();
}
class Cone extends ConeGeometry { constructor(r: number, h: number) { super(r, h, 5); } }

/** Three sticks, embers and a kettle that hangs over them from a hook. The kettle is a part of its own. */
export function tripod(s: Shape): Shape {
  for (const a of [0.5, 2.6, 4.7]) s.rope([[Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * 0.09, 0.26, Math.sin(a) * 0.09], [-Math.cos(a) * 0.022, 0.5, -Math.sin(a) * 0.022]], 0.013, WOOD.mid, 6, 6); s.rope([[0, 0.46, 0], [0.006, 0.4, 0.004], [0, 0.33, 0]], 0.0045, IRON.dark, 4, 5);
  const r = seeded(5); for (let i = 0; i < 9; i++) { const a = i * 0.698, q = 0.03 + r() * 0.014; s.down(Math.cos(a) * 0.145, q * 0.4, Math.sin(a) * 0.145, r() * 3, r() * 3, 0, 1.1, 0.8, 1).ball(q, i % 2 ? "#8f7ba6" : "#a892b4", 7, 5).up(); }
  for (let i = 0; i < 4; i++) s.down(0, 0.022, 0, 0, i * 0.8, 0).down(-0.09, 0, 0, 0, 0, -1.5708).stick(0.018, 0.015, 0.18, "#5b3440", 6).up().up(); return s;
}
export function kettle(s: Shape, colour = "#5f7fb8"): Shape {
  const deep = mixed(colour, "#2f2a5a", 0.4); s.down(0, -0.2, 0); s.pot([[0, 0], [0.06, 0], [0.082, 0.02], [0.088, 0.05], [0.074, 0.088], [0.046, 0.108], [0, 0.112]], (p) => (p.y > 0.086 ? deep : colour), 16); s.down(0, 0.12, 0).ball(0.014, BRASS.mid, 8, 6).up();
  s.rope([[0.074, 0.042, 0], [0.112, 0.062, 0], [0.124, 0.1, 0], [0.142, 0.112, 0]], (t) => 0.019 * (1 - t * 0.5), colour, 7, 8); s.rope([[-0.062, 0.092, 0], [-0.066, 0.15, 0], [0, 0.19, 0], [0.066, 0.15, 0], [0.062, 0.092, 0]], 0.0075, IRON.dark, 5, 12); return s.up();
}

// ── the mirror ───────────────────────────────────────────────────────────

/** Half its glass: how wide, where its straight sides begin and end, how high the arch goes. */
export const GLASS = { w: 0.265, y0: 0.2, y1: 0.8, top: 1.1 };
const glassEdge = (t: number, k = 0): [number, number] => {
  const { w, y0, y1, top } = GLASS, W = w + k, low = 2 * W, side = y1 - y0, arch = Math.PI * 0.5 * (W + (top - y1)) * 1.02, all = low + 2 * side + arch; let d = (((t % 1) + 1) % 1) * all;
  if (d < W) return [d, y0 - k]; d -= W; if (d < side) return [W, y0 + d]; d -= side; if (d < arch) { const a = (d / arch) * Math.PI; return [Math.cos(a) * W, y1 + Math.sin(a) * (top - y1 + k)]; } d -= arch; if (d < side) return [-W, y1 - d]; d -= side; return [-W + d, y0 - k];
};
/** A standing mirror: a carved frame that swings between two turned posts. Its glass is drawn apart. */
export function mirrorFrame(s: Shape, posts: Shape): Shape {
  const pts = (k: number, z: number, n = 46): P3[] => Array.from({ length: n + 1 }, (_, i) => { const [x, y] = glassEdge(i / n, k); return [x, y, z]; });
  s.rope(pts(0.034, 0), 0.04, (p) => (p.z > 0.012 ? WOOD.light : WOOD.warm), 9, 92); s.rope(pts(0.004, 0.026), 0.0105, BRASS.light, 6, 80); s.rope(pts(0.066, 0.018), 0.012, BRASS.mid, 6, 80);
  // Oak leaves, carved, climbing both sides and meeting at the top.
  for (const q of [1, -1]) for (let i = 0; i < 9; i++) { const t = 0.5 - q * (0.5 - (0.17 + i * 0.0365)), [x, y] = glassEdge(t, 0.036), [x2, y2] = glassEdge(t + q * 0.01, 0.036), a = Math.atan2(y2 - y, x2 - x) - Math.PI / 2; s.down(x, y, 0.034, 0.12, 0, a - q * (i % 2 ? 0.62 : -0.55)); leaf(s, 0.088, 0.03, 0.012, i % 2 ? "#d99a5c" : WOOD.light); s.up(); }
  s.down(0, GLASS.top + 0.05, 0.03); for (const [a, l] of [[0, 0.15], [0.62, 0.125], [-0.62, 0.125], [1.2, 0.105], [-1.2, 0.105]] as const) s.down(0, 0, -Math.abs(a) * 0.006, 0, 0, a).add(new Cone(0.001, 0.001), WOOD.light).up().down(0, 0, -Math.abs(a) * 0.006, 0.08, 0, a), leaf(s, l, 0.042, 0.014, a === 0 ? "#eab06c" : WOOD.light), s.up();
  s.down(0, 0.008, 0.016).ball(0.026, BRASS.mid, 10, 8).up(); s.up();
  s.down(0, GLASS.y0 - 0.034, 0.03); for (const q of [1, -1]) { s.down(q * 0.03, 0, 0, 0.1, 0, q * -1.35); leaf(s, 0.12, 0.03, 0.012, WOOD.light); s.up(); } s.ball(0.02, BRASS.mid, 8, 6); s.up();
  for (const q of [1, -1]) {
    posts.down(q * 0.415, 0, 0); posts.pot([[0, 0.05], [0.032, 0.05], [0.024, 0.1], [0.036, 0.16], [0.02, 0.22], [0.021, 0.42], [0.034, 0.5], [0.022, 0.56], [0.022, 0.7], [0.036, 0.76], [0.026, 0.8], [0.012, 0.815], [0.012, 0.825]], (p) => (p.y > 0.15 && p.y < 0.17 ? BRASS.mid : p.y > 0.74 ? BRASS.mid : WOOD.mid), 10).down(0, 0.852, 0).ball(0.036, WOOD.light, 10, 8).up();
    posts.plate((o) => { o.moveTo(-0.17, 0); o.quadraticCurveTo(-0.15, 0.055, -0.07, 0.045); o.quadraticCurveTo(-0.03, 0.05, -0.03, 0.09); o.lineTo(0.03, 0.09); o.quadraticCurveTo(0.03, 0.05, 0.07, 0.045); o.quadraticCurveTo(0.15, 0.055, 0.17, 0); o.lineTo(0.11, 0); o.quadraticCurveTo(0, 0.03, -0.11, 0); }, 0.05, WOOD.warm, 0.004, 6); posts.up();
  }
  posts.down(0, 0.13, 0, 0, 0, Math.PI / 2).down(0, -0.4, 0).stick(0.014, 0.014, 0.8, WOOD.mid, 7).up().up();
  // The feet stand along the depth, so the plates are turned.
  return s;
}

// ── the gate ─────────────────────────────────────────────────────────────

/** One wing of the gate, hinged at x = 0, reaching to x = `w`. */
export function gateWing(s: Shape, w: number, h: number, flip: 1 | -1, seed = 1): Shape {
  const n = 4, b = w / n, tones = [WOOD.warm, "#b2714f", WOOD.mid, "#aa6a4c"];
  for (let i = 0; i < n; i++) { const top = h - 0.07 * Math.sin((flip > 0 ? i + 0.5 : i + 0.5) / n * Math.PI * 0.5 + (flip > 0 ? 0 : 0)) * -1; s.down(flip * (b * (i + 0.5)), top / 2 + 0.04, 0); plank(s, b - 0.008, top, 0.034, tones[(i + seed) % 4]!, { seed: seed * 9 + i, grain: 3 }); s.up(); }
  for (const y of [0.2, h * 0.86]) { s.down(flip * (w / 2), y, 0.026); plank(s, w - 0.012, 0.085, 0.026, WOOD.dark, { seed: seed + y * 7, grain: 1, nails: true }); s.up(); }
  const y0 = 0.25, y1 = h * 0.86 - 0.05, L = Math.hypot(w - 0.08, y1 - y0); s.down(flip * (w / 2), (y0 + y1) / 2, 0.024, 0, 0, flip * Math.atan2(y1 - y0, w - 0.08)); plank(s, L, 0.075, 0.022, mixed(WOOD.dark, WOOD.mid, 0.4), { seed: seed + 5, grain: 1 }); s.up();
  for (const y of [0.2, h * 0.86]) { s.down(flip * w * 0.36, y, 0.044); s.plate((o) => { const W = w * 0.36, k = flip; o.moveTo(-k * W, -0.017); o.lineTo(k * W * 0.7, -0.013); o.quadraticCurveTo(k * W, -0.04, k * W * 1.12, 0); o.quadraticCurveTo(k * W, 0.04, k * W * 0.7, 0.013); o.lineTo(-k * W, 0.017); }, 0.012, IRON.mid, 0.002, 5); for (const q of [-0.7, 0, 0.6]) rivet(s, flip * w * 0.36 * q, 0, 0.008); s.up(); }
  return s;
}
/** The post a wing hangs on: squared oak with a cap, iron bands and room for a lantern on top. */
export function gatePost(s: Shape, h = 1.12, k = 1): Shape {
  s.down(0, h / 2, 0); s.box(0.14 * k, h, 0.14 * k, (p, f) => (f.y > 0.9 ? WOOD.end : f.x > 0.9 || f.x < -0.9 ? WOOD.mid : p.y > 0 ? "#b2714f" : WOOD.warm), 2); s.up(); for (const y of [0.16, h - 0.2]) { s.down(0, y, 0).box(0.156 * k, 0.05, 0.156 * k, IRON.mid).up(); for (const q of [-0.045, 0.045]) rivet(s, q, y, 0.08 * k, 0.01); }
  s.down(0, h + 0.018, 0).box(0.2 * k, 0.036, 0.2 * k, WOOD.dark).up(); s.down(0, h + 0.036, 0, 0, Math.PI / 4, 0).stick(0.125 * k, 0.03, 0.06, WOOD.warm, 4).up();
  const r = seeded(8); for (let i = 0; i < 7; i++) { const a = i * 0.9, q = 0.045 + r() * 0.03; s.down(Math.cos(a) * 0.115 * k, q * 0.35, Math.sin(a) * 0.115 * k, r() * 3, r() * 3, 0, 1.1, 0.8, 1).ball(q, i % 2 ? "#8c78a8" : "#a892b4", 7, 5).up(); }
  // Grain on the two sides one sees.
  s.rough = 0; for (let i = 0; i < 5; i++) s.down((r() - 0.5) * 0.09, 0.28 + r() * h * 0.42, 0.0712 * k).box(0.005, 0.1 + r() * 0.16, 0.002, WOOD.dark).up(); s.rough = 0.003; return s;
}
/** A padlock of the size of a head. It hangs from y = 0; the bow is a part of its own: `lockBow`, turning on its right leg. */
export function lockBody(s: Shape, colour = IRON.mid): Shape {
  s.down(0, -0.17, 0); s.plate((o) => { o.moveTo(-0.098, 0.066); o.quadraticCurveTo(-0.112, -0.03, -0.07, -0.084); o.quadraticCurveTo(0, -0.12, 0.07, -0.084); o.quadraticCurveTo(0.112, -0.03, 0.098, 0.066); o.quadraticCurveTo(0, 0.088, -0.098, 0.066); }, 0.06, (_p, f) => (f.z > 0.5 ? colour : IRON.dark), 0.009, 8);
  s.down(0, 0.054, 0).box(0.186, 0.028, 0.086, IRON.light).up(); s.down(0, -0.02, 0.041).plate((o) => { o.absellipse(0, 0, 0.05, 0.055, 0, TURN, false, 0); }, 0.008, BRASS.mid, 0.002, 14).up(); for (const [x, y] of [[-0.073, 0.02], [0.073, 0.02], [-0.052, -0.066], [0.052, -0.066]] as const) rivet(s, x, y, 0.04, 0.011);
  s.down(0, -0.012, 0.047).ball(0.0135, "#1f1830", 8, 6).up(); s.down(0, -0.034, 0.047).box(0.011, 0.036, 0.004, "#1f1830").up(); return s.up();
}
export function lockBow(s: Shape): Shape { return s.rope([[0, -0.11, 0], [0, 0.03, 0], [-0.022, 0.086, 0], [-0.064, 0.106, 0], [-0.106, 0.086, 0], [-0.128, 0.03, 0], [-0.128, -0.012, 0]], 0.0165, IRON.light, 8, 22); }
/** A cloth laid over something the size of the lock: nobody knows how it is underneath. */
export function overCloth(s: Shape, w: number, h: number, d: number, colour = "#e9d3b8", dark = "#c9a58f"): Shape {
  const n = 28; return s.sheet(n, 7, (u, v) => { const a = u * 6.2832, k = Math.min(1, v * 1.9), fold = v > 0.4 ? 1 + 0.16 * Math.sin(a * 5 + 0.6) * (v - 0.4) * 1.6 : 1, r = Math.sin(k * 1.5708) * fold; return [Math.sin(a) * w * r, -h * Math.max(0, v - 0.16) * 1.19 + 0.012 - 0.02 * k * k, Math.cos(a) * d * r]; }, (p) => (p.y < -h * 0.86 ? dark : colour), { sway: (p) => Math.max(0, -p.y - 0.05) * 0.25 });
}

// ── the stall ────────────────────────────────────────────────────────────

/** A coin without a name on it. The one with a name is `engine/coin.ts`. */
export function disc(s: Shape, r = 0.05, colour = BRASS.mid, o: { thick?: number; mark?: "star" | "leaf" | "ring"; /** Lies in a heap: only its upper side is ever seen. */ fine?: boolean } = {}): Shape {
  const lean = o.fine === false, t = o.thick ?? 0.013, hi = mixed(colour, "#fff3cf", 0.55), lo = mixed(colour, "#7a3352", 0.3); s.pot([[0, -t / 2], [r * 0.94, -t / 2], [r, -t * 0.2], [r, t * 0.2], [r * 0.94, t / 2], [r * 0.8, t / 2], [r * 0.76, t * 0.34], [0, t * 0.34]].flatMap((q, i, all) => (i ? [q as [number, number]] : [[0, -t * 0.34], [r * 0.76, -t * 0.34], [r * 0.8, -t / 2]] as [number, number][])).filter((q) => (q[1] !== -t / 2 || q[0] >= r * 0.8) && (!lean || (q[1] > -t * 0.3 && q[0] !== r * 0.94))), (p) => (Math.abs(p.y) > t * 0.35 && Math.hypot(p.x, p.z) > r * 0.78 ? hi : Math.abs(p.y) < t * 0.3 ? lo : colour), lean ? 14 : 18);
  const was = s.rough; s.rough = 0; for (const side of lean ? [0] : [0, 1]) { if (side) s.down(0, 0, 0, Math.PI, 0, 0); if (o.mark === "star") for (let i = 0; i < 5; i++) s.down(0, t * 0.36, 0, 0, i * 1.2566, 0).down(0, 0, r * 0.25, 1.5708, 0, 0).plate((q) => { q.moveTo(0, -r * 0.32); q.lineTo(r * 0.13, 0); q.lineTo(0, r * 0.32); q.lineTo(-r * 0.13, 0); }, 0.003, hi).up().up(); if (o.mark === "leaf") s.down(0, t * 0.38, r * 0.45, -1.5708, 0, 0).plate((q) => { q.moveTo(0, 0); q.quadraticCurveTo(r * 0.5, r * 0.45, 0, r * 0.9); q.quadraticCurveTo(-r * 0.5, r * 0.45, 0, 0); }, 0.003, hi, 0, 6).up(); if (side) s.up(); } s.rough = was; return s;
}
/** Wicker: rings of willow, each second one darker, with a rim. */
export function basket(s: Shape, r0: number, r1: number, h: number, o: { handle?: boolean; a?: string; b?: string; fine?: boolean } = {}): Shape {
  const lean = o.fine === false, n = lean ? 3 : Math.max(4, Math.round(h / 0.026)), a = o.a ?? "#d79a5c", b = o.b ?? "#a8643f", ring = (r: number, y: number, t: number, c: string, k: number) => s.rope(Array.from({ length: 13 }, (_, i) => { const q = (i / 12) * 6.2832, w = 1 + 0.012 * Math.sin(q * 12 + k * 3.14); return [Math.cos(q) * r * w, y, Math.sin(q) * r * w] as P3; }), t, (p) => (Math.sin(Math.atan2(p.z, p.x) * 12 + k * 3.14) > 0 ? c : mixed(c, "#6b3a44", 0.3)), lean ? 5 : 6, lean ? 20 : 30);
  s.pot([[0, 0.006], [r0 * 0.96, 0.006], [r1 * 0.95, h]], mixed(b, "#4a2a4a", 0.5), 18); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; ring(r0 + (r1 - r0) * Math.pow(t, 0.8), h * t, (h / n) * 0.62, i % 2 ? a : b, i); } ring(r1 * 1.02, h, 0.017, "#e8b678", 0);
  if (o.handle) s.rope([[-r1, h, 0], [-r1 * 0.92, h + r1 * 0.9, 0], [0, h + r1 * 1.5, 0], [r1 * 0.92, h + r1 * 0.9, 0], [r1, h, 0]], 0.012, b, 6, 16); return s;
}
/** The stall: a counter of planks, four poles and a striped roof with a scalloped edge that moves in the wind. */
export function stall(s: Shape, cloth: Shape, o: { w?: number; d?: number; a?: string; b?: string } = {}): Shape {
  const w = o.w ?? 1.24, d = o.d ?? 0.46, a = o.a ?? "#fbe3c0", b = o.b ?? "#e2707c", H = 0.5;
  for (const x of [-w / 2 + 0.035, w / 2 - 0.035]) { s.down(x, 0, d / 2 - 0.04); pole(s, 0.027, 0.024, 1.1, WOOD.mid); s.up(); s.down(x, 0, -d / 2 + 0.03); pole(s, 0.027, 0.024, 1.22, WOOD.mid); s.up(); }
  for (let i = 0; i < 3; i++) { s.down(0, H, -d / 2 + (i + 0.5) * (d / 3) + 0.02); s.box(w + 0.1, 0.034, d / 3 - 0.006, (_p, f) => (f.y > 0.9 ? ["#d59a66", "#c98a5a", "#dba571"][i]! : WOOD.warm)); s.up(); }
  for (let i = 0; i < 9; i++) { const W = (w - 0.06) / 9; s.down(-w / 2 + 0.03 + W * (i + 0.5), H / 2 - 0.02, d / 2 - 0.05); plank(s, W - 0.006, H - 0.07, 0.024, [WOOD.warm, "#b2714f", WOOD.mid][i % 3]!, { seed: i + 3, grain: 2 }); s.up(); } s.down(0, 0.1, d / 2 - 0.028); plank(s, w, 0.05, 0.022, WOOD.dark, { seed: 4, grain: 0, nails: true }); s.up();
  const N = 10, y0 = 1.32, y1 = 1.045, z0 = -d / 2 - 0.04, z1 = d / 2 + 0.2, W = w + 0.22;
  for (let i = 0; i < N; i++) { const c = i % 2 ? b : a, x0 = -W / 2 + (W / N) * i; slab(cloth, 2, 6, (u, v) => [x0 + (W / N) * u, y0 + (y1 - y0) * v - 0.05 * Math.sin(Math.PI * v) * (0.7 + 0.3 * Math.sin(i * 1.7)), z0 + (z1 - z0) * v], 0.012, c, { sway: (p) => 0.05 * Math.max(0, p.z - z0) }); slab(cloth, 5, 3, (u, v) => [x0 + (W / N) * u, y1 - v * (0.055 + 0.052 * Math.sin(Math.PI * u)), z1 + 0.008], 0.012, c, { sway: (p) => 0.05 + (y1 - p.y) * 0.9 }); }
  return s;
}
/** A paper card with a small drawing, for things that are not coins. */
export function card(s: Shape, w: number, h: number, colour: string, what: number, sway: number | ((p: Vector3) => number) = 0): Shape {
  s.sway = 0; s.add(plateOf([[-w / 2, 0], [w / 2, 0], [w / 2, -h + 0.012], [w / 2 - 0.012, -h], [-w / 2, -h]], 0.008), (_p, f) => (Math.abs(f.z) > 0.5 ? colour : mixed(colour, "#8a4f6a", 0.4)), { sway, rough: 0 }); const ink = "#6b3f66", z = 0.0052, add = (pts: [number, number][], c: string) => s.add(plateOf(pts, 0.004).translate(0, 0, z), c, { sway, rough: 0 });
  if (what % 3 === 0) for (let i = 0; i < 3; i++) add([[-w * 0.3 + i * w * 0.22, -h * 0.72], [-w * 0.3 + i * w * 0.22 + w * 0.13, -h * 0.72], [-w * 0.3 + i * w * 0.22 + w * 0.13, -h * (0.56 - i * 0.14)], [-w * 0.3 + i * w * 0.22, -h * (0.56 - i * 0.14)]], [ink, "#e2707c", BRASS.mid][i]!);
  else if (what % 3 === 1) { add([[-w * 0.32, -h * 0.66], [-w * 0.06, -h * 0.4], [w * 0.08, -h * 0.52], [w * 0.32, -h * 0.24], [w * 0.32, -h * 0.34], [w * 0.08, -h * 0.63], [-w * 0.06, -h * 0.51], [-w * 0.32, -h * 0.76]], "#5b6fc0"); } else { add([[0, -h * 0.22], [w * 0.26, -h * 0.47], [0, -h * 0.72], [-w * 0.26, -h * 0.47]], "#e58a5a"); add([[0, -h * 0.34], [w * 0.13, -h * 0.47], [0, -h * 0.6], [-w * 0.13, -h * 0.47]], "#fff0d8"); }
  s.sway = 0; return s;
}

// ── the bow ──────────────────────────────────────────────────────────────

/** Half a bow, from the grip up: hung on the grip so that it can bend. The tip is at `BOW.tip`. */
export const BOW = { tip: [0.052, 0.41] as [number, number] };
export function bowLimb(s: Shape, grip = "#a8483f"): Shape {
  s.rope([[0, -0.01, 0], [0, 0.07, 0], [-0.034, 0.18, 0], [-0.03, 0.3, 0], [0.03, 0.385, 0], [0.07, 0.42, 0]], (t) => 0.0175 * (1 - t * 0.62) + 0.0045 * Math.exp(-(((t - 0.12) * 9) ** 2)), (p) => (p.y < 0.062 ? grip : p.y > 0.375 ? "#f3dcae" : p.y > 0.3 && p.y < 0.32 ? BRASS.light : "#b8683f"), 7, 22); return s;
}
export function arrow(s: Shape, l = 0.5, feather = "#ff9f6b"): Shape {
  // Its point lies at the origin and it flies along +z.
  s.down(0, 0, 0, Math.PI / 2, 0, 0); s.down(0, -l, 0).stick(0.0062, 0.0062, l - 0.03, "#e8c08c", 6).up(); s.down(0, -0.05, 0).stick(0.016, 0.0008, 0.05, IRON.light, 4).up(); for (let i = 0; i < 3; i++) s.down(0, -l + 0.075, 0, 0, i * 2.094, 0).plate((o) => { o.moveTo(0.004, 0.045); o.lineTo(0.034, 0.012); o.lineTo(0.034, -0.055); o.lineTo(0.004, -0.038); }, 0.004, i ? feather : "#fff0d8").up(); s.down(0, -l, 0).stick(0.0085, 0.0085, 0.02, "#5a3350", 6).up(); return s.up();
}
/** A round of straw with rings painted on it. Its middle is the origin and it looks along +z. */
export function straw(s: Shape, r = 0.32): Shape {
  s.down(0, 0, 0, Math.PI / 2, 0, 0); const rings: [number, string][] = [[1, "#fff0d8"], [0.76, "#7a5aa8"], [0.53, "#ff8f7b"], [0.29, "#ffc93c"]], T = 0.055; s.pot([[0, -T], [r * 0.93, -T], [r, -T * 0.4], [r, T * 0.4], [r * 0.95, T], [0, T]], (p) => (Math.sin(Math.atan2(p.z, p.x) * 26) > 0 ? "#e3b066" : "#c98d4c"), 40);
  const flat = s.rough; s.rough = 0; rings.forEach(([k, c], i) => s.down(0, T + 0.007 + i * 0.0035, 0).pot([[r * 0.9 * k, -0.012], [r * 0.9 * k, 0], [0.0001, 0.0005]], c, 44).up()); s.rough = flat; s.up();
  const q = seeded(12), was = s.rough; s.rough = 0; for (let i = 0; i < 18; i++) { const a = q() * 6.283, l = 0.03 + q() * 0.045; s.down(Math.cos(a) * r * 0.985, Math.sin(a) * r * 0.985, (q() - 0.5) * 0.08, 0, 0, a - 1.57 + (q() - 0.5) * 1.1).stick(0.0042, 0.0012, l, q() < 0.5 ? "#f0c680" : "#c98d4c", 4).up(); } s.rough = was;
  for (const a of [0.5, 2.0]) s.rope([[Math.cos(a) * r * 1.005, Math.sin(a) * r * 1.005, 0.058], [Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, 0], [Math.cos(a) * r * 1.005, Math.sin(a) * r * 1.005, -0.058]], 0.006, "#8d5546", 4, 6); return s;
}
/** Three legs for it. */
export function easel(s: Shape, h = 1.0, w = 0.3): Shape { for (const [x, z, tx] of [[-w, 0.09, -0.06], [w, 0.09, 0.06], [0, -0.4, 0]] as const) s.rope([[x, 0, z], [(x + tx) / 2, h / 2, z * 0.4], [tx * 0.6, h + 0.05, -0.03]], 0.021, WOOD.mid, 7, 7); s.rope([[-0.09, h - 0.03, 0.0], [0, h - 0.045, 0.025], [0.09, h - 0.03, 0.0]], 0.014, "#e6c79c", 6, 6); s.down(0, 0.33, 0.055); plank(s, 0.5, 0.05, 0.03, WOOD.warm, { seed: 3 }); s.up(); return s; }
/** An open barrel for arrows, tools, sticks. */
export function barrel(s: Shape, r = 0.13, h = 0.32): Shape {
  const n = 12; s.pot([[0, 0], [r * 0.86, 0], [r, h * 0.45], [r * 0.9, h], [r * 0.78, h], [r * 0.8, h * 0.7], [0, h * 0.7]], (p) => (p.y > h * 0.98 ? WOOD.end : Math.hypot(p.x, p.z) < r * 0.82 && p.y > h * 0.5 ? "#4a2a4a" : Math.floor((Math.atan2(p.z, p.x) / 6.2832 + 0.5) * n) % 2 ? WOOD.warm : "#b2714f"), n * 2); for (const y of [0.18, 0.78]) s.down(0, h * y, 0).pot([[r * (y < 0.5 ? 0.95 : 0.97), -0.014], [r * (y < 0.5 ? 0.99 : 0.965), 0.014]], IRON.mid, n * 2).up(); return s;
}

// ── the paper bird, the horn ─────────────────────────────────────────────

/** Folded out of one sheet, looking along +z: body, neck, beak and tail. The wings are parts of their own. */
export function birdBody(s: Shape, a = "#fff6e6", b = "#ffc4b0"): Shape {
  const f = (p: P3[], c: string) => { const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p.flat()), 3)); g.setIndex(p.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]); g.computeVertexNormals(); s.add(g, c, { rough: 0 }); }, T = 0.02;
  for (const q of [1, -1] as const) { const o = (p: P3[]) => (q > 0 ? p : (p.map(([x, y, z]) => [-x, y, z] as P3).reverse() as P3[])); f(o([[0, 0.062, -0.02], [0, -0.03, 0.06], [T * 1.9, 0.01, 0.0]]), a); f(o([[0, 0.062, -0.02], [T * 1.9, 0.01, 0.0], [0, -0.03, -0.09]]), b); f(o([[T * 1.9, 0.01, 0.0], [0, -0.03, 0.06], [0, -0.03, -0.09]]), b); f(o([[0, -0.012, 0.045], [0, 0.128, 0.125], [T * 0.8, 0.025, 0.04]]), a); f(o([[0, 0.05, 0.03], [T * 0.8, 0.025, 0.04], [0, 0.128, 0.125]]), a); f(o([[0, 0.128, 0.12], [0, 0.098, 0.2], [T * 0.62, 0.108, 0.122]]), "#ff9f6b"); f(o([[0, 0.1, 0.12], [T * 0.62, 0.108, 0.122], [0, 0.098, 0.2]]), "#e8783c"); f(o([[0, -0.015, -0.05], [T * 0.8, 0.02, -0.045], [0, 0.13, -0.2]]), a); f(o([[0, 0.04, -0.035], [0, 0.13, -0.2], [T * 0.8, 0.02, -0.045]]), b); }
  s.down(0.0085, 0.114, 0.128).ball(0.0058, "#2a1830", 6, 5).up(); s.down(-0.0085, 0.114, 0.128).ball(0.0058, "#2a1830", 6, 5).up(); return s;
}
export function birdWing(s: Shape, q: 1 | -1, a = "#fff6e6", b = "#ffd9c4"): Shape {
  const t = 0.0045, top: P3[] = [[0, 0, 0.055], [q * 0.27, 0.012, -0.015], [q * 0.16, 0.004, -0.05], [0, 0, -0.075]], mid: P3 = [q * 0.13, 0.022, 0.0]; const g = (pts: P3[], up: number, c: (i: number) => string) => pts.forEach((p, i) => { const n = pts[(i + 1) % pts.length]!, tri: P3[] = up > 0 === q > 0 ? [mid, n, p] : [mid, p, n]; const e = new BufferGeometry(); e.setAttribute("position", new BufferAttribute(new Float32Array(tri.flatMap(([x, y, z]) => [x, y + t * up, z])), 3)); e.setIndex([0, 1, 2]); e.computeVertexNormals(); s.add(e, c(i), { rough: 0 }); });
  g(top, 1, (i) => (i === 0 ? a : i === 3 ? a : b)); g(top, -1, () => "#f3b9a8"); return s;
}
/** A brass horn: the bell opens towards +z, the mouthpiece is at the back. */
export function horn(s: Shape, k = 1): Shape {
  s.down(0, 0, 0, Math.PI / 2, 0, 0, k); s.pot([[0.012, -0.36], [0.02, -0.35], [0.011, -0.33], [0.014, -0.2], [0.02, -0.06], [0.034, 0.06], [0.066, 0.13], [0.128, 0.176], [0.136, 0.182], [0.126, 0.18], [0.06, 0.128], [0.02, 0.03], [0, 0.02]], (p) => (p.y > 0.178 ? BRASS.light : p.y > 0.12 && Math.hypot(p.x, p.z) < 0.1 && p.y < 0.17 ? BRASS.mid : p.y < -0.32 ? "#fff0d8" : BRASS.mid), 22); for (const y of [-0.16, 0.02]) s.down(0, y, 0).pot([[0.02, -0.012], [0.03, 0], [0.03, 0.008], [0.02, 0.018]], BRASS.light, 12).up();
  s.rope([[0, -0.16, 0.014], [0.02, -0.12, 0.075], [0.02, -0.05, 0.075], [0, -0.01, 0.022]], 0.0095, BRASS.dark, 6, 10); return s.up();
}
/** A house for birds on a post. */
export function loft(s: Shape, h = 1.02): Shape {
  pole(s, 0.042, 0.032, h, WOOD.mid); for (const a of [0.4, 2.2, 4.1]) s.rope([[0, h - 0.2, 0], [Math.cos(a) * 0.07, h - 0.08, Math.sin(a) * 0.07], [Math.cos(a) * 0.13, h, Math.sin(a) * 0.13]], 0.013, WOOD.dark, 5, 5); s.down(0, h + 0.012, 0).box(0.4, 0.026, 0.3, WOOD.light).up();
  s.down(0, h + 0.13, -0.01).box(0.27, 0.21, 0.2, (_p, f) => (f.z > 0.9 ? "#f3cfa3" : "#d99a78")).up(); s.down(0, h + 0.125, 0.092, 0, 0, 0, 1, 1, 0.3).ball(0.062, "#3a1c40", 14, 10).up(); s.down(0, h + 0.125, 0.092).rope(Array.from({ length: 13 }, (_, i) => [Math.cos(i * 0.5236) * 0.064, Math.sin(i * 0.5236) * 0.064, 0.002] as P3), 0.0085, WOOD.warm, 5, 22).up();
  for (const q of [1, -1]) for (let i = 0; i < 3; i++) { s.down(q * (0.045 + i * 0.062), h + 0.318 - i * 0.046, 0, 0, 0, q * -0.66); s.box(0.092, 0.018, 0.285, (_p, f) => (f.y > 0.5 ? ["#e2707c", "#cf5f72", "#e2707c"][i]! : "#8a3f5a")); s.up(); } s.down(0, h + 0.34, 0).box(0.034, 0.026, 0.3, WOOD.mid).up(); return s;
}

// ── keys ─────────────────────────────────────────────────────────────────

/** A key that hangs down from y = 0. Four different heads. */
export function key(s: Shape, k: number, colour: string, kind = 0): Shape {
  const hi = mixed(colour, "#fff3cf", 0.35); s.down(0, 0, 0, 0, 0, 0, k); const ring = (x: number, y: number, r: number, t: number, c: string) => s.rope(Array.from({ length: 11 }, (_, i) => [x + Math.cos(i * 0.6283) * r, y + Math.sin(i * 0.6283) * r, 0] as P3), t, c, 6, 20);
  if (kind % 4 === 0) ring(0, -0.055, 0.045, 0.0115, colour); else if (kind % 4 === 1) for (const [x, y] of [[-0.03, -0.075], [0.03, -0.075], [0, -0.032]] as const) ring(x, y, 0.026, 0.0095, colour); else if (kind % 4 === 2) s.plate((o) => { o.moveTo(0, -0.004); o.quadraticCurveTo(0.075, -0.02, 0.045, -0.1); o.lineTo(-0.045, -0.1); o.quadraticCurveTo(-0.075, -0.02, 0, -0.004); const c = new Outline(); c.absellipse(0, -0.056, 0.022, 0.026, 0, TURN, false, 0); o.holes.push(c); }, 0.018, colour, 0.003, 8); else { s.down(0, -0.055, 0, 0, 0, 0.785).plate((o) => { o.moveTo(-0.036, -0.036); o.lineTo(0.036, -0.036); o.lineTo(0.036, 0.036); o.lineTo(-0.036, 0.036); const c = new Outline(); c.moveTo(-0.018, -0.018); c.lineTo(-0.018, 0.018); c.lineTo(0.018, 0.018); c.lineTo(0.018, -0.018); o.holes.push(c); }, 0.018, colour, 0.003).up(); }
  s.down(0, -0.112, 0).ball(0.017, hi, 8, 6).up(); s.down(0, -0.3, 0).stick(0.0105, 0.0115, 0.19, colour, 7).up(); for (const [y, w] of kind % 2 ? ([[-0.286, 0.05], [-0.25, 0.036]] as const) : ([[-0.288, 0.044], [-0.262, 0.03], [-0.236, 0.044]] as const)) s.down(w / 2, y, 0).box(w, 0.018, 0.014, hi).up(); s.down(0, -0.304, 0).ball(0.0125, colour, 7, 5).up(); return s.up();
}
/** The board the keys hang on, under a little roof. The hooks are at `HOOKS`. */
export const HOOKS: P3[] = [[-0.36, 0.93, 0.045], [-0.18, 0.9, 0.045], [0, 0.93, 0.045], [0.18, 0.9, 0.045], [0.36, 0.93, 0.045]];
export function keyBoard(s: Shape): Shape {
  for (const x of [-0.47, 0.47]) { s.down(x, 0, -0.01); pole(s, 0.036, 0.032, 1.12, WOOD.mid); s.up(); }
  for (let i = 0; i < 4; i++) { s.down(0, 0.5 + i * 0.146, 0); plank(s, 0.94, 0.138, 0.032, ["#a5654a", "#b97a54", "#ad6d4d", "#bf8058"][i]!, { seed: i + 11, grain: 3, nails: true }); s.up(); }
  for (const q of [1, -1]) for (let i = 0; i < 2; i++) { s.down(0, 1.2 - i * 0.055, q * (0.05 + i * 0.085), q * 0.58, 0, 0); plank(s, 1.16, 0.022, 0.115, i ? "#cf5f72" : "#e2707c", { seed: i + 5, grain: 0, long: "x" }); s.up(); } s.down(0, 1.226, 0).box(1.18, 0.028, 0.036, WOOD.dark).up();
  for (const [x, y, z] of HOOKS) { s.rope([[x, y + 0.028, z - 0.028], [x, y + 0.026, z], [x, y - 0.004, z + 0.012], [x, y + 0.006, z + 0.026]], 0.0072, IRON.dark, 5, 8); s.down(x, y + 0.028, z - 0.026, 0, 0, 0, 1, 1, 0.4).ball(0.02, IRON.mid, 8, 6).up(); } return s;
}
/** The big ring he carries. It hangs from y = 0. */
export function keyRing(s: Shape): Shape { return s.rope(Array.from({ length: 17 }, (_, i) => [Math.sin(i * 0.3927) * 0.105, -0.105 + Math.cos(i * 0.3927) * 0.105, 0] as P3), 0.0125, IRON.light, 7, 34); }

/** A stone wall or a heap of stones is built of these: rounded, no two alike. */
export function stone(s: Shape, x: number, y: number, z: number, w: number, h: number, d: number, colour: string, turn = 0): Shape { return s.down(x, y, z, 0, turn, 0, w, h, d).box(1, 1, 1, (p, f) => (f.y > 0.6 ? mixed(colour, "#fff0e0", 0.16) : p.y < -0.2 ? mixed(colour, "#3a2350", 0.22) : colour), 3).up(); }
/** A round of hay lying on its side, wound up like a snail. It looks along +z. */
export function hay(s: Shape, r = 0.2, l = 0.3): Shape {
  s.down(0, r * 0.96, 0, Math.PI / 2, 0, 0); s.pot([[0, -l / 2], [r * 0.9, -l / 2], [r, -l / 2 + 0.02], [r * 1.01, 0], [r, l / 2 - 0.02], [r * 0.9, l / 2], [0, l / 2]], (p) => { const a = Math.atan2(p.z, p.x); return Math.abs(p.y) > l * 0.46 ? "#e4b268" : Math.sin(a * 9 + p.y * 30) > 0.3 ? "#d29c55" : "#dda85f"; }, 20);
  const was = s.rough; s.rough = 0.002; s.rope(Array.from({ length: 30 }, (_, i) => { const a = i * 0.62, q = r * 0.86 * (1 - i / 31); return [Math.cos(a) * q, l / 2 + 0.002, Math.sin(a) * q] as P3; }), 0.0075, "#b9803f", 4, 46); for (const y of [-0.28, 0.28]) s.down(0, l * y, 0).pot([[r * 1.012, -0.007], [r * 1.018, 0], [r * 1.012, 0.007]], "#8d5546", 20).up(); s.up();
  const q = seeded(4); for (let i = 0; i < 8; i++) { const a = q() * 6.283; s.down(Math.cos(a) * r, r * 0.96 + Math.sin(a) * r, (q() - 0.5) * l * 0.8, 0, 0, a - 1.57 + (q() - 0.5)).stick(0.0042, 0.001, 0.03 + q() * 0.035, "#f0c680", 4).up(); } s.rough = was; return s;
}

// ── the letter ───────────────────────────────────────────────────────────

/** A desk for standing at. The middle of its board is `y` high; it leans back by `tilt` and looks along +z. */
export const DESK = { y: 0.76, tilt: 0.5, w: 0.5, h: 0.5 };
export function desk(s: Shape): Shape {
  const { y, tilt, w, h } = DESK; pole(s, 0.042, 0.034, y - 0.06, WOOD.mid); for (const q of [0.16, 0.42]) s.down(0, q, 0).pot([[0.036, -0.032], [0.058, -0.012], [0.062, 0.006], [0.036, 0.032]], WOOD.light, 10).up();
  for (let i = 0; i < 3; i++) { const a = 0.5 + i * 2.094, c = Math.cos(a), q = Math.sin(a); s.rope([[c * 0.03, 0.17, q * 0.03], [c * 0.13, 0.13, q * 0.13], [c * 0.21, 0.03, q * 0.21], [c * 0.25, 0.014, q * 0.25]], 0.021, WOOD.dark, 7, 9); }
  s.down(0, y, 0, -tilt, 0, 0); for (let i = 0; i < 4; i++) { s.down(0, (i - 1.5) * (h / 4), -0.02); plank(s, w, h / 4 - 0.006, 0.026, ["#a5654a", "#b97a54", "#ad6d4d", "#b97a54"][i]!, { seed: i + 21, grain: 2, long: "x" }); s.up(); }
  for (const q of [-1, 1]) s.down(q * (w / 2 + 0.006), 0, -0.012).box(0.026, h + 0.03, 0.046, WOOD.mid).up(); s.down(0, -h / 2 - 0.004, 0.012).box(w + 0.05, 0.03, 0.082, WOOD.warm).up(); s.down(0, h / 2 + 0.012, -0.012).box(w + 0.05, 0.026, 0.046, WOOD.mid).up(); return s.up();
}
/** The sheet he writes on. `uDone` counts the lines that are written, 0 to 8; what stands in them nobody can read. */
export function letterSheet(w = 0.36, h = 0.44): Mesh {
  const g = new BufferGeometry(), N = 6, pos: number[] = [], uv: number[] = [], ix: number[] = []; for (let j = 0; j <= N; j++) for (const i of [0, 1]) { const v = j / N; pos.push((i - 0.5) * w, (0.5 - v) * h, 0.004 + 0.02 * (1 - Math.min(1, v * 3)) ** 2 + (i ? 0.014 : 0) * v ** 3); uv.push(i, 1 - v); if (j < N && i) { const a = j * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix);
  return new Mesh(g, new ShaderMaterial({ uniforms: { uDone: { value: 0 }, uFade: { value: 1 } }, side: DoubleSide, vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uDone, uFade; varying vec2 vU; float h1(float n){ return fract(sin(n * 91.7) * 437.5); }
      void main(){ float y = (1.0 - vU.y) * 10.0 - 1.0, row = floor(y), f = fract(y) - 0.5, x = (vU.x - 0.09) / 0.82, len = row < 0.0 || row > 7.0 ? 0.0 : row > 6.5 ? 0.42 : row < 0.5 ? 0.5 : 0.78 + 0.22 * h1(row), k = x / max(len, 0.01), here = clamp(uDone - row, 0.0, 1.0);
        float big = row < 0.5 || row > 6.5 ? 1.35 : 1.0, wave = (sin(x * 62.0 + row * 4.0) * 0.6 + sin(x * 37.0 + row * 9.0) * 0.55) * 0.17 * big, up = smoothstep(0.55, 0.95, sin(x * 21.0 + row * 5.3)) * 0.3; float gap = smoothstep(-0.86, -0.74, sin(x * 15.0 + row * 2.7)); float d = abs(f + wave * 0.9 + up * sin(x * 62.0 + row * 4.0) * 0.6) / (1.0 + 2.2 * abs(cos(x * 62.0 + row * 4.0)));
        float ink = smoothstep(0.085 * big, 0.05 * big, d) * step(0.0, x) * step(k, here) * step(0.001, len) * gap * uFade; vec3 c = mix(vec3(1.0, 0.955, 0.87), vec3(0.98, 0.86, 0.74), smoothstep(0.42, 0.5, max(abs(vU.x - 0.5), abs(vU.y - 0.5)))); c = mix(c, vec3(0.93, 0.80, 0.72), smoothstep(0.004, 0.0, abs(vU.y - 0.5)) * 0.6); gl_FragColor = vec4(mix(c, vec3(0.20, 0.13, 0.34), ink), 1.0); }` }));
}
/** A feather to write with. Its point is at the origin, the feather goes up and a little back. */
export function quill(s: Shape): Shape {
  s.rope([[0, 0, 0], [0.004, 0.07, -0.006], [0.02, 0.2, -0.03], [0.055, 0.36, -0.075]], (t) => 0.0056 * (1 - t * 0.65), (p) => (p.y < 0.03 ? "#3a1c36" : "#fff3dc"), 5, 9); const mid = (v: number): P3 => { const q = 0.09 + v * 0.28; return [0.004 + 0.6 * (q - 0.06) ** 2 * 1.05 + (q - 0.07) * 0.05, q, -0.006 - 0.65 * (q - 0.07) ** 2 - 0.05 * (q - 0.07)]; };
  s.rope(Array.from({ length: 15 }, (_, i) => { const v = i < 8 ? i / 7 : (14 - i) / 7, q = i < 8 ? 1 : -1, [x, y, z] = mid(v), w = 0.052 * Math.sin(Math.min(1, v * 1.12 + 0.05) * 2.9) ** 0.7 * (q > 0 ? 1 : 0.72); return [x + q * w, y + 0.026, z - 0.001] as P3; }), 0.0032, "#5a2f6a", 4, 26);
  for (const q of [-1, 1]) slab(s, 2, 9, (u, v) => { const [x, y, z] = mid(v), w = 0.052 * Math.sin(Math.min(1, v * 1.12 + 0.05) * 2.9) ** 0.7 * (q > 0 ? 1 : 0.72) * (1 - 0.14 * (Math.round(v * 9) % 3 === 1 ? 1 : 0)); return [x + (q > 0 ? u : u - 1) * w, y + Math.abs(q > 0 ? u : 1 - u) * 0.026, z]; }, 0.004, (p) => (p.y > 0.31 ? "#ff9f8b" : p.y > 0.25 ? "#ffd0b0" : "#fff6e6")); return s;
}
export function inkpot(s: Shape, k = 1): Shape { s.down(0, 0, 0, 0, 0, 0, k); s.pot([[0, 0], [0.043, 0], [0.05, 0.012], [0.05, 0.036], [0.028, 0.052], [0.024, 0.062], [0.032, 0.068], [0.032, 0.075], [0.022, 0.075], [0.02, 0.06], [0, 0.058]], (p) => (p.y > 0.05 && Math.hypot(p.x, p.z) < 0.0215 ? "#1d1238" : p.y > 0.06 ? "#a78bd0" : "#5b46a0"), 14); return s.down(0.03, 0.02, 0.034, 0, 0.7, 0).box(0.008, 0.02, 0.006, "#c9b6ef").up().up(); }
/** A candle on a small brass foot. The wick is at `CANDLE` above it. */
export const CANDLE = 0.112;
export function candle(s: Shape): Shape { s.stick(0.046, 0.049, 0.011, BRASS.mid, 12).stick(0.022, 0.0205, 0.106, "#fff0d8", 9); s.rope([[-0.014, 0.108, 0.012], [-0.021, 0.08, 0.013], [-0.022, 0.05, 0.012]], (t) => 0.006 + 0.003 * t, "#fff8e8", 5, 5); return s.rope([[0.044, 0.012, 0], [0.075, 0.022, 0], [0.072, 0.05, 0], [0.044, 0.044, 0]], 0.005, BRASS.dark, 5, 9); }
/** A tall iron foot for a candle. Its dish is at `h`. */
export function candleFoot(s: Shape, h = 0.8): Shape { s.stick(0.0125, 0.0105, h, IRON.dark, 7); for (const y of [0.3, 0.55]) s.down(0, h * y, 0, 0, 0, 0, 1, 0.75, 1).ball(0.023, IRON.mid, 8, 6).up(); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4, c = Math.cos(a), q = Math.sin(a); s.rope([[c * 0.008, 0.16, q * 0.008], [c * 0.07, 0.12, q * 0.07], [c * 0.12, 0.012, q * 0.12], [c * 0.145, 0.022, q * 0.145]], 0.0085, IRON.dark, 5, 8); } return s.down(0, h, 0).pot([[0.012, -0.03], [0.05, -0.008], [0.062, 0.006], [0.056, 0.008], [0, 0.002]], IRON.mid, 14).up(); }
/** A narrow paper with a wish on it, on a thread. It hangs from its origin; nobody can read it. */
export function wish(s: Shape, l: number, colour: string, seed = 0): Shape {
  const w = l * 0.36, wind = (p: Vector3) => Math.max(0, -p.y) * 0.9; s.rope([[0, 0.012, 0], [0.002, -0.05, 0]], 0.0026, "#fff0d8", 3, 1); slab(s, 2, 5, (u, v) => [(u - 0.5) * w, -0.05 - v * l, 0.006 * Math.sin(v * 3 + seed)], 0.004, (p) => (p.y > -0.05 - l * 0.12 ? mixed(colour, "#d4607a", 0.62) : colour), { sway: wind });
  const r = seeded(seed + 3), was = s.rough; s.rough = 0; for (let i = 0; i < 5; i++) { const q = l * (0.5 + 0.5 * r()) * 0.17, y = -0.05 - l * (0.24 + i * 0.145); s.down(0.004 * Math.sin(i * 3), y, 0.0075 + 0.006 * Math.sin(((-0.05 - y) / l) * 3 + seed), 0, 0, 0.12 * Math.sin(i * 5 + seed)).add(new BoxGeometry(q * 1.7, l * 0.03, 0.002), "#6b4a86", { sway: wind(new Vector3(0, y, 0)) }).up(); } s.rough = was; return s;
}
/** A small crooked tree in bloom. Its longest arm reaches to the left, `BOUGH` is where things hang from it. */
export const BOUGH: P3[] = [[-0.98, 1.2, 0.2], [-0.76, 1.29, 0.19], [-0.52, 1.33, 0.16], [-0.3, 1.29, 0.12]];
export function blossom(s: Shape): Shape {
  const bark = (p: Vector3) => (Math.sin(p.y * 46 + p.x * 9) > 0.55 ? "#6d4458" : "#86586a"); s.rope([[0.02, -0.06, 0], [-0.07, 0.34, 0.02], [0.05, 0.74, 0], [-0.06, 1.08, 0.05], [-0.36, 1.32, 0.13], [-0.74, 1.315, 0.19], [-1.06, 1.19, 0.21]], (k) => 0.066 * (1 - k) ** 0.75 + 0.011, bark, 8, 26);
  s.rope([[0.03, 0.72, 0], [0.2, 0.98, -0.03], [0.3, 1.26, -0.05], [0.26, 1.45, -0.06]], (k) => 0.036 * (1 - k * 0.72), bark, 7, 9); s.rope([[-0.2, 1.24, 0.09], [-0.26, 1.44, 0.04], [-0.44, 1.56, 0.02]], (k) => 0.024 * (1 - k * 0.7), bark, 6, 6); s.rope([[-0.055, 0.42, 0.02], [-0.2, 0.55, 0.09], [-0.25, 0.68, 0.1]], (k) => 0.021 * (1 - k * 0.7), bark, 6, 6); for (const a of [0.3, 2.2, 4.1]) s.rope([[Math.cos(a) * 0.04, 0.05, Math.sin(a) * 0.04], [Math.cos(a) * 0.12, 0.012, Math.sin(a) * 0.12], [Math.cos(a) * 0.22, -0.03, Math.sin(a) * 0.22]], (k) => 0.033 * (1 - k * 0.7), bark, 6, 5);
  const was = s.rough, r = seeded(31), pink = (hx: number, hy: number, R: number, k: number) => (p: Vector3) => { const q = (p.y / R) * 0.8 - (p.x / R) * 0.35 + 0.3 * Math.sin(p.x * 60 + hx * 9) * Math.sin(p.y * 47 + hy * 5) + k; return q > 0.42 ? "#ffd9d6" : q > -0.12 ? "#ffb3c0" : q > -0.62 ? "#ee8fae" : "#cf6f9c"; }; s.rough = 0;
  // A bough in bloom is a small cloud: one round middle and rounder edges, each lit from above.
  const cloud = (x: number, y: number, z: number, R: number) => { s.down(x, y, z, 0, 0, 0, 1.18, 0.78, 0.85).ball(R, pink(x, y, R, 0), 14, 10).up(); const n = 6; for (let i = 0; i < n; i++) { const a = (i / n) * TURN + r() * 0.5, q = R * (0.5 + 0.14 * r()); s.down(x + Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.5, z + (r() - 0.3) * R * 0.5, 0, 0, 0, 1.08, 0.88, 0.9).ball(q, pink(x + i, y, q, 0.36 * Math.sin(a)), 10, 7).up(); } };
  cloud(0.27, 1.45, -0.08, 0.2); cloud(-0.36, 1.55, 0.02, 0.17); cloud(-1.02, 1.29, 0.19, 0.11); cloud(-0.27, 0.76, 0.1, 0.065); s.down(0.0, 1.36, -0.03, 0, 0, 0, 1.15, 0.8, 0.9).ball(0.13, pink(2, 1, 0.13, -0.3), 11, 8).up().down(-0.66, 1.42, 0.12, 0, 0, 0, 1.3, 0.7, 0.9).ball(0.1, pink(4, 1, 0.1, 0.1), 11, 8).up(); s.rough = was; return s;
}
/** A flower that opens at dusk: a stem taller than a knee, two broad leaves, a cup that shines. It stands at the origin and nods to `lean`. */
export function moonflower(s: Shape, h: number, lean: number, r: number, seed = 0): Shape {
  const top: P3 = [lean, h, 0.05]; s.rope([[0, -0.02, 0], [lean * 0.05, h * 0.42, 0.01], [lean * 0.45, h * 0.86, 0.02], top], (k) => 0.017 * (1 - k * 0.45), "#5f7f6d", 6, 12, );
  for (const [v, q, l] of [[0.2, 1, 0.3], [0.38, -1, 0.26]] as const) slab(s, 3, 6, (u, w) => { const e = Math.sin(Math.min(1, w * 1.04) * Math.PI) ** 0.75 * l * 0.24; return [lean * 0.12 * v + q * w * l * 0.92, h * v + l * (0.75 * w - 0.95 * w * w) + Math.abs(u - 0.5) * 0.03, 0.03 + (u - 0.5) * 2 * e + 0.02 * Math.sin(seed)]; }, 0.005, (p) => (Math.abs(p.z - 0.03) < 0.008 ? "#9cc2a0" : "#5f9484"), { sway: 0.05 });
  // The cup: five petals grown together. It is turned on a wheel first and pulled into petals then.
  const g = new LatheGeometry([[0.006, 0], [0.022, 0.05], [0.034, 0.1], [0.062, 0.14], [0.098, 0.158], [0.104, 0.152], [0.066, 0.13], [0.03, 0.09], [0.012, 0.03]].map(([a, b]) => new Vector2(a! * (r / 0.1), b! * (r / 0.1))), 30), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, z), a = Math.atan2(z, x), k = Math.min(1, Math.max(0, d / r - 0.35) / 0.65), w = Math.cos(a * 5 + seed); p.setXYZ(i, x * (1 + 0.2 * k * w), y + r * 0.16 * k * w - r * 0.1 * k * k, z * (1 + 0.2 * k * w)); }
  s.down(top[0], top[1], top[2], 0.62, 0, lean > 0 ? -0.5 : 0.5).add(g, (q, f) => { const d = Math.hypot(q.x, q.z) / r; return f.y > 0.1 ? (d < 0.36 ? "#ffd57c" : d < 0.62 ? "#fff3cf" : "#f4e2ff") : "#b99be6"; }, { rough: 0, sway: 0.05 }).pot([[0, 0], [0.018, 0.0], [0.03, 0.03], [0.012, 0.045]], "#5f9484", 8).up(); return s;
}

// ── the net and the moths ────────────────────────────────────────────────

/** A net on a long stick. The hand holds it at the origin, the ring is at `NET.at` above; the bag hangs behind, towards -z. */
export const NET = { at: 0.56, r: 0.145 };
export function netPole(s: Shape): Shape { s.down(0, -0.26, 0); pole(s, 0.0165, 0.0135, NET.at - NET.r + 0.26, WOOD.light, 7); s.up(); s.down(0, NET.at - NET.r - 0.03, 0).pot([[0.016, -0.034], [0.022, -0.02], [0.022, 0.02], [0.016, 0.034]], BRASS.mid, 8).up(); return s.rope(Array.from({ length: 17 }, (_, i) => [Math.sin(i * 0.3927) * NET.r, NET.at - Math.cos(i * 0.3927) * NET.r, 0] as P3), 0.0095, BRASS.mid, 6, 32); }
/** The bag itself: threads with the evening between them, so one sees who sits in it. */
export function netBag(air: Air): Mesh {
  const N = 28, M = 9, pos: number[] = [], uv: number[] = [], ix: number[] = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const v = j / M, a = (i / N) * TURN, r = NET.r * Math.cos(v ** 1.5 * 1.42), d = 0.34 * Math.sin(v * 1.5); pos.push(Math.sin(a) * r, NET.at - Math.cos(a) * r - 0.16 * v * v, -d); uv.push((i / N) * 18, v * 9); if (i < N && j < M) { const k = j * (N + 1) + i; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix);
  const m = new Mesh(g, new ShaderMaterial({ uniforms: { uTime: air.u.uTime, uFull: { value: 0 }, uBlow: { value: new Vector3() } }, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: `uniform float uTime; uniform vec3 uBlow; varying vec2 vU; void main(){ vU = uv; float k = uv.y / 9.0; vec3 p = position + uBlow * k * k; p.x += 0.02 * k * sin(uTime * 1.7 + position.y * 9.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uFull; varying vec2 vU; void main(){ vec2 q = vec2(vU.x + vU.y * 0.5, vU.x - vU.y * 0.5), f = abs(fract(q) - 0.5); float t = max(smoothstep(0.40, 0.45, f.x), smoothstep(0.40, 0.45, f.y)), a = max(t * 0.92, 0.2 + 0.22 * uFull * smoothstep(2.0, 6.5, vU.y)); vec3 c = mix(vec3(0.93, 0.78, 0.92), vec3(1.0, 0.90, 0.62), uFull * smoothstep(1.0, 6.5, vU.y)); gl_FragColor = vec4(c * a, a); }` })); m.renderOrder = 3; return m;
}
/** Paper moths that carry a light. Each goes round a middle of its own; all of them in one draw. `stir` frightens them for a moment. */
export class Moths {
  readonly mesh: Mesh; private readonly u: { uStir: { value: number }; uMuch: { value: number } };
  constructor(air: Air, all: { at: P3; r: number; size?: number; colour?: string }[]) {
    const g = new InstancedBufferGeometry(), n = all.length, a = new Float32Array(n * 4), k = new Float32Array(n * 4), c = new Float32Array(n * 3), r = seeded(n * 7 + 1), col = new Color(); all.forEach((m, i) => { a.set([...m.at, m.r], i * 4); k.set([r() * 40, m.size ?? 0.05, 0.75 + r() * 0.5, r()], i * 4); col.set(m.colour ?? "#ffe08a").toArray(c, i * 3); });
    // Two wings with a fold between them, and behind them a square for the light.
    const W = (q: number): number[] => [0, 0, 0.42, q, 0, 0.5, q * 0.86, 0, -0.22, 0, 0, 0.42, q * 0.86, 0, -0.22, 0, 0, -0.3, 0, 0, -0.3, q * 0.5, 0, -0.24, q * 0.42, 0, -0.74], p = [...W(1), ...W(-1), -1, -1, 9, 1, -1, 9, 1, 1, 9, -1, -1, 9, 1, 1, 9, -1, 1, 9]; g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("iA", new InstancedBufferAttribute(a, 4)); g.setAttribute("iK", new InstancedBufferAttribute(k, 4)); g.setAttribute("iC", new InstancedBufferAttribute(c, 3)); g.instanceCount = n;
    this.u = { uStir: { value: 0 }, uMuch: { value: 1 } }; this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...this.u, uTime: air.u.uTime }, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `uniform float uTime, uStir, uMuch; attribute vec4 iA, iK; attribute vec3 iC; varying vec3 vC, vP; varying float vL;
        void main(){ float t = uTime * iK.z + iK.x, far = iA.w * (1.0 + uStir * (0.8 + iK.w)); vec3 c = iA.xyz + far * vec3(sin(t * 0.9), 0.42 * sin(t * 1.7 + 1.0) + uStir * 0.5 * iK.w, cos(t * 0.8)), d = vec3(0.9 * cos(t * 0.9), 0.4 * cos(t * 1.7 + 1.0), -0.8 * sin(t * 0.8)); vP = position; vC = iC; vec4 m = modelMatrix * vec4(c, 1.0);
          if (position.z > 5.0) { vec4 v = viewMatrix * m; v.xy += position.xy * iK.y * 2.3; gl_Position = projectionMatrix * v; vL = uMuch * (0.75 + 0.25 * sin(t * 5.0)); return; }
          float a = 0.35 + 0.95 * sin(uTime * (13.0 + 5.0 * iK.w) * (1.0 + uStir * 0.5) + iK.x), y = atan(d.x, d.z) * 0.6 + sin(t * 0.6) * 0.5; vec3 p = vec3(position.x * cos(a), abs(position.x) * sin(a), position.z) * iK.y; float s = 0.9; p = vec3(p.x, p.y * cos(s) + p.z * sin(s), p.z * cos(s) - p.y * sin(s)); p = vec3(p.x * cos(y) + p.z * sin(y), p.y, p.z * cos(y) - p.x * sin(y)); vL = 0.72 + 0.28 * sin(a); gl_Position = projectionMatrix * viewMatrix * vec4(m.xyz + p, 1.0); }`,
      fragmentShader: `varying vec3 vC, vP; varying float vL; void main(){ if (vP.z > 5.0) { float d = length(vP.xy); float a = pow(max(1.0 - d, 0.0), 2.2) * 0.55 * vL; gl_FragColor = vec4(vC * a, 0.0); return; } vec3 c = mix(vec3(1.0, 0.97, 0.86), vC, smoothstep(0.25, 0.95, abs(vP.x))) * vL; if (abs(vP.x) > 0.52 && abs(vP.x) < 0.68 && abs(vP.z - 0.16) < 0.13) c = vec3(0.86, 0.42, 0.36); gl_FragColor = vec4(c, 1.0); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  set(stir: number, much = 1) { this.u.uStir.value = stir; this.u.uMuch.value = much; }
}
/** A stump to put things on. */
export function stub(s: Shape, r = 0.17, h = 0.24): Shape {
  s.pot([[0, 0], [r * 1.34, 0], [r * 1.08, h * 0.2], [r, h * 0.55], [r * 1.02, h * 0.96], [r * 0.95, h], [r * 0.7, h], [r * 0.42, h], [r * 0.2, h], [0, h]], (p) => { const q = Math.hypot(p.x, p.z); return p.y > h * 0.97 ? (q > r * 0.9 ? WOOD.warm : q > r * 0.62 ? "#f0c596" : q > r * 0.36 ? "#d9a273" : q > r * 0.16 ? "#f0c596" : "#c98f66") : Math.sin(Math.atan2(p.z, p.x) * 9) > 0.2 ? "#74485c" : "#8a5a63"; }, 18);
  for (const a of [0.4, 2.3, 4.4]) s.rope([[Math.cos(a) * r, 0.05, Math.sin(a) * r], [Math.cos(a) * r * 1.6, 0.02, Math.sin(a) * r * 1.6], [Math.cos(a + 0.2) * r * 2.1, -0.02, Math.sin(a + 0.2) * r * 2.1]], (k) => 0.03 * (1 - k * 0.7), "#74485c", 6, 5); return s;
}

// ── lamps ────────────────────────────────────────────────────────────────

/** A big brass lamp for oil. It hangs from y = 0, where the hand is; its flame burns at `LAMP.flame`. The glass is drawn apart. */
export const LAMP = { flame: -0.3, low: -0.5 };
export function oilLamp(s: Shape, glass: Shape | null, o: { a?: string; b?: string; hot?: string } = {}): Shape {
  const a = o.a ?? BRASS.mid, b = o.b ?? BRASS.dark, hi = mixed(a, "#fff3cf", 0.5);
  s.pot([[0, -0.5], [0.108, -0.5], [0.118, -0.486], [0.118, -0.462], [0.1, -0.446], [0.098, -0.42], [0.052, -0.392], [0.048, -0.374], [0, -0.372]], (p) => (p.y > -0.468 && p.y < -0.44 ? hi : p.y < -0.485 ? b : a), 18); s.down(0, -0.372, 0).pot([[0.05, 0], [0.062, 0.008], [0.062, 0.018], [0.05, 0.026]], hi, 16).up();
  s.pot([[0.058, -0.212], [0.076, -0.208], [0.072, -0.188], [0.04, -0.166], [0.036, -0.142], [0.05, -0.136], [0.046, -0.12], [0, -0.108]], (p) => (p.y > -0.146 ? hi : a), 16); for (const q of [-1, 1]) { s.rope([[q * 0.1, -0.452, 0], [q * 0.132, -0.4, 0], [q * 0.13, -0.26, 0], [q * 0.098, -0.18, 0], [q * 0.05, -0.166, 0]], 0.0095, b, 6, 14); s.down(q * 0.131, -0.33, 0).ball(0.0145, hi, 8, 6).up(); }
  for (const y of [-0.345, -0.262]) s.rope(Array.from({ length: 13 }, (_, i) => [Math.cos(i * 0.5236) * 0.083, y, Math.sin(i * 0.5236) * 0.083] as P3), 0.0042, b, 4, 24); s.rope([[-0.128, -0.24, 0], [-0.118, -0.09, 0], [-0.05, -0.008, 0], [0, 0, 0], [0.05, -0.008, 0], [0.118, -0.09, 0], [0.128, -0.24, 0]], 0.0072, b, 5, 22); s.down(0, 0, 0, 0, 0, Math.PI / 2).down(0, -0.045, 0).stick(0.0125, 0.0125, 0.09, WOOD.warm, 8).up().up(); s.down(0.06, -0.385, 0.02, 0, 0, -1.2).stick(0.0045, 0.0045, 0.05, b, 5).up(); s.down(0.108, -0.366, 0.02, 0, 0, Math.PI / 2 - 1.2).pot([[0, -0.004], [0.016, -0.004], [0.016, 0.004], [0, 0.004]], hi, 9).up();
  if (glass) { const hot = o.hot ?? "#ff9433"; glass.pot([[0.046, -0.368], [0.07, -0.34], [0.077, -0.302], [0.068, -0.256], [0.05, -0.214]], hot, 16); } return s;
}
/** A beam between two posts, with hooks: here hang the lamps that are not burning. */
export const RACK: P3[] = [[-0.36, 0.93, 0.06], [-0.12, 0.93, 0.06], [0.12, 0.93, 0.06], [0.36, 0.93, 0.06]];
export function rack(s: Shape): Shape {
  for (const x of [-0.52, 0.52]) { s.down(x, 0, 0); pole(s, 0.04, 0.034, 1.12, WOOD.mid); s.up(); s.rope([[x, 0.72, 0], [x - Math.sign(x) * 0.1, 0.9, 0.0], [x - Math.sign(x) * 0.2, 0.985, 0.0]], 0.018, WOOD.dark, 6, 7); for (let i = 0; i < 4; i++) stone(s, x + Math.cos(i * 1.7) * 0.075, 0.016, Math.sin(i * 1.7) * 0.075, 0.08, 0.06, 0.07, i % 2 ? "#8c78a8" : "#a892b4", i); }
  s.down(-0.66, 1.0, 0, 0, 0, -Math.PI / 2); pole(s, 0.036, 0.04, 1.32, WOOD.warm); s.up(); for (const x of [-0.52, 0.52]) s.rope(Array.from({ length: 21 }, (_, i) => { const a = i * 0.9; return [x + Math.cos(a) * 0.05, 0.965 + i * 0.0036, Math.sin(a) * 0.05] as P3; }), 0.0088, "#e6c79c", 4, 38);
  for (const [x, y, z] of RACK) s.rope([[x, y + 0.075, 0.03], [x, y + 0.05, z], [x, y - 0.004, z + 0.004], [x, y + 0.004, z + 0.026]], 0.0068, IRON.dark, 5, 9); return s;
}
export function oilCan(s: Shape, c = "#5f7fb8"): Shape { s.pot([[0, 0], [0.082, 0], [0.09, 0.012], [0.085, 0.1], [0.03, 0.148], [0.022, 0.17], [0, 0.17]], (p) => (p.y > 0.022 && p.y < 0.036 ? mixed(c, "#fff0e0", 0.5) : c), 14); s.rope([[0.066, 0.07, 0], [0.11, 0.12, 0], [0.14, 0.2, 0], [0.17, 0.215, 0]], (t) => 0.014 - 0.007 * t, mixed(c, "#2a1a4a", 0.2), 6, 10); return s.rope([[-0.07, 0.115, 0], [-0.12, 0.13, 0], [-0.125, 0.065, 0], [-0.086, 0.035, 0]], 0.0075, mixed(c, "#2a1a4a", 0.35), 5, 12); }

// ── the bell ─────────────────────────────────────────────────────────────

/** Two posts, a beam and a small roof of shingles. The bell hangs at `BELL` under it. */
export const BELL: P3 = [0, 1.13, 0];
export function bellFrame(s: Shape): Shape {
  for (const q of [-1, 1]) { s.down(q * 0.4, 0, 0, 0, 0, q * 0.035); gatePost(s, 1.2, 0.72); s.up(); s.rope([[q * 0.38, 0.88, 0], [q * 0.3, 1.02, 0], [q * 0.18, 1.12, 0]], 0.02, WOOD.dark, 6, 7); } s.down(0, 1.19, 0); plank(s, 1.02, 0.085, 0.1, WOOD.warm, { seed: 8, grain: 3, long: "x", nails: true }); s.up();
  for (const q of [1, -1]) for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { const c = ["#7a5ab0", "#8d6bc4", "#6d4fa2"][(i * 2 + j) % 3]!; s.down((i - 3) * 0.166 + (j % 2 ? 0.05 : 0), 1.45 - j * 0.076, q * (0.05 + j * 0.095), q * 0.68, 0, 0.02 * Math.sin(i * 5 + j)).box(0.158, 0.016, 0.135, c, 1).up(); } s.down(0, 1.475, 0).box(1.24, 0.036, 0.05, WOOD.dark).up(); for (const x of [-0.4, 0.4]) s.down(x, 1.32, 0).box(0.05, 0.24, 0.06, WOOD.mid).up(); return s;
}
/** The bell. It hangs from y = 0 and its mouth is at `-0.36`; the clapper is a thing of its own. */
export function bell(s: Shape): Shape {
  const m = "#d98f3a", hi = "#f3bd62", lo = "#a85d33"; s.pot([[0.0, -0.05], [0.05, -0.054], [0.092, -0.08], [0.112, -0.14], [0.122, -0.22], [0.142, -0.29], [0.176, -0.332], [0.182, -0.352], [0.168, -0.356], [0.13, -0.3], [0.1, -0.2], [0, -0.13]], (p) => { const q = Math.hypot(p.x, p.z), inside = p.y > -0.35 && ((p.y < -0.28 && q < 0.135) || (p.y > -0.21 && p.y < -0.12 && q < 0.09)); return inside ? "#6d3a30" : p.y < -0.335 ? hi : (p.y > -0.262 && p.y < -0.244) || (p.y > -0.112 && p.y < -0.096) ? lo : m; }, 26);
  for (const y of [-0.128, -0.274]) s.down(0, y, 0).pot([[y < -0.2 ? 0.137 : 0.111, -0.007], [y < -0.2 ? 0.143 : 0.116, 0], [y < -0.2 ? 0.134 : 0.11, 0.007]], hi, 26).up(); s.rope([[-0.028, -0.06, 0], [-0.034, -0.012, 0], [0, 0.012, 0], [0.034, -0.012, 0], [0.028, -0.06, 0]], 0.0135, lo, 7, 12); s.down(0, 0, 0).box(0.09, 0.03, 0.05, IRON.dark).up(); return s;
}
export function clapper(s: Shape): Shape { s.stick(0.0065, 0.0065, -0.001, IRON.dark, 4); s.down(0, -0.37, 0).stick(0.0068, 0.0055, 0.26, IRON.dark, 6).up(); return s.down(0, -0.372, 0, 0, 0, 0, 1, 1.2, 1).ball(0.031, IRON.mid, 10, 8).up(); }
/** Sound, as it is drawn on paper: arcs to both sides that run outwards and thin away. `uSince` is how long ago it was struck. */
export function soundRings(size = 1): Mesh {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new Mesh(g, new ShaderMaterial({ uniforms: { uSince: { value: 9 }, uSize: { value: size }, uLoud: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: `uniform float uSize; varying vec2 vP; void main(){ vP = position.xy; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * uSize; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float uSince, uLoud; varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, abs(vP.x)), o = 0.0; for (int i = 0; i < 4; i++) { float t = uSince - float(i) * 0.17; if (t < 0.0) continue; float R = 0.24 + 0.76 * (1.0 - exp(-t * 2.1)), w = 0.022 * (1.0 - smoothstep(0.25, 1.25, t)) * uLoud * (1.0 + 0.4 * sin(a * 7.0 + float(i) * 2.0)); float wide = 0.78 - 0.1 * float(i); o = max(o, smoothstep(w, w * 0.55, abs(r - R)) * step(abs(a + 0.12 * sin(float(i) * 3.0)), wide) * step(0.0015, w)); } if (o < 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.93, 0.74) * o, o); }` })); m.renderOrder = 6; m.frustumCulled = false; return m;
}

// ── the iron box ─────────────────────────────────────────────────────────

/** Heavy, riveted, on three logs. It looks along +z; the little door in front is a part of its own, and behind it wheels go round. */
export const BOX = { w: 0.74, h: 0.66, d: 0.46, foot: 0.075, door: { x: -0.06, y: 0.33, w: 0.42, h: 0.4 } };
export function ironBox(s: Shape): Shape {
  const { w, h, d, foot, door } = BOX, a = "#6f6796", b = "#5d5686", c = "#8f88b8"; s.down(0, foot, 0); const x0 = door.x - door.w / 2, x1 = door.x + door.w / 2, y0 = door.y - door.h / 2, y1 = door.y + door.h / 2, face = (X0: number, X1: number, Y0: number, Y1: number) => { s.down((X0 + X1) / 2, (Y0 + Y1) / 2, d / 2 - 0.02).box(X1 - X0, Y1 - Y0, 0.04, (_p, f) => (f.z > 0.8 ? a : "#3f3863")).up(); };
  face(-w / 2, x0, 0, h); face(x1, w / 2, 0, h); face(x0, x1, 0, y0); face(x0, x1, y1, h); s.down(0, h / 2, -d / 2 + 0.02).box(w, h, 0.04, b).up(); for (const q of [-1, 1]) s.down(q * (w / 2 - 0.02), h / 2, 0).box(0.04, h, d - 0.06, (_p, f) => (Math.abs(f.x) > 0.8 ? (q < 0 ? c : b) : a)).up(); s.down(0, h - 0.018, 0).box(w - 0.02, 0.036, d - 0.02, (_p, f) => (f.y > 0.8 ? "#a49dcb" : a)).up(); s.down(0, 0.02, 0).box(w - 0.02, 0.04, d - 0.02, "#3f3863").up(); s.down(door.x, door.y, d / 2 - 0.16).box(door.w + 0.04, door.h + 0.04, 0.02, "#352a52").up();
  for (const q of [-1, 1]) { for (const z of [-1, 1]) s.down(q * (w / 2 - 0.004), h / 2, z * (d / 2 - 0.004)).box(0.062, h + 0.036, 0.062, IRON.dark).up(); for (const y of [0.012, h - 0.012]) { s.down(0, y, q * (d / 2 + 0.002)).box(w, 0.052, 0.044, IRON.dark).up(); s.down(q * (w / 2 + 0.002), y, 0).box(0.044, 0.052, d, IRON.dark).up(); } }
  for (const x of [-1, 1]) for (const y of [0.08, 0.24, 0.42, h - 0.08]) rivet(s, x * (w / 2 - 0.004), y, d / 2 + 0.029, 0.0125, "#b9b2dc"); for (let i = 0; i < 4; i++) for (const y of [0.012, h - 0.012]) rivet(s, (i - 1.5) * 0.17, y, d / 2 + 0.026, 0.0115, "#b9b2dc");
  // Above the lid a round glass with a needle, on a pipe that goes down its side; two levers.
  const gx = 0.02, gy = h + 0.2; s.rope([[gx, h - 0.01, 0.02], [gx, h + 0.1, 0.02], [gx, gy - 0.05, 0.02]], 0.017, BRASS.dark, 8, 3); s.down(gx, h + 0.012, 0.02).pot([[0.034, -0.01], [0.034, 0.012], [0.02, 0.022]], BRASS.mid, 12).up(); s.down(gx, gy, 0.0).plate((o) => { o.absellipse(0, 0, 0.082, 0.082, 0, TURN, false, 0); }, 0.05, BRASS.mid, 0.004, 11).up(); s.down(gx, gy, 0.0275).plate((o) => { o.absellipse(0, 0, 0.066, 0.066, 0, TURN, false, 0); }, 0.006, "#fff0d8", 0, 11).up(); for (let i = 0; i < 7; i++) { const q = 3.6 - i * 0.68; s.down(gx + Math.cos(q) * 0.052, gy + Math.sin(q) * 0.052, 0.032, 0, 0, q).box(i % 3 ? 0.011 : 0.02, 0.0055, 0.002, "#5a3f78").up(); }
  s.rope([[w / 2 + 0.01, 0.1, 0.05], [w / 2 + 0.07, 0.12, 0.05], [w / 2 + 0.085, 0.24, 0.05], [w / 2 + 0.085, h - 0.1, 0.05], [w / 2 + 0.06, h + 0.07, 0.05], [w / 2 - 0.05, h + 0.09, 0.05], [w / 2 - 0.09, h + 0.06, 0.05], [w / 2 - 0.09, h - 0.01, 0.05]], 0.0225, BRASS.mid, 9, 30); for (const y of [0.24, h - 0.12]) s.down(w / 2 + 0.085, y, 0.05).pot([[0.028, -0.018], [0.033, -0.012], [0.033, 0.012], [0.028, 0.018]], BRASS.dark, 11).up(); for (const y of [0.17, 0.33, 0.49]) rivet(s, -w / 2 + 0.05, y, d / 2 + 0.004, 0.009, "#a49dcb");
  for (const [x, q] of [[0.15, 0.34], [0.23, -0.26]] as const) { s.down(x, h + 0.004, 0.06).box(0.05, 0.02, 0.12, IRON.dark).up(); s.down(x, h + 0.01, 0.06, q, 0, 0).stick(0.0095, 0.008, 0.15, IRON.light, 6).down(0, 0.16, 0).ball(0.025, x > 0.15 ? "#ff9f6b" : "#ffd57c", 9, 7).up().up(); }
  s.up(); for (let i = 0; i < 3; i++) { s.down((i - 1) * 0.26, foot / 2, -d / 2 - 0.05, Math.PI / 2, 0, 0); pole(s, foot / 2, foot / 2, d + 0.1, i % 2 ? WOOD.light : WOOD.warm, 9); s.up(); } return s;
}
/** Hinged on its right edge, at x = 0. */
export function boxDoor(s: Shape): Shape {
  const { w, h } = BOX.door; s.down(-w, 0, 0); s.down(w / 2, 0, 0).box(w - 0.012, h - 0.012, 0.03, (_p, f) => (Math.abs(f.z) > 0.8 ? "#837bb0" : "#4d4677")).up(); for (const [x, y] of [[0.04, 1], [w - 0.04, 1], [0.04, -1], [w - 0.04, -1]] as const) rivet(s, x, y * (h / 2 - 0.045), 0.017, 0.0115, "#c4bde4"); for (const y of [-0.11, 0.11]) s.down(w - 0.045, y, 0.018).box(0.12, 0.034, 0.012, IRON.dark).up();
  s.down(w / 2 - 0.02, 0, 0.03).rope(Array.from({ length: 13 }, (_, i) => [Math.cos(i * 0.5236) * 0.082, Math.sin(i * 0.5236) * 0.082, 0.026] as P3), 0.0115, "#ff9f6b", 6, 24).up(); for (let i = 0; i < 3; i++) s.down(w / 2 - 0.02, 0, 0.054, 0, 0, i * 1.0472 + 0.3).box(0.16, 0.0135, 0.0135, "#d97a4e").up(); return s.down(w / 2 - 0.02, 0, 0.036, 0, 0, 0, 1, 1, 0.8).ball(0.026, BRASS.mid, 9, 7).up().up();
}
/** A wheel with teeth, looking along +z. */
export function gear(s: Shape, R: number, n: number, c: string): Shape {
  s.plate((o) => { for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * TURN, r = i % 4 < 2 ? R : R * 0.8; if (i) o.lineTo(Math.cos(a) * r, Math.sin(a) * r); else o.moveTo(Math.cos(a) * r, Math.sin(a) * r); } o.closePath(); for (let k = 0; k < 4; k++) { const h = new Outline(), a = k * 1.5708 + 0.785; h.absellipse(Math.cos(a) * R * 0.42, Math.sin(a) * R * 0.42, R * 0.155, R * 0.155, 0, TURN, true, 0); o.holes.push(h); } }, 0.022, (_p, f) => (f.z > 0.8 ? c : mixed(c, "#3a2350", 0.4)), 0, 6); return s.down(0, 0, 0.014).stick(R * 0.16, R * 0.14, 0.001, mixed(c, "#fff3cf", 0.5), 6).ball(R * 0.15, mixed(c, "#fff3cf", 0.5), 8, 6).up();
}

// ── the burrow: earth and light ──────────────────────────────────────────

/** Packed earth in the light of a few lamps: three browns with clean edges, and light that falls off in steps, as if laid on with a broad brush. */
export function soilPaint(light: Light, air: Air, lamps: { at: Vector4; colour: Color }[], o: { tones?: [string, string, string]; floor?: number; mid?: number; hole?: { x: number; z: number; r: number } } = {}): ShaderMaterial {
  const [a, b, c] = o.tones ?? ["#33213c", "#4b3049", "#664651"], n = lamps.length;
  return new ShaderMaterial({
    uniforms: { ...light.u, uGrey: air.u.uGrey, uA: { value: new Color(a) }, uB: { value: new Color(b) }, uC: { value: new Color(c) }, uL: { value: lamps.map((l) => l.at) }, uLC: { value: lamps.map((l) => l.colour) }, uFloor: { value: o.floor ?? 0 }, uMid: { value: o.mid ?? 1 }, uHole: { value: new Vector3(o.hole?.x ?? 0, o.hole?.z ?? 0, o.hole?.r ?? 0) }, uAmb: { value: new Color("#c9b2d6") } }, side: DoubleSide,
    vertexShader: /* glsl */ `uniform mat4 uShadowM; varying vec3 vN, vW; varying float vFar; varying vec4 vS; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vec4 v = viewMatrix * w; vFar = -v.z; vS = uShadowM * w; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${BUMPS} ${SHADOW}
      uniform vec3 uA, uB, uC, uAmb; uniform vec4 uL[${n}]; uniform vec3 uLC[${n}]; uniform float uFloor, uGrey, uMid; uniform vec3 uHole; varying vec3 vN, vW; varying float vFar; varying vec4 vS;
      void main(){ if (uHole.z > 0.0 && vW.y > uFloor + 1.0) { vec2 h = vW.xz - uHole.xy; float a = atan(h.y, h.x); if (length(h) < uHole.z * (1.0 + 0.05 * sin(a * 3.0 + 1.0) + 0.04 * sin(a * 7.0))) discard; } vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 p = vW; float lie = smoothstep(0.62, 0.8, abs(n.y)); bool ground_ = lie > 0.5 && p.y < uFloor + 0.5; vec2 q = ground_ ? p.xz : vec2(p.x, p.y - p.z * 0.8); float soft = 0.006 + vFar * 0.0014;
        // Big flat patches first, a little torn at their edges; only then a few strokes.
        float torn = (bumps(q * vec2(5.0, 9.0)) - 0.5) * 0.13, k = bumps(q * (ground_ ? vec2(1.1, 3.4) : vec2(0.75, 1.7)) + 3.0) + torn; vec3 c = mix(uA, uB, smoothstep(0.40 - soft, 0.40 + soft, k)); c = mix(c, uC, smoothstep(0.66 - soft, 0.66 + soft, k));
        float band = p.y * 1.15 + 0.5 * bumps(vec2(q.x * 0.6, 2.0)) + 0.06 * bumps(vec2(q.x * 4.0, 5.0)), thick = 0.012 + 0.03 * bumps(vec2(q.x * 1.3, floor(band) + 4.0)); if (!ground_) c = mix(c, uA * 0.66, (1.0 - smoothstep(thick, thick + soft, abs(fract(band) - 0.5))) * 0.85);
        float grit = bumps(q * vec2(11.0, 15.0) + 5.0); c = mix(c, uC * 1.28, smoothstep(0.90, 0.92, grit) * 0.55); c = mix(c, uA * 0.72, smoothstep(0.085, 0.07, grit) * 0.6);
        vec3 add = vec3(0.0); float rough = 0.5 + (bumps(q * vec2(2.6, 3.4) + 7.0) - 0.5) * 0.85 + (bumps(q * vec2(9.0, 12.0)) - 0.5) * 0.4;
        for (int i = 0; i < ${n}; i++) { vec3 d = uL[i].xyz - p; float l = length(d), a = clamp(1.0 - l / max(uL[i].w, 0.001), 0.0, 1.0); a = pow(a, 1.6) * (0.45 + 0.55 * max(dot(n, d / max(l, 0.001)), 0.0)); float s = floor(a * 6.0 + rough) / 6.0; add += uLC[i] * max(0.0, mix(a, s, 0.82)); }
        float up = p.y - uFloor, deep = ground_ ? 1.0 : mix(0.74, 1.0, smoothstep(0.0, 0.42, up)) * mix(1.0, 0.62, smoothstep(1.0, 1.7, up)); float him = mix(0.5, 1.0, sunlit(vS)); vec3 o = c * (uAmb * deep * uMid + add * 2.6) * (ground_ ? him : 1.0); float g = dot(o, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(o, vec3(g), uGrey), 1.0);
        #include <colorspace_fragment>
      }` });
}
/** Colours exactly as they are named: for what gives light, and for paper cut-outs that stand before the picture. */
export function plain(air: Air, k = 1): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { uGrey: air.u.uGrey, uTime: air.u.uTime, uK: { value: k } }, vertexColors: true, side: DoubleSide, vertexShader: `attribute float aSway; uniform float uTime; varying vec3 vC; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); w.x += aSway * 0.07 * sin(uTime * 0.9 + w.x * 3.0); vC = color; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `uniform float uGrey, uK; varying vec3 vC; void main(){ float g = dot(vC, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(vC, vec3(g), uGrey) * uK, 1.0);\n#include <colorspace_fragment>\n}` });
}
/** Gold. Its shadow is burnt orange, never green, and no lamp may bleach it: that is what makes it look heavy. */
export function gilt(light: Light, air: Air, shade = "#c0673a"): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { uSun: light.u.uSun, uGrey: air.u.uGrey, uShade: { value: new Color(shade) } }, vertexColors: true, side: DoubleSide, vertexShader: `varying vec3 vN, vC, vE; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; vC = color; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun, uShade; uniform float uGrey; varying vec3 vN, vC, vE; void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float l = dot(n, uSun), a = smoothstep(0.02, 0.12, l), b = smoothstep(0.80, 0.86, l); vec3 o = vC * mix(uShade, vec3(1.0), a) + vC * b * 0.08 + vec3(1.0, 0.62, 0.22) * pow(1.0 - abs(dot(n, normalize(vE))), 3.0) * 0.14; float g = dot(o, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(o, vec3(g), uGrey), 1.0);\n#include <colorspace_fragment>\n}` });
}
/** Light that falls through a hole: a leaning pillar of air, brightest at the top, with slow streaks in it. */
export function sunbeam(air: Air, top: P3, foot: P3, r0: number, r1: number, colour: string): Mesh {
  const pos: number[] = [], k: number[] = [], ix: number[] = [], N = 10, M = 6; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const v = j / M, x = i / N - 0.5, r = r0 + (r1 - r0) * v; pos.push(top[0] + (foot[0] - top[0]) * v + x * 2 * r, top[1] + (foot[1] - top[1]) * v, top[2] + (foot[2] - top[2]) * v); k.push(x * 2, v); }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1; ix.push(a, b, c, b, c + 1, c); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(k), 2)); g.setIndex(ix);
  const m = new Mesh(g, new ShaderMaterial({ uniforms: { uTime: air.u.uTime, uGrey: air.u.uGrey, uCol: { value: new Color(colour) }, uMuch: { value: 1 } }, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `${BUMPS} uniform float uTime, uMuch, uGrey; uniform vec3 uCol; varying vec2 vU; void main(){ float x = vU.x, e = smoothstep(1.0, 0.55, abs(x)) * 0.7 + smoothstep(0.6, 0.5, abs(x + 0.06)) * 0.3, s = 0.72 + 0.28 * step(0.45, bumps(vec2(x * 4.0 + 7.0 + uTime * 0.02, 1.0))) + 0.18 * step(0.6, bumps(vec2(x * 9.0 - uTime * 0.03, 4.0))); float a = e * s * mix(1.0, 0.34, vU.y) * smoothstep(1.0, 0.86, vU.y) * uMuch; vec3 c = mix(uCol, vec3(dot(uCol, vec3(0.3, 0.6, 0.1))), uGrey); gl_FragColor = vec4(c * a, 0.0); }` }));
  m.renderOrder = 2; return m;
}
/** A rope whose ends may move: its points are written again, never made again. */
export class Rope {
  readonly mesh: Mesh; readonly line: Mesh; private readonly p: Float32Array; private readonly n: Float32Array; private readonly S: Float32Array;
  constructor(bench: Bench, colour: string, private readonly r = 0.012, private readonly seg = 16, private readonly sides = 5) {
    const N = (seg + 1) * sides, ix: number[] = [], col = new Float32Array(N * 3), c = new Color(), d = new Color(colour).multiplyScalar(0.72), l = new Color(colour); this.p = new Float32Array(N * 3); this.n = new Float32Array(N * 3); this.S = new Float32Array(N * 3);
    for (let i = 0; i <= seg; i++) for (let j = 0; j < sides; j++) { c.copy((i + j) % 2 ? l : d).toArray(col, (i * sides + j) * 3); if (i < seg) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); ix.push(a, b, a + sides, b, b + sides, a + sides); } }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(this.p, 3)); g.setAttribute("normal", new BufferAttribute(this.n, 3)); g.setAttribute("aSoft", new BufferAttribute(this.S, 3)); g.setAttribute("color", new BufferAttribute(col, 3)); g.setAttribute("aSway", new BufferAttribute(new Float32Array(N), 1)); g.setIndex(ix);
    this.mesh = new Mesh(g, paint(bench.light, bench.air)); this.line = new Mesh(g, inkLine(bench.light, bench.air, 1.1)); this.mesh.frustumCulled = this.line.frustumCulled = false;
  }
  /** From `a` to `b`, hanging down by `sag`. */
  lay(a: Vector3, b: Vector3, sag: number, wave = 0) {
    const { seg, sides, r, p, n } = this; for (let i = 0; i <= seg; i++) {
      const t = i / seg, h = sag * 4 * t * (1 - t), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t - h + wave * Math.sin(t * 12), z = a.z + (b.z - a.z) * t; const dx = b.x - a.x, dy = b.y - a.y - sag * 4 * (1 - 2 * t), dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1; let ux = -dy / l, uy = dx / l, uz = 0; const ul = Math.hypot(ux, uy) || 1; if (ul < 1e-3) { ux = 1; uy = 0; } else { ux /= ul; uy /= ul; } const vx = (dy * uz - dz * uy) / l, vy = (dz * ux - dx * uz) / l, vz = (dx * uy - dy * ux) / l;
      for (let j = 0; j < sides; j++) { const q = (j / sides) * TURN, c = Math.cos(q), s = Math.sin(q), k = (i * sides + j) * 3; n[k] = ux * c + vx * s; n[k + 1] = uy * c + vy * s; n[k + 2] = uz * c + vz * s; p[k] = x + n[k]! * r; p[k + 1] = y + n[k + 1]! * r; p[k + 2] = z + n[k + 2]! * r; }
    }
    this.S.set(n); for (const key of ["position", "normal", "aSoft"]) (this.mesh.geometry.getAttribute(key) as BufferAttribute).needsUpdate = true;
  }
}

// ── the chest and what is in it ──────────────────────────────────────────

/** Its size: half as wide as somebody lying down. The lid turns on the back edge, at `y = h`, `z = -d / 2`. */
export const CHEST = { w: 0.98, d: 0.56, h: 0.45, arch: 0.17 };
const iron = (_p: Vector3, f: Vector3) => (f.y > 0.6 ? IRON.light : Math.abs(f.x) > 0.8 ? IRON.dark : IRON.mid);
export function chestBody(s: Shape): Shape {
  const { w, d, h } = CHEST, t = 0.03, tones = ["#8a4f3f", "#a5654a", "#965a45"];
  for (const q of [1, -1]) for (let i = 0; i < 3; i++) { s.down(0, 0.04 + (h - 0.06) * ((i + 0.5) / 3), q * (d / 2 - t / 2), 0, q > 0 ? 0 : Math.PI, 0); plank(s, w - 0.02, (h - 0.06) / 3 - 0.006, t, tones[i]!, { seed: i + (q > 0 ? 3 : 9), grain: 3, long: "x" }); s.up(); }
  for (const q of [1, -1]) for (let i = 0; i < 3; i++) s.down(q * (w / 2 - t / 2 - 0.008), 0.04 + (h - 0.06) * ((i + 0.5) / 3), 0).box(t, (h - 0.06) / 3 - 0.006, d - 0.04, tones[(i + 1) % 3]!).up(); s.down(0, 0.05, 0).box(w - 0.06, 0.03, d - 0.06, "#3a2036").up();
  for (const x of [-0.31, 0.31]) { s.down(x, h / 2, 0).box(0.075, h - 0.01, d + 0.016, iron).up(); for (const y of [0.1, 0.225, 0.35]) rivet(s, x, y, d / 2 + 0.01, 0.0135); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { s.down(x * (w / 2 - 0.028), h / 2, z * (d / 2 - 0.028)).box(0.078, h + 0.004, 0.078, iron).up(); if (z > 0) for (const y of [0.075, h - 0.07]) rivet(s, x * (w / 2 - 0.028), y, d / 2 + 0.012, 0.0125); s.down(x * (w / 2 - 0.05), 0.012, z * (d / 2 - 0.05)).box(0.13, 0.05, 0.13, IRON.dark).up(); }
  for (const z of [-1, 1]) s.down(0, h - 0.004, z * (d / 2 - 0.012)).box(w, 0.034, 0.042, iron).up(); for (const x of [-1, 1]) s.down(x * (w / 2 - 0.012), h - 0.004, 0).box(0.042, 0.034, d, iron).up();
  for (const q of [-1, 1]) { s.down(q * (w / 2 + 0.01), h * 0.6, 0).box(0.012, 0.06, 0.2, IRON.dark).up(); s.rope([[q * (w / 2 + 0.012), h * 0.6, -0.075], [q * (w / 2 + 0.05), h * 0.5, -0.06], [q * (w / 2 + 0.056), h * 0.46, 0], [q * (w / 2 + 0.05), h * 0.5, 0.06], [q * (w / 2 + 0.012), h * 0.6, 0.075]], 0.0125, IRON.mid, 6, 14); }
  s.down(0, h - 0.108, d / 2 + 0.006).plate((o) => { o.absellipse(0, 0, 0.083, 0.083, 0, TURN, false, 0); }, 0.013, BRASS.dark, 0.003, 26).up(); s.down(0, h - 0.108, d / 2 + 0.013).plate((o) => { o.absellipse(0, 0, 0.066, 0.066, 0, TURN, false, 0); }, 0.008, BRASS.mid, 0.003, 24).up(); s.down(0, h - 0.096, d / 2 + 0.022).ball(0.0155, "#2a1830", 9, 7).up(); s.down(0, h - 0.126, d / 2 + 0.0225).box(0.0135, 0.044, 0.006, "#2a1830").up(); for (let i = 0; i < 4; i++) rivet(s, Math.cos(i * 1.5708 + 0.785) * 0.0745, h - 0.108 + Math.sin(i * 1.5708 + 0.785) * 0.0745, d / 2 + 0.016, 0.0075, BRASS.light); return s;
}
/** What the money lies on: a cloth that rises towards the back, so one can see into it. */
export const lining = (x: number, z: number) => CHEST.h - 0.03 + 0.13 * Math.max(0, Math.min(1, (0.23 - z) / 0.46)) - 0.03 * Math.cos(x * 6.5) + 0.012 * Math.sin(x * 23 + z * 9);
export function chestCloth(s: Shape): Shape { const { w, d } = CHEST; return s.sheet(22, 10, (u, v) => { const x = (u - 0.5) * (w - 0.07), z = -(v - 0.5) * (d - 0.07); return [x, lining(x, z), z]; }, (p) => (Math.sin(p.x * 23 + p.z * 9) > 0.35 ? "#7a55a8" : "#5f3f8c")); }
export function chestLid(s: Shape, lined: Shape): Shape {
  const { w, d, arch } = CHEST, R = d / 2, at = (u: number, k = 0): [number, number] => { const a = Math.PI * u; return [R - Math.cos(a) * (R + k), 0.055 + Math.sin(a) * (arch + k)]; }, n = 6;
  for (let i = 0; i < n; i++) slab(s, 1, 2, (u, v) => { const [z, y] = at((i + v * 0.965) / n); return [(u - 0.5) * (w - 0.02), y, z]; }, 0.03, ["#a5654a", "#8a4f3f", "#965a45"][i % 3]!); for (const x of [-1, 1]) { s.down(x * (w / 2 - 0.016), 0.055, R, 0, Math.PI / 2, 0).plate((o) => { o.absellipse(0, 0, R - 0.008, arch - 0.006, 0, Math.PI, false, 0); o.lineTo(R - 0.008, 0); }, 0.03, "#8a4f3f", 0, 14).up(); }
  for (const z of [0.018, d - 0.018]) s.down(0, 0.03, z).box(w, 0.056, 0.04, iron).up(); for (const x of [-1, 1]) s.down(x * (w / 2 - 0.02), 0.03, R).box(0.04, 0.056, d, iron).up();
  for (const x of [-0.31, 0.31, -w / 2 + 0.035, w / 2 - 0.035]) { const W = Math.abs(x) < 0.4 ? 0.075 : 0.07; slab(s, 1, 14, (u, v) => { const [z, y] = at(v, 0.017); return [x + (u - 0.5) * W, y, z]; }, 0.018, IRON.mid); for (const q of [0.2, 0.5, 0.8]) { const [z, y] = at(q, 0.027); s.down(x, y, z).ball(0.0125, IRON.light, 7, 5).up(); } }
  s.down(0, 0.0, d + 0.016).box(0.075, 0.12, 0.018, BRASS.mid).up(); s.down(0, -0.045, d + 0.03).rope([[-0.018, 0.012, 0], [-0.014, -0.014, 0.004], [0.014, -0.014, 0.004], [0.018, 0.012, 0]], 0.0065, BRASS.light, 5, 8).up();
  lined.sheet(18, 9, (u, v) => { const [z, y] = at(0.04 + v * 0.92, -0.03); return [(0.5 - u) * (w - 0.08), y - 0.008 - 0.006 * Math.cos(u * 40), z]; }, (p) => (Math.cos((0.5 - p.x / (w - 0.08)) * 40) > 0.2 ? "#6f4a9c" : "#57397f")); return s;
}
/** A cloth over the shut chest, down to the ground nearly: nobody has counted yet. */
export function overChest(s: Shape, a = "#8d6bb8", b = "#f3cfa3"): Shape {
  const { w, d, h, arch } = CHEST, X = w / 2 + 0.03, Z = d / 2 + 0.03, L = 0.38, N = 36, M = 24; return s.sheet(N, M, (u, v) => {
    const x = (u - 0.5) * 2 * (X + L), t = (0.5 - v) * 2 * (Z + 0.1 + L), ox = Math.max(0, Math.abs(x) - X), oz = Math.max(0, Math.abs(t) - Z - 0.1), over = Math.min(1, Math.abs(t) / (Z + 0.1)), drop = Math.max(ox, oz) + 0.35 * Math.min(ox, oz), y = h + 0.112 + arch * 1.04 * Math.sqrt(Math.max(0, 1 - over * over)) * (ox > 0 ? 1 : 1), fold = 0.022 * Math.sin(x * 21 + (t > 0 ? 0 : 2)) * Math.min(1, oz * 6) + 0.02 * Math.sin(t * 24) * Math.min(1, ox * 6), z = Math.sign(t) * (Math.min(Math.abs(t), Z + 0.1) / (Z + 0.1)) * (Z + Math.min(0.05, oz * 0.3));
    return [Math.sign(x) * (Math.min(Math.abs(x), X) + Math.min(0.06, ox * 0.35)) + (ox > 0 ? Math.sign(x) * fold : 0), Math.max(0.03, y - drop * (ox > oz ? 1 + arch * 0.4 : 1)), z + (oz > 0 ? Math.sign(t) * fold : 0)];
  }, (p) => (p.y < 0.2 && p.y > 0.155 ? b : p.y < 0.125 && p.y > 0.105 ? b : Math.sin(p.x * 21) * Math.sin(p.z * 24) > 0.9 ? "#7a5aa8" : a), { sway: 0 });
}
/** The heap: `k` 0 to 1. Coins lie on each other as they fell, and a few stand. */
export function heap(s: Shape, k: number, seed = 3, sides = 12): Shape {
  const r = seeded(seed), H = 0.02 + 0.25 * k ** 1.1, RX = 0.13 + 0.27 * k ** 0.6, RZ = 0.1 + 0.1 * k ** 0.6, zc = 0.015, hill = (x: number, z: number) => { const q = Math.min(1, Math.hypot(x / RX, (z - zc) / RZ)); return H * (1 - q * q) ** 0.8; }, at = (x: number, z: number) => Math.max(lining(x, z), CHEST.h - 0.02) + hill(x, z); const n = Math.round(4 + 46 * k ** 0.8);
  if (k > 0.04) s.sheet(12, 5, (u, v) => { const a = u * TURN, q = v * 0.96, x = Math.cos(a) * RX * q, z = zc - Math.sin(a) * RZ * q; return [x, at(x, z) - 0.004, z]; }, "#a8551c");
  const gold = ["#ffb52e", "#ffc044", "#f7a326", "#ffba38"], one = (R: number, c: string, mark: boolean) => { const t = 0.017, line = mixed(c, "#b8501c", 0.62), lo = mixed(c, "#a8401c", 0.6), hi = mixed(c, "#ffdf7a", 0.45); s.pot([[0, t * 0.32], [R * 0.66, t * 0.32], [R * 0.71, t * 0.3], [R * 0.76, t * 0.5], [R * 0.94, t * 0.5], [R, 0], [R * 0.95, -t * 0.5]], (p) => { const q = Math.hypot(p.x, p.z); return p.y < t * 0.2 ? lo : q > R * 0.74 ? hi : q > R * 0.69 ? line : c; }, sides); if (mark) s.down(0, t * 0.35, 0, 0, 0.6, 0).pot([[0, 0.0012], [R * 0.3, 0.0012], [R * 0.32, 0]], line, 4).up(); };
  for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.3) / n), x = Math.cos(a) * RX * q * 1.02, z = zc + Math.sin(a) * RZ * q * 1.05, e = 0.012, nx = -(at(x + e, z) - at(x - e, z)) / (2 * e), nz = -(at(x, z + e) - at(x, z - e)) / (2 * e); s.down(x, at(x, z) + 0.006 + r() * 0.008, z, Math.atan(-nz) * -0.8 + (r() - 0.5) * 0.5 + 0.22, r() * 6, Math.atan(nx) * -0.8 + (r() - 0.5) * 0.45); one(0.05 + r() * 0.007, gold[Math.floor(r() * 4)]!, i % 2 === 0); s.up(); }
  for (let i = 0; i < Math.round(1 + 4 * k); i++) { const x = (r() - 0.5) * RX * 1.1, z = zc + 0.03 + r() * RZ * 0.35; s.down(x, at(x, z) + 0.04, z, Math.PI / 2 - 0.3 + (r() - 0.5) * 0.2, 0, 0); one(0.056, "#ffc044", true); s.up(); } return s;
}
/** A small bag tied with a cord: ether on its way into the jar. */
export function pouch(s: Shape): Shape {
  const a = "#5b6bb0", b = "#7f8fd4", fold = (p: Vector3) => (Math.sin(Math.atan2(p.z, p.x) * 7) > 0.25 ? b : a);
  s.pot([[0, 0], [0.09, 0.002], [0.13, 0.04], [0.13, 0.095], [0.09, 0.15], [0.034, 0.182], [0.03, 0.195], [0.052, 0.225], [0.066, 0.252], [0.05, 0.25], [0.02, 0.236], [0, 0.236]], fold, 20); for (const y of [0.183, 0.193]) s.rope(Array.from({ length: 11 }, (_, i) => [Math.cos(i * 0.6283) * 0.039, y, Math.sin(i * 0.6283) * 0.039] as P3), 0.0062, "#ffd57c", 5, 18); s.rope([[0.03, 0.188, 0.028], [0.06, 0.16, 0.075], [0.05, 0.105, 0.115]], 0.0055, "#ffd57c", 5, 7); s.rope([[0.02, 0.188, 0.034], [0.0, 0.15, 0.092], [-0.02, 0.1, 0.128]], 0.0055, "#ffd57c", 5, 7); return s;
}
/**
 * The jar for the network's fees, of thick glass. Only its back, its foot and its lip are drawn: what lies in it is
 * seen through the front, and the front itself is two strokes of light.
 */
export const JAR = { r: 0.125, h: 0.25 };
export function jar(s: Shape): Shape {
  const { r, h } = JAR, line: [number, number][] = [[0, 0.012], [r * 0.82, 0.012], [r * 0.97, 0.04], [r, 0.08], [r, h * 0.64], [r * 0.93, h * 0.77], [r * 0.76, h * 0.86], [r * 0.74, h]], n = line.length - 1, was = s.rough; s.rough = 0;
  s.sheet(16, n, (u, v) => { const a = Math.PI * (1 + u), [q, y] = line[Math.round(v * n)]!; return [Math.cos(a) * q, y, Math.sin(a) * q]; }, (p) => (p.y > h * 0.7 ? "#8094dc" : p.y > h * 0.3 ? "#4e5fb8" : "#3c4a9e")); s.pot([[0, 0], [r * 0.84, 0], [r * 1.0, 0.018], [r * 0.95, 0.032], [0, 0.03]], (p) => (p.y < 0.01 ? "#5f7ac8" : "#9fc0f2"), 20); s.rope(Array.from({ length: 17 }, (_, i) => [Math.cos(i * 0.3927) * r * 0.79, h + 0.004, Math.sin(i * 0.3927) * r * 0.79] as P3), 0.0135, "#d5e9ff", 7, 34);
  for (const q of [-1, 1]) s.rope(line.slice(2).map(([x, y]) => [q * x, y, 0.004] as P3), 0.0068, "#b4d1f7", 5, 14); const stroke = (a0: number, a1: number, y0: number, y1: number) => s.sheet(2, 8, (u, v) => { const y = y0 + (y1 - y0) * v, k = Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.4, a = (a0 + a1) / 2 + (a1 - a0) * (u - 0.5) * k, q = r * 1.015 * (y > h * 0.64 ? 1 - ((y - h * 0.64) / h) * 0.7 : y < 0.07 ? 0.96 : 1); return [Math.cos(a) * q, y, Math.sin(a) * q]; }, "#f4fbff"); stroke(2.5, 2.22, 0.055, h * 0.7); stroke(2.08, 1.98, 0.075, h * 0.46); stroke(0.72, 0.6, 0.06, h * 0.32); s.rough = was; return s;
}
/** A cloth over the jar, tied at its neck: not looked into yet. */
export function overJar(s: Shape): Shape { const { r, h } = JAR, fold = (p: Vector3) => { const q = Math.sin(Math.atan2(p.z, p.x) * 8) > 0.2; return p.y < 0.04 ? "#f3cfa3" : q ? "#a98ad0" : "#8d6bb8"; }; s.sheet(48, 9, (u, v) => { const a = u * TURN, y = h + 0.05 - v * (h + 0.03), w = 0.5 + 0.5 * Math.sin(a * 8), q = v < 0.12 ? r * 0.75 * (v / 0.12) : v < 0.26 ? r * (0.84 - 0.03 * w) : r * (1.06 + 0.22 * (v - 0.26) + 0.1 * w * (v - 0.2)); return [Math.cos(a) * q, y - (v < 0.12 ? 0 : 0.004) + (v < 0.12 ? -0.02 * (v / 0.12) ** 2 : 0), -Math.sin(a) * q]; }, fold); for (const y of [h - 0.012, h + 0.002]) s.rope(Array.from({ length: 17 }, (_, i) => [Math.cos(i * 0.3927) * r * 0.87, y, Math.sin(i * 0.3927) * r * 0.87] as P3), 0.0075, "#ffd57c", 6, 30); s.rope([[0.03, h - 0.005, r * 0.86], [0.06, h - 0.05, r * 1.12], [0.05, h - 0.11, r * 1.2]], 0.0062, "#ffd57c", 5, 8); s.rope([[0.02, h - 0.005, r * 0.86], [-0.01, h - 0.045, r * 1.12], [-0.03, h - 0.085, r * 1.2]], 0.0062, "#ffd57c", 5, 8); return s; }
/** Drops of light, for the fees. `k` 0 to 1. */
export function drops(s: Shape, k: number): Shape { const r = seeded(9), n = Math.round(5 + 15 * k), R = JAR.r * 0.78; for (let i = 0; i < n; i++) { const row = Math.floor(i / 7), a = i * 2.39996 + row, q = R * (row % 2 ? 0.66 : 0.9) * Math.sqrt(((i % 7) + 0.4) / 7), x = Math.cos(a) * q, z = Math.sin(a) * q; s.down(x, 0.062 + row * 0.045 + r() * 0.012, z, (r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.7).pot([[0, -0.027], [0.019, -0.022], [0.029, -0.004], [0.025, 0.013], [0.011, 0.033], [0, 0.047]], (p) => (p.y > 0.018 ? "#e2f6ff" : p.y < -0.014 ? "#4a8ae8" : i % 3 ? "#6cbcff" : "#98d6ff"), 9).up(); } return s; }

// ── what else is down there ──────────────────────────────────────────────

/** A soft travelling bag, open at the top, with two handles. */
export function travelBag(s: Shape): Shape {
  const W = 0.3, D = 0.135, H = 0.25, a = "#c98a4b", b = "#a8643f", trim = "#6b3f3c", N = 40, ring = (u: number, k: number, y: number, e = 0.5): P3 => { const t = u * TURN, c = Math.cos(t), q = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** e * W * k, y, Math.sign(q) * Math.abs(q) ** e * D * k]; }, belly = (v: number) => 1.06 + 0.13 * Math.sin(Math.PI * Math.min(1, (1 - v) * 1.1)) - 0.1 * (1 - v);
  // The body: thick canvas that bulges, a dark band of leather below, and an open mouth lined with plum.
  const wall = (v0: number, v1: number, rows: number, k: number, c: Paint) => slab(s, N, rows, (u, v) => ring(1 - u, belly(v0 + (v1 - v0) * v) * k, 0.016 + (1 - (v0 + (v1 - v0) * v)) * H), 0.014, c, { back: "#4a2a4a" }); wall(0, 0.66, 5, 1, a); wall(0.64, 1, 3, 1.018, b); s.sheet(N, 1, (u, v) => ring(u, 1.0 * (1 - v), 0.07), "#33203c");
  for (const q of [1, -1]) for (const x of [-0.165, 0.165]) slab(s, 1, 8, (u, v) => { const k = belly(v) * 1.03, p = ring(q > 0 ? 0.25 : 0.75, k, 0.016 + (1 - v) * H); return [x + (u - 0.5) * 0.042 * q, p[1], p[2] + q * 0.006]; }, 0.012, trim);
  s.rope(Array.from({ length: 41 }, (_, i) => ring(i / 40, belly(0) * 0.995, H + 0.018)), 0.0125, trim, 6, 60); for (const x of [-1, 1]) for (const z of [-1, 1]) s.down(x * W * 0.9, 0.028, z * D * 0.82, 0, 0, 0, 1.1, 0.8, 1).ball(0.034, trim, 9, 7).up();
  // One handle has fallen to the front, the other stands behind what lies in the bag.
  s.rope([[-0.165, H * 0.86, D * 1.13], [-0.158, H * 0.98, D * 1.3], [-0.1, H * 0.62, D * 1.5], [0, H * 0.5, D * 1.54], [0.1, H * 0.62, D * 1.5], [0.158, H * 0.98, D * 1.3], [0.165, H * 0.86, D * 1.13]], 0.0145, trim, 7, 30); s.rope([[-0.165, H, -D * 1.02], [-0.16, H + 0.09, -D * 1.1], [-0.09, H + 0.155, -D * 1.2], [0.09, H + 0.155, -D * 1.2], [0.16, H + 0.09, -D * 1.1], [0.165, H, -D * 1.02]], 0.0145, trim, 7, 30);
  for (const x of [-0.165, 0.165]) s.down(x, H * 0.8, D * 1.16).box(0.052, 0.03, 0.014, BRASS.mid).up(); s.down(0, H * 0.33, D * 1.19).plate((o) => { o.moveTo(-0.05, 0.03); o.lineTo(0.05, 0.03); o.lineTo(0.043, -0.03); o.lineTo(-0.043, -0.03); }, 0.01, BRASS.light, 0.003).up(); return s;
}
/** What stays at home: a low box with a cloth over it, and a small rail the discs lean on. */
export function restingCloth(s: Shape): Shape {
  s.down(0, 0.1, 0).box(0.5, 0.2, 0.26, (p, f) => (Math.abs(f.y) > 0.6 ? WOOD.light : Math.abs(p.y) < 0.012 ? "#5a3350" : WOOD.warm), 3).up(); for (const x of [-1, 1]) for (const z of [-1, 1]) s.down(x * 0.235, 0.1, z * 0.12).box(0.04, 0.204, 0.034, WOOD.mid).up();
  s.sheet(20, 14, (u, v) => { const x = (u - 0.5) * 0.4, t = (0.5 - v) * 0.52, over = Math.max(0, Math.abs(t) - 0.138); return [x * (1 + over * 0.12), 0.21 - Math.max(0, over - 0.004) + 0.003 * Math.sin(x * 40), Math.sign(t) * (Math.min(Math.abs(t), 0.138) + Math.min(0.016, over)) + (over > 0 ? Math.sign(t) * 0.008 * Math.sin(x * 34) * Math.min(1, over * 12) : 0)]; }, (p) => (p.y < 0.115 ? "#fbe3c0" : p.y < 0.133 && p.y > 0.122 ? "#fbe3c0" : "#4aa39a")); s.down(-0.2, 0.235, -0.07, 0, 0, -Math.PI / 2).stick(0.021, 0.021, 0.4, "#8d6bb8", 9).up(); return s;
}
/** Fieldstones on each other, as thick as an arm is long. A hole for a door is left where `door` says. */
export function* stoneWall(s: Shape, w: number, h: number, o: { door?: { x: number; w: number; h: number }; deep?: number; seed?: number } = {}): Generator<void, Shape> {
  const r = seeded(o.seed ?? 12), tones = ["#836e92", "#968199", "#705d85", "#a38da6", "#87728c", "#7a6483"], g = o.door, D = o.deep ?? 0.24, was = s.rough; s.rough = 0.0035; const R = g ? g.w / 2 + 0.1 : 0, spring = g ? g.h - g.w * 0.3 : 0;
  const core = (a: number, b: number, y0: number, y1: number) => s.down((a + b) / 2, (y0 + y1) / 2, -0.03).box(b - a, y1 - y0, D * 0.7, "#3a2648").up(); if (g) { core(-w / 2 + 0.03, g.x - g.w / 2 - 0.02, 0, h - 0.04); core(g.x + g.w / 2 + 0.02, w / 2 - 0.03, 0, h - 0.04); core(g.x - g.w / 2 - 0.05, g.x + g.w / 2 + 0.05, g.h + 0.02, h - 0.04); } else core(-w / 2 + 0.03, w / 2 - 0.03, 0, h - 0.04);
  // A hewn stone: four crooked corners, each a little broken off, a lighter upper edge.
  const block = (x0: number, x1: number, y0: number, y1: number, c: string, out = 0) => {
    const j = () => (r() - 0.5) * 0.022, q = 0.022, pts: [number, number][] = [[x0 + 0.006 + j() * 0.5, y0 + 0.005], [x1 - 0.006 + j() * 0.5, y0 + 0.005 + j() * 0.4], [x1 - 0.006 + j(), y1 - 0.005 + j() * 0.5], [x0 + 0.006 + j(), y1 - 0.005 + j() * 0.5]];
    s.down(0, 0, out + (r() - 0.5) * 0.03).plate((p) => { pts.forEach(([x, y], i) => { const [ax, ay] = pts[(i + 3) % 4]!, [bx, by] = pts[(i + 1) % 4]!, la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y), A: [number, number] = [x + ((ax - x) / la) * q, y + ((ay - y) / la) * q], B: [number, number] = [x + ((bx - x) / lb) * q, y + ((by - y) / lb) * q]; if (i) p.lineTo(...A); else p.moveTo(...A); p.lineTo(...B); }); p.closePath(); }, D, (p, f) => (f.y > 0.5 ? mixed(c, "#fff0e0", 0.3) : f.y < -0.5 ? mixed(c, "#3a2350", 0.45) : Math.abs(f.x) > 0.6 ? mixed(c, "#3a2350", 0.25) : p.y > y1 - 0.03 ? mixed(c, "#fff0e0", 0.08) : c), 0.011, 1).up();
    if (r() < 0.3) s.down(x0 + (x1 - x0) * (0.3 + r() * 0.4), y0 + (y1 - y0) * (0.35 + r() * 0.3), out + D / 2 + 0.014, 0, 0, (r() - 0.5) * 1.2).box(0.035 + r() * 0.03, 0.005, 0.004, mixed(c, "#3a2350", 0.5)).up();
  };
  const rows = Math.max(3, Math.round((h - 0.08) / 0.165)), tall = (h - 0.08) / rows; for (let i = 0; i < rows; i++) {
    yield;
    const y0 = i * tall, y1 = y0 + tall, ym = (y0 + y1) / 2; let parts: [number, number][] = [[-w / 2, w / 2]]; if (g) { const half = ym < spring ? R : Math.sqrt(Math.max(0, 1 - ((ym - spring) / (g.h - spring + 0.1)) ** 2)) * R; if (half > 0.05) parts = [[-w / 2, g.x - half + 0.012], [g.x + half - 0.012, w / 2]]; }
    for (const [a, b] of parts) { const L = b - a; if (L < 0.05) continue; const n = Math.max(1, Math.round(L / (0.2 + r() * 0.07))), cuts = Array.from({ length: n + 1 }, (_, k) => a + (L * k) / n + (k && k < n ? (r() - 0.5) * 0.07 + (i % 2 ? 0.035 : -0.035) : 0)); for (let k = 0; k < n; k++) block(cuts[k]!, cuts[k + 1]!, y0, y1, tones[Math.floor(r() * 6)]!); }
  }
  yield; for (let x = -w / 2 - 0.03; x < w / 2 - 0.05; ) { const l = Math.min(w / 2 + 0.03 - x, 0.26 + r() * 0.12); block(x, x + l, h - 0.08, h + 0.012, ["#ab96ad", "#9a85a2"][Math.floor(r() * 2)]!, 0.022); x += l; }
  if (g) {
    yield; const n = 7, ry = g.h - spring; for (let i = 0; i < n; i++) { const a0 = Math.PI * (i / n) + 0.02, a1 = Math.PI * ((i + 1) / n) - 0.02, c = ["#b09ab0", "#937d9e"][i % 2]!, at = (a: number, k: number): [number, number] => [g.x + Math.cos(a) * (g.w / 2 + k), spring + Math.sin(a) * (ry + k)]; s.down(0, 0, 0.028).plate((p) => { p.moveTo(...at(a0, 0.004)); p.lineTo(...at(a0, 0.112)); p.lineTo(...at((a0 + a1) / 2, 0.118)); p.lineTo(...at(a1, 0.112)); p.lineTo(...at(a1, 0.004)); p.lineTo(...at((a0 + a1) / 2, 0.004)); }, D, (_p, f) => (f.y > 0.5 ? mixed(c, "#fff0e0", 0.3) : f.y < -0.4 ? mixed(c, "#3a2350", 0.4) : c), 0.009).up(); }
    for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { const k = spring / 3, W = i % 2 ? 0.13 : 0.1, x0 = q > 0 ? g.x + g.w / 2 + 0.002 : g.x - g.w / 2 - W; block(x0, x0 + W, i * k, (i + 1) * k, i % 2 ? "#937d9e" : "#b09ab0", 0.026); }
  }
  yield; s.rough = 0.006; for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * w * 0.94; for (let k = 0; k < 3; k++) s.down(x + (k - 1) * 0.034, h + 0.012, D * 0.44 + 0.01 * (k % 2), 0, 0, 0, 0.026 + r() * 0.012, 0.019 + 0.008 * (k % 2), 0.034).ball(1, k % 2 ? "#8a9a4e" : "#6f7f45", 5, 4).up(); if (i % 2) s.down(x + 0.02, h - 0.025, D * 0.5 + 0.03, 0, 0, 0, 0.022, 0.05, 0.012).ball(1, "#7f8f49", 5, 4).up(); } s.rough = was; return s;
}
/** A small arched door of planks with a barred window. Hinged at x = 0, it reaches to x = `w`. */
export function smallDoor(s: Shape, w: number, h: number, colour = WOOD.warm, lit: string | null = "#ffb35e"): Shape {
  const n = 4, top = (x: number) => h - 0.03 + Math.sqrt(Math.max(0, 1 - ((x - w / 2) / (w / 2 + 0.02)) ** 2)) * w * 0.34; for (let i = 0; i < n; i++) { const b = w / n, x0 = b * i + 0.003, x1 = b * (i + 1) - 0.003; s.add(plateOf([[x0, 0.02], [x1, 0.02], [x1, top(x1)], [(x0 + x1) / 2, top((x0 + x1) / 2)], [x0, top(x0)]], 0.045), (_p, f) => (Math.abs(f.z) > 0.5 ? mixed(colour, i % 2 ? "#ffd0a0" : "#5a3350", 0.12) : mixed(colour, "#3a2036", 0.4))); }
  for (const y of [0.14, h * 0.86]) { s.down(w * 0.46, y, 0.028).box(w * 0.86, 0.045, 0.014, IRON.mid).up(); for (const x of [0.16, 0.46, 0.76]) rivet(s, w * x, y, 0.036, 0.01); } if (lit) { s.down(w / 2, h * 0.62, 0.0245).box(w * 0.34, w * 0.3, 0.004, lit).up(); for (const x of [-0.055, 0, 0.055]) s.down(w / 2 + x * (w / 0.42), h * 0.62, 0.032).box(0.011, w * 0.32, 0.01, IRON.dark).up(); for (const y of [-1, 1]) s.down(w / 2, h * 0.62 + y * w * 0.16, 0.032).box(w * 0.4, 0.016, 0.014, IRON.mid).up(); }
  s.down(w * 0.84, h * 0.42, 0.034).rope(Array.from({ length: 9 }, (_, i) => [Math.sin(i * 0.785) * 0.026, -0.026 + Math.cos(i * 0.785) * 0.026, 0.006] as P3), 0.0062, IRON.light, 5, 16).up(); return s;
}
/** A round door in the earth, in a ring of stones, with a step. It looks along +z and stands on y = 0. */
export function roundDoor(s: Shape, R = 0.42): Shape {
  const y0 = R + 0.02; for (let i = 0; i < 17; i++) { const a = (i / 17) * TURN + 0.1, q = 0.075 + 0.014 * Math.sin(i * 5); s.down(Math.cos(a) * (R + 0.055), y0 + Math.sin(a) * (R + 0.055), 0, 0, 0, a, 0.07, q, 0.11).ball(1, ["#9c8bb0", "#b8a6c8", "#85749c"][i % 3]!, 7, 5).up(); }
  for (let i = 0; i < 6; i++) { const b = (2 * R) / 6, x0 = -R + b * i + 0.003, x1 = x0 + b - 0.006, e = (x: number) => Math.sqrt(Math.max(0, R * R - x * x)), xs = [0, 0.25, 0.5, 0.75, 1].map((t) => x0 + (x1 - x0) * t); s.add(plateOf([...xs.map((x) => [x, y0 - e(x)] as [number, number]), ...xs.reverse().map((x) => [x, y0 + e(x)] as [number, number])], 0.05), i % 2 ? "#3f8f8a" : "#4aa39a"); }
  s.down(0, y0, 0.03).plate((o) => { o.absellipse(0, 0, 0.115, 0.115, 0, TURN, false, 0); }, 0.02, "#7a4a3c", 0, 9).up(); s.down(0, y0, 0.043).plate((o) => { o.absellipse(0, 0, 0.088, 0.088, 0, TURN, false, 0); }, 0.006, "#ffb75e", 0, 9).up(); for (const a of [0, Math.PI / 2]) s.down(0, y0, 0.05, 0, 0, a).box(0.018, 0.19, 0.012, "#7a4a3c").up(); s.down(R * 0.66, y0 - 0.03, 0.045).ball(0.026, BRASS.light, 10, 8).up();
  for (const y of [-0.42, 0.42]) { s.down(-R * 0.42, y0 + y * R * 1.25, 0.034).box(R * 0.92, 0.04, 0.012, IRON.mid).up(); rivet(s, -R * 0.62, y0 + y * R * 1.25, 0.042); rivet(s, -R * 0.2, y0 + y * R * 1.25, 0.042); } stone(s, 0, 0.0, 0.17, 0.62, 0.075, 0.24, "#a08fbb"); return s;
}
/** Old things in the walls: a snail of stone, ribs, a small skull. Each looks along +z. */
export function fossil(s: Shape, kind: 0 | 1 | 2, k = 1): Shape {
  const a = "#e6cdbd", b = "#bd9aa0"; s.down(0, 0, 0, 0, 0, 0, k); if (kind === 0) { s.rope(Array.from({ length: 26 }, (_, i) => { const t = i / 25, q = 0.115 * (1 - t * 0.86), an = t * 15; return [Math.cos(an) * q, Math.sin(an) * q, 0.02 + t * 0.02] as P3; }), (t) => 0.03 * (1 - t * 0.78), (p) => (Math.sin(Math.atan2(p.y, p.x) * 22) > 0.1 ? a : b), 5, 56); }
  if (kind === 1) { s.rope([[-0.26, 0.02, 0.01], [-0.08, 0.05, 0.025], [0.12, 0.03, 0.025], [0.3, -0.03, 0.01]], (t) => 0.018 - 0.008 * t, a, 5, 9); for (let i = 0; i < 7; i++) { const x = -0.2 + i * 0.062, l = 0.15 * Math.sin((i + 1.4) * 0.4); s.rope([[x, 0.045, 0.02], [x + 0.022, 0.045 - l * 0.5, 0.045], [x + 0.008, 0.04 - l, 0.02]], (t) => 0.0105 * (1 - t * 0.6), i % 2 ? a : "#d8b9ae", 4, 5); } }
  if (kind === 2) { s.down(0, 0.02, 0, 0, 0, 0, 1.1, 0.92, 0.7).ball(0.085, a, 12, 8).up(); s.down(0.03, -0.045, 0.02, 0, 0, 0.1, 1, 0.62, 0.7).ball(0.062, a, 9, 6).up(); for (const x of [-0.033, 0.036]) s.down(x, 0.018, 0.055, 0, 0, 0, 1, 1.15, 0.4).ball(0.0215, "#5a3040", 8, 5).up(); for (let i = 0; i < 4; i++) s.down(-0.02 + i * 0.027, -0.083, 0.045).box(0.014, 0.022, 0.012, "#f3e0d2").up(); } return s.up();
}
/** A small place dug into the wall, with a candle in it: light in three flat rings, as one would paint it. `flame` says where the wick is. */
export const NICHE = { w: 0.34, h: 0.42, flame: [-0.055, 0.112, 0.05] as P3 };
export function niche(s: Shape, lit: Shape): Shape {
  const { w, h, flame } = NICHE; lit.plate((o) => { const W = w / 2, top = h - W; o.moveTo(-W, 0); o.lineTo(W, 0); o.lineTo(W, top); o.absellipse(0, top, W, W * 0.92, 0, Math.PI, false, 0); }, 0.004, "#7a3b3a", 0, 14);
  const ring = (r: number, c: string, z: number) => { lit.down(flame[0], flame[1] + 0.035, z).plate((o) => { for (let i = 0; i <= 26; i++) { const a = (i / 26) * TURN, k = r * (1 + 0.05 * Math.sin(a * 5 + r * 30)), x = Math.max(-w / 2 - flame[0] + 0.004, Math.min(w / 2 - flame[0] - 0.004, Math.cos(a) * k)), y = Math.max(-flame[1] - 0.033, Math.sin(a) * k * 1.1); if (i) o.lineTo(x, y); else o.moveTo(x, y); } }, 0.002, c).up(); }; ring(0.17, "#a8503a", 0.004); ring(0.115, "#d9743f", 0.007); ring(0.068, "#ffae57", 0.01);
  const edge: P3[] = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * (1 - i / 16), W = w / 2 + 0.012; edge.push([Math.cos(a) * W, h - w / 2 + Math.sin(a) * W * 0.92, 0.02]); } s.rope([[-w / 2 - 0.012, -0.01, 0.02], ...edge, [w / 2 + 0.012, -0.01, 0.02]], (t) => 0.021 + 0.005 * Math.sin(t * 40), (p) => (Math.sin(p.x * 60 + p.y * 40) > 0.2 ? "#8a5048" : "#73413f"), 7, 40); s.down(0, -0.012, 0.045, 0, 0, 0.01).box(w + 0.09, 0.03, 0.12, WOOD.light).up();
  s.down(flame[0], 0, flame[2]).stick(0.05, 0.053, 0.011, BRASS.mid, 14).stick(0.0235, 0.022, 0.085, "#fff0d8", 10).up(); s.rope([[flame[0] - 0.016, 0.086, flame[2] + 0.014], [flame[0] - 0.023, 0.06, flame[2] + 0.018], [flame[0] - 0.024, 0.035, flame[2] + 0.018]], (t) => 0.0065 + 0.003 * t, "#fff8e8", 5, 6); s.down(0.068, 0.0, 0.052).pot([[0, 0], [0.034, 0], [0.041, 0.02], [0.038, 0.056], [0.026, 0.07], [0.029, 0.08], [0, 0.08]], "#6f9fb8", 12).up(); s.down(0.068, 0.092, 0.052).stick(0.021, 0.019, 0.024, "#c4855a", 9).up(); return s;
}
/** A mushroom family. */
export function mushrooms(s: Shape, n: number, seed: number, cap = "#ff8f7b", glowing = false): Shape { const r = seeded(seed); for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 0.2, z = (r() - 0.5) * 0.09, h = 0.05 + r() * 0.075, q = 0.026 + r() * 0.024; s.rope([[x, 0, z], [x + (r() - 0.5) * 0.02, h * 0.6, z], [x + (r() - 0.5) * 0.03, h, z]], 0.0085, "#f6e3cf", 4, 3); s.down(x, h, z, (r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3).pot([[0, -0.004], [q * 0.94, -0.004], [q, 0.004], [q * 0.76, q * 0.54], [0, q * 0.86]], (p) => (p.y < 0.001 ? "#ffe6cf" : glowing ? "#a8f0e0" : cap), 9).up(); if (!glowing) for (let j = 0; j < 3; j++) s.down(x + Math.cos(j * 2.1) * q * 0.5, h + q * 0.62, z + Math.sin(j * 2.1) * q * 0.5).ball(0.0058, "#fff0dc", 4, 3).up(); } return s; }
/** A ladder of two poles, from y = 0 up. */
export function ladder(s: Shape, h: number, w = 0.34): Shape { for (const q of [-1, 1]) s.rope([[q * w * 0.54, 0, 0], [q * w * 0.51, h * 0.5, 0.008], [q * w * 0.47, h, 0]], 0.0235, WOOD.warm, 8, 8); const n = Math.round(h / 0.215); for (let i = 0; i < n; i++) { const y = 0.14 + i * 0.215; s.down(-w * 0.58, y, 0.004, 0, 0, -Math.PI / 2 + 0.02 * Math.sin(i * 5)).stick(0.0165, 0.0155, w * 1.16, i % 2 ? WOOD.light : "#b97a54", 7).up(); for (const q of [-1, 1]) s.down(q * w * 0.52, y, 0.004, 0, 0, 0.5).box(0.052, 0.018, 0.058, "#e6c79c").up(); } return s; }
/** A crate of slats. */
export function crate(s: Shape, w: number, h: number, d: number, colour = WOOD.warm): Shape { s.down(0, h / 2, 0).box(w - 0.03, h - 0.02, d - 0.03, "#4a2a40").up(); const n = 3; for (let i = 0; i < n; i++) { const y = h * ((i + 0.5) / n), c = mixed(colour, i % 2 ? "#ffd0a0" : "#5a3350", 0.12); for (const q of [1, -1]) { s.down(0, y, q * (d / 2 - 0.008), 0, q > 0 ? 0 : Math.PI, 0); plank(s, w, h / n - 0.018, 0.018, c, { seed: i + 2, grain: 2, long: "x" }); s.up(); s.down(q * (w / 2 - 0.008), y, 0).box(0.018, h / n - 0.018, d - 0.01, c).up(); } } for (const x of [-1, 1]) for (const z of [-1, 1]) s.down(x * (w / 2 - 0.02), h / 2, z * (d / 2 - 0.004)).box(0.04, h, 0.03, mixed(colour, "#5a3350", 0.35)).up(); for (let i = 0; i < 3; i++) s.down(0, h + 0.006, d * ((i - 1) / 3)).box(w + 0.02, 0.022, d / 3 - 0.012, i % 2 ? WOOD.light : "#b97a54").up(); return s; }
/** A round carpet of rings. */
export function rug(s: Shape, r: number): Shape { const c = ["#7a4a9c", "#e2707c", "#fbe3c0", "#5f3f8c", "#eda43f", "#7a4a9c", "#fbe3c0", "#d4607a"]; const was = s.rough; s.rough = 0; c.forEach((q, i) => { const k = 1 - i * 0.115; s.pot([[r * k, 0.004 + i * 0.0014], [r * (k - 0.116), 0.0052 + i * 0.0014]], (p) => (i === 1 || i === 4 ? (Math.sin(Math.atan2(p.z, p.x) * 30) > 0 ? q : mixed(q, "#fff0d8", 0.35)) : q), 44); }); for (let i = 0; i < 60; i++) { const a = (i / 60) * TURN, at = (k: number, e: number): P3 => [Math.cos(a + e) * r * k, 0.005, Math.sin(a + e) * r * k]; s.add(flat([at(0.995, -0.007), at(0.995, 0.007), at(1.05, 0.007), at(1.05, -0.007)]), "#fbe3c0", { rough: 0 }); } s.rough = was; return s; }

// ── light and weight, shared by both places ──────────────────────────────

type Lit = { lamp: Vector4; lampCol: Color; sun: Vector3; lit: Color; shade: Color; rimTo: Vector3; rim: Color; back: Vector3; backCol: Color };
const LIT = ["lamp", "lampCol", "sun", "lit", "shade", "rimTo", "rim", "back", "backCol"] as const;
type Lender = { all: { [K in keyof Lit]: { value: Lit[K] } }; was: Lit; on: Set<Lent>; list: Lent[]; eye: Vector3 };
const LENDERS = new WeakMap<Air, Lender>();
/**
 * The whole country shares one evening and one lamp. A place may have its own for as long as the camera is there: how
 * much of it is asked before every picture, so whatever way the camera leaves, Home gets back exactly what it had.
 */
export class Lent {
  readonly mine: Lit;
  constructor(stage: { light: Light; air: Air; scene: Object3D }, readonly what: readonly (keyof Lit)[], readonly much: (camera: Vector3) => number) {
    const l = stage.light.u, a = stage.air.u, all: Lender["all"] = { lamp: a.uLamp, lampCol: a.uLampCol, sun: l.uSun, lit: l.uLit, shade: l.uShade, rimTo: l.uRimTo, rim: l.uRim, back: a.uBack, backCol: a.uBackCol }, copy = (): Lit => ({ lamp: all.lamp.value.clone(), lampCol: all.lampCol.value.clone(), sun: all.sun.value.clone(), lit: all.lit.value.clone(), shade: all.shade.value.clone(), rimTo: all.rimTo.value.clone(), rim: all.rim.value.clone(), back: all.back.value.clone(), backCol: all.backCol.value.clone() });
    this.mine = copy(); let k = LENDERS.get(stage.air);
    if (!k) {
      const keeper = (k = { all, was: copy(), on: new Set(), list: [], eye: new Vector3() }), g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(9), 3)); const m = new Mesh(g, new ShaderMaterial({ colorWrite: false, depthWrite: false, depthTest: false, vertexShader: "void main(){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }", fragmentShader: "void main(){ gl_FragColor = vec4(0.0); }" }));
      m.frustumCulled = false; m.renderOrder = -99; m.onBeforeRender = (_r, _s, camera) => Lent.turn(keeper, camera.getWorldPosition(keeper.eye)); stage.scene.add(m); LENDERS.set(stage.air, k);
    }
    k.list.push(this);
  }
  private static turn(k: Lender, eye: Vector3) {
    const put = (to: Lit) => { for (const w of LIT) (k.all[w].value as Color).copy(to[w] as Color); }, take = (to: Lit) => { for (const w of LIT) (to[w] as Color).copy(k.all[w].value as Color); };
    const had = k.on.size > 0; if (!had) { let any = false; for (const l of k.list) any ||= l.much(eye) > 0; if (!any) return; take(k.was); }
    put(k.was); k.on.clear(); for (const l of k.list) { const q = Math.min(1, l.much(eye)); if (q <= 0) continue; k.on.add(l); for (const w of l.what) (k.all[w].value as Color).lerp(l.mine[w] as Color, q); }
  }
}

/**
 * What the mirror sees of him: a second, tiny picture, taken from the glass, so the reflection has his own hair and his
 * own clothes and turns as he turns. The glass makes it soft and plum. Thirty times a second is plenty for that.
 */
export class Twin {
  /** How much of the world is in it, in heights of a person, and how high above his middle it looks. */
  static readonly TALL = 1.07; static readonly WIDE = 0.95; private static readonly UP = 0.12;
  readonly target = new WebGLRenderTarget(256, 288, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  private readonly eye = new PerspectiveCamera((2 * Math.atan(Twin.TALL / 2 / 2.4) * 180) / Math.PI, Twin.WIDE / Twin.TALL, 0.3, 6); private next = 0;
  private readonly sun = new Vector3(); private readonly here = new Vector3();
  constructor(private readonly gl: WebGLRenderer, private readonly light: Light) {}
  /** `from` is where the glass is, `t` the clock. The light comes from the glass, so what he sees of himself is never in the shade. */
  take(me: Actor, from: Vector3, t: number) {
    if (t < this.next && t > this.next - 1) return; this.next = t + 0.032; const { gl, eye } = this, p = me.root.position, dx = from.x - p.x, dz = from.z - p.z, k = 2.4 / Math.max(0.05, Math.hypot(dx, dz)), y = p.y + Twin.UP;
    eye.position.set(p.x + dx * k, y, p.z + dz * k); eye.lookAt(p.x, y, p.z); eye.updateMatrixWorld(true); const was = gl.getRenderTarget(), line = me.line.visible, u = this.light.u, on = u.uShadowOn.value; me.line.visible = false; this.sun.copy(u.uSun.value); u.uShadowOn.value = 0; u.uSun.value.copy(this.here.set(dx * 0.8 - dz * 0.4, 0.42 * Math.hypot(dx, dz), dz * 0.8 + dx * 0.4).normalize());
    gl.setRenderTarget(this.target); gl.clear(true, true, false); gl.render(me.root, eye); gl.setRenderTarget(was); me.line.visible = line; u.uShadowOn.value = on; u.uSun.value.copy(this.sun);
  }
}

/** Something that hangs and swings: it lags behind whatever carries it. */
export class Swing {
  a = 0; b = 0; private va = 0; private vb = 0; private readonly was = new Vector3(); private readonly v = new Vector3(); private fresh = true;
  constructor(private readonly long = 0.3, private readonly damp = 2.2) {}
  step(at: Vector3, dt: number) {
    if (this.fresh || dt <= 0) { this.was.copy(at); this.v.set(0, 0, 0); this.fresh = false; return; } const h = Math.min(dt, 0.04), vx = clamp((at.x - this.was.x) / h, -4, 4), vz = clamp((at.z - this.was.z) / h, -4, 4), ax = clamp((vx - this.v.x) / h, -14, 14), az = clamp((vz - this.v.z) / h, -14, 14); this.was.copy(at); this.v.set(vx, 0, vz);
    const w = 5.2 / this.long; this.va += (-w * Math.sin(this.a) - (ax / this.long) * 0.32 - this.damp * this.va) * h; this.vb += (-w * Math.sin(this.b) + (az / this.long) * 0.32 - this.damp * this.vb) * h; this.a = clamp(this.a + this.va * h, -1.1, 1.1); this.b = clamp(this.b + this.vb * h, -1.1, 1.1);
  }
  push(a: number, b = 0) { this.va += a; this.vb += b; }
  loose() { this.fresh = true; }
}
