/**
 * HIS TENT AND THE ROW: eleven stations along one path, one for each thing an owner may decide. The camera flies from one
 * to the next, he runs there and uses what stands there with his hands, and the thing answers. What is not in front rests:
 * a little smaller, and calm. The page writes the words; here there is only the picture.
 */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Matrix4, Mesh, Quaternion, Shape as Outline, ShaderMaterial, Vector3, type Object3D, type Texture } from "three";
import type { Actor } from "../actor";
import { wideOf, type Facts } from "../api";
import { atOnce, type Work } from "../chores";
import type { Corner, Stand, Tools } from "../corner";
import { ease, Film, type Script } from "../film";
import type { Move } from "../moves";
import { Puffs, Trail } from "../fx";
import { field, flame, glow, meadow, petals, sparks, type Blade } from "../paper";
import { flowers, lantern, pennant, tent } from "../props";
import { noise, seeded, Shape } from "../shape";
import type { Shot } from "../stage";
import { clamp, smooth, Spring } from "../turn";
import { blend, EDGE, ground, SUNK, trodden, turf } from "./land";
import {
  arrow, barrel, basket, bell, BELL, bellFrame, Bench, birdBody, birdWing, blossom, BOUGH, BOW, bowLimb, BOX, boxDoor, CANDLE, candle, candleFoot, card, clapper, cord, DESK, desk, disc, easel, gatePost, gateWing, gear, gilt, GLASS, hay, HOOKS, horn, inkpot, IRON, ironBox, ironLantern, kettle, key, keyBoard, keyRing, LAMP, Lent, letterSheet, lockBody, lockBow, loft, mirrorFrame, moonflower, Moths, much, NET, netBag, netPole, oilCan, oilLamp, onCord, overCloth, plain, pole, quill, RACK, rack, Rope, shadeOf, slab, sleepingCat, soundRings, chip, stall, stone, straw, stub, Swing, tripod, trunk, trunkLid, washing, wish, WOOD, type P3, Twin,
} from "./things-soil-tent";

/** The way he faces when he looks into the glass. */
const GLASSWARD = 0.66;
/** And when only his face is looked at: his back to the tent, so his hair stands before its bright cloth. */
const USWARD = 0.52;
/** Two nearer looks at the mirror: the whole of him with half the glass beside him, and his face, turned to whoever looks. */
const NEARER: Record<string, Id> = { dress: "mirror", face: "mirror" };
/** So many body lengths wide is the still picture that stands before the mirror until the living one comes. In a wide window he is never smaller than it needs to fill the piece, so nothing jumps. */
const STILL = 2.79;
/** Where he stands for each of the three, from the middle of the station: a small step apart, so he moves when the picture does. */
const BEFORE: Record<string, [number, number]> = { mirror: [-0.2, 0.06], dress: [-0.24, 0.115], face: [-0.165, 0.125] };
/** The stations, from left to right. */
export const ROW = ["mirror", "gate", "stall", "bow", "bird", "keys", "letter", "net", "lamp", "bell", "box"] as const;
type Id = (typeof ROW)[number];
const X0 = 8.2, STEP = 2.2, END = X0 + STEP * (ROW.length - 1), xOf = (id: string) => X0 + Math.max(0, ROW.indexOf(id as Id)) * STEP;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
/** Where he stands when no station is in front: before his tent, the row going away beside him. */
const OVER = { at: [X0 - 1.0, 0.5, -0.2] as P3, yaw: -0.78 };

/** One station. Its group stands on the path; `k` says how much it is awake. */
type Stop = {
  id: Id; x: number; g: Group; near: Group; k: Spring; stand: Stand;
  /** What is too small to be seen from the end of the row, and whether it is left out now. */
  small: Mesh[]; dim: boolean;
  /** Where the camera looks (to the side of the middle), from which side, and how wide the picture must be. */
  view: { c: number; yaw: number; need?: number; up?: number };
  /** Its own light: where, how far it reaches. */
  lamp?: [number, number, number, number]; lampTo?: string;
  step?: (dt: number, t: number, k: number) => void;
  /** What he does here once he has arrived. */
  act?: (me: Actor) => Script;
  /** Takes back what he was given. */
  away?: (me: Actor | null) => void;
  /** A finger touched something of it. */
  poke?: (id: string) => void;
};

/** How large he is in the glass: a little smaller than he is, as he is further away. */
const TWIN = 0.84;
/** The glass of the mirror: the evening behind the owner's back, and he himself in his own colours, soft and plum. It is a reflection and never a second him. */
function mirrorGlass(uTime: { value: number }, tMe: Texture): Mesh {
  const { w, y0, y1, top } = GLASS, pts: number[] = [0, 0.65, 0], ix: number[] = [], n = 40; const add = (x: number, y: number) => { pts.push(x, y, 0); };
  add(-w, y0); add(w, y0); add(w, y1); for (let i = 1; i < n; i++) { const a = (i / n) * Math.PI; add(Math.cos(a) * w, y1 + Math.sin(a) * (top - y1)); } add(-w, y1); const m = pts.length / 3 - 1; for (let i = 1; i <= m; i++) ix.push(0, i, i === m ? 1 : i + 1);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3)); g.setIndex(ix);
  return new Mesh(g, new ShaderMaterial({ uniforms: { uTime, uMe: { value: V(0, 0, 0) }, uTilt: { value: 0 }, tMe: { value: tMe } }, side: DoubleSide,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uTime, uTilt; uniform vec3 uMe; uniform sampler2D tMe; varying vec2 vP;
      vec4 him(vec2 u, vec2 e){ return texture2D(tMe, u) * 0.28 + (texture2D(tMe, u + e) + texture2D(tMe, u - e) + texture2D(tMe, u + vec2(e.x, -e.y)) + texture2D(tMe, u + vec2(-e.x, e.y))) * 0.18; }
      float oval(vec2 p, vec2 c, vec2 r){ return length((p - c) / r) - 1.0; }
      void main(){ vec2 p = vP; p.x += 0.006 * sin(p.y * 17.0 + uTime * 0.7); float s = 0.16;
        vec3 sky = mix(vec3(0.92, 0.55, 0.55), vec3(0.47, 0.30, 0.66), smoothstep(0.40, 0.98, p.y)), c = sky; c = mix(c, vec3(1.0, 0.78, 0.56), smoothstep(1.2, 0.0, oval(p, vec2(0.15, 0.72), vec2(0.24, 0.30))) * 0.75);
        c = mix(c, vec3(0.38, 0.22, 0.52), smoothstep(0.02, -0.02, p.y - 0.47 - 0.03 * sin(p.x * 9.0))); c = mix(c, vec3(0.86, 0.62, 0.62), smoothstep(0.03, -0.03, abs(p.y - 0.30) - 0.045) * 0.8);
        vec2 u = vec2(0.5 - (p.x - uMe.x) / ${(TWIN * Twin.WIDE).toFixed(3)}, (p.y - uMe.y - ${y0.toFixed(3)}) / ${(TWIN * Twin.TALL).toFixed(3)}); vec4 m = him(u, vec2(0.0055, 0.005)) * uMe.z * step(abs(u.x - 0.5), 0.5) * step(abs(u.y - 0.5), 0.5);
        c = c * (1.0 - m.a * 0.95) + (m.rgb * vec3(0.92, 0.86, 0.95) + vec3(0.075, 0.035, 0.1) * m.a) * 0.95;
        float d = p.x * 0.9 + p.y - 0.62 - uTilt * 1.6 - 0.05 * sin(uTime * 0.31), streak = step(abs(d), 0.055) + 0.6 * step(abs(d - 0.12), 0.016); c = mix(c, vec3(1.0, 0.93, 0.88), streak * 0.26);
        float w = fract(uTime * 0.13) * 4.0 - 1.0; c += vec3(1.0, 0.9, 0.8) * smoothstep(0.05, 0.0, abs(d - w)) * 0.35; float e = min(${w.toFixed(3)} - abs(p.x), p.y - ${y0.toFixed(3)}); c *= 0.72 + 0.28 * smoothstep(0.0, 0.05, e); gl_FragColor = vec4(c, 1.0); }` }));
}
/** Light lying on the ground, strongest where it begins. */
function lightOn(geometry: BufferGeometry, colour: string): Mesh {
  return new Mesh(geometry, new ShaderMaterial({ uniforms: { uCol: { value: new Color(colour) }, uMuch: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, vertexShader: `varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, vertexColors: true, fragmentShader: `uniform vec3 uCol; uniform float uMuch; varying vec3 vC; void main(){ gl_FragColor = vec4(uCol * vC.r * uMuch, 0.0); }` }));
}

export class Tent implements Corner {
  readonly group = new Group(); readonly box = { x: (X0 + END) / 2 + 1, y: 0.9, w: (END - X0) / 2 + 2.4, h: 3, far: 5.5 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  /** Every station that is built already; the others follow one by one, so nobody waits for them. */
  readonly stops = new Map<Id, Stop>(); private readonly todo: Id[] = [...ROW]; private readonly posts: { g: Group; x: number; swing: Swing; light: Mesh }[] = []; private readonly grass: { g: Group; m: Mesh; n: number; x: number }[] = []; private readonly far: { g: Group; x0: number; x1: number; near?: boolean }[] = [];
  private readonly bench: Bench; private readonly dust: Puffs; private front: Id | "" = ""; private spot = ""; private facts: Facts["tent"] = { front: "", locks: [null, null] };
  private readonly distant = new Group(); private under: Mesh | null = null; private slopes: Mesh | null = null;
  /** The evening sun, and how far it is turned for the picture of the whole row, so that his face is in the light there too. */
  private readonly sun = V(); private sunBy = 0;
  private me: Actor | null = null; private here = false; private film: Film | null = null; private owned: (() => void)[] = []; private t = 0; private slim = false;
  /** The one lamp all paint shares, as long as the camera is on the row. */
  private readonly lent: Lent;
  /** How far the picture of the whole row has come: its camera stands far to the left, where otherwise the light of Home is valid. */
  private whole = 0;

  constructor(private readonly tools: Tools) {
    const { light, air } = tools.stage; this.bench = new Bench(light, air, !tools.wide()); this.dust = new Puffs(air, 48); this.group.add(this.dust.mesh); this.slim = !tools.wide();
    this.lent = new Lent(tools.stage, ["lamp", "sun"], (c) => { this.whole += ((this.me && !this.spot ? 1 : 0) - this.whole) * 0.06; return Math.max(this.whole * smooth(0.8, 2.4, c.x), smooth(4.4, 6.8, c.x)) * smooth(-2.6, -1, c.y); }); this.lent.mine.lamp.set(X0 - 0.35, 0.5, -0.8, 1.6); this.sun.copy(this.lent.mine.sun as Vector3);
  }
  /** The country he goes through, and the two stations nearest to it, one small piece after the other. The rest of the row follows while the picture stands. */
  *start(): Work<void> { yield* this.country(); yield* this.lamps(); yield* this.raise("mirror"); yield; yield* this.raise("gate"); yield; }

  // ── the country goes on ───────────────────────────────────────────────
  /** The meadow of Home ends a few steps to the right of the tent, so the row brings its own: the same ground, the same hills, and a forest where the path goes in. */
  private *country(): Generator<void> {
    const { light, air } = this.tools.stage, X1 = 14, X2 = X1 + 24, Z0 = -11.6, PATH = /* glsl */ `float trod(vec2 p){ float c = 0.07 * sin(p.x * 0.9) + 0.03 * sin(p.x * 2.3 + 1.0), w = 0.34 + 0.05 * sin(p.x * 1.7 + 0.6) + 0.02 * sin(p.x * 4.1); return abs(p.y - c) / w; }`;
    const floor = new Group(), s = this.bench.shape(0); s.sheet(66, 22, (u, v) => { const x = X1 - 0.02 + (X2 - X1) * u, z = EDGE + (Z0 - EDGE) * v ** 1.7; return [x, ground(x, z), z]; }, "#ffffff");
    const m = new Mesh(s.geometry(), field(light, air, { path: PATH, patches: ["#4f3380", "#66408a", "#834a90"], dust: ["#dba695", "#f6d9b6"] })); m.renderOrder = -4; floor.add(m); yield;
    // What is under the grass, for a broad picture and for the flight down to the money.
    const e = this.bench.shape(0), r0 = seeded(41), beds = ["#4a2a55", "#8a4a34", "#74392c", "#5a2c2c", "#40203a"], lips = ["#4a2a55", "#b36c49", "#95513c", "#774139", "#5b3350"], under = [0.34, 1.5, 3.4, 6.8], edge = (x: number, i: number) => (i < 0 ? ground(x, EDGE) : i > 3 ? -11 : -under[i]! + 0.35 * noise(x * 0.5, 2 + i * 3) + 0.1 * noise(x * 2, 5 + i) + 0.03 * noise(x * 7, i));
    const bed = (x: number, y: number) => { let i = 0; while (i < 4 && y < edge(x, i)) i++; return beds[i]!; }, strip = (z: number, c: string, a: (x: number) => number, b: (x: number) => number) => e.sheet(70, 1, (u, v) => { const x = X1 - 0.02 + (X2 - X1) * u; return [x, v < 0.5 ? a(x) : b(x), EDGE + z]; }, c);
    for (const [i, c] of beds.entries()) { strip(0, c, (x) => edge(x, i - 1), (x) => edge(x, i)); if (i) strip(0.003, lips[i]!, (x) => edge(x, i - 1), (x) => edge(x, i - 1) - 0.018 - 0.03 * Math.max(0, noise(x * 5, i + 20))); yield; }
    for (let i = 0; i < 44; i++) { const x = X1 + r0() * (X2 - X1), y = -0.5 - r0() * 5, q = 0.04 + r0() ** 2 * 0.15; chip(e, x, y, EDGE + 0.006, q, blend(bed(x, y), ["#d59a76", "#b98a94", "#8c6b8f"][i % 3]!, 0.5), r0() * 6); }
    yield; e.rough = 0.004; for (let i = 0; i < 18; i++) { const x = X1 + r0() * (X2 - X1), L = 0.5 + r0() * 1.4, d = r0() < 0.5 ? -1 : 1; e.rope([[x, ground(x, EDGE) - 0.06, EDGE + 0.01], [x + d * 0.08, -L * 0.4, EDGE + 0.05], [x + d * 0.3 * r0(), -L * 0.75, EDGE + 0.04], [x + d * 0.42, -L, EDGE + 0.01]], (t) => 0.024 * (1 - t * 0.8), "#a86f58", 4, 7); }
    yield; this.under = this.bench.put(e, floor, { ink: 0, fog: 0 }); this.group.add(floor); this.far.push({ g: floor, x0: X1, x1: X2 }); yield;
    // The two nearest ridges go on where those of Home stop, on the same line.
    const hills = this.bench.shape(0), slopes = this.bench.shape(0), ridge = (z: number, y: number, amp: number, f: number, seed: number, top: string, foot: string, x0: number, x1: number, trees: number) => {
      const sink = 3 + -z * 0.17, line = (x: number) => { const q = (x - SUNK * -z) / sink; return y + amp * (noise(x * f + seed, seed) * 0.7 + noise(x * f * 2.3 + seed, 1) * 0.3 + 0.35) * (1 - 0.92 * Math.exp(-q * q)) - amp * 0.35; };
      slopes.sheet(36, 3, (u, v) => { const x = x0 + (x1 - x0) * u; return [x, line(x) - v ** 1.4 * (y + amp + 2.4), z + v * 0.4]; }, (p) => blend(top, foot, smooth(0, 1.7 + y * 0.35, line(p.x) - p.y))); this.trees(slopes, trees, seed, () => { const x = x0 + r0() * (x1 - x0); return [x, line(x) - 0.08, z + 0.05]; }, top, 0.6 + -z * 0.05);
    };
    ridge(-29, 0.8, 1.5, 0.13, 5.1, "#a25a97", "#e58c8c", 30.8, 60, 12); yield; ridge(-20, 0.4, 0.95, 0.17, 8.4, "#7d4691", "#c06d96", 24.9, 58, 16); yield; ridge(-12.5, 0.12, 0.45, 0.24, 3.7, "#5d3985", "#8d4f92", 20.1, 54, 14); yield;
    // The forest at the end, three rows deep, bending towards the path.
    for (const [j, [R, top, foot, h, seed]] of ([[46, "#8a4d95", "#c87398", 2.2, 5], [40, "#6a3f8c", "#9a5695", 1.7, 11], [35.5, "#4a2f78", "#66407f", 1.25, 23]] as const).entries()) { const at = (u: number): [number, number] => { const a = 0.5 + u * 1.25; return [X0 + Math.sin(a) * R, -Math.cos(a) * R * 0.9]; }, line = (u: number) => 0.25 + h * 0.4 * (0.6 + 0.4 * noise(u * 9 + seed, seed)); hills.sheet(36, 3, (u, v) => { const [x, z] = at(u); return [x, line(u) * (1 - v) - 0.8 * v, z]; }, (p) => blend(foot, top, smooth(-0.4, h * 0.5, p.y))); this.trees(hills, 16, seed, () => { const u = 0.18 + r0() * 0.82, [x, z] = at(u); return [x, line(u) - 0.12, z + 0.1]; }, top, h * (1.5 - j * 0.1));  yield; }
    const hg = new Group(), hm = this.bench.put(hills, hg, { ink: 0, fog: 0 }); hm.renderOrder = -5; yield; (this.slopes = this.bench.put(slopes, hg, { ink: 0, fog: 0 })).renderOrder = -5; this.group.add(hg); this.far.push({ g: hg, x0: 14, x1: 70 }); yield;
    // Grass, in pieces of a few steps, so only what is seen costs anything.
    for (let i = 0; i < 5; i++) { const x0 = 13 + i * 4.6, m = yield* this.sward(x0, x0 + 4.6, 540, 60 + i), g = new Group(); g.add(m); this.group.add(g); this.grass.push({ g, m, n: (m.geometry as unknown as { instanceCount: number }).instanceCount, x: x0 + 2.3 }); }
    const r = seeded(78), kinds: [string, string][] = [["#fff3dc", "#ffb13c"], ["#ffd66b", "#e8783c"], ["#ffb3c4", "#fff0d8"], ["#d3c4ff", "#ffd66b"]];
    for (let j = 0; j < 4; j++) {
      const x0 = 13 + j * 5.5, wild = this.bench.shape(0), st = this.bench.shape(0.003), w = new Group();
      for (let i = 0; i < 12; i++) { const x = x0 + r() * 5.5, z = i % 3 ? -0.8 - r() ** 1.4 * 2.6 : 0.55 + r() * 0.5, c = kinds[Math.floor(r() * 4)]!; if (trodden(x, z) > 0.05 || this.taken(x, z)) continue; flowers(wild, x, z, ground, { n: 3 + Math.floor(r() * 3), colour: c[0], heart: c[1], seed: i + j * 20 + 90, size: 0.62 + r() * 0.42 }); }
      yield;
      for (let i = 0; i < 8; i++) { const x = x0 + r() * 5.5, z = 0.36 * (r() < 0.5 ? -1 : 1) * (1 + r() * 0.6), q = 0.016 + r() * 0.034; st.down(x, ground(x, z) + q * 0.2, z, r() * 3, r() * 3, 0, 1.15, 0.66, 1).ball(q, blend("#8c78a8", "#d8c2cf", r()), 7, 5).up(); }
      yield; this.bench.put(wild, w, { ink: 0 }); yield; this.bench.put(st, w, { ink: 1.1 }); yield; this.group.add(w); this.far.push({ g: w, x0, x1: x0 + 5.5, near: true });
    }
  }
  private trees(s: Shape, n: number, seed: number, at: () => P3, top: string, size: number) { const r = seeded(seed * 13 + 2), t = blend(top, "#2b1a52", 0.35); for (let i = 0; i < n; i++) { const [x, y, z] = at(), h = (0.42 + r() * 0.5) * size; s.down(x, y, z); for (let k = 0; k < 3; k++) s.down(0, h * (0.12 + k * 0.24), 0).stick(h * (0.24 - k * 0.055), 0.004, h * 0.42, blend(t, top, k * 0.2), 6).up(); s.up(); } }
  /** Grass in tufts, sown as the meadow of Home is, and left out where something stands. */
  private *sward(x0: number, x1: number, tufts: number, seed: number): Generator<void, Mesh> {
    const r = seeded(seed), out: Blade[] = [], ss = (x: number, a: number, b: number) => smooth(a, b, x);
    for (let i = 0; i < tufts; i++) {
      if (i % 180 === 179) yield;
      const z = EDGE - 0.03 - r() ** 1.7 * 7, x = x0 + r() * (x1 - x0), k = trodden(x, z); if (k > 0.3 || r() < k * 2 || this.taken(x, z)) continue;
      const patch = noise(x * 0.9 + 11, z * 1.3), front = ss(z, 0.75, EDGE), rim = ss(k, 0.02, 0.2); if (patch < -0.05 && r() < 0.8 - front * 0.7 - rim * 0.3) continue;
      const gold = ss(noise(x * 0.42 - 3, z * 0.5 + 1), -0.2, 0.5), base = turf(x, z), deep = ss(front, 0.25, 1), n = 4 + Math.floor(r() * 4), tall = (0.075 + 0.085 * r()) * (1 - rim * 0.45) * (1 + front * 0.75) * (1 + ss(-z, 1.5, 7) * 0.7) * (0.75 + 0.5 * ss(patch, -0.1, 0.6)), wide = 0.016 + front * 0.006 + ss(-z, 1.5, 6) * 0.014;
      const lit = blend(blend(base, "#e08aa6", 0.42), "#ffc286", gold * 0.62), tip = blend(lit, "#3d2560", deep * 0.72), root = blend(base, "#38205c", 0.06 + deep * 0.6);
      for (let j = 0; j < n; j++) { const q = (j / (n - 1) - 0.5) * 2, a = q >= 0 ? 0 : Math.PI, bx = x + q * 0.026 + (r() - 0.5) * 0.012, bz = z + (r() - 0.5) * 0.03; out.push({ x: bx, y: ground(bx, bz) - 0.006, z: bz, h: tall * (1 - 0.34 * Math.abs(q)) * (0.82 + r() * 0.3), w: wide * (0.8 + r() * 0.4), turn: a + (r() - 0.5) * 1.3, lean: Math.abs(q) * 0.72 + r() * 0.16, root, tip: blend(tip, r() < 0.5 ? lit : base, r() * 0.28) }); }
    }
    yield; const m = meadow(this.tools.stage.light, this.tools.stage.air, out); yield; return m;
  }
  /** Where a station has its feet: no grass grows through a counter. */
  private taken(x: number, z: number) { const i = Math.round((x - X0) / STEP), q = x - (X0 + i * STEP), id = ROW[i]; if (z > 0.35 || z < -1) return false; const b = ({ gate: [0.16, -0.58, 0.75, 0.16], stall: [0.3, -0.5, 0.72, 0.32], bow: [0.82, -0.14, 0.34, 0.24], keys: [0.42, -0.42, 0.55, 0.12], letter: [0.42, -0.2, 0.3, 0.2], lamp: [0.66, -0.24, 0.22, 0.2], bell: [0.4, -0.4, 0.5, 0.14], box: [0.4, -0.05, 0.55, 0.3] } as Partial<Record<Id, [number, number, number, number]>>)[id as Id]; return !!b && Math.abs(q - b[0]) < b[2] && Math.abs(z - b[1]) < b[3]; }

  /** Low lamps beside the path, halfway between two stations. */
  private *lamps(): Generator<void> {
    const colours = ["#ffab4f", "#ff8f66", "#ffbe5c"]; for (let i = 0; i <= ROW.length; i++) {
      const x = X0 + STEP * (i - 0.5), z = -0.52, g = new Group(), s = this.bench.shape(0.003), side = i % 2 || !i ? -1 : 1, c = colours[i % 3]!; g.position.set(x, ground(x, z), z);
      pole(s, 0.024, 0.017, 0.86, WOOD.mid); s.rope([[0, 0.7, 0], [side * 0.05, 0.8, 0.02], [side * 0.15, 0.83, 0.05], [side * 0.2, 0.79, 0.07]], (t) => 0.014 * (1 - t * 0.45), WOOD.mid, 6, 9); for (let k = 0; k < 4; k++) stone(s, Math.cos(k * 1.7) * 0.05, 0.015, Math.sin(k * 1.7) * 0.05, 0.07, 0.05, 0.06, k % 2 ? "#8c78a8" : "#a892b4", k); this.bench.put(s, g, { ink: 1.2 });
      const h = new Group(); h.position.set(side * 0.2, 0.79, 0.07); const l = this.bench.shape(0.001); lantern(l, 0, -0.17, 0, c, 0.92, 0.06); this.bench.put(l, h, { ink: 1.1, glow: 0.42 }); g.add(h); const w = glow(this.tools.stage.air, c, 0.42, { flicker: 0.07 }); w.position.y = -0.17; h.add(w); much(w, 0.42); this.group.add(g); const sw = new Swing(0.3, 0.5); this.posts.push({ g, x, swing: sw, light: w }); g.userData.hang = h; yield;
    }
    // For the picture of the whole row the lamps further off are one piece: from there nobody sees them swing.
    const far = this.bench.shape(0.002), lit = this.bench.shape(0.001); this.posts.forEach((p, i) => { if (i < 1) return; const side = i % 2 ? -1 : 1, { y, z } = p.g.position; far.down(p.x, y, z); pole(far, 0.026, 0.02, 0.86, WOOD.mid); far.rope([[0, 0.7, 0], [side * 0.06, 0.81, 0.03], [side * 0.2, 0.79, 0.07]], 0.013, WOOD.mid, 5, 5); far.up(); lit.down(p.x, y, z); lantern(lit, side * 0.2, 0.62, 0.07, colours[i % 3]!, 0.96, 0.06); lit.up(); }); yield; this.bench.put(far, this.distant, { ink: 0 }); this.bench.put(lit, this.distant, { ink: 0, glow: 0.55 }); yield; this.distant.visible = false; this.group.add(this.distant);
    this.group.add(new Moths(this.tools.stage.air, this.posts.flatMap((p, i) => { const h = p.g.userData.hang as Group, at = (k: number): P3 => [p.x + h.position.x, p.g.position.y + h.position.y - 0.17 + 0.03 * k, h.position.z + p.g.position.z]; return [{ at: at(1), r: 0.17, size: 0.03 }, ...(i % 2 ? [{ at: at(-1), r: 0.21, size: 0.026, colour: "#ffd1a0" }] : [])]; })).mesh);
  }

  // ── building ──────────────────────────────────────────────────────────
  /** Builds a station. Whoever needs one at once gets what is missing of it at once. */
  private build(id: Id) { if (this.stops.has(id)) return; const r = this.rising, mine = r?.id === id, work = mine ? r.work : this.raise(id); if (mine) { r.now = true; this.rising = null; } atOnce(work); }
  private rising: { id: Id; work: Work<void>; now: boolean } | null = null; private follows = false;
  /** The rest of the row, station after station, for whoever has a moment for a piece of it. */
  *rest(warm: (piece: Object3D) => Work<void>): Work<void> {
    this.follows = true;
    while (this.todo.length) { const id = this.todo[0]!, r = (this.rising = { id, now: false, work: null as unknown as Work<void> }); r.work = this.raise(id, function* (g) { if (!r.now) yield* warm(g); }); while (this.rising === r) { const q = r.work.next(); if (q.done) this.rising = null; else yield q.value; } }
  }
  private *raise(id: Id, warm?: (piece: Object3D) => Work<void>): Work<void> {
    const i = this.todo.indexOf(id); if (i >= 0) this.todo.splice(i, 1); const x = xOf(id), g = new Group(), near = new Group(); g.position.x = x; g.add(near); g.visible = false; this.group.add(g);
    const s = { id, x, g, near, k: new Spring(0, 0, 6.5, 0.66), stand: { at: [x - 0.3, 0.5, 0.05], yaw: 0.5, does: "idle", mood: "calm", sees: null }, view: { c: 0, yaw: 0.05 }, small: [], dim: false } as unknown as Stop; yield* this.how[id]!(s); if (warm) yield* warm(g); else yield; g.visible = true; this.stops.set(id, s);
    // From the end of the row only the large shapes of the further ones are drawn.
    const n = ROW.indexOf(id), size = (m: Mesh) => (m.geometry.index?.count ?? 0) / 3, all: Mesh[] = []; g.traverse((o) => { if ((o as Mesh).isMesh) all.push(o as Mesh); }); const flat = all.filter((m) => (m.material as ShaderMaterial).side !== BackSide && !s.small.includes(m)), top = Math.max(...flat.map(size)); if (n > 1) for (const m of all) if (!flat.includes(m) || size(m) < (n > 3 ? top : 700)) s.small.push(m); if (n < 2) for (const m of all) if ((m.material as ShaderMaterial).side === BackSide && size(m) < (n ? 2400 : 480)) s.small.push(m);
  }
  private readonly how: Partial<Record<Id, (s: Stop) => Generator<void>>> = { mirror: (s) => this.mirror(s), gate: (s) => this.gate(s), stall: (s) => this.stall(s), bow: (s) => this.bow(s), bird: (s) => this.bird(s), keys: (s) => this.keys(s), letter: (s) => this.letter(s), net: (s) => this.net(s), lamp: (s) => this.lamp(s), bell: (s) => this.bell(s), box: (s) => this.ironbox(s) };
  /** The height of the ground at a place of a station. */
  private y(s: Stop, x: number, z: number) { return ground(s.x + x, z); }
  private *still(s: Stop, draw: (q: Shape) => void, o: { ink?: number; glow?: number; into?: Group; rough?: number } = {}): Generator<void, Mesh> { const q = this.bench.shape(o.rough ?? 0.003); draw(q); yield; return this.bench.put(q, o.into ?? s.g, { ink: o.ink ?? 1.3, glow: o.glow, shadow: true }); }
  private light(s: Stop, colour: string, size: number, at: P3, k = 0.45, o: { flicker?: number; hard?: number } = {}, into: Object3D = s.g) { const m = glow(this.tools.stage.air, colour, size, { flicker: o.flicker ?? 0.07, hard: o.hard ?? 2 }); m.position.set(...at); much(m, k); into.add(m); return m; }
  /** Too fine to be seen from the end of the row. */
  private fine(s: Stop, ...what: Object3D[]) { for (const o of what) o.traverse((q) => { if ((q as Mesh).isMesh) s.small.push(q as Mesh); }); }
  /** The long shade of big pieces, from a plain model of them. */
  private shade(s: Stop, draw: (q: Shape) => void) { const q = this.bench.shape(0); draw(q); const m = shadeOf([{ g: q.geometry() }], (x, z) => ground(s.x + x, z)); s.g.add(m); if (s.id !== "mirror") this.fine(s, m); return m; }
  private spotAt(s: Stop, name: string, at: Object3D | Vector3, r = 0) { this.points.set(name, at instanceof Vector3 ? at.clone().add(V(s.x)) : at); if (r) this.touch.set(name, { at: this.points.get(name)!, r }); }

  // ── his face and his clothes ──────────────────────────────────────────
  /**
   * How he stands before the mirror: `base` is the way he faces there (towards the glass, or towards us for his face), `x`
   * how far the finger has turned him, `own` the little he turns by himself, `us` whether he looks at whoever is there. A
   * turn he has walked away from is over.
   */
  private readonly twist = { to: 0, heard: 0 as number | undefined, x: new Spring(0, 0, 13, 0.92), own: 0, us: false, base: GLASSWARD };
  private *mirror(s: Stop): Generator<void> {
    const { air } = this.tools.stage, { x } = s, ty = this.y(s, -0.8, -1.5); s.view = { c: 0.02, yaw: 0.05 }; s.stand = { at: [x - 0.2, 0.5, 0.06], yaw: 0.66, does: "think", mood: "calm", sees: V(x + 0.38, 0.86, 0) };
    const TURN = -0.2, A: P3 = [-0.8 + Math.sin(TURN) * 0.73, 1.2, -1.52 + Math.cos(TURN) * 0.73], B: P3 = [1.28, 1.13, -0.92];
    yield; yield* this.still(s, (q) => { q.down(-0.8, ty, -1.52, 0, TURN, 0, 1.24); tent(q); q.up(); q.down(B[0], this.y(s, B[0], B[2]), B[2]); pole(q, 0.026, 0.02, 1.24, WOOD.mid); q.up(); pennant(q, B[0], this.y(s, B[0], B[2]) + 1.2, B[2], "#ffc93c", 0.17); cord(q, A, B, 0.075, 0.0055); q.rope([[1.3, 1.18, -0.92], [1.5, 0.5, -0.86], [1.66, 0.0, -0.8]], 0.0055, "#e6c79c", 4, 6); });
    yield; this.shade(s, (q) => { q.down(-0.8, ty, -1.52, 0, TURN, 0, 1.24).add(prism(0.62, 0.96, 1.2), "#fff").up(); q.down(0.5, 0, -0.08, 0, -0.55, 0); q.down(0, 0.68, 0).box(0.66, 1.0, 0.05, "#fff").up(); for (const e of [-0.415, 0.415]) q.down(e, 0.42, 0).box(0.05, 0.84, 0.05, "#fff").up(); q.up(); q.down(-0.72, 0.14, 0.02, 0, 0.3, 0).box(0.6, 0.28, 0.33, "#fff").up(); });
    yield; const door = this.light(s, "#ff9f45", 0.8, [-0.85, 0.5 + ty, -1.26], 0.5, { flicker: 0.05 }), inl = this.bench.shape(0.001); lantern(inl, -0.88, 0.66 + ty, -1.13, "#ffa64a", 0.8, 0.3); this.bench.put(inl, s.near, { ink: 1, glow: 0.5 });
    // The line with his clothes on it.
    const w = this.bench.shape(0.002), hang = (what: Parameters<typeof washing>[1], t: number, a: string, b: string) => { const p = onCord(A, B, 0.075, t); washing(w, what, p[0], p[1], p[2], 0.05 + (t - 0.5) * 0.3, a, b); }; hang("scarf", 0.55, "#f3b45a", "#d9694f"); hang("shirt", 0.39, "#f6dcc0", "#d4607a"); hang("hood", 0.8, "#7f6ac2", "#fff0d8"); hang("socks", 0.92, "#ef7f74", "#fff0d8"); this.bench.put(w, s.near, { ink: 1.15, shadow: false });
    // The mirror: posts that stand, a frame that swings between them.
    const mir = new Group(), swing = new Group(), fr = this.bench.shape(0.002), po = this.bench.shape(0.003); mir.position.set(0.52, this.y(s, 0.52, -0.08), -0.08); mir.rotation.y = -0.6; s.g.add(mir); mirrorFrame(fr, po); this.bench.put(po, mir, { ink: 1.3, shadow: true }); swing.position.y = 0.82; mir.add(swing); const inner = new Group(); inner.position.y = -0.82; swing.add(inner); this.bench.put(fr, inner, { ink: 1.3 }); const twin = new Twin(this.tools.stage.gl, this.tools.stage.light), glass = mirrorGlass(air.u.uTime, twin.target.texture); glass.position.z = 0.004; inner.add(glass); (glass.material as ShaderMaterial).addEventListener("dispose", () => twin.target.dispose()); const back = this.bench.shape(0.002); back.down(0, 0.62, -0.02).box(0.56, 0.86, 0.02, WOOD.dark).up(); this.fine(s, this.bench.put(back, inner, { ink: 0 }));
    // The trunk, and who sleeps in it.
    const tr = new Group(); tr.position.set(-0.74, this.y(s, -0.74, 0.0), 0.0); tr.rotation.y = 0.32; s.g.add(tr); const tq = this.bench.shape(0.003); trunk(tq); for (const [px, c, k] of [[-0.18, "#ff9f8b", 1], [0.02, "#fff0d8", 0.9], [0.19, "#ffd27a", 1.1]] as const) tq.down(px, 0.2, 0, 0, 0.2, 0, 1.15, 0.62 * k, 1.35).ball(0.095, c, 12, 8).up(); slab(tq, 3, 8, (u, v) => [0.1 + (u - 0.5) * 0.12, v < 0.3 ? 0.262 : 0.262 - (v - 0.3) * 0.26, v < 0.3 ? 0.06 + v * 0.42 : 0.187 + 0.012 * Math.sin(v * 9)], 0.012, (p) => (Math.floor(-p.y / 0.045 + 20) % 3 === 0 ? "#fff0d8" : "#e2707c")); this.bench.put(tq, tr, { ink: 1.3, shadow: true });
    yield; const lid = this.bench.part(tr, [0, 0.25, -0.17], (q) => trunkLid(q), { ink: 1.3 }); lid.rotation.x = -1.95; const cat = this.bench.part(tr, [-0.02, 0.232, 0.005], (q) => sleepingCat(q), { ink: 1.15 }); cat.rotation.y = 0.12;
    // A kettle that is never quite boiling.
    const tp = new Group(); tp.position.set(1.12, this.y(s, 1.12, -0.42), -0.42); s.near.add(tp); const tpq = this.bench.shape(0.003); tripod(tpq); this.bench.put(tpq, tp, { ink: 1.15 }); const ket = this.bench.part(tp, [0, 0.33, 0], (q) => kettle(q), { ink: 1.15 }); const em = flame(air, 0.13); em.position.y = 0.03; tp.add(em); this.light(s, "#ff9a4c", 0.42, [0, 0.12, 0.05], 0.4, { flicker: 0.16 }, tp); tp.add(sparks(air, Array.from({ length: 5 }, () => ({ x: 0, y: 0.08, z: 0, size: 0.028, colour: "#ffb04a", kind: "ember" as const })))); this.fine(s, tp);
    const eye = s.stand.sees!, tilt = new Spring(-0.05, -0.05, 6.5, 0.16), glassU = (glass.material as ShaderMaterial).uniforms, seen = glassU.uMe!.value as Vector3, look = V(), wake = new Spring(0, 0, 11, 0.24), bang = new Spring(0, 0, 9, 0.3); s.lamp = [-0.55, 0.6, -1.0, 1.35];
    this.spotAt(s, "mirror", swing, 0.42); this.spotAt(s, "trunk", tr, 0.3); this.spotAt(s, "cat", cat, 0.12);
    s.step = (dt, t, k) => { tilt.step(dt); swing.rotation.x = tilt.x + 0.012 * Math.sin(t * 0.8); glassU.uTilt!.value = tilt.x; const q = 1 + 0.028 * Math.sin(t * 1.5); wake.step(dt); bang.step(dt); cat.scale.set(1 + (q - 1) * 0.4, q + wake.x * 0.16, 1 + (q - 1) * 0.6); cat.rotation.z = wake.x * 0.12; lid.rotation.x = -1.95 + bang.x * 0.4; ket.rotation.z = 0.05 * Math.sin(t * 1.3) + 0.012 * Math.sin(t * 9) * k; much(door, 0.42 + 0.06 * Math.sin(t * 2.1)); const me = this.me; if (me && this.at(s)) { const w = this.twist; w.x.to = w.to; w.x.w = w.to ? 13 : 7; if (this.tools.calm()) w.x.jump(); else w.x.step(dt); const far = Math.abs(w.x.x); s.stand.yaw = w.base + w.own * (1 - clamp(far * 2.5)) + w.x.x; if (far > 0.004) { const r = me.root.rotation; r.y = near(s.stand.yaw, r.y) + (s.stand.yaw - near(s.stand.yaw, r.y)) * (this.tools.calm() ? 1 : Math.min(1, dt * 18)); } s.stand.sees = far > 0.45 || w.us ? null : eye; }
      // The glass has him as soon as he comes near it, also while he is still on his way.
      if (me && this.of(this.spot) === "mirror" && Math.abs(me.root.position.x - x) < 1.15) { look.copy(me.root.position); mir.worldToLocal(look); seen.set(clamp(look.x * (this.spot === "dress" && !this.tools.wide() ? 0.21 : 0.13), -0.13, 0.13), 0, Math.min(1, seen.z + dt * 3)); if (this.spot !== "face") twin.take(me, mir.getWorldPosition(look), t); } else seen.z = Math.max(0, seen.z - dt * 2); };
    const tw = this.twist; s.poke = (id) => { if (id === "mirror") tilt.v += 1.6; else if (id === "cat") wake.v += 6; else if (id === "trunk") bang.v -= 3; };
    const self = this; s.act = function* (me) {
      eye.set(x + 0.36, me.root.position.y + 0.34, 0.02); const close = self.spot === "face"; tw.us = close; if (!close) tilt.v += 1.2; yield close ? 1 : 1.7;
      // Close to his face he stands still and shows it: from the front, then a little from both sides.
      const face = [() => { me.feel("bright"); tw.own = 0; }, 2.6, () => { me.feel("calm"); tw.own = 0.34; }, 1.9, () => { me.feel("glad"); tw.own = -0.3; }, 1.9, () => { me.feel("calm"); tw.own = 0; }, 2.4, () => me.feel("wonder"), 1.3];
      const whole = [() => { me.feel("wonder"); tw.own = 0.29; }, 0.9, () => { tw.own = -0.38; }, 1.0, () => { tw.own = -0.04; void me.play("chest", { soft: 0.2 }); me.feel("glad"); }, 1.3, () => { void me.play("proud", { soft: 0.28 }); me.feel("proud"); }, 1.9, () => { tw.own = 0; tw.us = true; }, 0.5, () => me.feel("wink"), 1.1, () => me.feel("bright"), 1.6, () => { tw.us = false; void me.play("think", { soft: 0.3 }); me.feel("think"); }, 3.6];
      while (true) {
        // While a finger turns him he stands still and lets himself be looked at.
        if (tw.to || Math.abs(tw.x.x) > 0.1) { tw.own = 0; if (me.playing !== "idle") void me.play("idle", { soft: 0.25 }); me.feel("bright"); yield () => !tw.to && Math.abs(tw.x.x) < 0.1; yield 0.6; continue; }
        for (const g of close ? face : whole) { if (tw.to) break; if (typeof g === "function") g(); else yield g; }
      }
    };
    s.away = () => { tw.to = tw.own = 0; tw.us = false; tw.x.to = 0; tw.x.jump(); s.stand.yaw = tw.base; s.stand.sees = tw.base === GLASSWARD ? eye : null; };
  }

  // ── real money ────────────────────────────────────────────────────────
  private *gate(s: Stop): Generator<void> {
    const { x } = s, gx = 0.2, z = -0.58, W = 0.6, gy = this.y(s, gx, z); s.view = { c: 0.08, yaw: 0.13 }; s.stand = { at: [x - 0.5, 0.5, 0.02], yaw: 0.72, does: "think", mood: "calm", sees: V(x + gx, 0.72, z) };
    // The way behind it: gold when the gate is open.
    const go = (v: number): [number, number] => { const Z = z + 0.16 - v ** 1.5 * 10.6, d = -Z + z; return [gx - 0.085 * d + 0.2 * Math.sin(d * 0.75) * smooth(0, 2.5, d), Z]; }, wide = (v: number) => 0.3 + 0.09 * Math.sin(v * 13) + v * 0.24;
    yield; const way = this.bench.shape(0); way.sheet(10, 60, (u, v) => { const [cx, cz] = go(v), e = Math.abs(u - 0.5) * 2, w = wide(v) * (1 + 0.16 * noise(v * 60, u < 0.5 ? 3 : 8) * smooth(0.6, 1, e)), X = cx + (u - 0.5) * 2 * w; return [X, ground(x + X, cz) + 0.012 - 0.02 * smooth(0.9, 1, e), cz]; }, (p) => { const n = noise(p.x * 3, p.z * 13); return n > 0.24 ? "#f6d9b6" : n > -0.1 ? "#e8bda6" : "#dba695"; }); const wm = this.bench.put(way, s.g, { ink: 0, shadow: true }); wm.renderOrder = -3;
    const lit = this.bench.shape(0); lit.sheet(6, 40, (u, v) => { const [cx, cz] = go(v), X = cx + (u - 0.5) * 2 * wide(v) * (1.1 + 0.6 * v); return [X, ground(x + X, cz) + 0.02, cz]; }, (p) => { const d = -(p.z - z); return new Color(smooth(-0.4, 0.4, d) * (1 - 0.6 * smooth(2, 10, d)), 0, 0); }); const gold = lightOn(lit.geometry(), "#ffb24a"); gold.renderOrder = -2; s.g.add(gold); const sunny = this.light(s, "#ffc46b", 1.3, [gx - 0.1, gy + 0.55, z - 1.2], 0, { flicker: 0, hard: 1.8 });
    yield; yield* this.still(s, (q) => {
      for (const e of [-1, 1]) { q.down(gx + e * (W + 0.08), this.y(s, gx + e * (W + 0.08), z), z); gatePost(q, 1.02); q.up(); for (let i = 1; i < (e < 0 ? 2 : 3); i++) { const px = gx + e * (W + 0.08 + i * 0.52), py = this.y(s, px, z); q.down(px, py, z, 0, i, 0.04 * Math.sin(i * 7)); pole(q, 0.035, 0.028, 0.56 + 0.05 * Math.sin(i * 3), WOOD.mid); q.up(); for (const h of [0.2, 0.42]) q.rope([[px - e * 0.52, h + this.y(s, px - e * 0.52, z), z + 0.03], [px - e * 0.26, h + 0.012 + this.y(s, px - e * 0.26, z), z + 0.036], [px + e * 0.03, h + py + 0.01 * Math.sin(i + h * 9), z + 0.032]], 0.0185, h > 0.3 ? "#b2714f" : WOOD.warm, 7, 6); } }
    });
    yield; this.shade(s, (q) => { for (const e of [-1, 1]) q.down(gx + e * (W + 0.08), 0.5, z).box(0.14, 1.06, 0.14, "#fff").up(); q.down(gx + 0.2, 0.2, z).box(2.6, 0.05, 0.03, "#fff").up(); q.down(gx + 0.2, 0.43, z).box(2.6, 0.05, 0.03, "#fff").up(); });
    yield; const wings = ([[-1, 1], [1, -1]] as const).map(([e, flip], i) => { const g = this.bench.part(s.g, [gx + e * (W + 0.005), gy, z + 0.03], (q) => { gateWing(q, W, 0.88, flip as 1 | -1, i + 1); q.down(flip * (W - 0.012), 0.55, 0.05).box(0.03, 0.62, 0.012, "#5d5678").up(); }, { ink: 1.3, shadow: true }); return g; });
    yield; const lamps = this.bench.shape(0.001), panes = this.bench.shape(0); for (const e of [-1, 1]) { const px = gx + e * (W + 0.08), py = this.y(s, px, z) + 1.2; lamps.down(px, py, z); panes.down(px, py, z); ironLantern(lamps, panes, 1.05); lamps.up(); panes.up(); this.light(s, "#ffb860", 0.4, [px, py, z + 0.02], 0.45); } this.bench.put(lamps, s.g, { ink: 1.15 }); this.bench.put(panes, s.g, { ink: 0, glow: 0.6 });
    // The two locks. The upper one hangs on the left wing, the lower one on the right: each of them is enough to keep it shut.
    const locks = [0, 1].map((i) => {
      const wing = wings[i]!, flip = i ? -1 : 1, hang = new Group(); hang.position.set(flip * (W - 0.004), i ? 0.46 : 0.83, 0.085); wing.add(hang); hang.scale.setScalar(1.12); const staple = this.bench.shape(0.001); staple.down(0, 0.075, -0.03).box(0.075, 0.075, 0.018, "#5d5678").up().rope([[-0.022, 0.09, -0.02], [-0.022, 0.085, 0.022], [0.022, 0.085, 0.022], [0.022, 0.09, -0.02]], 0.0095, "#8f86ad", 6, 10); const sm = new Group(); hang.add(sm); this.bench.put(staple, sm, { ink: 1.1 }); this.fine(s, sm);
      const turn = new Group(); turn.position.y = 0.09; hang.add(turn); const bow = this.bench.part(turn, [0.064, -0.095, 0], (q) => lockBow(q), { ink: 1.2 }), body = this.bench.part(turn, [0, -0.095, 0], (q) => lockBody(q), { ink: 1.35, casts: true }), hole = this.light(s, "#ffd27a", 0.13, [0, -0.19, 0.075], 0, {}, body), cloth = this.bench.part(turn, [0, 0.012, 0.0], (q) => overCloth(q, 0.155, 0.32, 0.1, i ? "#d9c3ea" : "#efd8bd", i ? "#a88fc4" : "#c9a58f"), { ink: 1.2 });
      this.fine(s, hole); this.spotAt(s, `lock:${i}`, body, 0.17); return { turn, bow, body, cloth, hole, open: new Spring(0, 0, 9, 0.34), hid: new Spring(1, 1, 8, 0.8), sway: new Spring(0, 0, 7.5, 0.09) };
    });
    this.fine(s, gold, sunny, wm); const swing = new Spring(0, 0, 3.4, 0.5), knock = new Spring(0, 0, 19, 0.16); let was = "", known = false; s.poke = (id) => { if (id === "gate") { knock.v += 9; for (const l of locks) l.sway.v += 1.5; } else locks[id === "lock:1" ? 1 : 0]!.sway.v += 3; }; s.lamp = [gx, 0.95, z + 0.35, 1.5]; this.spotAt(s, "gate", V(gx, 0.55, z), 0.5);
    s.step = (dt, t, k) => {
      const now = this.facts.locks, key = String(now); if (key !== was) { now.forEach((v, i) => { const l = locks[i]!; l.open.to = v === true ? 1 : 0; l.hid.to = v === null ? 1 : 0; if (known) l.sway.v += v === true ? 3.4 : 1.6; else { l.open.jump(); l.hid.jump(); } }); swing.to = now[0] === true && now[1] === true ? 1 : 0; if (!known) swing.jump(); else if (swing.to && this.at(s)) this.dust.puff(V(x + gx, gy + 0.03, z + 0.1), { n: 12, out: 0.6, up: 0.05, size: 0.08 }); const fresh = known; known = true; was = key; if (fresh && this.at(s) && this.me) this.run(s.act!(this.me)); }
      swing.step(dt); knock.step(dt); wings[0]!.rotation.y = swing.x * 1.72 + knock.x * 0.03; wings[1]!.rotation.y = -swing.x * 1.72 - knock.x * 0.022; much(gold, clamp(swing.x) * (0.62 + 0.05 * Math.sin(t * 1.7)) + 0.05); much(sunny, clamp(swing.x) * 0.4);
      for (const l of locks) { l.open.step(dt); l.hid.step(dt); l.sway.step(dt); const o = clamp(l.open.x, 0, 1.15), hid = clamp(l.hid.x); const a = 0.34 * o; l.body.rotation.z = a; l.body.position.set(0.064 * (1 - Math.cos(a)), -0.095 - 0.05 * o - 0.064 * Math.sin(a), 0); l.bow.rotation.y = -0.42 * o; l.turn.rotation.z = 0.1 * o + l.sway.x + 0.02 * k * Math.sin(t * 1.1 + l.turn.id); l.turn.rotation.x = 0.05 * Math.sin(t * 0.9 + l.turn.id) * k; much(l.hole, clamp(o) * 0.75 * (1 - hid)); l.cloth.visible = hid > 0.02; l.cloth.scale.set(0.6 + 0.4 * hid, Math.max(0.02, hid), 0.6 + 0.4 * hid); }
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
  private *stall(s: Stop): Generator<void> {
    const { x } = s, X = 0.32, Z = -0.52, gy = this.y(s, X, Z) + 0.01; s.view = { c: 0.08, yaw: 0.1 }; s.stand = { at: [x - 0.56, 0.5, 0.1], yaw: 0.78, does: "holdout", mood: "wonder", sees: V(x - 0.2, 0.84, 0.3) };
    yield; const cloth = this.bench.shape(0.002); yield* this.still(s, (q) => {
      q.down(X, gy, Z); stall(q, cloth);
      // What lies on it.
      const heap = (hx: number, hz: number, r: number, c: string[], mark: "star" | "leaf" | "ring", seed: number) => { const rr = seeded(seed); q.down(hx, 0.52, hz, 0.42, 0, 0); basket(q, r * 0.7, r, 0.085, { fine: false }); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = Math.sqrt(i / 9) * r * 0.66; q.down(Math.cos(a) * d, 0.082 + 0.022 * (1 - d / r) + rr() * 0.012, Math.sin(a) * d, (rr() - 0.5) * 0.9 + 0.35, rr() * 3, (rr() - 0.5) * 0.7); disc(q, 0.041 + rr() * 0.008, c[i % c.length]!, { mark, fine: false }); q.up(); } q.up(); };
      heap(-0.4, 0.06, 0.145, ["#eda43f", "#ffc85a"], "star", 3); heap(0.0, 0.08, 0.15, ["#5fae9c", "#7cc7ae", "#eda43f"], "leaf", 5); heap(0.4, 0.06, 0.145, ["#a884dc", "#8a6ccb", "#ffc85a"], "ring", 7);
      q.up();
    });
    yield; this.shade(s, (q) => { q.down(X, 0.27, Z).box(1.24, 0.52, 0.4, "#fff").up(); q.down(X, 1.18, Z + 0.06, 0.32, 0, 0).box(1.46, 0.02, 0.72, "#fff").up(); });
    yield; const roof = new Group(); roof.position.set(X, gy, Z); this.bench.put(cloth, roof, { ink: 1.25 }); s.g.add(roof);
    yield; const A: P3 = [X - 0.58, gy + 0.965, Z + 0.24], B: P3 = [X + 0.58, gy + 0.965, Z + 0.24], cards = new Group(), cq = this.bench.shape(0.001); cord(cq, A, B, 0.045, 0.0045); ["#fff6e6", "#ffe0b8", "#fff6e6", "#e9dcff", "#ffe0b8"].forEach((c, i) => { const p = onCord(A, B, 0.045, 0.12 + i * 0.19); cq.down(p[0], p[1] + 0.006, p[2] + 0.008, 0, 0.1 * Math.sin(i * 4), 0.05 * Math.sin(i * 2.3)); card(cq, 0.125, 0.165, c, i, (v) => Math.max(0, -v.y) * 0.5); cq.down(0, 0.004, 0.006).box(0.012, 0.034, 0.014, "#d59a66").up(); cq.up(); }); this.bench.put(cq, cards, { ink: 1.1 }); s.near.add(cards);
    yield; const li = this.bench.shape(0.001); lantern(li, X + 0.02, gy + 0.93, Z - 0.02, "#ffab4f", 0.9, 0.14); this.bench.put(li, s.g, { ink: 1.1, glow: 0.4 }); this.light(s, "#ffb860", 0.62, [X + 0.02, gy + 0.93, Z], 0.42); s.lamp = [X, gy + 0.86, Z + 0.3, 1.25];
    // The one he holds up.
    const coin = this.bench.part(s.near, [0, 0, 0], (q) => { q.down(0, 0, 0, Math.PI / 2, 0, 0); disc(q, 0.074, "#eda43f", { mark: "star", thick: 0.018 }); q.up(); }, { ink: 1.3 }), at = V(), up = new Spring(0, 0, 6, 0.6), blow = new Spring(0, 0, 13, 0.12); let spin = 0, toss = -1; s.poke = (id) => { if (id === "coin") { if (toss < 0) toss = 0; } else blow.v += 4; }; coin.visible = false; this.spotAt(s, "stall", V(X, 0.6, Z), 0.55); this.spotAt(s, "coin", coin, 0.12);
    s.step = (dt, t) => { const me = this.me; up.to = me && this.at(s) ? 1 : 0; up.step(dt); blow.step(dt); roof.rotation.z = blow.x * 0.012; cards.rotation.x = blow.x * 0.006 + 0.004 * Math.sin(t * 1.3); if (toss >= 0) { toss += dt / 0.72; if (toss >= 1) toss = -1; } const leap = toss < 0 ? 0 : 4 * toss * (1 - toss); coin.visible = up.x > 0.02 && !!me; if (coin.visible && me) { me.grip.L.getWorldPosition(at); s.near.worldToLocal(at); spin += dt * (toss < 0 ? 1.15 : 15); coin.position.set(at.x + 0.01, at.y + 0.1 + 0.42 * leap + 0.008 * Math.sin(t * 1.9), at.z + 0.01); coin.rotation.set(0.05, spin, 0.08 * Math.sin(t)); coin.scale.setScalar(Math.max(1e-3, up.x)); (s.stand.sees ?? at).copy(coin.getWorldPosition(at)); } };
    s.act = function* (me) { me.close("L", 0.12); while (true) { me.feel("wonder"); yield 2.6; me.feel("think"); void me.also("think", "armR", { soft: 0.3 }); yield 2.8; void me.also(null); me.feel("glad"); yield 0.4; void me.also("yes", "head", { soft: 0.2 }); yield 1.4; void me.also(null); yield 1.8; } };
    s.away = (me) => { me?.close("L", 0); void me?.also(null); };
  }

  // ── how much, and when to sell ────────────────────────────────────────
  private readonly pull = { k: new Spring(0.3, 0.3, 7, 0.9), hand: false, shot: 0 };
  /** How far he draws: 0 not at all, 1 to the cheek. From then on the page has the string, until it says null: then he goes on by himself. */
  draw(k: number | null) { const p = this.pull; if (k === null) { if (p.hand) { p.hand = false; p.k.to = 0.25; } return; } p.hand = true; p.k.w = 12; p.k.to = clamp(k); }
  /** Lets go. */
  shoot() { this.pull.shot = 1; }
  private *bow(s: Stop): Generator<void> {
    const { x } = s, { stage } = this.tools, TX = 0.84, TZ = -0.1, ty = this.y(s, TX, TZ), mid = V(TX - 0.045, ty + 0.7, TZ + 0.03), YAW = -0.34; s.view = { c: 0.1, yaw: 0.16 }; s.stand = { at: [x - 0.56, 0.5, 0.05], yaw: YAW, does: "aim", mood: "firm", sees: mid.clone().add(V(x)) };
    yield; yield* this.still(s, (q) => { q.down(TX + 0.02, ty, TZ - 0.03, 0, -1.02, 0); easel(q, 0.74, 0.25); q.up(); const bx = -1.02, bz = -0.34; q.down(bx, this.y(s, bx, bz), bz); barrel(q, 0.13, 0.3); for (let i = 0; i < 5; i++) { q.down(Math.cos(i * 1.4) * 0.055, 0.62 + 0.03 * Math.sin(i * 5), Math.sin(i * 1.4) * 0.05, Math.PI / 2 + 0.1 * Math.sin(i * 3), 0, 0.12 * Math.cos(i * 2)); q.down(0, 0, 0, 0, Math.PI, 0); arrow(q, 0.5, i % 2 ? "#ff9f6b" : "#a884dc"); q.up(); q.up(); } q.up(); for (const [hx, hz, k, a] of [[1.24, -0.86, 1.15, -0.5], [0.72, -1.05, 1, 0.35]] as const) { q.down(hx, this.y(s, hx, hz), hz, 0, a, 0, k); hay(q); q.up(); } });
    yield; this.shade(s, (q) => { q.down(TX, ty + 0.68, TZ, 0, -1.02, 0).box(0.56, 0.56, 0.09, "#fff").up(); q.down(TX + 0.03, 0.2, TZ).box(0.36, 0.5, 0.05, "#fff").up(); q.down(-1.02, 0.16, -0.34).box(0.24, 0.34, 0.2, "#fff").up(); });
    yield; const board = new Group(); board.position.set(TX, ty + 0.7, TZ); board.rotation.y = -1.02; s.g.add(board); const bq = this.bench.shape(0.003); straw(bq, 0.31); for (const [ax, ay, tilt] of [[-0.13, 0.05, 0.1], [0.12, -0.12, -0.08]] as const) { bq.down(ax, ay, -0.01, tilt, Math.PI + tilt, 0); arrow(bq, 0.34, "#a884dc"); bq.up(); } this.bench.put(bq, board, { ink: 1.35, shadow: true });
    // The bow: two halves that bend, a string of two pieces, an arrow.
    const bow = new Group(), up = this.bench.part(bow, [0, 0, 0], (q) => bowLimb(q), { ink: 1.3, casts: true }), low = this.bench.part(bow, [0, 0, 0], (q) => { q.down(0, 0, 0, 0, 0, 0, 1, -1, 1); bowLimb(q); q.up(); }, { ink: 1.3, casts: true }), str = [0, 1].map(() => { const g = this.bench.shape(0); g.stick(0.0034, 0.0034, 1, "#fff6e6", 5); const m = this.bench.put(g, bow, { ink: 0, glow: 0.25 }); return m; }), shaft = this.bench.part(bow, [0, 0, 0], (q) => arrow(q, 0.52), { ink: 1.15 }); bow.visible = false; s.near.add(bow);
    yield; const flying = this.bench.part(s.near, [0, 0, 0], (q) => arrow(q, 0.52), { ink: 1.15 }), trail = new Trail("#fff1d6", 0.022, 12); flying.visible = false; this.group.add(trail.mesh);
    const L = V(), R = V(), f = V(), u = V(), w = V(), n = V(), want = V(), tip = V(), Q = new Quaternion(), wob = new Spring(0, 0, 26, 0.12), nod = new Spring(0, 0, 22, 0.1), pull = this.pull, flight = { on: false, t: 0, from: V(), to: V(), stuck: 0 }, beside = V(); let set = 1, k0 = 0, show = 0, shows = 0;
    this.spotAt(s, "target", board, 0.36); this.spotAt(s, "bow", bow, 0.3);
    const anchor = (me: Actor, out: Vector3) => { const y = me.root.rotation.y, c = Math.cos(y), q = Math.sin(y), lx = -0.055, lz = 0.135; return out.set(me.root.position.x + lx * c + lz * q, me.root.position.y + 0.245, me.root.position.z - lx * q + lz * c); };
    s.step = (dt, t, k) => {
      wob.step(dt); nod.step(dt); board.rotation.z = nod.x * 0.09; board.rotation.x = wob.x * 0.07; const me = this.me, on = !!me && this.at(s); bow.visible = !!me && this.front === "bow" && (on || me.playing === "aim"); if (!me || !bow.visible) { trail.step(null, stage.cam.position); return; } pull.k.step(dt); const held = clamp(pull.k.x + (pull.hand ? 0 : 0.012 * Math.sin(t * 1.3)), 0, 1.02);
      shows += (show - shows) * Math.min(1, dt * 8); if (on && shows > 0.01) { const a = me.root.rotation.y, ca = Math.cos(a), qa = Math.sin(a), p = me.root.position; beside.set(p.x + 0.3 * ca + 0.14 * qa, p.y + 0.06, p.z - 0.3 * qa + 0.14 * ca); me.hand("L", beside, shows); } else if (on) me.hand("L", null); me.grip.L.getWorldPosition(L); anchor(me, n); f.copy(board.getWorldPosition(w)).sub(n).normalize(); want.copy(L).addScaledVector(f, -0.15); R.lerpVectors(want, n, held); if (on && set > 0.5) me.hand("R", R, 1); else if (on) me.hand("R", null);
      // The bow stands in his left hand, looking down the arrow.
      u.set(0.0, 1, 0.1).addScaledVector(f, -f.y).normalize(); w.crossVectors(f, u).normalize(); u.crossVectors(w, f).normalize(); M4.makeBasis(f, u, w); bow.quaternion.setFromRotationMatrix(M4); bow.position.copy(L); s.near.worldToLocal(bow.position); const bend = 0.36 + 0.34 * held * set; up.rotation.z = bend; low.rotation.z = -bend; const c = Math.cos(bend), q = Math.sin(bend), tx = BOW.tip[0] * c - BOW.tip[1] * q, tyy = BOW.tip[0] * q + BOW.tip[1] * c;
      tip.copy(R).sub(L); const back = set > 0.5 ? Math.min(tx, tip.dot(f)) : tx + 0.02 * Math.sin(t * 90) * k0, side = set > 0.5 ? tip.dot(u) : 0, deep = set > 0.5 ? tip.dot(w) : 0; k0 *= Math.exp(-dt * 7); str.forEach((m, i) => { const sy = i ? -1 : 1; n.set(back - tx, side - sy * tyy, deep); const l = n.length(); m.position.set(tx, sy * tyy, 0); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, n.multiplyScalar(1 / l)); });
      shaft.visible = set > 0.5; shaft.position.set(back + 0.52, side * 0.4, deep * 0.4 + 0.012); shaft.rotation.set(0, Math.PI / 2, 0);
      if (pull.shot && on && set > 0.5) { pull.shot = 0; set = 0; k0 = 1; flight.on = true; flight.t = 0; shaft.getWorldPosition(flight.from); flight.to.copy(mid).add(V(x, (noise(t * 9, 1) * 0.03), 0)); flight.stuck = 0; flying.visible = true; me.hand("R", null); void me.play("loose", { soft: 0.04, speed: 1.1 }); pull.k.x = 0.2; }
      if (flight.on) { flight.t += dt / 0.13; const p = clamp(flight.t); flying.position.lerpVectors(flight.from, flight.to, p); flying.position.y += 0.03 * Math.sin(Math.PI * p); n.subVectors(flight.to, flight.from).normalize(); flying.quaternion.setFromUnitVectors(FWD, n); w.copy(flying.position); trail.step(w, stage.cam.position); s.near.worldToLocal(flying.position); if (p >= 1) { flight.on = false; wob.v += 9; nod.v += 6; this.dust.puff(flight.to, { n: 9, out: 0.16, up: 0.14, size: 0.026, secs: 0.7, rise: -0.3, colours: ["#ffe0a0", "#e9bd78", "#fff0d8"] }); } } else { trail.step(null, stage.cam.position); if (flying.visible) { flying.rotation.z += 0; flight.stuck += dt; const q2 = Math.exp(-flight.stuck * 6) * Math.sin(flight.stuck * 70) * 0.09; n.subVectors(flight.to, flight.from).normalize(); Q.setFromUnitVectors(FWD, n); flying.quaternion.copy(Q); flying.rotateX(q2); if (flight.stuck > 6) flying.visible = set < 0.5; } }
    };
    const self = this; s.poke = (id) => { if (id === "target") nod.v += 5; else this.shoot(); }; s.act = function* (me) {
      let rest = self.t + 7; me.close("L", 0.8); me.close("R", 0.55); set = 1; if (!pull.hand) pull.k.to = 0.25; yield 0.5;
      while (true) {
        me.feel("firm"); if (!pull.hand) { pull.k.w = 3.2; pull.k.to = 1; const till = self.t + 1.9; yield () => set < 0.5 || pull.hand || self.t > till; if (!pull.hand && set > 0.5) self.shoot(); }
        // The page has the string: he waits for as long as it likes, or until it lets him have it back.
        else yield () => set < 0.5 || !pull.hand; if (set > 0.5 && !pull.shot) continue;
        yield () => set < 0.5; pull.k.w = 7; const again = () => pull.hand && pull.k.to > 0.12, till = (s2: number) => { const e = self.t + s2; return () => again() || self.t > e; };
        yield 0.34; me.feel("glad"); yield till(0.5); if (!again()) { s.stand.sees = null; show = 1; void me.play("thumb", { soft: 0.2 }); me.feel("bright"); yield till(1.25); show = 0; } s.stand.sees = mid.clone().add(V(x)); void me.play("aim", { soft: 0.26 }); me.feel("firm"); if (!pull.hand) { pull.k.x = 0; pull.k.to = 0.18; } yield 0.42; set = 1; yield () => !pull.hand && self.t > rest || pull.hand; rest = self.t + 9;
      }
    };
    s.away = (me) => { bow.visible = false; flying.visible = false; pull.shot = 0; show = shows = 0; pull.k.w = 7; if (me) { me.hand("L", null); me.hand("R", null); me.close("L", 0); me.close("R", 0); } s.stand.sees = mid.clone().add(V(x)); };
  }

  // ── Telegram and X ────────────────────────────────────────────────────
  private *bird(s: Stop): Generator<void> {
    const { x } = s, LX = 0.72, LZ = -0.5, ly = this.y(s, LX, LZ); s.view = { c: 0.08, yaw: 0.2 }; s.stand = { at: [x - 0.34, 0.5, 0.05], yaw: 0.42, does: "holdout", mood: "bright", sees: V(x + LX, 1.2, LZ) };
    yield; yield* this.still(s, (q) => { q.down(LX, ly, LZ, 0, -0.32, 0); loft(q, 0.98); q.up(); const bx = -0.98, bz = -0.3, by = this.y(s, bx, bz); q.down(bx, by, bz).pot([[0, 0.24], [0.13, 0.24], [0.145, 0.225], [0.15, 0.1], [0.19, -0.02]], (p) => (p.y > 0.235 ? (Math.hypot(p.x, p.z) < 0.085 ? "#f3cfa3" : "#d9a273") : "#80506a"), 14).up(); for (let i = 0; i < 4; i++) { q.down(bx + 0.015 * i - 0.02, by + 0.252 + i * 0.013, bz + 0.01 * i, -Math.PI / 2, 0, 0.3 * i - 0.4); q.add(envelope(), i % 2 ? "#ffe0b8" : "#fff6e6"); q.up(); } });
    yield; this.shade(s, (q) => { q.down(LX, 0.5, LZ).box(0.07, 1.0, 0.06, "#fff").up(); q.down(LX, 1.16, LZ).box(0.3, 0.34, 0.24, "#fff").up(); q.down(-0.98, 0.12, -0.3).box(0.28, 0.26, 0.2, "#fff").up(); });
    yield; const b = new Group(); this.bench.part(b, [0, 0, 0], (q) => birdBody(q), { ink: 1.2, rough: 0 }); const wl = this.bench.part(b, [0.028, 0.03, 0], (q) => birdWing(q, 1), { ink: 1.1, rough: 0 }), wr = this.bench.part(b, [-0.028, 0.03, 0], (q) => birdWing(q, -1), { ink: 1.1, rough: 0 }); s.g.add(b); b.scale.setScalar(1.15);
    yield; const h = this.bench.part(s.near, [0, 0, 0], (q) => horn(q, 0.82), { ink: 1.25, casts: true }); h.visible = false;
    const perch = V(LX - 0.06, ly + 1.06, LZ + 0.2), at = V(), was = V(), v = V(), way: { c: CatmullRomCurve3 | null; t: number; secs: number; end: "loft" | "arm" } = { c: null, t: 0, secs: 1, end: "loft" }, sit = { on: "loft" as "loft" | "arm" }, fold = new Spring(1, 1, 9, 0.7), hop = new Spring(0, 0, 16, 0.2), yaw = new Spring(-0.9, -0.9, 7), side = V(); let blow = 0, beat = 0, arm = 0, out = 0; b.position.copy(perch); const hand = V(), mouth = V(), dir = V();
    const fly = (pts: Vector3[], secs: number, end: "loft" | "arm") => { way.c = new CatmullRomCurve3(pts); way.t = 0; way.secs = secs; way.end = end; fold.to = 0; };
    this.spotAt(s, "bird", b, 0.2); this.spotAt(s, "loft", V(LX, ly + 1.12, LZ), 0.24); s.lamp = [LX, 1.3, LZ + 0.4, 1];
    s.step = (dt, t, k) => {
      const me = this.me, on = !!me && this.at(s); arm += ((on ? out : 0) - arm) * Math.min(1, dt * 4.5); if (me && on) { if (arm > 0.01) { const a = me.root.rotation.y, c = Math.cos(a), q = Math.sin(a), p = me.root.position; side.set(p.x + 0.35 * c + 0.17 * q, p.y + 0.2 + 0.01 * Math.sin(t * 1.6) - 0.02 * Math.abs(hop.x), p.z - 0.35 * q + 0.17 * c); me.hand("L", side, arm); } else me.hand("L", null); } if (me) { me.grip.L.getWorldPosition(hand); hand.y += 0.045; s.g.worldToLocal(hand); } fold.step(dt); hop.step(dt); yaw.step(dt); was.copy(b.position); beat += dt * (way.c ? 15 : 0);
      if (way.c) { way.t += dt / way.secs; const p = ease.both(clamp(way.t)); if (way.end === "arm" && me) way.c.points[way.c.points.length - 1]!.lerp(hand, 0.3); way.c.getPoint(p, at); b.position.copy(at); v.subVectors(at, was); if (v.lengthSq() > 1e-7) { yaw.to = near(yaw.x, Math.atan2(v.x, v.z)); b.rotation.set(-clamp(v.y / Math.max(1e-3, v.length()), -0.7, 0.7) * 0.7, yaw.x, clamp((yaw.to - yaw.x) * -0.8, -0.7, 0.7), "YXZ"); } if (way.t >= 1) { way.c = null; sit.on = way.end; fold.to = 1; hop.v += 2.2; if (on && way.end === "arm") yaw.to = near(yaw.x, -1.22); else yaw.to = near(yaw.x, -0.9); } }
      else { b.position.copy(sit.on === "arm" && me ? hand : perch); b.position.y += Math.abs(hop.x) * 0.05; b.rotation.set(0.04 * Math.sin(t * 2.3), yaw.x + 0.35 * Math.sin(t * 0.7) * (Math.sin(t * 0.31) > 0.2 ? 1 : 0.1), 0.06 * Math.sin(t * 1.1), "YXZ"); }
      const fl = Math.sin(beat) * 0.95 + 0.15, sh = fold.x; wl.rotation.z = fl * (1 - sh) + (1.34 + 0.05 * Math.sin(t * 2.1) - 0.3 * Math.abs(hop.x)) * sh; wr.rotation.z = -wl.rotation.z; wl.rotation.y = 0.3 * sh; wr.rotation.y = -0.3 * sh; b.scale.setScalar(1.15 * (0.94 + 0.06 * k));
      if (h.visible && me) { me.grip.R.getWorldPosition(mouth); const a = me.root.rotation.y; if (blow > 0) { me.head.getWorldPosition(at); dir.set(Math.sin(a) * 0.84, 0.54, Math.cos(a) * 0.84).normalize(); at.addScaledVector(dir, 0.1); at.y -= 0.035; v.copy(at).addScaledVector(dir, 0.3 + 0.012 * Math.sin(t * 40) * blow); } else { dir.set(Math.sin(a - 0.5) * 0.5, -0.86, Math.cos(a - 0.5) * 0.5).normalize(); v.copy(mouth); } s.near.worldToLocal(v); h.position.lerp(v, Math.min(1, dt * 16)); Q0.setFromUnitVectors(FWD, dir); h.quaternion.slerp(Q0, Math.min(1, dt * 14)); }
      if (s.stand.sees && on && (way.c || sit.on === "arm")) b.getWorldPosition(s.stand.sees);
    };
    s.poke = () => { if (way.c) return; const a = b.position.clone(); if (sit.on === "arm" && this.at(s)) fly([a, a.clone().add(V(0.3, 0.42, 0.1)), V(0.5, 1.5, -0.2), V(0.1, 1.62, -0.8), V(-0.7, 1.34, -0.5), V(-0.72, 1.06, 0.3), hand.clone().add(V(-0.02, 0.17, 0.12)), hand.clone()], 2.7, "arm"); else { hop.v += 3; fold.v -= 9; } };
    s.act = function* (me) {
      const eye = (s.stand.sees ??= V()); if (sit.on === "loft") {
        h.visible = true; me.grip.R.getWorldPosition(h.position); s.near.worldToLocal(h.position); me.close("R", 0.7); blow = 1; void me.play("call", { soft: 0.14, speed: 1.15 }); me.feel("firm"); eye.set(x + 0.9, 1.5, -0.6); s.stand.yaw = 1.25; yield 1.25; fly([b.position.clone(), V(0.42, 1.38, 0.0), V(-0.1, 1.44, -0.7), V(-0.78, 1.28, -0.5), V(-0.72, 1.08, 0.34), hand.clone().add(V(-0.02, 0.17, 0.12)), hand.clone()], 2.4, "arm"); yield 0.75; blow = 0; out = 1; s.stand.yaw = 0.3; me.feel("bright"); void me.play("holdout", { soft: 0.3 }); yield () => sit.on === "arm"; me.feel("laugh"); yield 1.5;
      }
      out = 1; while (true) { me.feel("glad"); yield 2.4; s.stand.sees = null; yield 1.6; s.stand.sees = eye; hop.v += 1.6; me.feel("bright"); yield 2.6; }
    };
    s.away = (me) => { blow = 0; out = arm = 0; s.stand.yaw = 0.42; h.visible = false; me?.close("R", 0); s.stand.sees ??= V(x + LX, 1.2, LZ); if (sit.on === "arm" || way.c) fly([b.position.clone(), V(0.2, 1.5, 0.1), perch.clone().add(V(0.1, 0.25, 0.2)), perch.clone()], 1.1, "loft"); };
  }

  // ── keys for other apps ───────────────────────────────────────────────
  private *keys(s: Stop): Generator<void> {
    const { x } = s, X = 0.44, Z = -0.44, by = this.y(s, X, Z); s.view = { c: 0.06, yaw: 0.12 }; s.stand = { at: [x - 0.42, 0.5, 0.08], yaw: 0.5, does: "lantern", mood: "bright", sees: V(x - 0.2, 0.6, 0.3) };
    yield; const tones = ["#eda43f", "#8f86ad", "#eda43f", "#c9875a", "#8f86ad"]; yield* this.still(s, (q) => { q.down(X, by, Z, 0, -0.14, 0); keyBoard(q); HOOKS.forEach(([hx, hy, hz], i) => { if (i === 1) return; q.down(hx, hy - 0.01, hz + 0.014, 0, 0.12 * Math.sin(i * 3), 0.05 * Math.sin(i * 5)); key(q, 0.92, tones[i]!, i); q.up(); }); q.up(); });
    yield; this.shade(s, (q) => { q.down(X, 0.78, Z, 0, -0.14, 0).box(1.0, 0.62, 0.05, "#fff").up(); q.down(X, 1.2, Z, 0, -0.14, 0).box(1.16, 0.12, 0.3, "#fff").up(); for (const e of [-0.46, 0.46]) q.down(X + e, 0.3, Z).box(0.07, 0.62, 0.06, "#fff").up(); });
    yield; const owl = this.bench.part(s.near, [X + 0.33, by + 1.235, Z + 0.03], (q) => owlAsleep(q), { ink: 1.15 }); owl.rotation.y = -0.25; const li = this.bench.shape(0.001); lantern(li, X - 0.5, by + 1.0, Z + 0.17, "#ffab4f", 0.85, 0.1); this.bench.put(li, s.g, { ink: 1.1, glow: 0.4 }); this.light(s, "#ffb860", 0.5, [X - 0.5, by + 1.0, Z + 0.17], 0.42); s.lamp = [X - 0.35, by + 0.95, Z + 0.4, 1.2];
    yield; const ring = new Group(), q0 = this.bench.shape(0.002); keyRing(q0); this.bench.put(q0, ring, { ink: 1.3, casts: true }); ring.visible = false; s.near.add(ring); const own = [[-0.62, 0, "#eda43f", 1.0], [-0.2, 3, "#c9875a", 1.12], [0.24, 1, "#ffc85a", 1.2], [0.66, 2, "#a9a0c6", 1.0]].map(([a, kind, c, z]) => { const g = this.bench.part(ring, [Math.sin(a as number) * 0.105, -0.105 - Math.cos(a as number) * 0.105, 0.006], (q) => key(q, z as number, c as string, kind as number), { ink: 1.25, casts: true }); return { g, a: (a as number) * 0.62, sw: new Spring(0, 0, 11 + (a as number) * 2, 0.08) }; });
    const sw = new Swing(0.34, 1.5), at = V(), stirred = new Spring(0, 0, 12, 0.2); let last = 0; s.poke = (id) => { if (id === "owl") stirred.v += 7; else { sw.push(4.2); for (const o of own) o.sw.v += 5; } }; this.spotAt(s, "ring", ring, 0.26); this.spotAt(s, "keys", V(X, by + 0.75, Z), 0.5); this.spotAt(s, "owl", owl, 0.13);
    s.step = (dt, t, k) => {
      stirred.step(dt); const q = 1 + 0.03 * Math.sin(t * 1.25) + 0.09 * stirred.x; owl.scale.set(1 + (1 - q) * 0.5, q, 1 + (1 - q) * 0.5); owl.rotation.z = 0.16 * stirred.x; const me = this.me, on = !!me && this.at(s); ring.visible = !!me && this.front === "keys" && (on || me.playing === "lantern"); if (!me || !ring.visible) return; me.grip.R.getWorldPosition(at); sw.step(at, dt); ring.position.copy(at); ring.position.y -= 0.004; s.near.worldToLocal(ring.position); ring.rotation.set(sw.b, 0.32, sw.a, "YXZ"); const jerk = sw.a - last; last = sw.a; for (const o of own) { o.sw.v -= jerk * 9; o.sw.step(dt); o.g.rotation.z = o.a + o.sw.x + 0.015 * Math.sin(t * 1.4 + o.a * 8) * k; o.g.rotation.y = 0.25 * Math.sin(t * 0.8 + o.a * 5); } if (s.stand.sees) { s.stand.sees.copy(at); s.stand.sees.y -= 0.24; }
    };
    s.act = function* (me) { const eye = (s.stand.sees ??= V()); me.close("R", 0.95); while (true) { me.feel("bright"); yield 1.1; for (let i = 0; i < 4; i++) { sw.push(i % 2 ? -3.4 : 3.4); for (const o of own) o.sw.v += i % 2 ? 4 : -4; yield 0.15; } yield 1.5; s.stand.sees = null; me.feel("glad"); yield 1.7; s.stand.sees = eye; me.feel("think"); yield 2.6; } };
    s.away = (me) => { ring.visible = false; me?.close("R", 0); s.stand.sees ??= V(x - 0.2, 0.6, 0.3); sw.loose(); };
  }

  // ── standing orders ───────────────────────────────────────────────────
  private *letter(s: Stop): Generator<void> {
    const { x } = s, { air, light } = this.tools.stage, DX = 0.1, DZ = -0.12, dy = this.y(s, DX, DZ), TX = 0.98, TZ = -0.72, TK = 0.9, ty = this.y(s, TX, TZ), CX = 0.54, CZ = -0.02, cy = this.y(s, CX, CZ), nib = V(x + 0.1, 0.8, -0.1);
    s.view = { c: 0.1, yaw: 0.3 }; s.stand = { at: [x - 0.31, 0.5, 0.07], yaw: 0.86, does: "idle", mood: "think", sees: nib }; s.lamp = [CX - 0.12, 0.98, CZ + 0.2, 1.15];
    yield; const table = new Group(), board = new Group(); table.position.set(DX, dy, DZ); table.rotation.y = -0.52; s.g.add(table); yield* this.still(s, (q) => { desk(q); q.down(-0.32, DESK.y - 0.075, -0.015).box(0.13, 0.018, 0.12, WOOD.mid).up().rope([[-0.3, DESK.y - 0.084, -0.02], [-0.25, DESK.y - 0.15, -0.02], [-0.2, DESK.y - 0.16, -0.03]], 0.01, WOOD.dark, 5, 5); q.down(-0.325, DESK.y - 0.066, -0.01); inkpot(q, 1.05); q.up(); }, { into: table });
    board.position.y = DESK.y; board.rotation.x = -DESK.tilt; table.add(board); const W = 0.36, H = 0.44, sheet = letterSheet(W, H), page = (sheet.material as ShaderMaterial).uniforms; sheet.position.z = 0.002; board.add(sheet);
    yield; yield* this.still(s, (q) => { q.down(TX, ty, TZ, 0, 0, 0, TK); blossom(q); q.up(); }, { rough: 0.004 }); this.shade(s, (q) => { q.down(DX, 0.7, DZ, -0.5, -0.52, 0).box(0.5, 0.5, 0.03, "#fff").up(); q.down(DX, 0.3, DZ).box(0.06, 0.6, 0.06, "#fff").up(); q.down(TX, 0.5, TZ).box(0.09, 1, 0.09, "#fff").up(); for (const [bx, by, br] of [[0.28, 1.45, 0.22], [-0.4, 1.5, 0.2], [-0.85, 1.28, 0.16]] as const) q.down(TX + bx * TK, by * TK, TZ + 0.1).ball(br * TK, "#fff", 9, 6).up(); });
    yield; yield* this.still(s, (q) => { q.down(CX, cy, CZ); candleFoot(q, 0.84); q.down(0, 0.842, 0, 0, 2.6, 0); candle(q); q.up().up(); }); const fire = flame(air, 0.085); fire.position.set(CX, cy + 0.84 + CANDLE - 0.012, CZ); s.g.add(fire); const warm = this.light(s, "#ffb04a", 0.42, [CX, cy + 0.84 + CANDLE + 0.03, CZ + 0.01], 0.5, { flicker: 0.12 });
    // The orders that stand already, and the place for the next one.
    const paper = ["#fff6e6", "#ffe0b8", "#e9dcff"], hung = this.bench.shape(0.001), bough = BOUGH.map(([a, b, c]) => [a * TK, b * TK, c * TK] as P3), next = bough[2]!; [bough[0]!, bough[1]!, bough[3]!].forEach((b, i) => { hung.down(TX + b[0], ty + b[1] - 0.012, TZ + b[2] + 0.02, 0, 0.25 - i * 0.2, 0); wish(hung, 0.27 - i * 0.02, paper[i]!, i); hung.up(); }); this.bench.put(hung, s.near, { ink: 1.1 });
    yield; const fresh = this.bench.part(s.near, [TX + next[0], ty + next[1] - 0.012, TZ + next[2] + 0.02], (q) => wish(q, 0.27, "#fff6e6", 5), { ink: 1.1, rough: 0.001 }); fresh.rotation.y = 0.1; fresh.visible = false;
    s.near.add(petals(light, air, { n: 16, box: [2.6, 1.6, 1.6], at: [0.3, 0, -0.35], size: 0.017, colours: ["#ffc3c8", "#f3a0b4", "#fff0ec"] })); s.near.children[s.near.children.length - 1]!.position.y = 0;
    yield; const pen = this.bench.part(s.near, [0, 0, 0], (q) => quill(q), { ink: 1.15, casts: true, rough: 0 });
    // Where the point is while the lines run on. The lengths are those the sheet itself draws.
    const long = (row: number) => { const v = Math.sin(row * 91.7) * 437.5; return row === 0 ? 0.5 : row >= 7 ? 0.42 : 0.78 + 0.22 * (v - Math.floor(v)); }, at = V(), to = V(), axis = V(0, 1, 0), lean = V(), root = V(); let done = 2.6, mode: "pot" | "line" | "air" = "pot", held = 0, stroke = 0; page.uDone!.value = done; const pot = V(-0.325, DESK.y - 0.03, -0.01); table.updateMatrixWorld(true); at.copy(table.localToWorld(to.copy(pot))); const shake = new Spring(0, 0, 14, 0.2), sail = { t: -1, from: V(), up: 0 }; this.spotAt(s, "letter", board, 0.34); this.spotAt(s, "wishes", V(TX - 0.6, ty + 1.12, TZ + 0.2), 0.3); this.spotAt(s, "quill", pen, 0.16);
    s.poke = (id) => { if (id === "wishes") shake.v += 9; else if (id === "letter") shake.v += 3; else axis.x += 0.5; };
    s.step = (dt, t) => {
      const me = this.me, on = !!me && this.at(s); shake.step(dt); held += ((on ? 1 : 0) - held) * Math.min(1, dt * 7); if (held < 0.01) held = 0; much(warm, 0.46 + 0.05 * Math.sin(t * 9.1) * Math.sin(t * 3.7)); fresh.rotation.z = 0.05 * Math.sin(t * 1.2) + shake.x * 0.1; board.rotation.z = shake.x * 0.006;
      if (!on || mode === "pot") { table.localToWorld(to.copy(pot)); lean.set(-0.1, 1, 0.08); if (on) to.y += 0.012 * Math.sin(t * 16); }
      else if (mode === "line") { const r = Math.min(7, Math.floor(done)), k = Math.min(1, done - r), u = 0.09 + 0.82 * k * long(r); to.set((u - 0.5) * W, (0.5 - (r + 1.5) / 10) * H + stroke * (0.007 * Math.sin(u * 60) + 0.004 * Math.sin(u * 131)), 0.012); board.localToWorld(to); lean.set(-0.16 + 0.05 * Math.sin(t * 7), 0.8, 0.5 + 0.06 * Math.sin(t * 9)); }
      else if (me) { root.copy(me.root.position); const a = me.root.rotation.y, c = Math.cos(a), q = Math.sin(a); to.set(root.x + 0.16 * c + 0.2 * q, root.y + 0.3 + 0.01 * Math.sin(t * 2), root.z - 0.16 * q + 0.2 * c); lean.set(0.35 + 0.08 * Math.sin(t * 2.6), 1, 0.1); }
      lean.normalize(); at.lerp(to, 1 - Math.exp(-dt * (stroke > 0 ? 34 : 9))); axis.lerp(lean, 1 - Math.exp(-dt * 8)).normalize(); pen.position.copy(at); s.near.worldToLocal(pen.position); pen.quaternion.setFromUnitVectors(UP, axis); if (me && held) { to.copy(at).addScaledVector(axis, 0.075); me.hand("L", to, held); } nib.lerp(mode === "air" ? to.set(TX + x - 0.7, 1.15, TZ) : at, Math.min(1, dt * 6));
      page.uDone!.value = done;
      // The finished letter leaves the board, turns over once in the air and hangs with the others.
      if (sail.t >= 0) { sail.t += dt / 1.15; const p = ease.both(clamp(sail.t)), c = Math.sin(Math.PI * p); to.set(TX + next[0], ty + next[1] - 0.2, TZ + next[2] + 0.03); s.g.localToWorld(to); board.worldToLocal(to); sheet.position.set(to.x * p, to.y * p + 0.12 * c, 0.002 + (to.z - 0.002) * p + 0.2 * c); sheet.rotation.set(DESK.tilt * p, p * (Math.PI * 2 + 0.6), 0.25 * c); sheet.scale.set(1 + (0.28 - 1) * p, 1 + (0.6 - 1) * p, 1); if (sail.t >= 1) { sail.t = -1; fresh.visible = true; shake.v += 3; done = 0; sheet.position.set(0, 0, 0.002); sheet.rotation.set(0, 0, 0); sheet.scale.set(1, 1, 1); page.uDone!.value = 0; sail.up = 0; } }
      if (sail.up < 1) { sail.up = Math.min(1, sail.up + dt * 2.6); const q = ease.out(sail.up); sheet.position.y = -0.05 * (1 - q); sheet.scale.setScalar(0.9 + 0.1 * q); }
    };
    sail.up = 1; const self = this; s.act = function* (me) {
      me.close("L", 0.75); mode = "pot"; stroke = 0; me.feel("firm"); yield 0.7;
      while (true) {
        for (let n = 0; n < 2 && done < 8; n++) { mode = "line"; me.feel("firm"); yield 0.3; stroke = 1; const go = 1 / (0.55 + 0.75 * long(Math.floor(done))); let last = self.t; yield () => { const d = Math.max(0, self.t - last); last = self.t; const row = Math.floor(done + 1e-6); done = Math.min(row + 1, done + d * go); return done >= row + 1 - 1e-6; }; done = Math.round(done); stroke = 0; }
        if (done >= 8) { mode = "air"; me.feel("proud"); yield 0.9; s.stand.sees = null; me.feel("bright"); void me.also("yes", "head", { soft: 0.2 }); yield 1.5; void me.also(null); s.stand.sees = nib; fresh.visible = false; sail.t = 0; me.feel("wonder"); yield () => sail.t < 0; me.feel("glad"); yield 1.4; }
        else { mode = "air"; void me.also("think", "armR", { soft: 0.3 }); me.feel("think"); yield 1.7; void me.also(null); me.feel("bright"); yield 0.4; }
        mode = "pot"; yield 0.62;
      }
    };
    s.away = (me) => { mode = "pot"; stroke = 0; held = 0; if (sail.t >= 0) { sail.t = 1; } s.stand.sees = nib; if (me) { me.hand("L", null); me.close("L", 0); } };
  }

  // ── new coins ─────────────────────────────────────────────────────────
  private *net(s: Stop): Generator<void> {
    const { x } = s, { air } = this.tools.stage, eye = V(x + 0.3, 0.95, -0.1), MX = 0.42, MY = 0.98, MZ = -0.06; s.view = { c: 0.08, yaw: 0.2 }; s.stand = { at: [x - 0.42, 0.5, 0.04], yaw: 0.66, does: "idle", mood: "wonder", sees: eye }; s.lamp = [MX + 0.1, 0.92, MZ + 0.25, 1.15];
    const cups: [number, number, number, number, number, number][] = [[0.52, -0.42, 0.86, 0.13, 0.115, 0], [0.82, -0.5, 1.16, -0.14, 0.13, 2], [1.02, -0.3, 0.72, 0.1, 0.1, 4], [-1.08, -0.5, 0.62, 0.1, 0.09, 1]];
    yield; yield* this.still(s, (q) => { for (const [fx, fz, h, l, r, k] of cups) { q.down(fx, this.y(s, fx, fz), fz); moonflower(q, h, l, r, k); q.up(); } }); this.shade(s, (q) => { for (const [fx, fz, h, l, r] of cups) { q.down(fx + l, h, fz).ball(r, "#fff", 8, 5).up(); q.down(fx, h * 0.45, fz).box(0.03, h * 0.9, 0.03, "#fff").up(); q.down(fx, h * 0.3, fz).box(0.4, 0.05, 0.06, "#fff").up(); } });
    const lights = cups.slice(0, 3).map(([fx, fz, h, l]) => this.light(s, "#e9c9ff", 0.36, [fx + l * 1.2, h + 0.1 + this.y(s, fx, fz), fz + 0.14], 0.3, { flicker: 0 }));
    const all = new Moths(air, [{ at: [0, 0, 0], r: 0.24, size: 0.052 }, { at: [0.14, 0.2, -0.1], r: 0.2, size: 0.045, colour: "#ffd1a0" }, { at: [-0.12, 0.12, 0.05], r: 0.17, size: 0.05 }, { at: [0.3, 0.05, 0], r: 0.22, size: 0.055, colour: "#d9c2ff" }, { at: [0.1, -0.22, 0.06], r: 0.2, size: 0.042 }, { at: [0.42, 0.26, -0.2], r: 0.16, size: 0.045, colour: "#ffd1a0" }, { at: [0.5, -0.12, 0], r: 0.18, size: 0.048 }, { at: [-1.3, -0.25, -0.35], r: 0.2, size: 0.045, colour: "#d9c2ff" }]); all.mesh.position.set(MX, MY, MZ); s.near.add(all.mesh);
    yield; const net = new Group(), bag = netBag(air), one = new Moths(air, [{ at: [0, 0, 0], r: 0.028, size: 0.062 }]), full = glow(air, "#ffdf8a", 0.3, { flicker: 0.05 }), bagU = (bag.material as ShaderMaterial).uniforms; this.bench.part(net, [0, 0, 0], (q) => netPole(q), { ink: 1.25, casts: true }); net.add(bag, full); net.visible = false; s.near.add(net); one.mesh.visible = false; net.add(one.mesh); const HOLD: P3 = [0, NET.at - 0.13, -0.19]; one.mesh.position.set(...HOLD); full.position.set(...HOLD);
    // One number is the whole swing: 0 far behind his head, 1 down in front of him. `flip` turns the ring over, so that nobody gets out.
    const sw = { phi: 0.1, plane: 0, flip: 0, caught: 0 }, plane = new Spring(0, 0, 9, 0.9), f = V(), r = V(), hand = V(), rest = V(), D = V(), N = V(), S = V(), was = V(), blow = V(), home = V(); let stir = 0, on0 = 0; const free = { t: -1, from: V(), path: V() };
    this.spotAt(s, "moths", V(MX, MY, MZ), 0.36); this.spotAt(s, "net", net, 0.4); this.spotAt(s, "flower", V(0.82, 1.24, -0.4), 0.3); let ask = false; s.poke = (id) => { if (id === "net") ask = true; else { stir = 1; } };
    s.step = (dt, t, k) => {
      const me = this.me, on = !!me && this.at(s), calm = this.tools.calm(); stir *= Math.exp(-dt * 0.9); all.set(stir, 0.35 + 0.65 * k); lights.forEach((l, i) => much(l, (0.24 + 0.07 * Math.sin(t * 1.1 + i * 2)) * (0.5 + 0.5 * k)));
      net.visible = !!me && this.front === "net" && (on || me.playing === "idle" || me.playing === "throw"); on0 += ((on ? 1 : 0) - on0) * Math.min(1, dt * 8); if (!me || !net.visible) return; plane.to = sw.plane; if (calm) plane.jump(); else plane.step(dt); const a = me.root.rotation.y, p = plane.x, phi = sw.phi, A = phi * 0.8 + 0.5; f.set(Math.sin(a), 0, Math.cos(a)); r.set(-Math.cos(a), 0, Math.sin(a));
      me.chest.getWorldPosition(hand); /* what he caught he holds lower and to the side: his face stays free */ hand.addScaledVector(r, 0.13 - 0.1 * sw.flip).addScaledVector(f, 0.03 + 0.28 * Math.sin(A)); hand.y += 0.27 * Math.cos(A) - 0.1 * smooth(0.2, 1.1, phi); rest.copy(me.root.position).addScaledVector(r, 0.17).addScaledVector(f, 0.15); rest.y += 0.12 + 0.008 * Math.sin(t * 1.7); hand.lerp(rest, 1 - p); if (on) me.hand("R", hand, on0); me.grip.R.getWorldPosition(net.position); if (on) net.position.lerp(hand, on0);
      D.set(0, Math.cos(phi), 0).addScaledVector(f, Math.sin(phi)); S.set(0, 1, 0).addScaledVector(r, 0.2 + 0.03 * Math.sin(t * 1.3)).addScaledVector(f, 0.1 + 0.02 * Math.sin(t * 0.9)); D.lerp(S, 1 - p).normalize(); N.set(0, -Math.sin(phi), 0).addScaledVector(f, Math.cos(phi)); S.copy(f).multiplyScalar(0.8).addScaledVector(r, -0.6); N.lerp(S, 1 - p); N.addScaledVector(D, -N.dot(D)).normalize(); N.applyAxisAngle(D, sw.flip * Math.PI); S.crossVectors(D, N); M4.makeBasis(S, D, N); net.quaternion.setFromRotationMatrix(M4); s.near.worldToLocal(net.position);
      // The bag is cloth: it stays behind when the ring is quick, and hangs when it is slow.
      home.set(0, NET.at, 0).applyQuaternion(net.quaternion).add(net.position); blow.lerp(S.subVectors(was, home).multiplyScalar(dt > 0 ? clamp(0.02 / dt, 0, 2) : 0), Math.min(1, dt * 10)); was.copy(home); S.copy(blow); S.y -= 0.1; Q0.copy(net.quaternion).invert(); S.applyQuaternion(Q0); (bagU.uBlow!.value as Vector3).copy(S).clampLength(0, 0.2); bagU.uFull!.value = sw.caught; much(full, 0.55 * sw.caught); full.visible = sw.caught > 0.01;
      if (free.t >= 0) { free.t += dt / 1.5; const q = clamp(free.t), c = Math.sin(Math.PI * q); one.mesh.position.set(free.from.x + (MX - free.from.x) * q + 0.1 * Math.sin(q * 9), free.from.y + (MY - free.from.y) * q + 0.28 * c, free.from.z + (MZ - free.from.z) * q + 0.16 * c); one.set(0.4, 1 - smooth(0.8, 1, q)); if (free.t >= 1) { free.t = -1; one.mesh.visible = false; } eye.copy(one.mesh.position).add(V0.set(x, 0, 0)); }
      else if (sw.caught > 0.5) { eye.copy(home).add(V0.set(x, -0.08, 0)); } else eye.set(x + MX + 0.16 * Math.sin(t * 0.7), MY + 0.08 * Math.sin(t * 1.1), MZ);
    };
    const self = this; s.act = function* (me) {
      const film = () => self.film!, wait = (secs: number) => { const e = self.t + secs; return () => ask || self.t > e; }; me.close("R", 0.9); sw.plane = 0; sw.phi = 0.1; sw.flip = 0; yield 0.4;
      while (true) {
        me.feel("wonder"); yield wait(2.1); ask = false; me.feel("sly"); sw.plane = 1; void me.play("throw", { soft: 0.2, speed: 0.9 }); film().tween(0.42, (k) => { sw.phi = 0.1 - 0.85 * k; }, ease.out); yield 0.46;
        me.feel("firm"); film().tween(0.2, (k) => { sw.phi = -0.75 + 2.35 * k; }, ease.in); yield 0.13; stir = 1; yield 0.08; sw.caught = 1; one.mesh.visible = true; one.set(1, 1); one.mesh.position.set(...HOLD); if (one.mesh.parent !== net) net.add(one.mesh); free.t = -1; film().tween(0.22, (k) => { sw.flip = k; }, ease.both); yield 0.3; void me.play("idle", { soft: 0.4 });
        me.feel("glad"); film().tween(0.7, (k) => { sw.phi = 1.6 - 0.36 * k; }, ease.both); yield 0.9; me.feel("laugh"); yield 1.2; s.stand.sees = null; me.feel("bright"); yield 1.5; s.stand.sees = eye; me.feel("calm"); yield 0.7;
        // Only looked at. It may go.
        film().tween(0.5, (k) => { sw.flip = 1 - k; }, ease.both); yield 0.34; one.mesh.getWorldPosition(free.from); s.near.worldToLocal(free.from); s.near.add(one.mesh); one.mesh.position.copy(free.from); free.t = 0; sw.caught = 0; me.feel("wonder"); yield 0.5; film().tween(0.9, (k) => { sw.phi = 1.24 - 1.14 * k; }, ease.both); yield 0.4; sw.plane = 0; yield () => free.t < 0; me.feel("glad"); void me.also("yes", "head", { soft: 0.2 }); yield 1.1; void me.also(null); yield wait(2.4);
      }
    };
    s.away = (me) => { net.visible = false; one.mesh.visible = false; sw.caught = 0; sw.plane = 0; sw.phi = 0.1; sw.flip = 0; free.t = -1; ask = false; plane.jump(0); on0 = 0; s.stand.sees = eye; if (me) { me.hand("R", null); me.close("R", 0); } };
  }

  // ── his mind ──────────────────────────────────────────────────────────
  private *lamp(s: Stop): Generator<void> {
    const { x } = s, { air } = this.tools.stage, RX = 0.6, RZ = -0.5, ry = this.y(s, RX, RZ), eye = V(x - 0.4, 0.62, 0.3), size = 0.92; s.view = { c: 0.06, yaw: 0.28 }; s.stand = { at: [x - 0.34, 0.5, 0.06], yaw: 0.5, does: "lantern", mood: "wonder", sees: eye };
    yield; yield* this.still(s, (q) => { q.down(RX, ry, RZ, 0, -0.2, 0); rack(q); q.up(); const bx = 0.66, bz = -0.24; q.down(bx, this.y(s, bx, bz), bz, 0, 0.5, 0); stub(q, 0.14, 0.19); q.down(0.01, 0.19, 0, 0, 0.6, 0, 0.92); oilCan(q); q.up().up(); });
    yield; this.shade(s, (q) => { for (const e of [-0.52, 0.52]) q.down(RX + e, 0.55, RZ).box(0.07, 1.1, 0.06, "#fff").up(); q.down(RX, 1.0, RZ).box(1.3, 0.08, 0.07, "#fff").up(); for (const e of [-0.36, -0.12, 0.12, 0.36]) q.down(RX + e, 0.78, RZ + 0.05).box(0.12, 0.27, 0.1, "#fff").up(); q.down(0.66, 0.14, -0.24).box(0.28, 0.32, 0.2, "#fff").up(); });
    // The lamps that are not burning: other minds he could think with.
    const tones: [string, string, string][] = [["#8f9adf", "#5b63a8", "#c6cbf2"], ["#c9875a", "#8a5038", "#efc6a0"], ["#86bfa6", "#55897a", "#cdeadb"], ["#b48fdc", "#7c5fa8", "#e2d2f6"]], row = new Group(); row.position.set(RX, ry, RZ); row.rotation.y = -0.2; s.g.add(row);
    yield; const cold = [[0, 2], [1, 3]].map((pair) => { const g = new Group(); g.position.set(0, RACK[0]![1], RACK[0]![2]); row.add(g); const q = this.bench.shape(0.001); for (const i of pair) { const [a, b, c] = tones[i]!; q.down(RACK[i]![0], -0.004, 0, 0, 0.3 * Math.sin(i * 3), 0, 0.6 + 0.05 * (i % 2)); oilLamp(q, q, { a, b, hot: c }); q.up(); } this.bench.put(q, g, { ink: 1.15 }); this.fine(s, g); return { g, sw: new Spring(0, 0, 6 + pair[0]!, 0.1) }; });
    yield; const own = new Group(), metal = this.bench.shape(0.002), glass = this.bench.shape(0.0005), fire = flame(air, 0.15), halo = glow(air, "#ff9a3c", 0.95, { flicker: 0.05 }), near = glow(air, "#ffb45a", 0.24, { flicker: 0.08 }); oilLamp(metal, glass); own.scale.setScalar(size); this.bench.put(metal, own, { ink: 1.3, casts: true, own: gilt(this.tools.stage.light, air, "#b9692f") }); this.bench.put(glass, own, { ink: 1.1, own: plain(air) }); own.add(fire, halo, near); own.visible = false; s.near.add(own);
    const round = new Moths(air, [{ at: [0, 0, 0], r: 0.24, size: 0.042 }, { at: [0, 0.08, 0], r: 0.3, size: 0.036, colour: "#ffd1a0" }, { at: [0.02, -0.06, 0], r: 0.2, size: 0.034 }]); round.mesh.visible = false; s.near.add(round.mesh);
    const at = V(), hand = V(), wick = V(), to = V(), hang = new Swing(0.4, 1.3), lit = new Spring(0.6, 0.6, 5.5, 0.42), reach: [number, number, number, number] = [-0.3, 0.6, 0.35, 1.2]; s.lamp = reach; let up = 0, turn = 0, turning = 0, thinks = 0; this.spotAt(s, "lamp", own, 0.24); this.spotAt(s, "rack", V(RX, 0.82 + ry, RZ), 0.42); s.poke = (id) => { if (id === "rack") for (const c of cold) c.sw.v += 2.6; else { lit.v += 3; hang.push(1.4); } };
    s.step = (dt, t, k) => {
      const me = this.me, on = !!me && this.at(s); for (const c of cold) { c.sw.step(dt); c.g.rotation.x = c.sw.x * 0.5 + 0.02 * Math.sin(t * 1.1 + c.g.id); } own.visible = !!me && this.front === "lamp" && (on || me.playing === "lantern"); round.mesh.visible = own.visible; if (!me || !own.visible) return;
      up += ((on ? 1 : 0) - up) * Math.min(1, dt * 5); const a = me.root.rotation.y, c = Math.cos(a), q = Math.sin(a), p = me.root.position; hand.set(p.x - 0.3 * c + 0.13 * q, p.y + 0.33 + 0.012 * Math.sin(t * 1.5), p.z + 0.3 * q + 0.13 * c); if (on) me.hand("R", hand, up); me.grip.R.getWorldPosition(at); hang.step(at, dt); own.position.copy(at); s.near.worldToLocal(own.position); own.rotation.set(hang.b, 0.5, hang.a, "YXZ");
      // Thinking is seen in the flame: it breathes, one thought after the other.
      const deep = thinks * (0.5 - 0.5 * Math.cos(t * 4.2)); lit.step(dt); const m = clamp(lit.x + 0.34 * deep, 0.1, 1.3); (fire.material as ShaderMaterial).uniforms.uMuch!.value = 0.5 + 0.8 * m; (halo.material as ShaderMaterial).uniforms.uSize!.value = 0.7 + 0.34 * m; much(halo, 0.16 + 0.24 * m); much(near, 0.2 + 0.25 * m);
      const e = this.tools.stage.cam.position; to.copy(own.position); s.near.localToWorld(to); wick.set(e.x - to.x, 0, e.z - to.z).normalize().multiplyScalar(0.082).applyAxisAngle(UP, -0.5); fire.position.set(wick.x, LAMP.flame - 0.055, wick.z); near.position.set(wick.x, LAMP.flame, wick.z); halo.position.set(wick.x * 1.2, LAMP.flame, wick.z * 1.2);
      const fy = own.position.y + LAMP.flame * size; round.mesh.position.set(own.position.x, fy + 0.04, own.position.z); round.set(0, 0.5 + 0.5 * k); reach[0] = own.position.x + 0.06; reach[1] = fy + 0.1; reach[2] = own.position.z + 0.12; reach[3] = 1.05 + 0.4 * m; eye.set(own.position.x + x + 0.12, fy + 0.2, own.position.z + 0.34);
      // Now and then his other hand is at the wick.
      turn += (turning - turn) * Math.min(1, dt * 7); if (on && turn > 0.01) { to.set(at.x + 0.1, at.y - 0.36 * size + 0.006 * Math.sin(t * 9), at.z + 0.05); me.hand("L", to, turn); } else if (on) me.hand("L", null);
    };
    s.act = function* (me) {
      me.close("R", 0.95); thinks = 0; turning = 0; lit.to = 0.45; me.feel("wonder"); yield 1.2;
      while (true) { me.feel("think"); thinks = 1; yield 3.1; thinks = 0; me.feel("bright"); lit.v += 2.2; void me.also("yes", "head", { soft: 0.2 }); yield 1.3; void me.also(null); s.stand.sees = null; me.feel("glad"); yield 1.7; s.stand.sees = eye; turning = 1; me.close("L", 0.6); me.feel("firm"); yield 0.5; lit.to = lit.to > 0.7 ? 0.45 : 0.95; yield 0.8; turning = 0; me.close("L", 0); me.feel("wonder"); yield 1.6; }
    };
    s.away = (me) => { own.visible = false; round.mesh.visible = false; thinks = turning = turn = up = 0; s.stand.sees = eye; hang.loose(); if (me) { me.hand("R", null); me.hand("L", null); me.close("R", 0); me.close("L", 0); void me.also(null); } };
  }

  // ── sound and language ────────────────────────────────────────────────
  private *bell(s: Stop): Generator<void> {
    const { x } = s, FX = 0.42, FZ = -0.3, fy = this.y(s, FX, FZ), eye = V(x + FX, 0.95, FZ); s.view = { c: 0.08, yaw: 0.34 }; s.stand = { at: [x - 0.3, 0.5, 0.06], yaw: 0.86, does: "reach", mood: "bright", sees: eye }; s.lamp = [FX + 0.05, 1.0, FZ + 0.5, 1.1];
    yield; const frame = new Group(); frame.position.set(FX, fy, FZ); frame.rotation.y = -0.26; s.g.add(frame); yield* this.still(s, (q) => bellFrame(q), { into: frame }); const P0: P3 = [-1.06, 1.12, -0.62], P1: P3 = [FX - 0.52, fy + 1.24, FZ - 0.12]; yield* this.still(s, (q) => { q.down(P0[0], this.y(s, P0[0], P0[2]), P0[2]); pole(q, 0.026, 0.02, 1.22, WOOD.mid); q.up(); cord(q, [P0[0], P0[1], P0[2]], P1, 0.09, 0.0055); });
    yield; this.shade(s, (q) => { for (const e of [-0.4, 0.4]) q.down(FX + e, 0.6, FZ).box(0.08, 1.2, 0.08, "#fff").up(); q.down(FX, 1.38, FZ).box(1.2, 0.2, 0.4, "#fff").up(); q.down(FX, 0.94, FZ).box(0.3, 0.32, 0.28, "#fff").up(); q.down(P0[0], 0.55, P0[2]).box(0.05, 1.1, 0.05, "#fff").up(); });
    // Strips of paper on the line, one colour for each language; they say nothing until somebody speaks.
    const flags = new Group(), fq = this.bench.shape(0.001); ["#ffd27a", "#ff9f8b", "#c9b2f0", "#fff0d8", "#8fd0c4", "#ffd27a"].forEach((c, i) => { const p = onCord([P0[0], P0[1], P0[2]], P1, 0.09, 0.12 + i * 0.152); fq.down(p[0], p[1] + 0.012, p[2] + 0.01, 0, 0.35 * Math.sin(i * 2.1), 0); wish(fq, 0.17 + 0.03 * Math.sin(i * 2.4), c, i + 9); fq.up(); }); this.bench.put(fq, flags, { ink: 1.1 }); s.near.add(flags); const li = this.bench.shape(0.001); lantern(li, FX + 0.62, fy + 1.02, FZ + 0.02, "#ffab4f", 0.86, 0.1); this.bench.put(li, s.near, { ink: 1.1, glow: 0.4 }); this.light(s, "#ffb860", 0.5, [FX + 0.62, fy + 1.02, FZ + 0.02], 0.42);
    yield; const hung = new Group(); hung.position.set(...BELL); frame.add(hung); const bq = this.bench.shape(0.0015); bell(bq); bq.rope([[-0.03, 0.005, 0], [-0.16, 0.03, 0.02], [-0.3, 0.0, 0.05]], (k) => 0.013 - 0.004 * k, IRON_MID, 6, 8); this.bench.put(bq, hung, { ink: 1.35, casts: true }); const tongue = this.bench.part(hung, [0, 0, 0], (q) => clapper(q), { ink: 1.2 });
    yield; const line = new Rope(this.bench, "#e6c79c", 0.0095, 12, 5), tail = this.bench.part(s.near, [0, 0, 0], (q) => { q.rope([[0, 0.05, 0], [0.004, -0.08, 0], [0, -0.17, 0]], 0.0095, "#e6c79c", 5, 4); q.down(0, -0.18, 0).ball(0.021, "#d4607a", 8, 6).up(); for (let i = 0; i < 7; i++) { const a = i * 0.9; q.rope([[Math.cos(a) * 0.012, -0.19, Math.sin(a) * 0.012], [Math.cos(a) * 0.026, -0.235, Math.sin(a) * 0.026], [Math.cos(a) * 0.022, -0.29, Math.sin(a) * 0.022]], 0.0055, i % 2 ? "#e2707c" : "#f08d8d", 4, 3); } }, { ink: 1.15 }); this.group.add(line.mesh, line.line);
    const rings = soundRings(0.62); rings.position.set(0, -0.27, 0.12); hung.add(rings); rings.visible = false; const ru = (rings.material as ShaderMaterial).uniforms;
    const a = new Spring(0, 0, 6.4, 0.055), c = new Spring(0, 0, 7.6, 0.05), top = V(), hand = V(), low = V(), was = V(), swing = new Swing(0.5, 0.9), grab = { on: 0, k: 0, pull: 0 }; let since = 9, side = 1, asked = false; this.spotAt(s, "bell", V(FX, fy + 0.95, FZ), 0.3); this.spotAt(s, "rope", tail, 0.2); this.spotAt(s, "flags", V(-0.5, 1.02, -0.5), 0.3);
    const strike = (k: number) => { a.v += 4.6 * k; c.v -= 1.5 * k; since = 0; side = 1; }; s.poke = (id) => { if (id === "flags") { swing.push(1.2); return; } if (this.at(s) && !this.tools.calm()) asked = true; else strike(1); };
    s.step = (dt, t) => {
      const me = this.me, on = !!me && this.at(s); a.step(dt); c.step(dt); since += dt; const gap = c.x - a.x; if (Math.abs(gap) > 0.34) { c.x = a.x + Math.sign(gap) * 0.34; c.v = a.v * 0.7; if (Math.sign(gap) !== side && Math.abs(a.v) > 1.1) { side = Math.sign(gap); since = 0; } } hung.rotation.z = a.x * 0.6 + 0.008 * Math.sin(t * 0.9); tongue.rotation.z = gap * 0.8; rings.visible = since < 1.9; ru.uSince!.value = since; ru.uLoud!.value = clamp(0.35 + Math.abs(a.x) * 1.4); rings.rotation.z = -hung.rotation.z;
      hung.updateWorldMatrix(true, false); top.set(-0.3, 0.0, 0.05).applyMatrix4(hung.matrixWorld); low.set(top.x - 0.02, 0.8 + fy, top.z + 0.02); swing.step(top, dt); low.x += Math.sin(swing.a) * 0.2; low.z += Math.sin(swing.b) * 0.14; grab.on += ((on ? grab.k : 0) - grab.on) * Math.min(1, dt * 9);
      if (me && on && grab.on > 0.01) { hand.set(top.x - 0.07, 0.93 - 0.22 * grab.pull + fy, top.z + 0.09); me.hand("L", hand, grab.on); me.grip.L.getWorldPosition(was); low.lerp(was, grab.on); } else if (me && on) me.hand("L", null); line.lay(top, low, grab.pull > 0.1 ? 0 : 0.012 * (1 - grab.on)); tail.position.copy(low); s.near.worldToLocal(tail.position); tail.rotation.set(swing.b * 0.5, 0, swing.a * 0.5 - grab.pull * 0.12);
    };
    const self = this; s.act = function* (me) {
      const film = () => self.film!; me.close("L", 0.9); grab.k = 1; yield 0.45; let first = true;
      while (true) {
        if (!first) { yield () => asked || self.t > rest; } asked = false; first = false; me.feel("firm"); film().tween(0.24, (k) => { grab.pull = -0.28 * k; }, ease.both); yield 0.26; film().tween(0.15, (k) => { grab.pull = -0.28 + 1.28 * k; }, ease.in); yield 0.12; strike(1); me.feel("glad"); yield 0.1; film().tween(0.55, (k) => { grab.pull = 1 - k; }, ease.both); yield 0.6; me.feel("bright");
        // He listens after it for as long as it rings.
        void me.also("listen", "armR", { soft: 0.3 }); me.feel("wonder"); yield () => asked || since > 1.7; void me.also(null); if (!asked) { s.stand.sees = null; me.feel("bright"); yield () => asked || since > 3.4; s.stand.sees = eye; } rest = self.t + 5.5;
      }
    }; let rest = 0;
    s.away = (me) => { grab.k = 0; grab.on = 0; grab.pull = 0; asked = false; s.stand.sees = eye; line.mesh.visible = line.line.visible = true; if (me) { me.hand("L", null); me.close("L", 0); void me.also(null); } }; this.loose.push({ x, on: (v) => { line.mesh.visible = line.line.visible = v; } });
  }
  /** Ropes lie in the world itself and not under their station: they are switched off with it here. */
  private readonly loose: { x: number; on: (v: boolean) => void }[] = [];

  // ── for experts ───────────────────────────────────────────────────────
  private *ironbox(s: Stop): Generator<void> {
    const { x } = s, Z = -0.12, A = 0.16, B = 0.44, gy = this.y(s, 0.3, Z), eye = V(x + 0.3, 0.62, 0.2); s.view = { c: 0.06, yaw: 0.3 }; const him = (bx: number) => bx - BOX.w / 2 - 0.27; s.stand = { at: [x + him(A), 0.5, 0.0], yaw: 1.2, does: "push", mood: "firm", sees: eye }; s.lamp = [B, 0.5, Z + 0.55, 0.9];
    yield; const box = new Group(); box.position.set(A, gy, Z); box.rotation.y = 0; s.g.add(box); yield* this.still(s, (q) => ironBox(q), { into: box }); const dark = shadeOf([{ g: (() => { const q = this.bench.shape(0); q.down(0, 0.38, 0).box(BOX.w, BOX.h, BOX.d * 0.7, "#fff").up(); return q.geometry(); })() }], () => 0); box.add(dark);
    yield; yield* this.still(s, (q) => { const px = 1.14, pz = -0.62; q.down(px, this.y(s, px, pz), pz); pole(q, 0.034, 0.028, 1.18, WOOD.mid); q.down(0, 1.0, 0.02); lantern(q, -0.14, 0.02, 0.02, "#ffab4f", 0.9, 0.1); q.up().up(); const r = seeded(6); for (let i = 0; i < 9; i++) stone(q, -1.12 + r() * 0.34 + (i > 5 ? 1.95 : 0), 0.02, -0.42 - r() * 0.24, 0.08 + r() * 0.07, 0.07, 0.07, i % 2 ? "#8c78a8" : "#a892b4", i); }); this.light(s, "#ffb860", 0.5, [1.0, 1.0, -0.58], 0.4);
    // Two ruts, where it has been pushed before.
    const rut = this.bench.shape(0.001); for (const z of [-0.18, 0.18]) rut.sheet(8, 1, (u, v) => [-0.3 + u * 1.3, 0.005 + 0.002 * Math.sin(u * 9), Z + z + (v - 0.5) * 0.045 * (0.7 + 0.3 * Math.sin(u * 7 + z))], "#b98a86"); const rg = new Group(); rg.position.y = gy; this.bench.put(rut, rg, { ink: 0, shadow: true }); s.g.add(rg);
    yield; const hole = new Group(); hole.position.set(BOX.door.x, BOX.foot + BOX.door.y, BOX.d / 2 - 0.1); box.add(hole); const inner = this.light(s, "#ffb04a", 0.34, [0, 0, 0.02], 0, { flicker: 0.05 }, hole), wheel = ([[-0.075, 0.03, 0.115, 12, "#eda43f"], [0.092, -0.052, 0.085, 9, "#ff9f6b"], [0.075, 0.105, 0.06, 7, "#c9a5f0"]] as const).map(([wx, wy, R, n, c], i) => { const g = this.bench.part(hole, [wx, wy, i * 0.012 - 0.01], (q) => gear(q, R, n, c), { ink: 1.15 }); return { g, k: (i % 2 ? -1 : 1) * (0.115 / R) }; });
    yield; const door = new Group(); door.position.set(BOX.door.x + BOX.door.w / 2 - 0.004, BOX.foot + BOX.door.y, BOX.d / 2 + 0.004); box.add(door); const dq = this.bench.shape(0.0015); boxDoor(dq); this.bench.put(dq, door, { ink: 1.25 });
    yield; const needle = this.bench.part(box, [0.02, BOX.foot + BOX.h + 0.2, 0.034], (q) => { q.down(0.02, 0, 0).box(0.056, 0.007, 0.003, "#d4607a").up().ball(0.009, "#5a3f78", 7, 5); }, { ink: 0, rough: 0 }), steam = V(); let puff = 0;
    const open = new Spring(0, 0, 5.4, 0.36), bump = new Spring(0, 0, 24, 0.14), way = { at: A, was: A }, foot = V(), top = V(); let turn = 0, rest = 0, onTop = 0; this.spotAt(s, "box", box, 0.42); this.spotAt(s, "door", hole, 0.24); s.poke = (id) => { if (id === "door") open.to = open.to > 0.5 ? 0 : 1; else bump.v += 5; };
    s.step = (dt, t) => {
      const me = this.me, on = !!me && this.at(s); open.step(dt); bump.step(dt); if (open.x < 0) { open.x = 0; open.v *= -0.25; } if (!on && this.front !== "box" && way.at !== A) { way.at += (A - way.at) * Math.min(1, dt * 2); if (Math.abs(way.at - A) < 0.004) way.at = A; } box.position.x = way.at; box.rotation.z = bump.x * 0.022; box.position.y = gy + Math.abs(bump.x) * 0.012; door.rotation.y = 2.3 * open.x; turn += dt * (0.5 + Math.abs(way.at - way.was) * 60) * open.x; for (const w of wheel) w.g.rotation.z = turn * w.k; much(inner, 0.7 * clamp(open.x)); hole.visible = open.x > 0.02; needle.rotation.z = 3.4 - 2.5 * clamp(open.x) + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 2.1) + bump.x * 1.4; puff -= dt * (0.25 + open.x); if (puff < 0 && s.k.x > 0.5) { puff = 1.5; this.dust.puff(steam.set(x + way.at + BOX.w / 2 - 0.1, gy + BOX.foot + BOX.h + 0.14, Z + 0.05), { n: 3, out: 0.05, up: 0.1, size: 0.05, secs: 1.5, rise: 0.22, colours: ["#fff0e6", "#f6d9d6"] }); }
      if (me && on) { const d = way.at - way.was; me.root.position.x += d; s.stand.at[0] = x + him(way.at) ; onTop += (rest - onTop) * Math.min(1, dt * 5); if (onTop > 0.01) { top.set(x + way.at - BOX.w / 2 + 0.13, gy + BOX.foot + BOX.h + 0.03, Z + 0.12); me.hand("L", top, onTop); } else me.hand("L", null); } way.was = way.at; eye.set(x + way.at + 0.1, 0.72, Z + 0.45);
    };
    const self = this; s.act = function* (me) {
      const film = () => self.film!; rest = 0; me.feel("firm"); yield 0.35;
      for (let i = 0; i < 3; i++) { const from = way.at, to = A + ((B - A) * (i + 1)) / 3; if (to - from < 0.01) continue; film().tween(0.46, (k) => { way.at = from + (to - from) * k; }, ease.both); bump.v += 2.4; self.dust.puff(foot.set(x + way.at - BOX.w / 2, gy + 0.03, Z + 0.24), { n: 6, out: 0.13, up: 0.05, size: 0.05, secs: 0.8, flat: true }); yield 0.5; me.feel(i === 1 ? "worry" : "firm"); yield 0.42; }
      bump.v += 3.4; me.feel("glad"); void me.play("idle", { soft: 0.4 }); s.stand.yaw = 0.62; rest = 1; me.close("L", 0.1); yield 0.55; open.to = 1; yield 0.9; me.feel("wonder"); yield 1.9;
      while (true) { s.stand.sees = null; me.feel("proud"); void me.also("yes", "head", { soft: 0.2 }); yield 1.2; void me.also(null); yield 1.4; s.stand.sees = eye; me.feel("think"); void me.also("think", "armR", { soft: 0.3 }); yield 2.6; void me.also(null); me.feel("bright"); yield 1.6; bump.v += 1.6; yield 1.5; }
    };
    s.away = (me) => { open.to = 0; rest = onTop = 0; s.stand.yaw = 1.2; s.stand.sees = eye; s.stand.at[0] = x + him(way.at); if (this.front !== "box") s.stand.at[0] = x + him(A); if (me) { me.hand("L", null); me.close("L", 0); void me.also(null); } };
  }

  /** At the head of the row: he looks along it, then at whoever is there: which one first? */
  private *shows(me: Actor): Script {
    const o = this.over, down = V(X0 + 6, 0.9, -0.4); yield 1.6;
    while (true) { o.sees = down; o.yaw = 0.1; me.feel("wonder"); yield 0.5; void me.play("holdout", { soft: 0.3 }); yield 1.7; o.sees = null; o.yaw = OVER.yaw; me.feel("bright"); void me.play("palms", { soft: 0.3 }); yield 1.5; void me.play("proud", { soft: 0.35 }); me.feel("glad"); yield 4.5; me.feel("wink"); yield 1; me.feel("bright"); yield 2.5; }
  }

  // ── what the world asks ───────────────────────────────────────────────
  /** The camera flies along the row; it turns a little on the way, so the sun stays in the picture. */
  shot(spot: string): Shot {
    const g = this.tools.stage.goal, wide = this.tools.wide(); if (!spot) return wide ? { at: [X0 + 0.42, 0.62, -0.42], tall: 3.05, yaw: -1.14, pitch: 0.13, low: 0.61, eager: 4 } : { at: [X0 + 0.2, 0.6, -0.4], tall: 2.5, yaw: -1.12, pitch: 0.12, low: 0.62, eager: 4 };
    const id = this.of(spot) as Id; this.build(id); const s = this.stops.get(id)!, v = s.view, him = s.stand.at[0];
    if (spot === "face") return { at: [him + 0.012, 0.855, 0.08], tall: Math.max(wide ? 0.58 : 0.5, (0.44 * g.h) / g.w), yaw: USWARD - 0.02, pitch: 0.02, low: wide ? 0.55 : 0.52, eager: 4.6 };
    if (spot === "dress") { const big = g.h * (wide ? 0.7 : 0.75), half = g.w / big / 2, under = wide ? 60 : 15; return { at: [clamp(s.x + (wide ? 0.95 : 0.56) - half, him, him + half - 0.34), 0.5, 0], tall: g.h / big, yaw: v.yaw, pitch: wide ? 0.08 : 0.07, low: (g.h - under - big * 0.5) / g.h, eager: 4.6 }; }
    // A phone that lies on its side has no height for the whole of him: he comes close, at the right, and his word has the left.
    if (g.w > g.h * 2.4) { const unit = Math.min(g.h * 0.9, g.w / 3.2); return { at: [s.x + v.c, 0.5, 0], tall: g.h / unit, yaw: v.yaw, pitch: 0.085, low: (12 + unit * 0.6) / g.h, side: 0.66, eager: 4.4 }; }
    // Beside a wall he and his things are as large as the word in the sky over them allows; only the bell and the tree over the letter reach higher. The picture that stands there first has the same sums, in places/settings/settings.css.
    if (wideOf()) { const foot = Math.min(84, g.h * 0.16), word = g.h < 449 ? 62 : clamp(g.h * 0.2 - 8, 98, 154), fits = Math.min(Math.max(g.w / 2.5, Math.min(g.w / 2.08, 290)), (g.h - foot - word) / (id === "bell" ? 1.52 : id === "letter" ? 1.46 : 1.3)), unit = id === "mirror" ? Math.max(fits, g.w / STILL) : fits; return { at: [s.x + v.c, 0.5, 0], tall: g.h / unit, yaw: v.yaw, pitch: 0.09, low: (g.h - foot - unit * (0.5 + (v.up ?? 0))) / g.h, eager: 4.4 }; }
    // In a low window he and his things keep below the lantern and the rope, but never smaller than the still picture that stands there first is wide.
    const low = this.tools.low(), unit = Math.min(low ? Math.max(g.h * (low === 1 ? 0.52 : 0.48), Math.min(g.w / 2.58, g.h * 0.56)) : g.h * 0.56, g.w / (v.need ?? 2.08));
    return { at: [s.x + v.c, 0.5, 0], tall: g.h / unit, yaw: v.yaw, pitch: 0.085, low: (g.h - 15 - unit * (0.5 + (v.up ?? 0))) / g.h, eager: 4.4 };
  }
  stand(spot: string): Stand {
    this.wake(spot); if (!spot) { const o = this.over; o.yaw = OVER.yaw; o.sees = null; return o; } const s = this.stops.get(this.front as Id)!; if (s.id === "mirror") { const close = spot === "face"; this.twist.base = close ? USWARD : GLASSWARD; s.stand.does = close ? "idle" : "think"; s.stand.mood = close ? "bright" : "calm"; s.stand.yaw = this.twist.base + this.twist.x.x; const [dx, dz] = BEFORE[spot] ?? BEFORE.mirror!; s.stand.at[0] = s.x + dx; s.stand.at[2] = dz; } return s.stand;
  }
  private readonly over: Stand = { at: OVER.at, yaw: OVER.yaw, does: "proud", mood: "bright", sees: null };
  /** The station a spot belongs to: itself, a nearer look at one, or none for the whole row. */
  private of(spot: string): Id | "" { return ROW.includes(spot as Id) ? (spot as Id) : spot ? NEARER[spot] ?? "mirror" : ""; }
  /** Something else comes to the front. */
  private wake(spot: string) { const id = this.of(spot); if (id) this.build(id); this.front = id; for (const s of this.stops.values()) s.k.to = s.id === id ? 1 : 0; }
  /** Makes a station live without him: when only the page's list moves. */
  alive(spot: string) { this.wake(spot); }
  enter(me: Actor, spot: string) {
    // From one look at the mirror to the next he stays as he is turned: the page still holds him.
    const w = this.twist, stays = me === this.me && this.front === "mirror" && this.of(this.spot) === "mirror", { to } = w, { x, v } = w.x; this.quiet(); if (stays) { w.to = w.x.to = to; w.x.x = x; w.x.v = v; }
    this.me = me; this.spot = spot; this.here = false; this.asked = null;
  }
  leave(me: Actor) { this.quiet(); if (this.me === me) this.me = null; this.here = false; this.spot = ""; }
  /** Ends what he was doing at the last station and puts its things back. */
  private quiet() { this.film?.end(); this.film = null; for (const s of this.stops.values()) s.away?.(this.me); const me = this.me; if (me) { me.hand("L", null); me.hand("R", null); me.close("L", 0); me.close("R", 0); void me.also(null); } for (const f of this.owned.splice(0)) f(); }
  private run(s: Script) { this.film?.end(); this.film = new Film(s, 3600); }
  /** He stands at this station and has arrived. */
  private at(s: Stop) { return this.here && this.front === s.id && this.of(this.spot) === s.id; }
  tell<K extends keyof Facts>(what: K, facts: Facts[K]) {
    if (what !== "tent") return; const f = facts as Facts["tent"], moved = f.front !== this.facts.front; this.facts = f; if (moved && f.front && this.stops.has(f.front as Id) && f.front !== this.spot) this.wake(f.front);
    const w = this.twist; if (f.turn !== w.heard) { w.heard = f.turn; w.to = f.turn ?? 0; if (!w.to) w.x.x = Math.atan2(Math.sin(w.x.x), Math.cos(w.x.x)); /* back the short way, however often he went round */ }
    this.draw(f.draw ?? null);
    // These are counted by the page. What the first word about the tent says is where they begin; only a higher number is news.
    const now = { shot: f.shot ?? 0, ring: f.ring ?? 0, move: f.move?.n ?? 0 }, was = this.heard ?? now; this.heard = now;
    if (now.shot > was.shot) this.shoot(); if (now.ring > was.ring) this.ring(); if (f.move && now.move > was.move) this.show(f.move.name);
  }
  private heard: { shot: number; ring: number; move: number } | null = null;
  /** A movement somebody asked for, until he can do it. */
  private asked: { name: Move; at: number } | null = null;
  /** He turns to whoever is looking and does it once, before the mirror. */
  show(name: Move) {
    const s = this.stops.get("mirror"), me = this.me; if (!s || this.of(this.spot) !== "mirror" || (me && !me.body.moves.has(name))) return; this.asked = { name, at: this.t }; if (!me || !this.at(s)) return;
    this.asked = null; this.run(this.once(me, s, name));
  }
  private *once(me: Actor, s: Stop, name: Move): Script {
    const w = this.twist, f = me.body.fitted.get(name); let over = false; w.own = this.spot === "face" ? 0 : -0.42; w.us = true; me.feel("bright"); yield 0.24;
    void me.play(name, { soft: 0.14, again: true }).then(() => { over = !f.loop; }); if (f.loop) yield Math.min(3.2, Math.max(2, f.secs * 2)); else yield () => over;
    me.feel("glad"); void me.play("idle", { soft: 0.26 }); yield 1.1; w.own = 0; w.us = this.spot === "face"; if (s.act && !this.tools.calm()) yield* s.act(me);
  }
  /** Rings the bell. */
  ring() { this.stops.get("bell")?.poke?.("bell"); }
  /** A finger touched something of the station in front: it answers. */
  poke(id: string) { this.stops.get(this.front as Id)?.poke?.(id); }

  step(dt: number, t: number) {
    this.t = t; const { stage } = this.tools, e = stage.cam.matrixWorld.elements, cam = this.spot ? stage.cam.position.x - ((e[8] ?? 0) / Math.max(0.2, e[10] ?? 1)) * (stage.cam.position.z + 0.3) : stage.cam.position.x, half = stage.half(1) + 0.3, me = this.me, slim = !this.tools.wide(); if (this.todo.length && !this.follows) this.build(this.todo[0]!);
    if (me && !this.here) { const st = this.spot ? this.stops.get(this.front as Id)?.stand : null, at = st?.at ?? OVER.at; if (Math.hypot(me.root.position.x - at[0], me.root.position.z - at[2]) < 0.012 && (!st || me.playing === st.does)) { this.here = true; const s = st ? this.stops.get(this.front as Id)! : null; if (this.asked && s?.id === "mirror" && t - this.asked.at < 4) this.show(this.asked.name); else if (!this.tools.calm()) { if (s?.act) this.run(s.act(me)); else if (!this.spot) this.run(this.shows(me)); } } }
    this.film?.step(dt); this.dust.step(dt); this.dust.mesh.visible = !!this.spot;
    const see = this.spot ? half : 40; for (const s of this.stops.values()) { s.k.step(dt); const on = Math.abs(s.x - cam) < see + 1.1 || s.k.x > 0.1; s.g.visible = on; if (!on) continue; const k = 0.84 + 0.16 * s.k.x; s.g.scale.setScalar(k); s.near.visible = !!this.spot || s.x < X0 + 3; if (s.dim === !!this.spot) { s.dim = !this.spot; for (const m of s.small) if (s.dim) m.layers.disable(0); else m.layers.enable(0); } s.step?.(dt, t, clamp(s.k.x)); }
    for (const l of this.loose) l.on(!!this.spot && Math.abs(l.x - cam) < see + 1.1);
    for (const p of this.posts) { const on = this.spot ? Math.abs(p.x - cam) < see + 0.2 : p.x < X0; p.g.visible = on; if (!on) continue; const h = p.g.userData.hang as Group; h.rotation.z = 0.05 * Math.sin(t * 1.1 + p.x) + 0.025 * Math.sin(t * 2.3 + p.x * 2); h.rotation.x = 0.03 * Math.sin(t * 0.9 + p.x * 3); }
    this.distant.visible = !this.spot;
    for (const p of this.grass) { p.g.visible = this.spot ? Math.abs(p.x - cam) < see + 2.9 : p.x < X0 + 16; (p.m.geometry as unknown as { instanceCount: number }).instanceCount = Math.round(p.n * (slim ? 0.62 : 1) * (this.spot ? 1 : clamp(1.3 - (p.x - X0) / 16, 0.3, 1))); } for (const p of this.far) { p.g.visible = p.x1 > cam - half - (p.near ? 0.5 : 6) && p.x0 < (p.near && !this.spot ? X0 + 11 : cam + see + (p.near ? 0.5 : 6)); if (p.near) for (let i = 1; i < p.g.children.length; i++) p.g.children[i]!.visible = !!this.spot; } if (this.under) this.under.visible = !!this.spot; if (this.slopes) this.slopes.visible = !!this.spot;
    this.sunBy += ((this.spot === "face" ? 0.5 : this.spot ? 0 : -0.95) - this.sunBy) * Math.min(1, dt * 2.4); (this.lent.mine.sun as Vector3).copy(this.sun).applyAxisAngle(UP, this.sunBy);
    // The lamp of whoever is in front lights the grass, the things and him.
    const s = this.stops.get(this.front as Id), l = s?.lamp ?? OVER_LAMP, X = s ? s.x : X0, v = this.lent.mine.lamp, w = Math.min(1, dt * 3.4); if (Math.abs(v.x - X - l[0]) > 1.2) { v.w += (0.001 - v.w) * Math.min(1, dt * 9); if (v.w < 0.06) v.set(X + l[0], l[1], l[2], 0.03); } else { v.x += (X + l[0] - v.x) * w; v.y += (l[1] - v.y) * w; v.z += (l[2] - v.z) * w; v.w += (l[3] * (0.97 + 0.03 * Math.sin(t * 7)) - v.w) * w; }
  }
}
const UP = V(0, 1, 0), FWD = V(0, 0, 1), Q0 = new Quaternion();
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
const V0 = V(), IRON_MID = IRON.mid, OVER_LAMP: [number, number, number, number] = [-1.25, 0.86, 0.28, 1.35];

/** The place, put together in small steps by whoever wants to have it. */
export function* make(t: Tools): Work<Corner> { const c = new Tent(t); yield* c.start(); return c; }
