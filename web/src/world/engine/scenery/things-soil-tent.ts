/**
 * THINGS OF HIS CAMP AND OF THE BURROW: what he uses with his hands. Every one is drawn into a `Shape`, stands on
 * y = 0 and looks along +z, so a place only says where it goes. One unit is as tall as a person.
 */
import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, FrontSide, Group, Mesh, OneFactor, ShaderMaterial, SrcColorFactor, Vector3, ZeroFactor, type Object3D,
} from "three";
import type { Light } from "../ink";
import { inkLine, paint, type Air } from "../paper";
import { noise, seeded, Shape, type Paint } from "../shape";

export type P3 = [number, number, number];
/** Once round. An ellipse drawn a hair further than this is no ellipse at all. */
const TURN = Math.PI * 2;
const C1 = new Color(), C2 = new Color();
export const mixed = (a: string, b: string, k: number) => "#" + C1.set(a).lerp(C2.set(b), Math.max(0, Math.min(1, k))).getHexString();
export const WOOD = { dark: "#6b4059", mid: "#8d5546", warm: "#a5654a", light: "#c4855a", end: "#e3b48a" }, IRON = { dark: "#3b3552", mid: "#5d5678", light: "#8f86ad" }, BRASS = { dark: "#b9692f", mid: "#eda43f", light: "#ffd57c" };

// ── how a shape gets into the picture ────────────────────────────────────

/** Paints shapes with the light of this evening. Things near the eye get ink, small far ones do not. */
export class Bench {
  constructor(readonly light: Light, readonly air: Air) {}
  put(s: Shape, into: Object3D, o: { ink?: number; glow?: number; shadow?: boolean; fog?: number; casts?: boolean } = {}): Mesh {
    const g = s.geometry(), m = new Mesh(g, paint(this.light, this.air, { shadow: o.shadow, fog: o.fog, glow: o.glow })); into.add(m);
    if (o.ink !== 0) { const l = new Mesh(g, inkLine(this.light, this.air, o.ink ?? 1.25)); into.add(l); if (o.casts) l.layers.enable(1); }
    return m;
  }
  /** A part that moves by itself, in a group of its own. */
  part(into: Object3D, at: P3, draw: (s: Shape) => void, o: Parameters<Bench["put"]>[2] & { rough?: number } = {}): Group {
    const g = new Group(), s = new Shape(o.rough ?? 0.003); draw(s); this.put(s, g, o); g.position.set(...at); into.add(g); return g;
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
import { ExtrudeGeometry, Shape as Outline } from "three";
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
import { ConeGeometry } from "three";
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
export function disc(s: Shape, r = 0.05, colour = BRASS.mid, o: { thick?: number; mark?: "star" | "leaf" | "ring" } = {}): Shape {
  const t = o.thick ?? 0.013, hi = mixed(colour, "#fff3cf", 0.55), lo = mixed(colour, "#7a3352", 0.3); s.pot([[0, -t / 2], [r * 0.94, -t / 2], [r, -t * 0.2], [r, t * 0.2], [r * 0.94, t / 2], [r * 0.8, t / 2], [r * 0.76, t * 0.34], [0, t * 0.34]].flatMap((q, i, all) => (i ? [q as [number, number]] : [[0, -t * 0.34], [r * 0.76, -t * 0.34], [r * 0.8, -t / 2]] as [number, number][])).filter((q) => q[1] !== -t / 2 || q[0] >= r * 0.8), (p) => (Math.abs(p.y) > t * 0.35 && Math.hypot(p.x, p.z) > r * 0.78 ? hi : Math.abs(p.y) < t * 0.3 ? lo : colour), 18);
  const was = s.rough; s.rough = 0; for (const side of [0, 1]) { if (side) s.down(0, 0, 0, Math.PI, 0, 0); if (o.mark === "star") for (let i = 0; i < 5; i++) s.down(0, t * 0.36, 0, 0, i * 1.2566, 0).down(0, 0, r * 0.25, 1.5708, 0, 0).plate((q) => { q.moveTo(0, -r * 0.32); q.lineTo(r * 0.13, 0); q.lineTo(0, r * 0.32); q.lineTo(-r * 0.13, 0); }, 0.003, hi).up().up(); if (o.mark === "leaf") s.down(0, t * 0.38, r * 0.45, -1.5708, 0, 0).plate((q) => { q.moveTo(0, 0); q.quadraticCurveTo(r * 0.5, r * 0.45, 0, r * 0.9); q.quadraticCurveTo(-r * 0.5, r * 0.45, 0, 0); }, 0.003, hi, 0, 6).up(); if (side) s.up(); } s.rough = was; return s;
}
/** Wicker: rings of willow, each second one darker, with a rim. */
export function basket(s: Shape, r0: number, r1: number, h: number, o: { handle?: boolean; a?: string; b?: string } = {}): Shape {
  const n = Math.max(4, Math.round(h / 0.026)), a = o.a ?? "#d79a5c", b = o.b ?? "#a8643f", ring = (r: number, y: number, t: number, c: string, k: number) => s.rope(Array.from({ length: 13 }, (_, i) => { const q = (i / 12) * 6.2832, w = 1 + 0.012 * Math.sin(q * 12 + k * 3.14); return [Math.cos(q) * r * w, y, Math.sin(q) * r * w] as P3; }), t, (p) => (Math.sin(Math.atan2(p.z, p.x) * 12 + k * 3.14) > 0 ? c : mixed(c, "#6b3a44", 0.3)), 6, 30);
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
  const q = seeded(12), was = s.rough; s.rough = 0; for (let i = 0; i < 30; i++) { const a = q() * 6.283, l = 0.03 + q() * 0.045; s.down(Math.cos(a) * r * 0.985, Math.sin(a) * r * 0.985, (q() - 0.5) * 0.08, 0, 0, a - 1.57 + (q() - 0.5) * 1.1).stick(0.0042, 0.0012, l, q() < 0.5 ? "#f0c680" : "#c98d4c", 4).up(); } s.rough = was;
  for (const [a, b] of [[0.5, 3.7], [2.0, 5.3]] as const) s.rope([[Math.cos(a) * r * 1.005, Math.sin(a) * r * 1.005, 0.058], [Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, 0], [Math.cos(a) * r * 1.005, Math.sin(a) * r * 1.005, -0.058]], 0.006, "#8d5546", 4, 6), void b; return s;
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
  s.down(0, r * 0.96, 0, Math.PI / 2, 0, 0); s.pot([[0, -l / 2], [r * 0.9, -l / 2], [r, -l / 2 + 0.02], [r * 1.01, 0], [r, l / 2 - 0.02], [r * 0.9, l / 2], [0, l / 2]], (p) => { const q = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x); return Math.abs(p.y) > l * 0.46 ? "#e4b268" : Math.sin(a * 9 + p.y * 30) > 0.3 ? "#d29c55" : q > 0 ? "#dda85f" : "#dda85f"; }, 30);
  const was = s.rough; s.rough = 0.002; s.rope(Array.from({ length: 30 }, (_, i) => { const a = i * 0.62, q = r * 0.86 * (1 - i / 31); return [Math.cos(a) * q, l / 2 + 0.002, Math.sin(a) * q] as P3; }), 0.0075, "#b9803f", 5, 90); for (const y of [-0.28, 0.28]) s.down(0, l * y, 0).pot([[r * 1.012, -0.007], [r * 1.018, 0], [r * 1.012, 0.007]], "#8d5546", 30).up(); s.up();
  const q = seeded(4); for (let i = 0; i < 16; i++) { const a = q() * 6.283; s.down(Math.cos(a) * r, r * 0.96 + Math.sin(a) * r, (q() - 0.5) * l * 0.8, 0, 0, a - 1.57 + (q() - 0.5)).stick(0.0042, 0.001, 0.03 + q() * 0.035, "#f0c680", 4).up(); } s.rough = was; return s;
}
void noise;
