/**
 * HIS TENT AND THE ROW: eleven stations along one path, one for each thing an owner may decide. The camera flies from one
 * to the next, he runs there and uses what stands there with his hands, and the thing answers. What is not in front rests:
 * a little smaller, and calm. The page writes the words; here there is only the picture.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, Quaternion, ShaderMaterial, Vector3, type Object3D } from "three";
import type { Actor } from "../actor";
import type { Facts } from "../api";
import type { Corner, Stand, Tools } from "../corner";
import { ease, Film, type Script } from "../film";
import { Puffs, Trail } from "../fx";
import { field, flame, glow, meadow, sparks, type Blade } from "../paper";
import { flowers, lantern, pennant, tent } from "../props";
import { noise, seeded, Shape } from "../shape";
import type { Shot } from "../stage";
import { clamp, smooth, Spring } from "../turn";
import { blend, EDGE, ground, SUNK, trodden, turf } from "./land";
import {
  arrow, barrel, basket, hay, Bench, birdBody, birdWing, BOW, bowLimb, card, cord, disc, easel, gatePost, gateWing, GLASS, HOOKS, horn, ironLantern, kettle, key, keyBoard, keyRing, lockBody, lockBow, loft, mirrorFrame, mixed, much, onCord, overCloth, plank, pole, shadeOf, slab, sleepingCat, stall, stone, straw, tripod, trunk, trunkLid, washing, WOOD, type P3,
} from "./things-soil-tent";

/** The stations, from left to right. */
export const ROW = ["mirror", "gate", "stall", "bow", "bird", "keys", "letter", "net", "lamp", "bell", "box"] as const;
type Id = (typeof ROW)[number];
const X0 = 8.2, STEP = 2.2, END = X0 + STEP * (ROW.length - 1), xOf = (id: string) => X0 + Math.max(0, ROW.indexOf(id as Id)) * STEP;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

/** One station. Its group stands on the path; `k` says how much it is awake. */
type Stop = {
  id: Id; x: number; g: Group; near: Group; k: Spring; stand: Stand;
  /** Where the camera looks (to the side of the middle), from which side, and how wide the picture must be. */
  view: { c: number; yaw: number; need?: number; up?: number };
  /** Its own light: where, how far it reaches. */
  lamp?: [number, number, number, number]; lampTo?: string;
  step?: (dt: number, t: number, k: number) => void;
  /** What he does here once he has arrived. */
  act?: (me: Actor) => Script;
  /** Takes back what he was given. */
  away?: (me: Actor | null) => void;
};

/** Something that hangs and swings: it lags behind whatever carries it. */
class Swing {
  a = 0; b = 0; private va = 0; private vb = 0; private readonly was = V(); private readonly v = V(); private fresh = true;
  constructor(private readonly long = 0.3, private readonly damp = 2.2) {}
  step(at: Vector3, dt: number) {
    if (this.fresh || dt <= 0) { this.was.copy(at); this.v.set(0, 0, 0); this.fresh = false; return; } const h = Math.min(dt, 0.04), vx = clamp((at.x - this.was.x) / h, -4, 4), vz = clamp((at.z - this.was.z) / h, -4, 4), ax = clamp((vx - this.v.x) / h, -14, 14), az = clamp((vz - this.v.z) / h, -14, 14); this.was.copy(at); this.v.set(vx, 0, vz);
    const w = 5.2 / this.long; this.va += (-w * Math.sin(this.a) - (ax / this.long) * 0.32 - this.damp * this.va) * h; this.vb += (-w * Math.sin(this.b) + (az / this.long) * 0.32 - this.damp * this.vb) * h; this.a = clamp(this.a + this.va * h, -1.1, 1.1); this.b = clamp(this.b + this.vb * h, -1.1, 1.1);
  }
  push(a: number, b = 0) { this.va += a; this.vb += b; }
  loose() { this.fresh = true; }
}

/** The glass of the mirror: what stands before it, as soft fields of plum and rose. It never shows a face. */
function mirrorGlass(uTime: { value: number }): Mesh {
  const { w, y0, y1, top } = GLASS, pts: number[] = [0, 0.65, 0], ix: number[] = [], n = 40; const add = (x: number, y: number) => { pts.push(x, y, 0); };
  add(-w, y0); add(w, y0); add(w, y1); for (let i = 1; i < n; i++) { const a = (i / n) * Math.PI; add(Math.cos(a) * w, y1 + Math.sin(a) * (top - y1)); } add(-w, y1); const m = pts.length / 3 - 1; for (let i = 1; i <= m; i++) ix.push(0, i, i === m ? 1 : i + 1);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3)); g.setIndex(ix);
  return new Mesh(g, new ShaderMaterial({ uniforms: { uTime, uMe: { value: V(-0.02, 0, 1) }, uTilt: { value: 0 } }, side: DoubleSide,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uTime, uTilt; uniform vec3 uMe; varying vec2 vP;
      float oval(vec2 p, vec2 c, vec2 r){ return length((p - c) / r) - 1.0; }
      void main(){ vec2 p = vP; p.x += 0.006 * sin(p.y * 17.0 + uTime * 0.7); float s = 0.16;
        vec3 sky = mix(vec3(0.92, 0.55, 0.55), vec3(0.47, 0.30, 0.66), smoothstep(0.40, 0.98, p.y)), c = sky; c = mix(c, vec3(1.0, 0.78, 0.56), smoothstep(1.2, 0.0, oval(p, vec2(0.15, 0.72), vec2(0.24, 0.30))) * 0.75);
        c = mix(c, vec3(0.38, 0.22, 0.52), smoothstep(0.02, -0.02, p.y - 0.47 - 0.03 * sin(p.x * 9.0))); c = mix(c, vec3(0.86, 0.62, 0.62), smoothstep(0.03, -0.03, abs(p.y - 0.30) - 0.045) * 0.8);
        vec2 q = p - vec2(uMe.x, uMe.y); vec3 dark = vec3(0.24, 0.14, 0.40), coat = vec3(0.50, 0.30, 0.62), skin = vec3(0.98, 0.70, 0.62), scarf = vec3(1.0, 0.52, 0.48);
        float legs = min(oval(q, vec2(-0.045, 0.34), vec2(0.045, 0.2)), oval(q, vec2(0.05, 0.34), vec2(0.045, 0.2))), body = min(oval(q, vec2(0.0, 0.56), vec2(0.115, 0.17)), oval(q, vec2(0.0, 0.45), vec2(0.14, 0.10)));
        c = mix(c, dark, smoothstep(s, -s, legs) * uMe.z); c = mix(c, coat, smoothstep(s, -s, body) * uMe.z); c = mix(c, vec3(0.30, 0.17, 0.44), smoothstep(s, -s, oval(q, vec2(0.0, 0.56), vec2(0.035, 0.15))) * uMe.z * 0.8);
        c = mix(c, skin, smoothstep(s, -s, oval(q, vec2(0.0, 0.79), vec2(0.066, 0.078))) * uMe.z); c = mix(c, dark, smoothstep(s, -s, min(oval(q, vec2(0.0, 0.86), vec2(0.088, 0.062)), oval(q, vec2(0.055, 0.82), vec2(0.03, 0.06)))) * uMe.z); c = mix(c, scarf, smoothstep(s, -s, oval(q, vec2(0.0, 0.692), vec2(0.075, 0.034))) * uMe.z);
        float d = p.x * 0.9 + p.y - 0.62 - uTilt * 1.6 - 0.05 * sin(uTime * 0.31), streak = step(abs(d), 0.055) + 0.6 * step(abs(d - 0.12), 0.016); c = mix(c, vec3(1.0, 0.93, 0.88), streak * 0.26);
        float w = fract(uTime * 0.13) * 4.0 - 1.0; c += vec3(1.0, 0.9, 0.8) * smoothstep(0.05, 0.0, abs(d - w)) * 0.35; float e = min(${w.toFixed(3)} - abs(p.x), p.y - ${y0.toFixed(3)}); c *= 0.72 + 0.28 * smoothstep(0.0, 0.05, e); gl_FragColor = vec4(c, 1.0); }` }));
}
/** Light lying on the ground, strongest where it begins. */
function lightOn(geometry: BufferGeometry, colour: string): Mesh {
  return new Mesh(geometry, new ShaderMaterial({ uniforms: { uCol: { value: new Color(colour) }, uMuch: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, vertexShader: `varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, vertexColors: true, fragmentShader: `uniform vec3 uCol; uniform float uMuch; varying vec3 vC; void main(){ gl_FragColor = vec4(uCol * vC.r * uMuch, 0.0); }` }));
}

export class Tent implements Corner {
  readonly group = new Group(); readonly box = { x: (X0 + END) / 2 + 1, y: 0.9, w: (END - X0) / 2 + 2.4, h: 3 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  /** Every station that is built already; the others follow one by one, so nobody waits for them. */
  readonly stops = new Map<Id, Stop>(); private readonly todo: Id[] = [...ROW]; private readonly posts: { g: Group; x: number; swing: Swing; light: Mesh }[] = []; private readonly grass: { g: Group; m: Mesh; n: number; x: number }[] = []; private readonly far: { g: Group; x0: number; x1: number }[] = [];
  private readonly bench: Bench; private readonly dust: Puffs; private front: Id | "" = ""; private spot = ""; private facts: Facts["tent"] = { front: "", locks: [null, null] };
  private me: Actor | null = null; private here = false; private film: Film | null = null; private owned: (() => void)[] = []; private t = 0; private slim = false;
  /** The one lamp all paint shares: whose it is while the camera is here, and what it was before. */
  private readonly lamp0 = { v: [0, 0, 0, 0] as [number, number, number, number], c: new Color(), kept: false };

  constructor(private readonly tools: Tools) {
    const { light, air } = tools.stage; this.bench = new Bench(light, air); this.dust = new Puffs(air, 48); this.group.add(this.dust.mesh); this.slim = !tools.wide();
    this.country(); this.lamps(); this.build("mirror"); this.build("gate");
  }

  // ── the country goes on ───────────────────────────────────────────────
  /** The meadow of Home ends a few steps to the right of the tent, so the row brings its own: the same ground, the same hills, and a forest where the path goes in. */
  private country() {
    const { light, air } = this.tools.stage, X1 = 14, X2 = X1 + 24, Z0 = -11.6, PATH = /* glsl */ `float trod(vec2 p){ float c = 0.07 * sin(p.x * 0.9) + 0.03 * sin(p.x * 2.3 + 1.0), w = 0.34 + 0.05 * sin(p.x * 1.7 + 0.6) + 0.02 * sin(p.x * 4.1); return abs(p.y - c) / w; }`;
    const floor = new Group(), s = new Shape(0); s.sheet(94, 34, (u, v) => { const x = X1 - 0.02 + (X2 - X1) * u, z = EDGE + (Z0 - EDGE) * v ** 1.7; return [x, ground(x, z), z]; }, "#ffffff");
    const m = new Mesh(s.geometry(), field(light, air, { path: PATH, patches: ["#4f3380", "#66408a", "#834a90"], dust: ["#dba695", "#f6d9b6"] })); m.renderOrder = -4; floor.add(m);
    // What is under the grass, for a broad picture and for the flight down to the money.
    const e = new Shape(0), layer = (x: number, y: number) => { const d = -y + 0.35 * noise(x * 0.5, 2) + 0.1 * noise(x * 2, 5); return d < 0.34 ? "#4a2a55" : d < 1.5 ? "#8a4a34" : d < 3.4 ? "#74392c" : d < 6.8 ? "#5a2c2c" : "#40203a"; }, r0 = seeded(41);
    e.sheet(90, 44, (u, v) => { const x = X1 - 0.02 + (X2 - X1) * u, y0 = ground(x, EDGE); return [x, y0 - 10.9 * v ** 1.5, EDGE + 0.03 * noise(x * 4, v * 40)]; }, (p) => layer(p.x, p.y)); for (let i = 0; i < 46; i++) { const x = X1 + r0() * (X2 - X1), y = -0.5 - r0() * 5, q = 0.05 + r0() ** 2 * 0.2; e.down(x, y, EDGE + 0.012, 0, 0, r0() * 3, 1, 0.72, 0.35).ball(q, blend(layer(x, y), ["#d59a76", "#b98a94", "#8c6b8f"][i % 3]!, 0.55), 9, 6).up(); }
    e.rough = 0.004; for (let i = 0; i < 20; i++) { const x = X1 + r0() * (X2 - X1), L = 0.5 + r0() * 1.4, d = r0() < 0.5 ? -1 : 1; e.rope([[x, ground(x, EDGE) - 0.06, EDGE + 0.01], [x + d * 0.08, -L * 0.4, EDGE + 0.05], [x + d * 0.3 * r0(), -L * 0.75, EDGE + 0.04], [x + d * 0.42, -L, EDGE + 0.01]], (t) => 0.024 * (1 - t * 0.8), "#a86f58", 5, 9); }
    this.bench.put(e, floor, { ink: 0, fog: 0 }); this.group.add(floor); this.far.push({ g: floor, x0: X1, x1: X2 });
    // The two nearest ridges go on where those of Home stop, on the same line.
    const hills = new Shape(0), ridge = (z: number, y: number, amp: number, f: number, seed: number, top: string, foot: string, x0: number, x1: number, trees: number) => {
      const sink = 3 + -z * 0.17, line = (x: number) => { const q = (x - SUNK * -z) / sink; return y + amp * (noise(x * f + seed, seed) * 0.7 + noise(x * f * 2.3 + seed, 1) * 0.3 + 0.35) * (1 - 0.92 * Math.exp(-q * q)) - amp * 0.35; };
      hills.sheet(40, 5, (u, v) => { const x = x0 + (x1 - x0) * u; return [x, line(x) - v ** 1.4 * (y + amp + 2.4), z + v * 0.4]; }, (p) => blend(top, foot, smooth(0, 1.7 + y * 0.35, line(p.x) - p.y))); this.trees(hills, trees, seed, () => { const x = x0 + r0() * (x1 - x0); return [x, line(x) - 0.08, z + 0.05]; }, top, 0.6 + -z * 0.05);
    };
    ridge(-29, 0.8, 1.5, 0.13, 5.1, "#a25a97", "#e58c8c", 30.8, 60, 12); ridge(-20, 0.4, 0.95, 0.17, 8.4, "#7d4691", "#c06d96", 24.9, 58, 16); ridge(-12.5, 0.12, 0.45, 0.24, 3.7, "#5d3985", "#8d4f92", 20.1, 54, 14);
    // The forest at the end, three rows deep, bending towards the path.
    ([[46, "#8a4d95", "#c87398", 2.2, 5], [40, "#6a3f8c", "#9a5695", 1.7, 11], [35.5, "#4a2f78", "#66407f", 1.25, 23]] as const).forEach(([R, top, foot, h, seed], j) => { const at = (u: number): [number, number] => { const a = 0.5 + u * 1.25; return [X0 + Math.sin(a) * R, -Math.cos(a) * R * 0.9]; }, line = (u: number) => 0.25 + h * 0.4 * (0.6 + 0.4 * noise(u * 9 + seed, seed)); hills.sheet(36, 3, (u, v) => { const [x, z] = at(u); return [x, line(u) * (1 - v) - 0.8 * v, z]; }, (p) => blend(foot, top, smooth(-0.4, h * 0.5, p.y))); this.trees(hills, 16, seed, () => { const u = 0.18 + r0() * 0.82, [x, z] = at(u); return [x, line(u) - 0.12, z + 0.1]; }, top, h * (1.5 - j * 0.1)); });
    const hg = new Group(), hm = this.bench.put(hills, hg, { ink: 0, fog: 0 }); hm.renderOrder = -5; this.group.add(hg); this.far.push({ g: hg, x0: 14, x1: 70 });
    // Grass, in pieces of a few steps, so only what is seen costs anything.
    for (let i = 0; i < 5; i++) { const x0 = 13 + i * 4.6, m = this.sward(x0, x0 + 4.6, 640, 60 + i), g = new Group(); g.add(m); this.group.add(g); this.grass.push({ g, m, n: (m.geometry as unknown as { instanceCount: number }).instanceCount, x: x0 + 2.3 }); }
    const wild = new Shape(0), st = new Shape(0.003), r = seeded(78), kinds: [string, string][] = [["#fff3dc", "#ffb13c"], ["#ffd66b", "#e8783c"], ["#ffb3c4", "#fff0d8"], ["#d3c4ff", "#ffd66b"]];
    for (let i = 0; i < 66; i++) { const x = 13 + r() * 22, z = i % 3 ? -0.8 - r() ** 1.4 * 2.6 : 0.55 + r() * 0.5, c = kinds[Math.floor(r() * 4)]!; if (trodden(x, z) > 0.05) continue; flowers(wild, x, z, ground, { n: 3 + Math.floor(r() * 4), colour: c[0], heart: c[1], seed: i + 90, size: 0.62 + r() * 0.42 }); }
    for (let i = 0; i < 34; i++) { const x = 13 + r() * 22, z = 0.36 * (r() < 0.5 ? -1 : 1) * (1 + r() * 0.6), q = 0.016 + r() * 0.034; st.down(x, ground(x, z) + q * 0.2, z, r() * 3, r() * 3, 0, 1.15, 0.66, 1).ball(q, blend("#8c78a8", "#d8c2cf", r()), 7, 5).up(); }
    const w = new Group(); this.bench.put(wild, w, { ink: 0 }); this.bench.put(st, w, { ink: 1.1 }); this.group.add(w); this.far.push({ g: w, x0: 13, x1: 35 });
  }
  private trees(s: Shape, n: number, seed: number, at: () => P3, top: string, size: number) { const r = seeded(seed * 13 + 2), t = blend(top, "#2b1a52", 0.35); for (let i = 0; i < n; i++) { const [x, y, z] = at(), h = (0.42 + r() * 0.5) * size; s.down(x, y, z); for (let k = 0; k < 3; k++) s.down(0, h * (0.12 + k * 0.24), 0).stick(h * (0.24 - k * 0.055), 0.004, h * 0.42, blend(t, top, k * 0.2), 6).up(); s.up(); } }
  /** Grass in tufts, sown as the meadow of Home is, and left out where something stands. */
  private sward(x0: number, x1: number, tufts: number, seed: number): Mesh {
    const r = seeded(seed), out: Blade[] = [], ss = (x: number, a: number, b: number) => smooth(a, b, x);
    for (let i = 0; i < tufts; i++) {
      const z = EDGE - 0.03 - r() ** 1.7 * 7, x = x0 + r() * (x1 - x0), k = trodden(x, z); if (k > 0.3 || r() < k * 2 || this.taken(x, z)) continue;
      const patch = noise(x * 0.9 + 11, z * 1.3), front = ss(z, 0.75, EDGE), rim = ss(k, 0.02, 0.2); if (patch < -0.05 && r() < 0.8 - front * 0.7 - rim * 0.3) continue;
      const gold = ss(noise(x * 0.42 - 3, z * 0.5 + 1), -0.2, 0.5), base = turf(x, z), deep = ss(front, 0.25, 1), n = 4 + Math.floor(r() * 4), tall = (0.075 + 0.085 * r()) * (1 - rim * 0.45) * (1 + front * 0.75) * (1 + ss(-z, 1.5, 7) * 0.7) * (0.75 + 0.5 * ss(patch, -0.1, 0.6)), wide = 0.016 + front * 0.006 + ss(-z, 1.5, 6) * 0.014;
      const lit = blend(blend(base, "#e08aa6", 0.42), "#ffc286", gold * 0.62), tip = blend(lit, "#3d2560", deep * 0.72), root = blend(base, "#38205c", 0.06 + deep * 0.6);
      for (let j = 0; j < n; j++) { const q = (j / (n - 1) - 0.5) * 2, a = q >= 0 ? 0 : Math.PI, bx = x + q * 0.026 + (r() - 0.5) * 0.012, bz = z + (r() - 0.5) * 0.03; out.push({ x: bx, y: ground(bx, bz) - 0.006, z: bz, h: tall * (1 - 0.34 * Math.abs(q)) * (0.82 + r() * 0.3), w: wide * (0.8 + r() * 0.4), turn: a + (r() - 0.5) * 1.3, lean: Math.abs(q) * 0.72 + r() * 0.16, root, tip: blend(tip, r() < 0.5 ? lit : base, r() * 0.28) }); }
    }
    return meadow(this.tools.stage.light, this.tools.stage.air, out);
  }
  /** Where a station has its feet: no grass grows through a counter. */
  private taken(x: number, z: number) { const i = Math.round((x - X0) / STEP), q = x - (X0 + i * STEP), id = ROW[i]; if (z > 0.35 || z < -1) return false; const b = ({ gate: [0.16, -0.58, 0.75, 0.16], stall: [0.3, -0.5, 0.72, 0.32], bow: [0.82, -0.14, 0.34, 0.24], keys: [0.42, -0.42, 0.55, 0.12], letter: [0.42, -0.2, 0.3, 0.2], bell: [0.4, -0.4, 0.5, 0.14], box: [0.4, -0.05, 0.55, 0.3] } as Partial<Record<Id, [number, number, number, number]>>)[id as Id]; return !!b && Math.abs(q - b[0]) < b[2] && Math.abs(z - b[1]) < b[3]; }

  /** Low lamps beside the path, halfway between two stations. */
  private lamps() {
    const colours = ["#ffab4f", "#ff8f66", "#ffbe5c"]; for (let i = 0; i <= ROW.length; i++) {
      const x = X0 + STEP * (i - 0.5), z = -0.52, g = new Group(), s = new Shape(0.003), side = i % 2 ? -1 : 1, c = colours[i % 3]!; g.position.set(x, ground(x, z), z);
      pole(s, 0.024, 0.017, 0.86, WOOD.mid); s.rope([[0, 0.7, 0], [side * 0.05, 0.8, 0.02], [side * 0.15, 0.83, 0.05], [side * 0.2, 0.79, 0.07]], (t) => 0.014 * (1 - t * 0.45), WOOD.mid, 6, 9); for (let k = 0; k < 4; k++) stone(s, Math.cos(k * 1.7) * 0.05, 0.015, Math.sin(k * 1.7) * 0.05, 0.07, 0.05, 0.06, k % 2 ? "#8c78a8" : "#a892b4", k); this.bench.put(s, g, { ink: 1.2 });
      const h = new Group(); h.position.set(side * 0.2, 0.79, 0.07); const l = new Shape(0.001); lantern(l, 0, -0.17, 0, c, 0.92, 0.06); this.bench.put(l, h, { ink: 1.1, glow: 0.42 }); g.add(h); const w = glow(this.tools.stage.air, c, 0.42, { flicker: 0.07 }); w.position.y = -0.17; h.add(w); much(w, 0.42); this.group.add(g); const sw = new Swing(0.3, 0.5); this.posts.push({ g, x, swing: sw, light: w }); g.userData.hang = h;
    }
  }

  // ── building ──────────────────────────────────────────────────────────
  private build(id: Id) {
    if (this.stops.has(id)) return; const i = this.todo.indexOf(id); if (i >= 0) this.todo.splice(i, 1); const x = xOf(id), g = new Group(), near = new Group(); g.position.x = x; g.add(near); this.group.add(g);
    const s = { id, x, g, near, k: new Spring(0, 0, 6.5, 0.66), stand: { at: [x - 0.3, 0.5, 0.05], yaw: 0.5, does: "idle", mood: "calm", sees: null }, view: { c: 0, yaw: 0.05 } } as Stop; this.how[id]?.(s); this.stops.set(id, s);
  }
  private readonly how: Partial<Record<Id, (s: Stop) => void>> = { mirror: (s) => this.mirror(s), gate: (s) => this.gate(s), stall: (s) => this.stall(s), bow: (s) => this.bow(s), bird: (s) => this.bird(s), keys: (s) => this.keys(s) };
  /** The height of the ground at a place of a station. */
  private y(s: Stop, x: number, z: number) { return ground(s.x + x, z); }
  private still(s: Stop, draw: (q: Shape) => void, o: { ink?: number; glow?: number; into?: Group; rough?: number } = {}) { const q = new Shape(o.rough ?? 0.003); draw(q); return this.bench.put(q, o.into ?? s.g, { ink: o.ink ?? 1.3, glow: o.glow, shadow: true }); }
  private light(s: Stop, colour: string, size: number, at: P3, k = 0.45, o: { flicker?: number; hard?: number } = {}, into: Object3D = s.g) { const m = glow(this.tools.stage.air, colour, size, { flicker: o.flicker ?? 0.07, hard: o.hard ?? 2 }); m.position.set(...at); much(m, k); into.add(m); return m; }
  /** The long shade of big pieces, from a plain model of them. */
  private shade(s: Stop, draw: (q: Shape) => void) { const q = new Shape(0); draw(q); const m = shadeOf([{ g: q.geometry() }], (x, z) => ground(s.x + x, z)); s.g.add(m); return m; }
  private spotAt(s: Stop, name: string, at: Object3D | Vector3, r = 0) { this.points.set(name, at instanceof Vector3 ? at.clone().add(V(s.x)) : at); if (r) this.touch.set(name, { at: this.points.get(name)!, r }); }

  // ── his face and his clothes ──────────────────────────────────────────
  private mirror(s: Stop) {
    const { air } = this.tools.stage, { x } = s, ty = this.y(s, -0.8, -1.5); s.view = { c: 0.02, yaw: 0.05 }; s.stand = { at: [x - 0.2, 0.5, 0.06], yaw: 0.66, does: "think", mood: "calm", sees: V(x + 0.38, 0.86, 0) };
    const A: P3 = [-0.5, 1.2, -0.84], B: P3 = [1.28, 1.13, -0.92], bent: Parameters<typeof washing>[] = [] as never; void bent;
    this.still(s, (q) => { q.down(-0.8, ty, -1.52, 0, 0.32, 0, 1.24); tent(q); q.up(); q.down(B[0], this.y(s, B[0], B[2]), B[2]); pole(q, 0.026, 0.02, 1.24, WOOD.mid); q.up(); pennant(q, B[0], this.y(s, B[0], B[2]) + 1.2, B[2], "#ffc93c", 0.17); cord(q, A, B, 0.075, 0.0055); q.rope([[1.3, 1.18, -0.92], [1.5, 0.5, -0.86], [1.66, 0.0, -0.8]], 0.0055, "#e6c79c", 4, 6); });
    this.shade(s, (q) => { q.down(-0.8, ty, -1.52, 0, 0.32, 0, 1.24).add(prism(0.62, 0.96, 1.2), "#fff").up(); q.down(0.5, 0, -0.08, 0, -0.55, 0); q.down(0, 0.68, 0).box(0.66, 1.0, 0.05, "#fff").up(); for (const e of [-0.415, 0.415]) q.down(e, 0.42, 0).box(0.05, 0.84, 0.05, "#fff").up(); q.up(); q.down(-0.72, 0.14, 0.02, 0, 0.3, 0).box(0.6, 0.28, 0.33, "#fff").up(); });
    const door = this.light(s, "#ff9f45", 0.8, [-0.68, 0.5 + ty, -1.3], 0.5, { flicker: 0.05 }), inl = new Shape(0.001); lantern(inl, -0.62, 0.66 + ty, -1.12, "#ffa64a", 0.8, 0.3); this.bench.put(inl, s.near, { ink: 1, glow: 0.5 });
    // The line with his clothes on it.
    const w = new Shape(0.002), hang = (what: Parameters<typeof washing>[1], t: number, a: string, b: string) => { const p = onCord(A, B, 0.075, t); washing(w, what, p[0], p[1], p[2], 0.05 + (t - 0.5) * 0.3, a, b); }; hang("scarf", 0.44, "#f3b45a", "#d9694f"); hang("shirt", 0.26, "#f6dcc0", "#d4607a"); hang("hood", 0.76, "#7f6ac2", "#fff0d8"); hang("socks", 0.905, "#ef7f74", "#fff0d8"); this.bench.put(w, s.near, { ink: 1.15, shadow: false });
    // The mirror: posts that stand, a frame that swings between them.
    const mir = new Group(), swing = new Group(), fr = new Shape(0.002), po = new Shape(0.003); mir.position.set(0.52, this.y(s, 0.52, -0.08), -0.08); mir.rotation.y = -0.6; s.g.add(mir); mirrorFrame(fr, po); this.bench.put(po, mir, { ink: 1.3, shadow: true }); swing.position.y = 0.82; mir.add(swing); const inner = new Group(); inner.position.y = -0.82; swing.add(inner); this.bench.put(fr, inner, { ink: 1.3 }); const glass = mirrorGlass(air.u.uTime); glass.position.z = 0.004; inner.add(glass); const back = new Shape(0.002); back.down(0, 0.62, -0.02).box(0.56, 0.86, 0.02, WOOD.dark).up(); this.bench.put(back, inner, { ink: 0 });
    // The trunk, and who sleeps in it.
    const tr = new Group(); tr.position.set(-0.74, this.y(s, -0.74, 0.0), 0.0); tr.rotation.y = 0.32; s.g.add(tr); const tq = new Shape(0.003); trunk(tq); for (const [px, c, k] of [[-0.18, "#ff9f8b", 1], [0.02, "#fff0d8", 0.9], [0.19, "#ffd27a", 1.1]] as const) tq.down(px, 0.2, 0, 0, 0.2, 0, 1.15, 0.62 * k, 1.35).ball(0.095, c, 12, 8).up(); slab(tq, 3, 8, (u, v) => [0.1 + (u - 0.5) * 0.12, v < 0.3 ? 0.262 : 0.262 - (v - 0.3) * 0.26, v < 0.3 ? 0.06 + v * 0.42 : 0.187 + 0.012 * Math.sin(v * 9)], 0.012, (p) => (Math.floor(-p.y / 0.045 + 20) % 3 === 0 ? "#fff0d8" : "#e2707c")); this.bench.put(tq, tr, { ink: 1.3, shadow: true });
    const lid = this.bench.part(tr, [0, 0.25, -0.17], (q) => trunkLid(q), { ink: 1.3 }); lid.rotation.x = -1.95; const cat = this.bench.part(tr, [-0.02, 0.232, 0.005], (q) => sleepingCat(q), { ink: 1.15 }); cat.rotation.y = 0.12;
    // A kettle that is never quite boiling.
    const tp = new Group(); tp.position.set(1.12, this.y(s, 1.12, -0.42), -0.42); s.near.add(tp); const tpq = new Shape(0.003); tripod(tpq); this.bench.put(tpq, tp, { ink: 1.15 }); const ket = this.bench.part(tp, [0, 0.33, 0], (q) => kettle(q), { ink: 1.15 }); const em = flame(air, 0.13); em.position.y = 0.03; tp.add(em); this.light(s, "#ff9a4c", 0.42, [0, 0.12, 0.05], 0.4, { flicker: 0.16 }, tp); tp.add(sparks(air, Array.from({ length: 5 }, () => ({ x: 0, y: 0.08, z: 0, size: 0.028, colour: "#ffb04a", kind: "ember" as const }))));
    const tilt = new Spring(-0.05, -0.05, 6.5, 0.16), glassU = (glass.material as ShaderMaterial).uniforms, look = V(); s.lamp = [-0.55, 0.6, -1.0, 1.35];
    this.spotAt(s, "mirror", swing, 0.42); this.spotAt(s, "trunk", tr, 0.3); this.spotAt(s, "cat", cat, 0.12);
    s.step = (dt, t, k) => { tilt.step(dt); swing.rotation.x = tilt.x + 0.012 * Math.sin(t * 0.8); glassU.uTilt!.value = tilt.x; const q = 1 + 0.028 * Math.sin(t * 1.5); cat.scale.set(1 + (q - 1) * 0.4, q, 1 + (q - 1) * 0.6); ket.rotation.z = 0.05 * Math.sin(t * 1.3) + 0.012 * Math.sin(t * 9) * k; much(door, 0.42 + 0.06 * Math.sin(t * 2.1)); const me = this.me; if (me && this.at(s)) { look.copy(me.root.position); mir.worldToLocal(look); (glassU.uMe!.value as Vector3).set(clamp(look.x * 0.32, -0.13, 0.13), clamp(-0.02 - look.z * 0.02, -0.1, 0.02), 1); } else (glassU.uMe!.value as Vector3).z = Math.max(0, (glassU.uMe!.value as Vector3).z - dt * 2); };
    const self = this; s.act = function* (me) {
      const eye = s.stand.sees!, tall = me.root.position.y + 0.34; eye.set(x + 0.36, tall, 0.02); tilt.v += 1.2; yield 1.7;
      while (true) {
        me.feel("wonder"); s.stand.yaw = 0.95; yield 0.9; s.stand.yaw = 0.28; yield 1.0; s.stand.yaw = 0.62; void me.play("chest", { soft: 0.2 }); me.feel("glad"); yield 1.3; void me.play("proud", { soft: 0.28 }); me.feel("proud"); yield 1.9; s.stand.sees = null; yield 0.5; me.feel("wink"); yield 1.1; me.feel("bright"); yield 1.6; s.stand.sees = eye; void me.play("think", { soft: 0.3 }); me.feel("think"); yield 3.6; void self;
      }
    };
    s.away = () => { s.stand.yaw = 0.66; };
  }

  // ── real money ────────────────────────────────────────────────────────
  private gate(s: Stop) {
    const { x } = s, gx = 0.2, z = -0.58, W = 0.6, gy = this.y(s, gx, z); s.view = { c: 0.08, yaw: 0.13 }; s.stand = { at: [x - 0.5, 0.5, 0.02], yaw: 0.72, does: "think", mood: "calm", sees: V(x + gx, 0.72, z) };
    // The way behind it: gold when the gate is open.
    const go = (v: number): [number, number] => { const Z = z + 0.16 - v ** 1.5 * 10.6, d = -Z + z; return [gx - 0.085 * d + 0.2 * Math.sin(d * 0.75) * smooth(0, 2.5, d), Z]; }, wide = (v: number) => 0.3 + 0.09 * Math.sin(v * 13) + v * 0.24;
    const way = new Shape(0); way.sheet(10, 60, (u, v) => { const [cx, cz] = go(v), e = Math.abs(u - 0.5) * 2, w = wide(v) * (1 + 0.16 * noise(v * 60, u < 0.5 ? 3 : 8) * smooth(0.6, 1, e)), X = cx + (u - 0.5) * 2 * w; return [X, ground(x + X, cz) + 0.012 - 0.02 * smooth(0.9, 1, e), cz]; }, (p) => { const n = noise(p.x * 3, p.z * 13); return n > 0.24 ? "#f6d9b6" : n > -0.1 ? "#e8bda6" : "#dba695"; }); this.bench.put(way, s.g, { ink: 0, shadow: true }).renderOrder = -3;
    const lit = new Shape(0); lit.sheet(6, 40, (u, v) => { const [cx, cz] = go(v), X = cx + (u - 0.5) * 2 * wide(v) * (1.1 + 0.6 * v); return [X, ground(x + X, cz) + 0.02, cz]; }, (p) => { const d = -(p.z - z); return new Color(smooth(-0.4, 0.4, d) * (1 - 0.6 * smooth(2, 10, d)), 0, 0); }); const gold = lightOn(lit.geometry(), "#ffb24a"); gold.renderOrder = -2; s.g.add(gold); const sunny = this.light(s, "#ffc46b", 1.3, [gx - 0.1, gy + 0.55, z - 1.2], 0, { flicker: 0, hard: 1.8 });
    this.still(s, (q) => {
      for (const e of [-1, 1]) { q.down(gx + e * (W + 0.08), this.y(s, gx + e * (W + 0.08), z), z); gatePost(q, 1.02); q.up(); for (let i = 1; i < (e < 0 ? 2 : 3); i++) { const px = gx + e * (W + 0.08 + i * 0.52), py = this.y(s, px, z); q.down(px, py, z, 0, i, 0.04 * Math.sin(i * 7)); pole(q, 0.035, 0.028, 0.56 + 0.05 * Math.sin(i * 3), WOOD.mid); q.up(); for (const h of [0.2, 0.42]) q.rope([[px - e * 0.52, h + this.y(s, px - e * 0.52, z), z + 0.03], [px - e * 0.26, h + 0.012 + this.y(s, px - e * 0.26, z), z + 0.036], [px + e * 0.03, h + py + 0.01 * Math.sin(i + h * 9), z + 0.032]], 0.0185, h > 0.3 ? "#b2714f" : WOOD.warm, 7, 6); } }
    });
    this.shade(s, (q) => { for (const e of [-1, 1]) q.down(gx + e * (W + 0.08), 0.5, z).box(0.14, 1.06, 0.14, "#fff").up(); q.down(gx + 0.2, 0.2, z).box(2.6, 0.05, 0.03, "#fff").up(); q.down(gx + 0.2, 0.43, z).box(2.6, 0.05, 0.03, "#fff").up(); });
    const wings = ([[-1, 1], [1, -1]] as const).map(([e, flip], i) => { const g = this.bench.part(s.g, [gx + e * (W + 0.005), gy, z + 0.03], (q) => { gateWing(q, W, 0.88, flip as 1 | -1, i + 1); q.down(flip * (W - 0.012), 0.55, 0.05).box(0.03, 0.62, 0.012, "#5d5678").up(); }, { ink: 1.3, shadow: true }); return g; });
    const lamps = new Shape(0.001), panes = new Shape(0); for (const e of [-1, 1]) { const px = gx + e * (W + 0.08), py = this.y(s, px, z) + 1.2; lamps.down(px, py, z); panes.down(px, py, z); ironLantern(lamps, panes, 1.05); lamps.up(); panes.up(); this.light(s, "#ffb860", 0.4, [px, py, z + 0.02], 0.45); } this.bench.put(lamps, s.g, { ink: 1.15 }); this.bench.put(panes, s.g, { ink: 0, glow: 0.6 });
    // The two locks. The upper one hangs on the left wing, the lower one on the right: each of them is enough to keep it shut.
    const locks = [0, 1].map((i) => {
      const wing = wings[i]!, flip = i ? -1 : 1, hang = new Group(); hang.position.set(flip * (W - 0.004), i ? 0.46 : 0.83, 0.085); wing.add(hang); hang.scale.setScalar(1.12); const staple = new Shape(0.001); staple.down(0, 0.075, -0.03).box(0.075, 0.075, 0.018, "#5d5678").up().rope([[-0.022, 0.09, -0.02], [-0.022, 0.085, 0.022], [0.022, 0.085, 0.022], [0.022, 0.09, -0.02]], 0.0095, "#8f86ad", 6, 10); this.bench.put(staple, hang, { ink: 1.1 });
      const turn = new Group(); turn.position.y = 0.09; hang.add(turn); const bow = this.bench.part(turn, [0.064, -0.095, 0], (q) => lockBow(q), { ink: 1.2 }), body = this.bench.part(turn, [0, -0.095, 0], (q) => lockBody(q), { ink: 1.35, casts: true }), hole = this.light(s, "#ffd27a", 0.13, [0, -0.19, 0.075], 0, {}, body), cloth = this.bench.part(turn, [0, 0.012, 0.0], (q) => overCloth(q, 0.155, 0.32, 0.1, i ? "#d9c3ea" : "#efd8bd", i ? "#a88fc4" : "#c9a58f"), { ink: 1.2 });
      this.spotAt(s, `lock:${i}`, body, 0.17); return { turn, bow, body, cloth, hole, open: new Spring(0, 0, 9, 0.34), hid: new Spring(1, 1, 8, 0.8), sway: new Spring(0, 0, 7.5, 0.09) };
    });
    const swing = new Spring(0, 0, 3.4, 0.5); let was = "", known = false; s.lamp = [gx, 0.95, z + 0.35, 1.5]; this.spotAt(s, "gate", V(gx, 0.55, z), 0.5);
    s.step = (dt, t, k) => {
      const now = this.facts.locks, key = String(now); if (key !== was) { now.forEach((v, i) => { const l = locks[i]!; l.open.to = v === true ? 1 : 0; l.hid.to = v === null ? 1 : 0; if (known) l.sway.v += v === true ? 3.4 : 1.6; else { l.open.jump(); l.hid.jump(); } }); swing.to = now[0] === true && now[1] === true ? 1 : 0; if (!known) swing.jump(); else if (swing.to && this.at(s)) this.dust.puff(V(x + gx, gy + 0.03, z + 0.1), { n: 12, out: 0.6, up: 0.05, size: 0.08 }); const fresh = known; known = true; was = key; if (fresh && this.at(s) && this.me) this.run(s.act!(this.me)); }
      swing.step(dt); wings[0]!.rotation.y = swing.x * 1.72; wings[1]!.rotation.y = -swing.x * 1.72; much(gold, clamp(swing.x) * (0.62 + 0.05 * Math.sin(t * 1.7)) + 0.05); much(sunny, clamp(swing.x) * 0.4);
      for (const l of locks) { l.open.step(dt); l.hid.step(dt); l.sway.step(dt); const o = clamp(l.open.x, 0, 1.15), hid = clamp(l.hid.x); l.body.position.y = -0.095 - 0.056 * o; l.bow.rotation.y = -1.05 * o; l.turn.rotation.z = 0.3 * o + l.sway.x + 0.02 * k * Math.sin(t * 1.1 + l.turn.id); l.turn.rotation.x = 0.05 * Math.sin(t * 0.9 + l.turn.id) * k; much(l.hole, clamp(o) * 0.75 * (1 - hid)); l.cloth.visible = hid > 0.02; l.cloth.scale.set(0.6 + 0.4 * hid, Math.max(0.02, hid), 0.6 + 0.4 * hid); }
    };
    const self = this; s.act = function* (me) {
      const both = self.facts.locks[0] === true && self.facts.locks[1] === true, shut = self.facts.locks.findIndex((v) => v !== true), aim = s.stand.sees ?? V(), at = V(); s.stand.sees = aim; me.hand("L", null);
      if (both) { aim.set(x + gx - 0.3, 0.7, z - 2.4); void me.play("palms", { soft: 0.22, speed: 0.7 }); me.feel("bright"); yield 1.5; s.stand.sees = null; s.stand.yaw = 0.3; void me.play("proud", { soft: 0.3 }); me.feel("glad"); return; }
      const l = locks[Math.max(0, shut)]!; l.body.getWorldPosition(at); aim.copy(at); if (self.facts.locks[shut] === null) { void me.play("ponder", { soft: 0.25 }); me.feel("wonder"); return; }
      // He tries it, as anybody would. It holds.
      me.feel("firm"); void me.play("reach", { soft: 0.2 }); yield 0.45; for (let i = 0; i < 2; i++) { l.sway.v += 2.6 * (i ? -1 : 1); yield 0.28; } yield 0.4; void me.play("think", { soft: 0.3 }); me.feel("think"); yield 2; s.stand.sees = null; me.feel("calm"); yield 1.6; s.stand.sees = aim;
    };
    s.away = () => { s.stand.yaw = 0.72; s.stand.sees = V(x + gx, 0.72, z); };
  }

  // ── what he buys ──────────────────────────────────────────────────────
  private stall(s: Stop) {
    const { x } = s, X = 0.32, Z = -0.52, gy = this.y(s, X, Z) + 0.01; s.view = { c: 0.08, yaw: 0.1 }; s.stand = { at: [x - 0.56, 0.5, 0.1], yaw: 0.78, does: "holdout", mood: "wonder", sees: V(x - 0.2, 0.84, 0.3) };
    const cloth = new Shape(0.002); this.still(s, (q) => {
      q.down(X, gy, Z); stall(q, cloth);
      // What lies on it.
      const heap = (hx: number, hz: number, r: number, c: string[], mark: "star" | "leaf" | "ring", seed: number) => { const rr = seeded(seed); q.down(hx, 0.52, hz, 0.42, 0, 0); basket(q, r * 0.7, r, 0.085); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = Math.sqrt(i / 9) * r * 0.66; q.down(Math.cos(a) * d, 0.082 + 0.022 * (1 - d / r) + rr() * 0.012, Math.sin(a) * d, (rr() - 0.5) * 0.9 + 0.35, rr() * 3, (rr() - 0.5) * 0.7); disc(q, 0.041 + rr() * 0.008, c[i % c.length]!, { mark }); q.up(); } q.up(); };
      heap(-0.4, 0.06, 0.145, ["#eda43f", "#ffc85a"], "star", 3); heap(0.0, 0.08, 0.15, ["#5fae9c", "#7cc7ae", "#eda43f"], "leaf", 5); heap(0.4, 0.06, 0.145, ["#a884dc", "#8a6ccb", "#ffc85a"], "ring", 7);
      q.up();
    });
    this.shade(s, (q) => { q.down(X, 0.27, Z).box(1.24, 0.52, 0.4, "#fff").up(); q.down(X, 1.18, Z + 0.06, 0.32, 0, 0).box(1.46, 0.02, 0.72, "#fff").up(); });
    const roof = new Group(); roof.position.set(X, gy, Z); this.bench.put(cloth, roof, { ink: 1.25 }); s.g.add(roof);
    const A: P3 = [X - 0.58, gy + 0.965, Z + 0.24], B: P3 = [X + 0.58, gy + 0.965, Z + 0.24], cards = new Group(), cq = new Shape(0.001); cord(cq, A, B, 0.045, 0.0045); ["#fff6e6", "#ffe0b8", "#fff6e6", "#e9dcff", "#ffe0b8"].forEach((c, i) => { const p = onCord(A, B, 0.045, 0.12 + i * 0.19); cq.down(p[0], p[1] + 0.006, p[2] + 0.008, 0, 0.1 * Math.sin(i * 4), 0.05 * Math.sin(i * 2.3)); card(cq, 0.125, 0.165, c, i, (v) => Math.max(0, -v.y) * 0.5); cq.down(0, 0.004, 0.006).box(0.012, 0.034, 0.014, "#d59a66").up(); cq.up(); }); this.bench.put(cq, cards, { ink: 1.1 }); s.near.add(cards);
    const li = new Shape(0.001); lantern(li, X + 0.02, gy + 0.93, Z - 0.02, "#ffab4f", 0.9, 0.14); this.bench.put(li, s.g, { ink: 1.1, glow: 0.4 }); this.light(s, "#ffb860", 0.62, [X + 0.02, gy + 0.93, Z], 0.42); s.lamp = [X, gy + 0.86, Z + 0.3, 1.25];
    // The one he holds up.
    const coin = this.bench.part(s.near, [0, 0, 0], (q) => { q.down(0, 0, 0, Math.PI / 2, 0, 0); disc(q, 0.074, "#eda43f", { mark: "star", thick: 0.018 }); q.up(); }, { ink: 1.3 }), at = V(), up = new Spring(0, 0, 6, 0.6); let spin = 0; coin.visible = false; this.spotAt(s, "stall", V(X, 0.6, Z), 0.55); this.spotAt(s, "coin", coin, 0.12);
    s.step = (dt, t) => { const me = this.me; up.to = me && this.at(s) ? 1 : 0; up.step(dt); coin.visible = up.x > 0.02 && !!me; if (coin.visible && me) { me.grip.L.getWorldPosition(at); s.near.worldToLocal(at); spin += dt * 1.15; coin.position.set(at.x + 0.01, at.y + 0.1 + 0.008 * Math.sin(t * 1.9), at.z + 0.01); coin.rotation.set(0.05, spin, 0.08 * Math.sin(t)); coin.scale.setScalar(Math.max(1e-3, up.x)); (s.stand.sees ?? at).copy(coin.getWorldPosition(at)); } };
    s.act = function* (me) { me.close("L", 0.12); while (true) { me.feel("wonder"); yield 2.6; me.feel("think"); void me.also("think", "armR", { soft: 0.3 }); yield 2.8; void me.also(null); me.feel("glad"); yield 0.4; void me.also("yes", "head", { soft: 0.2 }); yield 1.4; void me.also(null); yield 1.8; } };
    s.away = (me) => { me?.close("L", 0); void me?.also(null); };
  }

  // ── how much, and when to sell ────────────────────────────────────────
  private readonly pull = { k: new Spring(0.3, 0.3, 7, 0.9), hand: false, shot: 0 };
  /** How far he draws: 0 not at all, 1 to the cheek. From then on the page has the string. */
  draw(k: number) { this.pull.hand = true; this.pull.k.to = clamp(k); }
  /** Lets go. */
  shoot() { this.pull.shot = 1; }
  private bow(s: Stop) {
    const { x } = s, { stage } = this.tools, TX = 0.84, TZ = -0.1, ty = this.y(s, TX, TZ), mid = V(TX - 0.045, ty + 0.7, TZ + 0.03), YAW = -0.34; s.view = { c: 0.1, yaw: 0.16 }; s.stand = { at: [x - 0.56, 0.5, 0.05], yaw: YAW, does: "aim", mood: "firm", sees: mid.clone().add(V(x)) };
    this.still(s, (q) => { q.down(TX + 0.02, ty, TZ - 0.03, 0, -1.02, 0); easel(q, 0.74, 0.25); q.up(); const bx = -1.02, bz = -0.34; q.down(bx, this.y(s, bx, bz), bz); barrel(q, 0.13, 0.3); for (let i = 0; i < 5; i++) { q.down(Math.cos(i * 1.4) * 0.055, 0.62 + 0.03 * Math.sin(i * 5), Math.sin(i * 1.4) * 0.05, Math.PI / 2 + 0.1 * Math.sin(i * 3), 0, 0.12 * Math.cos(i * 2)); q.down(0, 0, 0, 0, Math.PI, 0); arrow(q, 0.5, i % 2 ? "#ff9f6b" : "#a884dc"); q.up(); q.up(); } q.up(); for (const [hx, hz, k, a] of [[1.24, -0.86, 1.15, -0.5], [0.72, -1.05, 1, 0.35]] as const) { q.down(hx, this.y(s, hx, hz), hz, 0, a, 0, k); hay(q); q.up(); } });
    this.shade(s, (q) => { q.down(TX, ty + 0.68, TZ, 0, -1.02, 0).box(0.56, 0.56, 0.09, "#fff").up(); q.down(TX + 0.03, 0.2, TZ).box(0.36, 0.5, 0.05, "#fff").up(); q.down(-1.02, 0.16, -0.34).box(0.24, 0.34, 0.2, "#fff").up(); });
    const board = new Group(); board.position.set(TX, ty + 0.7, TZ); board.rotation.y = -1.02; s.g.add(board); const bq = new Shape(0.003); straw(bq, 0.31); for (const [ax, ay, tilt] of [[-0.13, 0.05, 0.1], [0.12, -0.12, -0.08]] as const) { bq.down(ax, ay, -0.01, tilt, Math.PI + tilt, 0); arrow(bq, 0.34, "#a884dc"); bq.up(); } this.bench.put(bq, board, { ink: 1.35, shadow: true });
    // The bow: two halves that bend, a string of two pieces, an arrow.
    const bow = new Group(), up = this.bench.part(bow, [0, 0, 0], (q) => bowLimb(q), { ink: 1.3, casts: true }), low = this.bench.part(bow, [0, 0, 0], (q) => { q.down(0, 0, 0, 0, 0, 0, 1, -1, 1); bowLimb(q); q.up(); }, { ink: 1.3, casts: true }), str = [0, 1].map(() => { const g = new Shape(0); g.stick(0.0034, 0.0034, 1, "#fff6e6", 5); const m = this.bench.put(g, bow, { ink: 0, glow: 0.25 }); return m; }), shaft = this.bench.part(bow, [0, 0, 0], (q) => arrow(q, 0.52), { ink: 1.15 }); bow.visible = false; s.near.add(bow);
    const flying = this.bench.part(s.near, [0, 0, 0], (q) => arrow(q, 0.52), { ink: 1.15 }), trail = new Trail("#fff1d6", 0.022, 12); flying.visible = false; this.group.add(trail.mesh);
    const L = V(), R = V(), f = V(), u = V(), w = V(), n = V(), want = V(), tip = V(), Q = new Quaternion(), wob = new Spring(0, 0, 26, 0.12), nod = new Spring(0, 0, 22, 0.1), pull = this.pull, flight = { on: false, t: 0, from: V(), to: V(), stuck: 0 }; let set = 1, k0 = 0;
    this.spotAt(s, "target", board, 0.36); this.spotAt(s, "bow", bow, 0.3);
    const anchor = (me: Actor, out: Vector3) => { const y = me.root.rotation.y, c = Math.cos(y), q = Math.sin(y), lx = -0.055, lz = 0.135; return out.set(me.root.position.x + lx * c + lz * q, me.root.position.y + 0.245, me.root.position.z - lx * q + lz * c); };
    s.step = (dt, t, k) => {
      wob.step(dt); nod.step(dt); board.rotation.z = nod.x * 0.09; board.rotation.x = wob.x * 0.07; const me = this.me, on = !!me && this.at(s); bow.visible = !!me && this.front === "bow" && (on || me.playing === "aim"); if (!me || !bow.visible) { trail.step(null, stage.cam.position); return; } pull.k.step(dt); const held = clamp(pull.k.x + (pull.hand ? 0 : 0.012 * Math.sin(t * 1.3)), 0, 1.02);
      me.grip.L.getWorldPosition(L); anchor(me, n); f.copy(board.getWorldPosition(w)).sub(n).normalize(); want.copy(L).addScaledVector(f, -0.15); R.lerpVectors(want, n, held); if (on && set > 0.5) me.hand("R", R, 1); else if (on) me.hand("R", null);
      // The bow stands in his left hand, looking down the arrow.
      u.set(0.0, 1, 0.1).addScaledVector(f, -f.y).normalize(); w.crossVectors(f, u).normalize(); u.crossVectors(w, f).normalize(); M4.makeBasis(f, u, w); bow.quaternion.setFromRotationMatrix(M4); bow.position.copy(L); s.near.worldToLocal(bow.position); const bend = 0.36 + 0.34 * held * set; up.rotation.z = bend; low.rotation.z = -bend; const c = Math.cos(bend), q = Math.sin(bend), tx = BOW.tip[0] * c - BOW.tip[1] * q, tyy = BOW.tip[0] * q + BOW.tip[1] * c;
      tip.copy(R).sub(L); const back = set > 0.5 ? Math.min(tx, tip.dot(f)) : tx + 0.02 * Math.sin(t * 90) * k0, side = set > 0.5 ? tip.dot(u) : 0, deep = set > 0.5 ? tip.dot(w) : 0; k0 *= Math.exp(-dt * 7); str.forEach((m, i) => { const sy = i ? -1 : 1; n.set(back - tx, side - sy * tyy, deep); const l = n.length(); m.position.set(tx, sy * tyy, 0); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, n.multiplyScalar(1 / l)); });
      shaft.visible = set > 0.5; shaft.position.set(back + 0.52, side * 0.4, deep * 0.4 + 0.012); shaft.rotation.set(0, Math.PI / 2, 0);
      if (pull.shot && on && set > 0.5) { pull.shot = 0; set = 0; k0 = 1; flight.on = true; flight.t = 0; shaft.getWorldPosition(flight.from); flight.to.copy(mid).add(V(x, (noise(t * 9, 1) * 0.03), 0)); flight.stuck = 0; flying.visible = true; me.hand("R", null); void me.play("loose", { soft: 0.04, speed: 1.1 }); pull.k.x = 0.2; }
      if (flight.on) { flight.t += dt / 0.13; const p = clamp(flight.t); flying.position.lerpVectors(flight.from, flight.to, p); flying.position.y += 0.03 * Math.sin(Math.PI * p); n.subVectors(flight.to, flight.from).normalize(); flying.quaternion.setFromUnitVectors(FWD, n); w.copy(flying.position); trail.step(w, stage.cam.position); s.near.worldToLocal(flying.position); if (p >= 1) { flight.on = false; wob.v += 9; nod.v += 6; this.dust.puff(flight.to, { n: 9, out: 0.16, up: 0.14, size: 0.026, secs: 0.7, rise: -0.3, colours: ["#ffe0a0", "#e9bd78", "#fff0d8"] }); } } else { trail.step(null, stage.cam.position); if (flying.visible) { flying.rotation.z += 0; flight.stuck += dt; const q2 = Math.exp(-flight.stuck * 6) * Math.sin(flight.stuck * 70) * 0.09; n.subVectors(flight.to, flight.from).normalize(); Q.setFromUnitVectors(FWD, n); flying.quaternion.copy(Q); flying.rotateX(q2); if (flight.stuck > 6) flying.visible = set < 0.5; } }
      void k;
    };
    const self = this; s.act = function* (me) {
      me.close("L", 0.8); me.close("R", 0.55); set = 1; if (!pull.hand) pull.k.to = 0.25; yield 0.5;
      while (true) {
        if (!pull.hand) { me.feel("firm"); pull.k.w = 3.2; pull.k.to = 1; yield 1.9; if (!pull.hand) self.shoot(); } yield () => set < 0.5; pull.k.w = 7; yield 0.34; me.feel("glad"); yield 0.5; s.stand.sees = null; void me.play("thumb", { soft: 0.2 }); me.feel("bright"); yield 1.25; s.stand.sees = mid.clone().add(V(x)); void me.play("aim", { soft: 0.3 }); me.feel("firm"); if (!pull.hand) { pull.k.x = 0; pull.k.to = 0.18; } yield 0.5; set = 1; yield 5.5;
      }
    };
    s.away = (me) => { bow.visible = false; flying.visible = false; pull.hand = false; pull.shot = 0; pull.k.w = 7; if (me) { me.hand("R", null); me.close("L", 0); me.close("R", 0); } s.stand.sees = mid.clone().add(V(x)); };
  }

  // ── Telegram and X ────────────────────────────────────────────────────
  private bird(s: Stop) {
    const { x } = s, LX = 0.72, LZ = -0.5, ly = this.y(s, LX, LZ); s.view = { c: 0.08, yaw: 0.2 }; s.stand = { at: [x - 0.34, 0.5, 0.05], yaw: 0.42, does: "holdout", mood: "bright", sees: V(x + LX, 1.2, LZ) };
    this.still(s, (q) => { q.down(LX, ly, LZ, 0, -0.32, 0); loft(q, 0.98); q.up(); const bx = -0.98, bz = -0.3, by = this.y(s, bx, bz); q.down(bx, by, bz).pot([[0, 0.24], [0.13, 0.24], [0.145, 0.225], [0.15, 0.1], [0.19, -0.02]], (p) => (p.y > 0.235 ? (Math.hypot(p.x, p.z) < 0.085 ? "#f3cfa3" : "#d9a273") : "#80506a"), 14).up(); for (let i = 0; i < 4; i++) { q.down(bx + 0.015 * i - 0.02, by + 0.252 + i * 0.013, bz + 0.01 * i, -Math.PI / 2, 0, 0.3 * i - 0.4); q.add(envelope(), i % 2 ? "#ffe0b8" : "#fff6e6"); q.up(); } });
    this.shade(s, (q) => { q.down(LX, 0.5, LZ).box(0.07, 1.0, 0.06, "#fff").up(); q.down(LX, 1.16, LZ).box(0.3, 0.34, 0.24, "#fff").up(); q.down(-0.98, 0.12, -0.3).box(0.28, 0.26, 0.2, "#fff").up(); });
    const b = new Group(), body = this.bench.part(b, [0, 0, 0], (q) => birdBody(q), { ink: 1.2, rough: 0 }), wl = this.bench.part(b, [0.028, 0.03, 0], (q) => birdWing(q, 1), { ink: 1.1, rough: 0 }), wr = this.bench.part(b, [-0.028, 0.03, 0], (q) => birdWing(q, -1), { ink: 1.1, rough: 0 }); s.g.add(b); b.scale.setScalar(1.15); void body;
    const h = this.bench.part(s.near, [0, 0, 0], (q) => horn(q, 0.82), { ink: 1.25, casts: true }); h.visible = false;
    const perch = V(LX - 0.06, ly + 1.06, LZ + 0.2), at = V(), was = V(), v = V(), way: { c: CatmullRomCurve3 | null; t: number; secs: number; end: "loft" | "arm" } = { c: null, t: 0, secs: 1, end: "loft" }, sit = { on: "loft" as "loft" | "arm" }, fold = new Spring(1, 1, 9, 0.7), hop = new Spring(0, 0, 16, 0.2), yaw = new Spring(-0.6, -0.6, 7); let blow = 0, beat = 0; b.position.copy(perch); const hand = V(), mouth = V(), dir = V();
    const fly = (pts: Vector3[], secs: number, end: "loft" | "arm") => { way.c = new CatmullRomCurve3(pts); way.t = 0; way.secs = secs; way.end = end; fold.to = 0; };
    this.spotAt(s, "bird", b, 0.2); this.spotAt(s, "loft", V(LX, ly + 1.12, LZ), 0.24); s.lamp = [LX, 1.3, LZ + 0.4, 1];
    s.step = (dt, t, k) => {
      const me = this.me, on = !!me && this.at(s); if (me) { me.grip.L.getWorldPosition(hand); hand.y += 0.045; s.g.worldToLocal(hand); } fold.step(dt); hop.step(dt); yaw.step(dt); was.copy(b.position); beat += dt * (way.c ? 15 : 0);
      if (way.c) { way.t += dt / way.secs; const p = ease.both(clamp(way.t)); if (way.end === "arm" && me) way.c.points[way.c.points.length - 1]!.lerp(hand, 0.3); way.c.getPoint(p, at); b.position.copy(at); v.subVectors(at, was); if (v.lengthSq() > 1e-7) { yaw.to = near(yaw.x, Math.atan2(v.x, v.z)); b.rotation.set(-clamp(v.y / Math.max(1e-3, v.length()), -0.7, 0.7) * 0.7, yaw.x, clamp((yaw.to - yaw.x) * -0.8, -0.7, 0.7), "YXZ"); } if (way.t >= 1) { way.c = null; sit.on = way.end; fold.to = 1; hop.v += 2.2; if (on && way.end === "arm") yaw.to = near(yaw.x, -0.35); else yaw.to = near(yaw.x, -0.6); } }
      else { b.position.copy(sit.on === "arm" && me ? hand : perch); b.position.y += Math.abs(hop.x) * 0.05; b.rotation.set(0.04 * Math.sin(t * 2.3), yaw.x + 0.35 * Math.sin(t * 0.7) * (Math.sin(t * 0.31) > 0.2 ? 1 : 0.1), 0.06 * Math.sin(t * 1.1), "YXZ"); }
      const fl = Math.sin(beat) * 0.95 + 0.15, sh = fold.x; wl.rotation.z = fl * (1 - sh) + 1.12 * sh; wr.rotation.z = -wl.rotation.z; wl.rotation.y = 0.55 * sh; wr.rotation.y = -0.55 * sh; b.scale.setScalar(1.15 * (0.94 + 0.06 * k));
      if (h.visible && me) { me.grip.R.getWorldPosition(mouth); const a = me.root.rotation.y; if (blow > 0) { me.head.getWorldPosition(at); dir.set(Math.sin(a) * 0.88, 0.42, Math.cos(a) * 0.88).normalize(); at.addScaledVector(dir, 0.1); at.y -= 0.035; v.copy(at).addScaledVector(dir, 0.3 + 0.012 * Math.sin(t * 40) * blow); } else { dir.set(Math.sin(a - 0.5) * 0.5, -0.86, Math.cos(a - 0.5) * 0.5).normalize(); v.copy(mouth); } s.near.worldToLocal(v); h.position.lerp(v, Math.min(1, dt * 16)); Q0.setFromUnitVectors(FWD, dir); h.quaternion.slerp(Q0, Math.min(1, dt * 14)); }
      if (s.stand.sees && on && (way.c || sit.on === "arm")) b.getWorldPosition(s.stand.sees);
    };
    s.act = function* (me) {
      const eye = (s.stand.sees ??= V()); if (sit.on === "loft") {
        h.visible = true; me.grip.R.getWorldPosition(h.position); s.near.worldToLocal(h.position); me.close("R", 0.7); blow = 1; void me.play("call", { soft: 0.14, speed: 1.15 }); me.feel("firm"); eye.set(x + 0.9, 1.5, -0.6); yield 1.25; fly([b.position.clone(), V(0.42, 1.38, 0.0), V(-0.1, 1.44, -0.7), V(-0.78, 1.28, -0.5), V(-0.72, 1.08, 0.34), hand.clone().add(V(-0.02, 0.17, 0.12)), hand.clone()], 2.4, "arm"); yield 0.75; blow = 0; me.feel("bright"); void me.play("holdout", { soft: 0.3 }); yield () => sit.on === "arm"; me.feel("laugh"); yield 1.5;
      }
      while (true) { me.feel("glad"); yield 2.4; s.stand.sees = null; yield 1.6; s.stand.sees = eye; hop.v += 1.6; me.feel("bright"); yield 2.6; }
    };
    s.away = (me) => { blow = 0; h.visible = false; me?.close("R", 0); s.stand.sees ??= V(x + LX, 1.2, LZ); if (sit.on === "arm" || way.c) fly([b.position.clone(), V(0.2, 1.5, 0.1), perch.clone().add(V(0.1, 0.25, 0.2)), perch.clone()], 1.1, "loft"); };
  }

  // ── keys for other apps ───────────────────────────────────────────────
  private keys(s: Stop) {
    const { x } = s, X = 0.44, Z = -0.44, by = this.y(s, X, Z); s.view = { c: 0.06, yaw: 0.12 }; s.stand = { at: [x - 0.42, 0.5, 0.08], yaw: 0.5, does: "lantern", mood: "bright", sees: V(x - 0.2, 0.6, 0.3) };
    const tones = ["#eda43f", "#8f86ad", "#eda43f", "#c9875a", "#8f86ad"]; this.still(s, (q) => { q.down(X, by, Z, 0, -0.14, 0); keyBoard(q); HOOKS.forEach(([hx, hy, hz], i) => { if (i === 1) return; q.down(hx, hy - 0.01, hz + 0.014, 0, 0.12 * Math.sin(i * 3), 0.05 * Math.sin(i * 5)); key(q, 0.92, tones[i]!, i); q.up(); }); q.up(); });
    this.shade(s, (q) => { q.down(X, 0.78, Z, 0, -0.14, 0).box(1.0, 0.62, 0.05, "#fff").up(); q.down(X, 1.2, Z, 0, -0.14, 0).box(1.16, 0.12, 0.3, "#fff").up(); for (const e of [-0.46, 0.46]) q.down(X + e, 0.3, Z).box(0.07, 0.62, 0.06, "#fff").up(); });
    const owl = this.bench.part(s.near, [X + 0.33, by + 1.235, Z + 0.03], (q) => owlAsleep(q), { ink: 1.15 }); owl.rotation.y = -0.25; const li = new Shape(0.001); lantern(li, X - 0.5, by + 1.0, Z + 0.17, "#ffab4f", 0.85, 0.1); this.bench.put(li, s.g, { ink: 1.1, glow: 0.4 }); this.light(s, "#ffb860", 0.5, [X - 0.5, by + 1.0, Z + 0.17], 0.42); s.lamp = [X - 0.35, by + 0.95, Z + 0.4, 1.2];
    const ring = new Group(), q0 = new Shape(0.002); keyRing(q0); this.bench.put(q0, ring, { ink: 1.3, casts: true }); ring.visible = false; s.near.add(ring); const own = [[-0.62, 0, "#eda43f", 1.0], [-0.2, 3, "#c9875a", 1.12], [0.24, 1, "#ffc85a", 1.2], [0.66, 2, "#a9a0c6", 1.0]].map(([a, kind, c, z]) => { const g = this.bench.part(ring, [Math.sin(a as number) * 0.105, -0.105 - Math.cos(a as number) * 0.105, 0.006], (q) => key(q, z as number, c as string, kind as number), { ink: 1.25, casts: true }); return { g, a: (a as number) * 0.62, sw: new Spring(0, 0, 11 + (a as number) * 2, 0.08) }; });
    const sw = new Swing(0.34, 1.5), at = V(); let last = 0; this.spotAt(s, "ring", ring, 0.26); this.spotAt(s, "keys", V(X, by + 0.75, Z), 0.5); this.spotAt(s, "owl", owl, 0.13);
    s.step = (dt, t, k) => {
      const q = 1 + 0.03 * Math.sin(t * 1.25); owl.scale.set(1 + (q - 1) * 0.6, q, 1 + (q - 1) * 0.6); const me = this.me, on = !!me && this.at(s); ring.visible = !!me && this.front === "keys" && (on || me.playing === "lantern"); if (!me || !ring.visible) return; me.grip.R.getWorldPosition(at); sw.step(at, dt); ring.position.copy(at); ring.position.y -= 0.004; s.near.worldToLocal(ring.position); ring.rotation.set(sw.b, 0.32, sw.a, "YXZ"); const jerk = sw.a - last; last = sw.a; for (const o of own) { o.sw.v -= jerk * 9; o.sw.step(dt); o.g.rotation.z = o.a + o.sw.x + 0.015 * Math.sin(t * 1.4 + o.a * 8) * k; o.g.rotation.y = 0.25 * Math.sin(t * 0.8 + o.a * 5); } if (s.stand.sees) { s.stand.sees.copy(at); s.stand.sees.y -= 0.24; }
    };
    s.act = function* (me) { const eye = (s.stand.sees ??= V()), hand = V(); me.close("R", 0.95); while (true) { me.feel("bright"); yield 1.1; for (let i = 0; i < 4; i++) { sw.push(i % 2 ? -5.5 : 5.5); for (const o of own) o.sw.v += i % 2 ? 6 : -6; yield 0.13; } yield 1.5; s.stand.sees = null; me.feel("glad"); yield 1.7; s.stand.sees = eye; me.feel("think"); yield 2.6; void hand; } };
    s.away = (me) => { ring.visible = false; me?.close("R", 0); s.stand.sees ??= V(x - 0.2, 0.6, 0.3); sw.loose(); };
  }

  // ── what the world asks ───────────────────────────────────────────────
  /** The camera flies along the row; it turns a little on the way, so the sun stays in the picture. */
  shot(spot: string): Shot {
    const g = this.tools.stage.goal, wide = this.tools.wide(); if (!spot) return wide ? { at: [X0 + 1.5, 0.62, -0.5], tall: 2.6, yaw: -0.86, pitch: 0.1, low: 0.6, eager: 4 } : { at: [X0 + 0.95, 0.6, -0.4], tall: 2.15, yaw: -0.84, pitch: 0.1, low: 0.62, eager: 4 };
    const id = (ROW.includes(spot as Id) ? spot : "mirror") as Id; this.build(id); const s = this.stops.get(id)!, v = s.view, need = v.need ?? (wide ? 2.5 : 2.08), unit = Math.min(g.h * (wide ? 0.46 : 0.56), g.w / need), foot = wide ? 84 : 15;
    return { at: [s.x + v.c, 0.5, 0], tall: g.h / unit, yaw: v.yaw, pitch: wide ? 0.09 : 0.085, low: (g.h - foot - unit * (0.5 + (v.up ?? 0))) / g.h, eager: 4.4 };
  }
  stand(spot: string): Stand {
    this.wake(spot); if (!spot) return { at: [X0 + 0.95, 0.5, 0.06], yaw: -0.62, does: "proud", mood: "bright", sees: null }; const s = this.stops.get(this.front as Id)!; return s.stand;
  }
  /** Something else comes to the front. */
  private wake(spot: string) { const id = (ROW.includes(spot as Id) ? spot : spot ? "mirror" : "") as Id | ""; if (id) this.build(id); this.front = id; for (const s of this.stops.values()) s.k.to = s.id === id ? 1 : 0; }
  /** Makes a station live without him: when only the page's list moves. */
  alive(spot: string) { this.wake(spot); }
  enter(me: Actor, spot: string) { this.quiet(); this.me = me; this.spot = spot; this.here = false; this.keepLamp(true); }
  leave(me: Actor) { this.quiet(); if (this.me === me) this.me = null; this.here = false; this.spot = ""; }
  /** Ends what he was doing at the last station and puts its things back. */
  private quiet() { this.film?.end(); this.film = null; for (const s of this.stops.values()) s.away?.(this.me); const me = this.me; if (me) { me.hand("L", null); me.hand("R", null); me.close("L", 0); me.close("R", 0); void me.also(null); } for (const f of this.owned.splice(0)) f(); }
  private run(s: Script) { this.film?.end(); this.film = new Film(s, 3600); }
  /** He stands at this station and has arrived. */
  private at(s: Stop) { return this.here && this.front === s.id && this.spot === s.id; }
  tell<K extends keyof Facts>(what: K, facts: Facts[K]) { if (what !== "tent") return; const t = facts as Facts["tent"], moved = t.front !== this.facts.front; this.facts = t; if (moved && t.front && this.stops.has(t.front as Id) && t.front !== this.spot) this.wake(t.front); }
  private keepLamp(on: boolean) { const u = this.tools.stage.air.u, o = this.lamp0; if (on && !o.kept) { const v = u.uLamp.value; o.v = [v.x, v.y, v.z, v.w]; o.c.copy(u.uLampCol.value); o.kept = true; } }

  step(dt: number, t: number) {
    this.t = t; const { stage } = this.tools, cam = stage.cam.position.x, half = stage.half(2) + 0.9, me = this.me, slim = !this.tools.wide(); if (this.todo.length) this.build(this.todo[0]!);
    if (me && !this.here) { const st = this.spot ? this.stops.get(this.front as Id)?.stand : null, at = st?.at ?? [X0 + 0.95, 0.5, 0.06]; if (Math.hypot(me.root.position.x - at[0], me.root.position.z - at[2]) < 0.012 && (!st || me.playing === st.does)) { this.here = true; const s = st ? this.stops.get(this.front as Id)! : null; if (s?.act && !this.tools.calm()) this.run(s.act(me)); } }
    this.film?.step(dt); this.dust.step(dt); if (this.dust.mesh.visible !== true) this.dust.mesh.visible = true;
    const see = this.spot ? half : 40; for (const s of this.stops.values()) { s.k.step(dt); const on = Math.abs(s.x - cam) < see + 0.9 || s.k.x > 0.1; s.g.visible = on; if (!on) continue; const k = 0.84 + 0.16 * s.k.x; s.g.scale.setScalar(k); s.near.visible = this.spot !== "" || s.x < X0 + 5; s.step?.(dt, t, clamp(s.k.x)); }
    for (const p of this.posts) { const on = Math.abs(p.x - cam) < see + 0.6; p.g.visible = on; if (!on) continue; const h = p.g.userData.hang as Group; h.rotation.z = 0.05 * Math.sin(t * 1.1 + p.x) + 0.025 * Math.sin(t * 2.3 + p.x * 2); h.rotation.x = 0.03 * Math.sin(t * 0.9 + p.x * 3); }
    for (const p of this.grass) { p.g.visible = Math.abs(p.x - cam) < see + 2.3; (p.m.geometry as unknown as { instanceCount: number }).instanceCount = Math.round(p.n * (slim ? 0.62 : 1)); } for (const p of this.far) p.g.visible = p.x1 > cam - half && p.x0 < cam + see + 6;
    // The lamp of whoever is in front lights the grass, the things and him.
    const u = stage.air.u, s = this.stops.get(this.front as Id), l = s?.lamp ?? [-0.35, 0.5, -0.8, 1.8], X = s ? s.x : X0, v = u.uLamp.value, w = Math.min(1, dt * 3.4); if (Math.abs(v.x - X - l[0]) > 1.2) { v.w += (0.001 - v.w) * Math.min(1, dt * 9); if (v.w < 0.06) v.set(X + l[0], l[1], l[2], 0.03); } else { v.x += (X + l[0] - v.x) * w; v.y += (l[1] - v.y) * w; v.z += (l[2] - v.z) * w; v.w += (l[3] * (0.97 + 0.03 * Math.sin(t * 7)) - v.w) * w; }
  }
}
const UP = V(0, 1, 0), FWD = V(0, 0, 1), Q0 = new Quaternion();
import { Matrix4, ExtrudeGeometry, Shape as Outline, CylinderGeometry } from "three";
const M4 = new Matrix4();
/** The angle nearest to `from` that means the same as `to`. */
const near = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** A roof on the ground: the plain model of a tent. */
const prism = (w: number, h: number, d: number) => { const o = new Outline(); o.moveTo(-w, 0); o.lineTo(w, 0); o.lineTo(0, h); o.closePath(); return new ExtrudeGeometry(o, { depth: d, bevelEnabled: false, steps: 1 }).translate(0, 0, -d / 2); };
const envelope = () => { const o = new Outline(); o.moveTo(-0.07, -0.046); o.lineTo(0.07, -0.046); o.lineTo(0.07, 0.046); o.lineTo(-0.07, 0.046); o.closePath(); return new ExtrudeGeometry(o, { depth: 0.009, bevelEnabled: false, steps: 1 }); };
/** An owl with its eyes shut. */
function owlAsleep(s: Shape) {
  s.down(0, 0.085, 0, 0, 0, 0, 1, 1.18, 0.92).ball(0.074, (p) => (p.z > 0.038 && p.y < 0.03 ? (Math.sin(p.x * 130) * Math.sin(p.y * 130) > 0.1 ? "#d9b7a0" : "#fbe3c9") : "#94638a"), 16, 12).up(); for (const q of [-1, 1]) { s.down(q * 0.06, 0.082, 0.008, 0, 0, q * 0.16, 0.42, 1.2, 0.8).ball(0.058, "#74497a", 10, 8).up(); s.down(q * 0.034, 0.128, 0.05, 0.08, q * 0.28, 0, 1, 1, 0.4).ball(0.03, "#fff0dc", 12, 8).up(); s.down(q * 0.044, 0.178, 0.005, 0, 0, q * -0.4).add(new CylinderGeometry(0.001, 0.018, 0.05, 5), "#74497a").up(); }
  const r = s.rough; s.rough = 0; for (const q of [-1, 1]) s.rope([[q * 0.034 - 0.017, 0.128, 0.0655], [q * 0.034, 0.119, 0.0685], [q * 0.034 + 0.017, 0.128, 0.0655]], 0.0034, "#3a1c36", 4, 6); s.down(0, 0.112, 0.066, 2.6, 0, 0).add(new CylinderGeometry(0.0005, 0.0095, 0.024, 5), "#ffb347").up(); for (const q of [-0.026, 0.026]) s.down(q, 0.004, 0.032, 0, 0, 0, 1, 0.6, 1.3).ball(0.013, "#ffb347", 6, 4).up(); s.rough = r; return s;
}
void mixed; void plank;

export const make = (t: Tools): Corner => new Tent(t);
