/**
 * THE FIRE: where agents sit and talk with each other.
 *
 * One strip of evening wood with four places on it. From the right: the clearing with the fire (the talk), a trodden
 * path that comes out of the trees (what somebody has just done), a small rise (one agent alone), and a mown field with
 * a chalk line (how far each one is ahead of nothing gained, or behind it).
 *
 * Up to nine agents have a seat at the fire; everybody else is a small light between the trees. Who sits here, who
 * sleeps and who speaks comes from the page. Those who listen may look, blink and warm their hands. They never nod,
 * laugh or clap: that would be an answer nobody gave.
 */
import { Color, Group, Mesh, Vector3, Vector4, type BufferGeometry, type Object3D } from "three";
import { drawn } from "../../look";
import { Actor } from "../actor";
import type { Facts, Seat } from "../api";
import { theBody } from "../cast";
import type { Work } from "../chores";
import { Coin } from "../coin";
import type { Corner, Stand, Tools } from "../corner";
import type { Light } from "../ink";
import { foliage, inkLine, meadow, paint, sparks, type Blade, type Tuft } from "../paper";
import { flowers } from "../props";
import { noise, seeded, Shape } from "../shape";
import type { Shot } from "../stage";
import { Spring } from "../turn";
import { blend } from "./land";
import { blade, blaze, Bubbles, Burst, carving, cord, crook, dusk, firebed, flag, glade, halos, hour, Lamps, log, muffler, mug, paperLight, pine, poker, prints, signpost, THROWN, trunk, type Halo, type Hour, type Trunk } from "./things-fire-market";

/** Where the four places lie: the fire, the path, the rise and the mown field. The wood lies a little higher than the meadow. */
const CX = -9, FZ = -0.55, PX = -14.6, GX = -20.4, MX = -27.4, BASE = 0.3, HEAD = 1.34;
const GLOW = new Color("#ff8f3c"), LAMP = 1.9, V = new Vector3(), W = new Vector3();
type Spot = "" | "path" | "page" | "field";
const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rad = (d: number) => (d * Math.PI) / 180;
/** The way that comes out of the wood: how far to the side it is at every depth. */
const trail = (z: number) => PX + 0.42 * Math.sin(-z * 0.72) + 0.05 * -z;
/** The wood's floor: level where people sit and walk, uneven under the trees, and a rise where one stands alone. */
const high = (x: number, z: number) => {
  const flat = Math.min(ss(Math.hypot((x - CX) / 2.5, (z - FZ) / 1.7), 0.9, 1.7), ss(Math.abs(z), 0.4, 1.4), z < 0 ? ss(Math.abs(x - trail(z)), 0.28, 0.9) : 1), mown = ss(-x, 23.4, 24.3);
  return BASE * ss(-x, 2.3, 3.4) + (0.05 + 0.14 * noise(x * 0.5 + 2, z * 0.5)) * flat * (1 - mown) + 0.1 * ss(-z, 3, 9) * (1 - mown) + 0.36 * Math.exp(-(((x - GX) / 1.2) ** 2) - ((z + 0.3) / 1.0) ** 2);
};
/** Where feet have worn the ground: the long path, the clearing, the way into the wood. Written for the graphics card. */
const TROD = /* glsl */ `float trod(vec2 p) {
  float d = abs(p.y - 0.07 * sin(p.x * 0.9) - 0.03 * sin(p.x * 2.3 + 1.0)) / (0.33 + 0.05 * sin(p.x * 1.7 + 0.6)); d = mix(d, 3.0, smoothstep(-22.6, -23.8, p.x)); d = mix(d, 3.0, 1.0 - smoothstep(0.5, 1.5, length((p - vec2(${GX.toFixed(2)}, -0.3)) * vec2(0.8, 1.0))));
  vec2 q = (p - uClear.xy) / uClear.zw; float a = atan(q.y, q.x), z = -p.y, e = z > -0.2 ? abs(p.x - (${PX.toFixed(2)} + 0.42 * sin(z * 0.72) + 0.05 * z)) / (0.27 + 0.04 * sin(z * 2.3) + 0.02 * z) : 9.0;
  return min(min(d, e), length(q) * (1.0 + 0.05 * sin(a * 3.0 + 1.0) + 0.04 * sin(a * 7.0))); }`;

/** Where somebody sits, seen from the fire: to the right, towards you, and which way they face in degrees. */
type Place = [x: number, z: number, yaw: number];
/** Six places for a narrow picture, nine for a broad one. The first is front left and always yours. */
const NARROW: Place[] = [[-1.05, 0.36, 46], [-0.8, -0.46, 40], [-0.34, -0.92, 18], [0.34, -0.92, -18], [0.8, -0.46, -40], [1.05, 0.36, -46]];
const BROAD: Place[] = [[-1.74, 0.46, 46], [-1.52, -0.24, 48], [-1.14, -0.76, 36], [-0.72, -1.06, 24], [-0.29, -1.18, 9], [0.33, -1.18, -10], [0.78, -1.03, -25], [1.22, -0.68, -38], [1.66, 0.1, -50]];
/** Which places fill first, so that few people sit together. */
/** From where to where the picture goes while nobody is named. This is the ring in the picture that stands there before the engine (frame.css, `agents`): one is changed with the other. */
const RING_NARROW = [-1.05, 1.05], RING_BROAD = [-1.546, 1.334];
const FILL_NARROW = [3, 2, 4, 5, 1], FILL_BROAD = [5, 4, 3, 6, 2, 7, 8, 1];
/** Logs: where, which way somebody on it looks, how long. */
const LOGS_NARROW: [number, number, number, number][] = [[-1.13, 0.27, 46, 0.6], [-0.65, -0.78, 32, 1.04], [0.65, -0.78, -32, 1.04], [1.13, 0.27, -46, 0.6]];
const LOGS_BROAD: [number, number, number, number][] = [[-1.82, 0.38, 46, 0.64], [-1.44, -0.6, 44, 1.02], [-0.56, -1.24, 16, 1.14], [0.63, -1.22, -17, 1.16], [1.53, -0.38, -46, 1.3]];

/** How far each letter opens a mouth. */
const VOWELS: Record<string, number> = { a: 0.95, e: 0.62, i: 0.42, o: 0.85, u: 0.5, y: 0.35, l: 0.3, r: 0.28, n: 0.2, d: 0.24, t: 0.2, s: 0.18, k: 0.28, g: 0.28, h: 0.4, w: 0.3, m: 0, b: 0, p: 0, f: 0.08, v: 0.08 };
const PACE = 0.045, mouth = (words: string, t: number) => { const i = Math.floor(t / PACE); return i >= words.length ? -1 : (VOWELS[words[i]!.toLowerCase()] ?? (/\s/.test(words[i]!) ? 0.06 : /[\p{L}\p{N}]/u.test(words[i]!) ? 0.5 : 0)); };

/** What somebody does with their hands while nobody asks anything of them. */
type Habit = "warm" | "mug" | "stir" | "carve";
type Guest = {
  seat: Seat; /** The number of their seat, or -1 for the one who stands alone. */ place: number; at: Vector3; yaw: number; me: boolean; actor: Actor | null; light: Light; /** 1 is swallowed by the dark, 0 is lit. */ dark: number;
  state: "asked" | "coming" | "here" | "going" | "gone"; way: [number, number][]; sat: boolean; r: () => number;
  /** Just over the head, where the page hangs a bubble; the eyes others look at; what they look at themselves. */ top: Vector3; eyes: Vector3; see: Vector3; hips: { at: Vector3; r: number };
  next: number; heed: number; habit: Habit; busy: Spring; turnAt: number; doing: boolean; beat: number; things: Mesh[]; scarf: Group | null; pop: number; bright: number; stood: boolean; /** How far they have stepped forward from the log. */ out: Spring;
};
type Held = { id: string; coin: Coin; size: number; to: number; turn: number };
type Flag = { id: string; x: number; z: number; v: number; top: Vector3 };

class Fire implements Corner {
  readonly group = new Group(); readonly box = { x: -17, y: 0.8, w: 11, h: 3, far: 3 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  /** Three hours of light: by the fire, by the lanterns on the path, and out in the open. */
  private readonly h: Hour; private readonly lane: Hour; private readonly open: Hour; private floor!: ReturnType<typeof glade>["own"]; private sky!: Mesh;
  private lamps!: Lamps; private readonly burst = new Burst(); private bubbles!: Bubbles; private readonly flames: Mesh[] = []; private readonly fire = new Vector3(CX, BASE, FZ);
  private readonly parts: { g: Object3D; x0: number; x1: number; deep: number }[] = []; private readonly blades: { m: Mesh; n: number }[] = [];
  private logs!: Record<"narrow" | "broad", Group>; private readonly frames: Group[] = []; private hands!: Record<"mug" | "stir" | "carve" | "blade" | "muffler", BufferGeometry>; private readonly skin; private readonly line;
  private readonly guests = new Map<string, Guest>(); private solo: Guest | null = null; private asked: Seat[] = []; private me: Actor | null = null; private mine = "";
  private spot: Spot = ""; private was: boolean | null = null; private loading = false; private pause = 0; private flare = 0; private t0 = 0;
  private speaking: { id: string; words: string; t: number; own: boolean } | null = null; private readonly mySees = new Vector3(CX, BASE + 0.4, FZ); private held: Held | null = null; /** A coin that was asked for before anybody was there to hold it. */ private due: { id: string; coin: { tag: string; seed: string }; practice: boolean } | null = null;
  private flags: Facts["flags"] | null = null; private row: Flag[] = []; private readonly field = new Group(); private cloth: Mesh | null = null; private grown = new Spring(0, 0, 5, 0.75); private step1 = 0.01; private ends = 0.05;
  /** What the country's light was before anybody came here. */
  private kept: { sun: Vector3; lit: Color; shade: Color; to: Vector3; rim: Color } | null = null;

  constructor(private readonly t: Tools) {
    const evening = (warm: [number, number, number], sun: [number, number, number], lamp: [number, number, number, number], much: number) => { const h = hour(t.stage), { light, air } = h; light.u.uSun.value.set(...sun).normalize(); light.u.uLit.value.setRGB(...warm); light.u.uShade.value.set("#8b7fc4"); light.u.uInk.value.set("#150c1f"); air.u.uHaze.value.set("#86508f"); air.u.uFog.value.set(9.2, 19.5, 0.82); air.u.uBack.value.set(0.42, 0.28, -0.86).normalize(); air.u.uBackCol.value.set("#8f4687"); air.u.uLamp.value.set(...lamp); air.u.uLampCol.value.copy(GLOW).multiplyScalar(much); return h; };
    this.h = evening([0.86, 0.8, 1.02], [-0.3, 0.75, 0.58], [CX, BASE + 0.5, FZ, 5.2], LAMP); this.lane = evening([0.86, 0.8, 1.02], [-0.3, 0.75, 0.58], [PX - 0.86, BASE + 1.05, -0.3, 2.6], 1.7); this.open = evening([0.98, 0.84, 0.96], [-0.5, 0.6, 0.6], [GX + 0.86, BASE + 1.25, -0.4, 2.4], 1.5);
    const own = this.solidOf(this.h); this.skin = own.fill; this.line = own.line;
  }
  /** Everything that stands here, one small piece after the other. */
  *build(): Generator<void> {
    this.floor = this.ground(); yield; this.sky = this.backdrop(); yield; yield* this.strip(); this.lamps = this.lights(); yield; yield* this.clearing(); yield* this.path(); yield* this.rise(); this.mown(); yield;
    const narrow = this.seats(LOGS_NARROW); yield; this.logs = { narrow, broad: this.seats(LOGS_BROAD) }; yield; const one = (f: (s: Shape) => unknown) => { const s = new Shape(0); f(s); return s.geometry(); };
    this.hands = { mug: one(mug), stir: one(poker), carve: one(carving), blade: one(blade), muffler: one((s) => muffler(s, "#f1dcc2", "#c98a6e")) }; this.bubbles = new Bubbles(this.h.air, 9); this.group.add(this.bubbles.mesh);
    this.points.set("fire", new Vector3(CX, BASE + 0.8, FZ)); this.touch.set("fire", { at: new Vector3(CX, BASE + 0.3, FZ), r: 0.34 });
  }

  // ── what stands here ──────────────────────────────────────────────────
  private part(x0: number, x1: number, deep = 0) { const g = new Group(); this.group.add(g); this.parts.push({ g, x0, x1, deep }); return g; }
  private solidOf(h: Hour) { return { fill: paint(h.light, h.air), line: inkLine(h.light, h.air, 1.2) }; }
  private solid(s: Shape, into: Object3D, o: { ink?: number; fog?: number; glow?: number; hour?: Hour; /** What the ink runs round, when the thing itself has more on it than an outline needs. */ hull?: Shape } = {}) { const h = o.hour ?? this.h, g = s.geometry(), m = new Mesh(g, paint(h.light, h.air, { fog: o.fog, glow: o.glow })); into.add(m); m.frustumCulled = false; if (o.ink) { const l = new Mesh(o.hull?.geometry() ?? g, inkLine(h.light, h.air, o.ink)); l.frustumCulled = false; into.add(l); } return m; }
  private ground() {
    const s = new Shape(0), X0 = MX - 5.6, X1 = -2, Z0 = 1.75, Z1 = -11; s.sheet(84, 18, (u, v) => { const x = X0 + (X1 - X0) * u, z = Z0 + (Z1 - Z0) * v ** 1.6; return [x, high(x, z), z]; }, "#ffffff");
    const f = glade(this.h, { trod: TROD, patches: ["#251848", "#2f2057", "#3c2968"], dust: ["#443058", "#543a64"], hot: ["#6c4465", "#93585f", "#c67a58", "#f0a45c", "#ffd58e"] }); const m = new Mesh(s.geometry(), f.m); m.renderOrder = -4; m.frustumCulled = false; this.group.add(m); f.own.uFire.value.set(CX, FZ, 2.6, 1); return f.own;
  }
  private backdrop() {
    const w = dusk(this.h.air, 34, 14, { sky: [[1.9, "#f7a56b"], [2.9, "#d9707e"], [4.1, "#8d4a92"], [5.6, "#4a2b7c"], [7.6, "#231552"]], glow: { x: 1.15, y: 1.95, colour: "#ffc27a", reach: 1.9 }, cloud: ["#ffb583", "#a4568f"], hills: ["#a35c8f", "#774587"], hill: 1.75, stars: 3.9 });
    w.position.set(CX, -1.4, -11.6); w.renderOrder = -4; this.group.add(w); return w;
  }
  /** Is this spot kept free: the gap where the last light comes through, the way into the wood, the rise, the field? */
  private kept0(x: number, z: number, m: number) { return Math.abs(x - CX - 0.95 - 0.055 * (FZ - z)) < 0.62 + m * 0.16 - 0.035 * (FZ - z) * -1 || Math.abs(x - trail(z)) < 0.3 + m * 0.45 || (z < -7 && Math.abs(x - trail(-8) - 0.1) < 0.7 + m * 0.1) || Math.abs(x - GX) < 1.5 + m * 0.4 || x < -23.4; }
  private *strip(): Generator<void> {
    const D = "#2a1a49", L = "#54346d", leaf = { dark: "#1b0f37", mid: "#291950", light: "#412862", through: 0.1 }, trunks: [x: number, z: number, r: number, lean: number][] = [[CX - 3.3, 2.5, 0.17, 0.1], [CX - 2.02, 3.3, 0.13, -0.12], [CX - 1.08, 4.3, 0.12, 0.08], [CX + 1.72, 3.2, 0.15, 0.14], [CX + 2.75, 2.7, 0.16, -0.08], [CX + 3.6, 3.7, 0.15, 0.05], [PX - 0.78, 5.6, 0.12, 0.06], [PX + 1.22, 2.7, 0.15, -0.1], [PX + 0.98, 5.1, 0.11, 0.08], [PX + 2.1, 3.6, 0.16, 0.1], [PX - 1.7, 2.9, 0.16, 0.08], [PX - 2.5, 4.4, 0.13, -0.05], [GX - 2.5, 2.6, 0.17, 0.12], [GX - 1.95, 4.6, 0.12, -0.06], [GX + 2.4, 3.4, 0.15, 0.08]];
    for (let c = 0; c < 11; c++) {
      const a = -32.8 + c * 2.8, b = a + 2.8, r = seeded(41 + c), s = new Shape(0.004), g = this.part(a, b, 8), wood = b > -23.4; yield;
      for (let i = 0; i < 10; i++) { const x = a + ((i * 0.618 + c * 0.37) % 1) * 2.8, z = wood ? FZ - 5.6 - ((i * 0.37 + c * 0.21) % 1) * 4.6 : -10.4 - r() * 0.5, h = x > -23.4 ? 1.5 + r() * 1.4 + (FZ - z - 5.6) * 0.28 : 0.55 + r() * 0.7; if (x > -23.4 && this.kept0(x, z, 1)) continue; pine(s, x, high(x, z) - 0.1, z, h, "#24174a", "#4c2f78", i + c * 9); if (i % 4 === 3) yield; }
      yield;
      for (let i = 0; i < 6 && wood; i++) { const x = a + ((i * 0.618 + 0.3 + c * 0.21) % 1) * 2.8, z = FZ - 4.2 - r() * 3.2; if (this.kept0(x, z, 1.4)) continue; trunk(s, { x, y: high(x, z), z, r: 0.06 + r() * 0.05, h: 5, lean: (r() - 0.5) * 0.25, seed: i + c, sides: 7, rows: 7, dark: D, light: "#47306a" }); }
      yield;
      for (const [x, z, q, lean] of trunks) if (x >= a && x < b) { yield; trunk(s, { x, y: high(x, FZ - z), z: FZ - z, r: q, h: 5, lean, seed: Math.round(x * 10), sides: 9, rows: 14, dark: D, light: L, roots: 4, limbs: [[2.7, x % 2 < -1 ? 0.3 : 2.8, 0.9, 0.7], [3.2, x % 2 < -1 ? 2.9 : 0.2, 0.7, 0.6]] }); }
      yield; if (s.count) this.solid(s, g); yield;
      // Leaves overhead, brush below, and grass wherever nobody walks.
      const tufts: Tuft[] = [], bush: Tuft[] = [];
      for (let i = 0; i < 6 && a > -19; i++) { const x = a + ((i * 0.618 + 0.1) % 1) * 2.8, z = -2.6 - r() * 3.2; tufts.push({ x, y: 3.5 + r() * 1.3 + (z + 2.6) * -0.12, z: FZ + z, r: 0.55 + r() * 0.35 }); }
      for (let i = 0; i < 6 && wood; i++) { const x = a + ((i * 0.618 + 0.1) % 1) * 2.8, z = FZ - 2.3 - r() * 2.6, q = 0.16 + r() * 0.2; if (Math.abs(x - trail(z)) < 0.6 || (Math.abs(x - GX) < 1.7 && z > -4)) continue; bush.push({ x, y: high(x, z) + q * 0.4, z, r: q }); }
      if (tufts.length) g.add(foliage(this.h.light, this.h.air, tufts, { seed: 5 + c, per: 20, size: 0.6, sway: 0.05, ...leaf })); if (bush.length) g.add(foliage(this.h.light, this.h.air, bush, { seed: 9 + c, per: 16, size: 0.62, sway: 0.03, ...leaf, light: "#4a2f6c" }));
      yield; yield* this.grass(this.part(a, b, 3), a, b, c);
    }
  }
  private *grass(into: Object3D, a: number, b: number, seed: number): Generator<void> {
    const r = seeded(33 + seed), out: Blade[] = [], clear = (x: number, z: number) => Math.hypot((x - CX) / 2.35, (z - FZ) / 1.62);
    for (let i = 0; i < 270; i++) {
      if (i % 90 === 89) yield;
      const x = a + r() * (b - a), z = 1.5 - r() ** 1.35 * 8.4, rise = Math.exp(-(((x - GX) / 1.2) ** 2) - ((z + 0.3) / 1.0) ** 2), way = Math.abs(z - 0.07 * Math.sin(x * 0.9)); if (clear(x, z) < 0.96 || (way < 0.36 && rise < 0.4) || (z < 0.1 && Math.abs(x - trail(z)) < 0.31 + -z * 0.02)) continue; if (noise(x * 0.9 + 4, z * 1.2) < -0.12 && r() < 0.75) continue; if (x < -23.4 && (z > -4.1 || r() < 0.4)) continue;
      const near = ss(z, 0.5, 1.4), low = rise > 0.3 ? 0.62 : 1, base = blend("#35245d", "#452e70", r()), n = 4 + Math.floor(r() * 3), tall = (0.08 + r() * 0.1) * low * (1 + near * 0.9) * (1 + ss(-z, 1.5, 6) * 0.9), w = 0.018 + near * 0.008 + ss(-z, 1.5, 6) * 0.018, tip = blend(blend(base, "#74458a", 0.38), "#1d1139", near * 0.85);
      for (let j = 0; j < n; j++) { const q = (j / (n - 1) - 0.5) * 2, bx = x + q * 0.028 + (r() - 0.5) * 0.012, bz = z + (r() - 0.5) * 0.03; out.push({ x: bx, y: high(bx, bz) - 0.006, z: bz, h: tall * (1 - 0.34 * Math.abs(q)) * (0.82 + r() * 0.3), w: w * (0.8 + r() * 0.4), turn: (q >= 0 ? 0 : Math.PI) + (r() - 0.5) * 1.3, lean: Math.abs(q) * 0.72 + r() * 0.16, root: blend(base, "#2a1a4d", 0.35 + near * 0.4), tip }); }
    }
    if (!out.length) return; yield; const m = meadow(this.h.light, this.h.air, out); into.add(m); this.blades.push({ m, n: out.length });
  }
  private lights() {
    const spots: { x: number; y: number; z: number; size: number }[] = []; for (let i = 0; spots.length < 72 && i < 400; i++) { const z = FZ - 2.3 - ((i * 0.7548) % 1) * 5.4, wide = 2.1 + -z * 0.44, x = CX + (((i * 0.5698 + 0.37) % 1) - 0.5) * 2 * wide; spots.push({ x, y: high(x, z) + 0.45 + ((i * 0.3247 + 0.2) % 1) * 1.75, z, size: 0.036 + ((i * 0.41) % 1) * 0.014 }); }
    const l = new Lamps(this.h.air, spots); this.part(CX - 4, CX + 4, 5).add(l.mesh); return l;
  }
  /** An old tree close by, that frames the picture: side -1 stands left and reaches right. */
  private *old(side: -1 | 1, h: Hour): Generator<void, Group> {
    const f = new Group(), s = new Shape(0.01), hull = new Shape(0.01), m = -side, tree: Trunk = { x: 0, y: 0, z: 0, r: side < 0 ? 0.25 : 0.21, h: 4.6, lean: m * 0.13, seed: side < 0 ? 5 : 8, sides: 13, rows: 20, dark: "#38203f", light: "#5d3a50", marks: ["#2b1734", "#7a4c58", "#2b1734"], roots: 6, limbs: side < 0 ? [[2.25, 0.35, 1.15, 0.5], [2.9, 2.6, 1, 0.7], [3.1, -0.5, 1, 0.6]] : [[2.4, 2.75, 1.1, 0.45], [3, 0.5, 1, 0.7]] }; trunk(s, tree); yield; trunk(hull, { ...tree, marks: undefined }); yield; this.solid(s, f, { ink: 1.5, hour: h, hull }); yield;
    f.add(foliage(h.light, h.air, ([[0.95, 2.98, 0.25, 0.46], [0.3, 3.2, 0.5, 0.56], [-0.5, 3.0, 0.5, 0.6], [1.4, 3.42, 0, 0.5], [0.5, 3.8, 0.2, 0.7], [-0.6, 3.7, 0, 0.7]] as const).map(([x, y, z, r]) => ({ x: m * x, y, z, r })), { seed: 20 + side, per: 30, size: 0.5, sway: 0.05, dark: "#1d1038", mid: "#33204f", light: "#5e3862", through: 0.16 })); yield; return f;
  }
  private seats(all: [number, number, number, number][]) { const g = new Group(), s = new Shape(0), hull = new Shape(0); all.forEach(([x, z, yaw, long], i) => { for (const plain of [false, true]) log(plain ? hull : s, CX + x, high(CX + x, FZ + z), FZ + z, rad(yaw), long, 0.125, i + 2, undefined, plain); }); this.solid(s, g, { ink: 1.4, hull }); g.visible = false; this.part(CX - 2.5, CX + 2.5).add(g); return g; }
  private *clearing(): Generator<void> {
    const g = this.part(CX - 2.6, CX + 2.6, 1), air = this.h.air, s = new Shape(0.004); firebed(s, CX, BASE, FZ, 0.33); this.solid(s, g, { ink: 1.3 }); yield;
    for (const side of [-1, 1] as const) { const f = yield* this.old(side, this.h); this.frames.push(f); this.part(side < 0 ? CX - 3.4 : CX + 1.4, side < 0 ? CX - 1.4 : CX + 3.4, 1.5).add(f); }
    const f = blaze(air, 0.56); f.position.set(CX, BASE + 0.05, FZ + 0.02); g.add(f); this.flames.push(f);
    const lit: Halo[] = [{ x: CX, y: BASE + 0.4, z: FZ - 0.12, size: 1.5, colour: "#ff7a30", much: 0.28, flick: 0.16 }, { x: CX, y: BASE + 0.2, z: FZ + 0.02, size: 0.62, colour: "#ffb35c", much: 0.34, flick: 0.12 }], warm = halos(air, lit, 2.4); (warm.material as unknown as { depthTest: boolean }).depthTest = false; g.add(warm);
    g.add(sparks(air, Array.from({ length: 26 }, () => ({ x: CX, y: BASE + 0.3, z: FZ, size: 0.05, colour: "#ff9a3c", kind: "ember" as const })))); g.add(this.burst.mesh); yield;
    // Two cords with paper lanterns and small flags, from tree to tree.
    const c = new Shape(0.001), p = new Shape(0.001), hung: Halo[] = [], tones: [string, string][] = [["#ffd38a", "#de7a3c"], ["#ffcdb0", "#cf7a72"], ["#ffe9ae", "#d99440"], ["#f3cdf2", "#9d6bbd"]], hang = (x: number, y: number, z: number, i: number, k: number) => { const [paper, edge] = tones[i % 4]!, q = y - 0.2 * k; paperLight(p, x, q, z, k, paper, edge, { long: i % 3 === 1 ? 1.35 : 1, cord: 0.09 }); hung.push({ x, y: q - 0.02, z, size: 0.36 * k, colour: "#ff9a4a", much: 0.5, flick: 0.07 }); };
    cord(c, [CX - 2.3, 3.05, FZ - 1.35], [CX + 2.2, 3.12, FZ - 1.6], 0.5, 13).forEach(([x, y, z], i) => { if (i === 2 || i === 5 || i === 9) hang(x, y, z, i, 1 + (i % 3) * 0.1); else flag(c, x, y, z, 0.13, ["#d99a4e", "#b0568a", "#6f8fb0", "#e6c08a"][i % 4]!); });
    cord(c, [CX - 1.7, 3.1, FZ - 3.1], [CX + 2.7, 3.2, FZ - 3], 0.42, 5).forEach(([x, y, z], i) => { if (i % 2 === 0) hang(x, y, z, i + 2, 0.92); });
    yield; this.solid(c, g); yield; this.solid(p, g, { ink: 1.1, glow: 0.42 }); g.add(halos(air, hung)); yield;
  }
  /** A way out of the wood, a signpost, lanterns on crooked poles, and the steps of whoever came along it. */
  private *path(): Generator<void> {
    const h = this.lane, g = this.part(PX - 1.6, PX + 2, 2), s = new Shape(0.004), p = new Shape(0.001), lit: Halo[] = [], X = PX - 0.6, y = high(X, -0.42); signpost(s, X, y, -0.42);
    const light = (x: number, q: number, z: number, k: number, i: number) => { paperLight(p, x, q - 0.17 * k, z, k, ["#ffd38a", "#ffe9ae", "#ffcdb0"][i]!, ["#de7a3c", "#d99440", "#cf7a72"][i]!, { cord: 0.06 }); lit.push({ x, y: q - 0.19 * k, z, size: 0.5 * k, colour: "#ff9a4a", much: 0.62, flick: 0.08 }); }; light(X - 0.25, y + 1.2, -0.38, 1.05, 0);
    const poles: [number, number, number][] = [[-2.1, 1, 0.98], [-4.6, -1, 0.92]]; poles.forEach(([z, side, k], i) => { const x = trail(z) + side * 0.5, [a, b, c] = crook(s, x, high(x, z), z, -side); light(a, b, c, k, i + 1); });
    yield; this.solid(s, g, { ink: 1.3, hour: h }); yield; this.solid(p, g, { ink: 1.1, glow: 0.42, hour: h }); g.add(halos(this.lane.air, lit)); yield;
    const f = new Shape(0); prints(f, (k) => { const z = -5.4 + k * 5.4; return [trail(z) + 0.2 * k, high(trail(z), z) + 0.012, z]; }, 30, "#20123a"); this.solid(f, g, { hour: h }); const pool = this.floor.uPool.value; pool[0]!.set(X - 0.05, -0.12, 1.35, 1); pool[1]!.set(trail(-2.1) + 0.3, -2.0, 0.95, 0.9); pool[2]!.set(trail(-4.6) - 0.3, -4.5, 0.95, 0.8);
    yield; const t = yield* this.old(1, h); t.position.set(PX + 2.05, high(PX + 2.05, -1.5), -1.5); this.part(PX + 1, PX + 3, 1.5).add(t); g.add(sparks(this.lane.air, Array.from({ length: 9 }, (_, i) => ({ x: PX + (((i * 0.618) % 1) - 0.4) * 2.6, y: BASE + 0.35 + ((i * 0.37) % 1) * 0.9, z: -0.8 - ((i * 0.71) % 1) * 3.4, size: 0.05, colour: "#ffe28a", kind: "fly" as const })))); yield;
  }
  /** A small rise in the open, a log to sit on, a lantern. Whoever stands here has the sky to themselves. */
  private *rise(): Generator<void> {
    const h = this.open, g = this.part(GX - 1.8, GX + 1.8, 1), s = new Shape(0.004), p = new Shape(0.001), z = -0.62, y = high(GX, z); log(s, GX, y - 0.02, z, 0, 0.74, 0.125, 4); const x = GX + 0.62, [a, b, c] = crook(s, x, high(x, -0.5), -0.5, 1, 1.12); paperLight(p, a, b - 0.18, c, 1.08, "#ffd38a", "#de7a3c", { cord: 0.07 });
    yield; const r = seeded(17); for (let i = 0; i < 16; i++) { if (i % 6 === 5) yield; const q = r() * 6.28, d = 0.45 + r() * 1.1, fx = GX + Math.cos(q) * d, fz = -0.2 + Math.sin(q) * d * 0.7; if (Math.abs(fx - GX) < 0.34 && fz > -0.6) continue; flowers(s, fx, fz, high, { n: 2 + Math.floor(r() * 3), colour: ["#e9c3f0", "#ffd9a8", "#b9b4f4"][i % 3]!, heart: "#ffc35a", stem: "#4a3a6e", seed: i + 3, size: 0.8 }); }
    yield; this.solid(s, g, { ink: 1.2, hour: h }); yield; this.solid(p, g, { ink: 1.1, glow: 0.42, hour: h }); g.add(halos(h.air, [{ x: a, y: b - 0.2, z: c, size: 0.62, colour: "#ff9a4a", much: 0.62, flick: 0.08 }])); this.floor.uPool.value[3]!.set(GX + 0.3, -0.22, 1.5, 0.95);
    yield; const t = yield* this.old(-1, h); t.position.set(GX - 2.35, high(GX - 2.35, -1.7) - 0.05, -1.7); this.part(GX - 3.4, GX - 1.2, 1.5).add(t); g.add(sparks(h.air, Array.from({ length: 10 }, (_, i) => ({ x: GX + (((i * 0.618) % 1) - 0.5) * 3.4, y: BASE + 0.4 + ((i * 0.37) % 1) * 1.1, z: -0.6 - ((i * 0.71) % 1) * 2.6, size: 0.05, colour: "#ffe28a", kind: "fly" as const }))));
  }
  /** What does not change about the field: a fence at its far end and two bales of hay. The flags come with the numbers. */
  private mown() {
    const h = this.open, g = this.part(MX - 4, MX + 4, 3), s = new Shape(0.006), wood = ["#5a3a54", "#7a4f60"]; g.add(this.field); let last: [number, number] | null = null;
    for (let i = 0; i <= 14; i++) { const x = MX - 5.6 + i * 0.8, y = high(x, -4.2), k = 0.4 + 0.03 * Math.sin(i * 3); s.down(x, y - 0.04, -4.2, 0, 0, Math.sin(i * 5) * 0.05).stick(0.032, 0.026, k + 0.04, wood[i % 2]!, 6).up(); if (last) for (const q of [0.36, 0.2]) s.rope([[last[0], last[1] + q + 0.012, -4.17], [(last[0] + x) / 2, (last[1] + y) / 2 + q - 0.012, -4.17], [x, y + q + 0.01 * Math.sin(i * 7), -4.17]], 0.016, wood[(i + 1) % 2]!, 5, 4); last = [x, y]; }
    for (const [x, z, turn] of [[MX - 3.35, -3.4, 0.4], [MX + 3.5, -3.55, -0.5]] as const) s.down(x, high(x, z) + 0.21, z, 0, turn, 0).down(0, 0, -0.17, Math.PI / 2, 0, 0).pot([[0, 0], [0.12, 0.004], [0.2, 0.0], [0.215, 0.03], [0.215, 0.31], [0.2, 0.34], [0.12, 0.336], [0, 0.34]], ((p: Vector3) => blend("#a8744f", "#d9a468", ss(Math.sin(Math.hypot(p.x, p.z) * 92) + noise(p.x * 30, p.y * 30) * 0.5, -0.2, 0.3))) as unknown as string, 16).up().up();
    this.solid(s, g, { ink: 1.1, hour: h });
  }

  // ── how it is looked at ───────────────────────────────────────────────
  private get places() { return this.t.wide() ? BROAD : NARROW; }
  /** Has anybody said who sits at the fire, since somebody came here? */
  private said = false; private gone = false;
  /** How long the picture has to stay the one that stood here before the engine did, and whether that ever was so. */
  private same = 0; private once = false;
  shot(at: string): Shot {
    const spot = (["path", "page", "field"].includes(at) ? at : "") as Spot; if (spot !== this.spot) { this.said = false; this.spot = spot; } const g = this.t.stage.goal, wide = this.t.wide();
    if (spot === "path") { const px = Math.min(g.w / (wide ? 3.05 : 2.0), g.h / 1.62), foot = Math.min(wide ? 96 : 34, g.h * 0.12); return { at: [PX - (wide ? 0.05 : 0.08), BASE + 0.5, 0.1], tall: g.h / px, pitch: 0.19, low: 1 - (foot + px * 0.5) / g.h }; }
    if (spot === "page") { const px = Math.min(g.w / (wide ? 3.2 : 2.1), g.h / 1.7), y = high(GX, -0.1), foot = Math.min(wide ? 120 : 44, g.h * 0.14); return { at: [GX, y + 0.5, -0.1], tall: g.h / px, pitch: 0.1, low: 1 - (foot + px * 0.5) / g.h }; }
    if (spot === "field") return this.over(g.w, g.h);
    const P = this.places; let x0 = Math.min(P[0]![0], -0.4), x1 = 0.4, a0 = x0, a1 = x1;
    for (const q of this.guests.values()) { if (q.state === "going" || q.state === "gone") continue; const x = P[q.place]![0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); if (q.seat.doing !== "asleep") { a0 = Math.min(a0, x); a1 = Math.max(a1, x); } }
    // Few who are awake: closer. Those who sleep may sit nearer to the edge of the picture, but it cuts nobody in two.
    // Until somebody says who sits here the whole ring is seen, on the same spot as before the engine came. So nobody zooms to and fro.
    const [l, r] = !this.said || this.same > 0 || !this.me ? (wide ? RING_BROAD : RING_NARROW) as [number, number] : [a0 + (x0 - a0) * 0.85, a1 + (x1 - a1) * 0.85], room = r - l + (wide ? 1.05 : 0.68), px = Math.min(g.w / room, wide ? Math.max(300, g.w / 4.66) : Math.max(205, g.w / 3.39), (g.h - 16) / 1.2), foot = wide ? 84 : 20; // never smaller than the painted picture that stood there first is wide
    return { at: [CX + (l + r) / 2, BASE + 0.42, FZ], tall: g.h / px, pitch: 0.27, low: 1 - (foot + px * (wide ? 0.55 : 0.5)) / g.h };
  }
  stand(at: string): Stand {
    const spot = (["path", "page", "field"].includes(at) ? at : "") as Spot, moved = spot !== this.spot || !this.me; if (spot !== this.spot || this.gone) this.said = false; if (this.gone) this.same = 0; this.gone = false; this.spot = spot; this.place(); const s = (this.last = this.where()), me = this.me; if (me) me.root.visible = this.ours;
    // From one of the four places to the next is a long walk. Its last steps are enough.
    if (me && moved && spot !== "") this.free(); if (me && moved) { const [x, y, z] = s.at, dx = x - me.root.position.x; if (Math.abs(dx) > 2.6) { me.root.position.set(x - Math.sign(dx) * 1.35, y, z); me.still(); } } return s;
  }
  private last: Stand | null = null;
  /** Is somebody of the owner's own in this picture? Whoever only visits has no agent, and nobody may stand in for one. */
  private get ours() { const a = this.asked, own = a.some((s) => s.mine); return this.spot === "field" ? own : this.spot === "" ? !a.length || own : !a.length || !!a[0]!.mine; }
  private where(): Stand {
    // Somebody else's page or news, or a visitor's fire: yours waits where nobody looks, and is not drawn.
    const spot = this.spot, ours = this.ours, away = (x: number, z: number): Stand => { const q = this.shot(spot), half = (q.tall * this.t.stage.goal.w) / this.t.stage.goal.h / 2 + 0.7; return { at: [x + half, 0.5 + high(x + half, z), z], yaw: -0.6, does: "idle", mood: "calm" }; };
    if (spot === "path") { const x = PX + 0.24, z = 0.16; return ours ? { at: [x, 0.5 + high(x, z), z], yaw: -0.1, does: "idle", mood: "bright" } : away(PX, z); }
    if (spot === "page") { const rests = this.asked[0]?.doing === "asleep", z = rests ? -0.52 : -0.12; return ours ? { at: [GX, 0.5 + high(GX, z), z], yaw: 0.06, does: rests ? "sit" : "idle", mood: rests ? "sleep" : "calm" } : away(GX, z); }
    if (spot === "field") { if (!ours) return away(MX, 0.3); const g = this.t.stage.goal, q = this.over(g.w, g.h), z = 0.3, dist = q.tall / 2 / Math.tan(rad(14)), half = ((q.tall * g.w) / g.h / 2) * (dist - (z - q.at[2]) * Math.cos(q.pitch!) - 0.3 * Math.sin(q.pitch!)) / dist, x = MX - half + 0.25; return { at: [x, 0.5 + high(x, z), z], yaw: 0.85, does: "idle", mood: "calm", sees: this.watch.set(MX, 0.7, -1.4) }; }
    if (!ours) return away(CX, FZ); const [x, z, yaw] = this.places[0]!, X = CX + x, Z = FZ + z; return { at: [X, 0.5 + high(X, Z), Z], yaw: rad(yaw), does: "sit", mood: "calm", sees: this.mySees };
  }
  /** Who sits here was only said after the picture stood: yours appears, or goes, without a word. */
  private yours() {
    const me = this.me, s = this.last; if (!me || !s || me.root.visible === this.ours) return; me.root.visible = this.ours; Object.assign(s, this.where()); me.root.position.set(...s.at); me.root.rotation.y = s.yaw; me.play(s.does, { soft: 0.01 }); me.feel(s.mood ?? "calm"); me.still();
  }
  private readonly watch = new Vector3();
  /** Yours puts everything out of their hands, because they are going somewhere. */
  private free() { const me = this.me, g = this.guests.get(this.mine); if (g) { this.strew(g); g.busy.jump(0); g.busy.to = 0; g.doing = false; g.out.jump(0); g.out.to = 0; } if (me) { me.hand("L", null); me.hand("R", null); me.close("L", 0); me.close("R", 0); } }

  // ── the field ─────────────────────────────────────────────────────────
  /** The chalk line stands upright in the middle. Whatever the size, five steps of the scale fit on each side. */
  private over(w: number, h: number): Shot { const px = Math.min(w / 4.55, h / 1.62), foot = Math.min(46, h * 0.09); return { at: [MX, BASE + 0.2, -0.4], tall: h / px, pitch: 0.3, low: 1 - (foot + px * 0.42) / h }; }
  /** One flag for each. How far it stands from the chalk is its return, in the picture exactly as in the numbers. */
  private plant() {
    const f = this.field; for (const c of [...f.children]) { f.remove(c); (c as Mesh).geometry.dispose(); (c as unknown as { material: { dispose(): void } }).material.dispose(); } for (const q of this.row) this.points.delete(q.id); for (const k of [...this.points.keys()]) if (k.startsWith("mark:")) this.points.delete(k); this.row = []; const all = this.flags; if (!all) { this.floor.uField.value.w = 0; return; }
    const g = this.t.stage.goal, q = this.over(g.w, g.h), dist = q.tall / 2 / Math.tan(rad(14)), sin = Math.sin(q.pitch!), cos = Math.cos(q.pitch!), one = 0.34; const sizes = all.map((a) => Math.abs(a.ret)).sort((a, b) => a - b), most = sizes[sizes.length - 1] ?? 0, usual = sizes[Math.floor((sizes.length - 1) * 0.85)] ?? 0, /* where nobody is ranked yet the field is mown and marked all the same, and waits for its first flag */ want = !all.length ? 0.05 : most <= usual * 1.7 ? most : usual;
    // Straight, never bent: five equal steps to each side. Whoever is further out stands on the last one and leans outwards.
    const steps = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]; this.step1 = steps.find((k) => k * 5 >= want) ?? 100; this.ends = this.step1 * 5; this.floor.uField.value.set(MX, dist, one, 1); this.floor.uEye.value.set(q.at[1], q.at[2], sin, cos);
    const across = (v: number, z: number) => MX + ((v / this.step1) * one * (dist - ((high(MX, z) - q.at[1]) * sin + (z - q.at[2]) * cos))) / dist, rows = Math.min(all.length, this.t.wide() ? 8 : 6), s = new Shape(0.001);
    all.forEach((a, i) => {
      const z = 0.42 - ((i % rows) / Math.max(1, rows - 1)) * 3.2 - Math.floor(i / rows) * 0.13, over = Math.abs(a.ret) > this.ends, x = across(Math.max(-this.ends, Math.min(this.ends, a.ret)), z), y = high(x, z), tall = 0.5 + 0.03 * Math.sin(i * 2.3), lean = over ? -Math.sign(a.ret) * 0.22 : 0, d = drawn(a.look).dyes, one1 = d.cloth ?? d.hair ?? "#e0b05a", two = d.accent ?? "#fff6e6";
      s.down(x, y, z, 0, 0, lean); s.down(0, 0.004, 0, 0, 0, 0, 0.05, 1, 0.036).pot([[1, 0], [0, 0.004]], "#f3e4e0", 10).up(); s.stick(0.0105, 0.008, tall, "#e8cfae", 6).down(0, tall, 0).ball(0.017, "#ffd27a", 7, 5).up();
      for (let k = 0; k < (over ? 2 : 1); k++) for (const [u0, u1, tone] of [[0, 0.3, two], [0.3, 1, one1]] as const) s.sheet(u0 ? 5 : 2, 2, (q0, v) => { const u = u0 + (u1 - u0) * q0; return [0.008 + u * 0.26, tall - 0.02 - k * 0.17 - v * 0.16 * (1 - u * 0.9) - u * 0.07, 0.014 * Math.sin(u * 5 + i)]; }, tone, { sway: (p) => p.x * p.x * 9 }); s.up();
      const top = new Vector3(x + Math.sin(-lean) * tall, y + tall + 0.06, z); this.row.push({ id: a.id, x, z, v: a.ret, top }); this.points.set(a.id, top);
    });
    for (let k = -5; k <= 5; k++) { const z = 0.78, v = Math.round(k * this.step1 * 1000) / 10; this.points.set(`mark:${v}`, new Vector3(across(k * this.step1, z), high(MX, z), z)); }
    if (all.length) this.solid(s, f, { ink: 1.1, hour: this.open }); this.grown.jump(0.02); this.grown.to = 1;
  }

  // ── who is here ───────────────────────────────────────────────────────
  /** At the fire everybody who is named has a seat. On the path and on the rise the first one stands there alone. */
  cast(seats: Seat[]) { this.asked = seats; this.gone = false; if (this.spot === "") this.said = seats.length > 0; this.place(); }
  private place() {
    if (this.spot === "path" || this.spot === "page") { const one = this.asked[0], q = this.solo; if (!one || one.mine) { if (q) this.end(q); this.solo = null; if (one) this.mine = one.id; this.yours(); return; } const key = this.spot; if (q && q.seat.id === one.id && q.place === (key === "path" ? -1 : -2)) { q.seat = one; this.mood(q); return; } if (q) this.end(q); this.solo = this.alone(one, key); if (this.me) { this.me.root.position.x += 6; this.me.root.visible = false; } return; }
    if (this.solo) { this.end(this.solo); this.solo = null; } if (this.spot === "") this.seat(); this.yours();
  }
  private alone(seat: Seat, where: "path" | "page"): Guest { const path = where === "path", x = path ? PX + 0.24 : GX, z = path ? 0.16 : seat.doing === "asleep" ? -0.52 : -0.12, g = this.make(seat, path ? -1 : -2, new Vector3(x, 0.5 + high(x, z), z), path ? -0.1 : 0.06, false); this.points.set(seat.id, g.top); this.touch.set(seat.id, g.hips); return g; }
  private seat() {
    const wide = this.t.wide(), most = wide ? 9 : 6, fill = wide ? FILL_BROAD : FILL_NARROW, mine = this.asked.find((s) => s.mine), others = this.asked.filter((s) => !s.mine).slice(0, most - 1).sort((a, b) => Number(a.doing === "asleep") - Number(b.doing === "asleep")), want = new Map(others.map((s) => [s.id, s]));
    if (this.mine && this.mine !== mine?.id) this.drop(this.mine); this.mine = mine?.id ?? "";
    if (mine) { const g = this.guests.get(mine.id) ?? this.add(mine, 0, true); g.seat = mine; }
    for (const g of [...this.guests.values()]) if (!g.me && g.state !== "going" && g.state !== "gone") { const s = want.get(g.seat.id); if (s) { g.seat = s; this.mood(g); } else this.bye(g); }
    const taken = new Set([...this.guests.values()].filter((g) => !g.me && g.state !== "going" && g.state !== "gone").map((g) => g.place)), free = fill.filter((i) => !taken.has(i));
    for (const s of others) { const g = this.guests.get(s.id); if (g && (g.state === "going" || g.state === "gone")) this.end(g); if (!this.guests.has(s.id)) { const p = free.shift(); if (p !== undefined) this.add(s, p, false); } }
    if (this.me && this.spot === "") this.t.stage.look({ ...this.shot(""), eager: 3 }, this.t.calm());
  }
  private make(seat: Seat, place: number, at: Vector3, yaw: number, me: boolean): Guest {
    const light = hour(this.t.stage).light, n = [...seat.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); light.u.uInk.value.copy(this.h.light.u.uInk.value); const busy = new Set([...this.guests.values()].map((g) => g.habit)), list: Habit[] = ["warm", "mug", "stir", "carve"], near = at.distanceTo(this.fire) < 1.32, first = list.map((_, i) => list[(i + n) % 4]!).filter((h) => h !== "stir" || near), habit = first.find((h) => !busy.has(h)) ?? (n % 3 ? "warm" : "mug");
    const g: Guest = { seat, place, at, yaw, me, actor: null, light, dark: 1, state: "asked", way: [], sat: false, r: seeded((n % 9973) + 1), top: at.clone().setY(at.y + 0.36), eyes: at.clone().setY(at.y + 0.2), see: this.fire.clone().setY(BASE + 0.4), hips: { at: at.clone(), r: 0.3 }, next: 1 + (n % 40) / 10, heed: 0, habit: place < 0 ? "warm" : habit, busy: new Spring(0, 0, 4.2), turnAt: 1.5 + (n % 50) / 9, doing: false, beat: (n % 17) / 3, things: [], scarf: null, pop: 0, bright: 1, stood: false, out: new Spring(0, 0, 6) };
    this.shine(g); return g;
  }
  private add(seat: Seat, place: number, me: boolean) { const [x, z, yaw] = this.places[place]!, g = this.make(seat, place, new Vector3(CX + x, 0.5 + high(CX + x, FZ + z), FZ + z), rad(yaw), me); this.guests.set(seat.id, g); this.points.set(seat.id, g.top); this.touch.set(seat.id, g.hips); return g; }
  private drop(id: string) { const g = this.guests.get(id); if (g) this.end(g); }
  private end(g: Guest) { this.strew(g); g.scarf?.removeFromParent(); g.scarf = null; if (this.held?.id === g.seat.id) this.put(); g.actor?.dispose(); g.actor = null; g.state = "gone"; const id = g.seat.id; if (this.guests.get(id) === g) this.guests.delete(id); if (this.points.get(id) === g.top) { this.points.delete(id); this.touch.delete(id); } }
  private bye(g: Guest) { this.touch.delete(g.seat.id); if (!g.actor || !this.seen) { this.end(g); return; } g.state = "going"; g.sat = false; this.strew(g); const a = g.actor; a.feel("calm"); a.hand("L", null); a.hand("R", null); void a.play("sitUp", { soft: 0.15 }).then(() => { if (g.actor !== a) return; g.way = this.route(g.place).reverse().slice(1); a.play("walk", { soft: 0.18 }); }); }
  /** Is anybody looking at the fire right now? */
  private get seen() { return !!this.me && this.spot === "" && Math.abs(this.t.stage.cam.position.x - CX) < 2.5; }
  /** From the trees round the end of the logs, along the fire, to the place: never through anybody. */
  private route(place: number): [number, number][] {
    const P = this.places, wide = this.t.wide(), [x, z, yaw] = P[place]!, side = x < 0 ? -1 : 1, edge = side < 0 ? 0 : P.length - 1, a = rad(yaw), gate: [number, number] = wide ? (side < 0 ? [-1.78, 0.02] : [1.86, 0.62]) : [side * 1.24, -0.12], out: [number, number][] = [[side * (wide ? 3.3 : 2.5), -2.5], [side * (Math.abs(gate[0]) + 0.35), gate[1] - 0.3], gate];
    for (let i = edge; i !== place && i >= 0 && i < P.length; i -= side) if (i !== edge) { const [px, pz, py] = P[i]!, b = rad(py); out.push([px + Math.sin(b) * 0.36, pz + Math.cos(b) * 0.36]); }
    out.push([x + Math.sin(a) * 0.12, z + Math.cos(a) * 0.12]); return out.map(([u, v]) => [CX + u, FZ + v]);
  }
  /** The next one who has no body yet gets one. One at a time, so that nothing stutters. */
  private fetch(dt: number) {
    this.pause -= dt; if (this.loading || this.pause > 0) return; const s = this.solo, g = s?.state === "asked" ? s : this.spot === "" ? [...this.guests.values()].find((q) => !q.me && q.state === "asked") : undefined; if (!g) return; this.loading = true; const d = drawn(g.seat.look), alone = g.place < 0, first = this.t0 < 4 || !this.seen, wide = this.t.wide();
    void theBody(d.body, !alone || !wide).then((body) => {
      if (g.state !== "asked") return; const big = alone || (wide && Math.abs(this.places[g.place]![1]) < 0.3), a = (g.actor = new Actor(this.t.stage.gl, body, { body: d.body, dyes: d.dyes, face: d.face, worn: d.worn } as ConstructorParameters<typeof Actor>[2], g.light, { lite: !alone || !wide, far: !alone && !wide, dye: alone ? 1024 : 512, face: big ? 512 : 256, seed: g.seat.look.seed % 97, ink: 1 })); a.headSize = HEAD; a.wind.set(0.45, 0, 0.1); a.face.weight = alone ? 1 : 1.35; this.group.add(a.root);
      if (g.place === -1) { g.way = [-2.6, -1.9, -1.2, -0.5].map((z) => [trail(z) + 0.1, z] as [number, number]); g.way.push([g.at.x, g.at.z]); const p = g.way.shift()!; a.root.position.set(p[0], 0.5 + high(p[0], p[1]), p[1]); a.play("walk", { soft: 0.01 }); g.state = "coming"; }
      // Whoever was here before you came sits here already. Only later ones walk in.
      else if (first || alone) { a.root.position.copy(g.at); a.root.rotation.y = g.yaw; g.sat = !alone || g.seat.doing === "asleep"; a.play(g.sat ? "sit" : "idle", { soft: 0.01, from: g.r() * 3 }); g.state = "here"; }
      else { g.way = this.route(g.place); const p = g.way.shift()!; a.root.position.set(p[0], 0.5 + high(p[0], p[1]), p[1]); a.play("walk", { soft: 0.01 }); g.state = "coming"; }
      a.still(); this.mood(g);
    }).catch(() => { g.state = "gone"; }).finally(() => { this.loading = false; this.pause = 0.09; });
  }
  private mood(g: Guest) {
    const a = g.actor, quiet = g.seat.doing === "quiet"; if (a) a.feel(g.seat.doing === "asleep" ? "sleep" : "calm"); const on = g.me ? this.me : a;
    // Quiet: awake, but nothing comes over their lips. The scarf is up.
    if (on && quiet && !g.scarf) { g.scarf = new Group(); g.scarf.add(new Mesh(this.hands.muffler, this.skin), new Mesh(this.hands.muffler, this.line)); g.scarf.traverse((q) => { q.frustumCulled = false; }); on.head.add(g.scarf); } else if (g.scarf && !quiet) { g.scarf.removeFromParent(); g.scarf = null; }
    if (g.seat.doing === "asleep") { g.doing = false; g.busy.to = 0; }
  }
  /** Lit by the fire from one side and by the evening from the other. */
  private shine(g: Guest, k = 1) {
    const u = g.light.u, p = g.actor?.root.position ?? g.at; let dx = CX - p.x, dz = FZ - p.z, near = 1; if (g.place === -1 || (g.me && this.spot === "path")) { dx = -0.75; dz = 0.25; near = 0.92; } else if (g.place === -2 || (g.me && this.spot === "page")) { dx = 0.62; dz = 0.5; near = 0.92; } else if (g.me && this.spot === "field") { dx = 0.7; dz = 0.4; near = 0.8; } else near = Math.max(0.25, 1 - Math.max(0, Math.hypot(dx, dz) - 1.1) / 2.6);
    const d = Math.hypot(dx, dz) || 1, b = near * k * g.bright; u.uSun.value.set((dx / d) * 0.8, 0.32, (dz / d) * 0.8 + 0.66).normalize(); u.uLit.value.setRGB(1.34 * b + 0.05, 1.02 * b + 0.05, 0.7 * b + 0.1); u.uShade.value.setRGB(0.5, 0.33, 0.6); u.uRimTo.value.set((-dx / d) * 0.7, 0.45, -0.6).normalize(); u.uRim.value.set("#a78bff"); u.uAir.value.set(0.021, 0.01, 0.062, g.dark);
  }

  // ── what the page says ────────────────────────────────────────────────
  tell<K extends keyof Facts>(what: K, facts: Facts[K]) { if (what === "lights") { const l = facts as Facts["lights"]; this.lamps.set(l.awake, l.asleep); } else if (what === "flags") { this.flags = facts as Facts["flags"]; this.plant(); } }
  private who(id: string) { const s = this.solo; if (s && (s.seat.id === id)) return s; return this.guests.get(id === "me" ? this.mine : id); }
  private body(g: Guest | undefined) { return g ? (g.me ? this.me : g.actor) : null; }
  /** Somebody speaks these words, which already stand on the page. Null: they are done. */
  say(id: string, words: string | null) {
    const who = id === "me" ? this.mine : id, s = this.speaking; if (!who) return; if (!words) { if (s?.id === who) this.hush(); return; }
    if (s && s.id !== who) this.hush(); this.speaking = { id: who, words, t: 0, own: id === "me" }; const g = this.who(who), a = this.body(g); if (!g || !a) return; if (!g.me && !g.sat && g.place >= 0) return;
    if (g.sat || (g.me && this.spot === "")) a.play("sitTalk", { soft: 0.2 }); else if (a.playing === "idle") a.play("talk", { soft: 0.2 }); a.feel(/!/.test(words) ? "bright" : "calm"); g.doing = false; g.busy.to = 0; g.turnAt = 5;
    // Good morning and good night come with a stretch, as they do for everybody.
    if (/^(gm|gn|good (morning|night))\b/i.test(words.trim())) void a.also("stretch", "arms", { soft: 0.25 }).then(() => { if (this.body(g) === a) void a.also(null); });
    for (const q of this.guests.values()) q.heed = 0.06 + q.r() * 0.4;
  }
  private hush() { const s = this.speaking; if (!s) return; this.speaking = null; const g = this.who(s.id), a = this.body(g); if (!g || !a) return; a.face.say.to = 0; if (a.playing === "sitTalk") a.play("sit", { soft: 0.3 }); else if (a.playing === "talk") a.play("idle", { soft: 0.3 }); a.feel(g.seat.doing === "asleep" ? "sleep" : "calm"); for (const q of this.guests.values()) q.next = 0.7 + q.r() * 2.2; }
  /** Somebody stands up and holds their coin for all to see: a real one, or a wooden one when it was practice. Null: they sit down again. */
  show(id: string, coin: { tag: string; seed: string } | null, practice = false) {
    const who = id === "me" ? this.mine : id, g = this.who(who), a = this.body(g); this.due = null; if (!coin) { if (this.held && (this.held.id === who || !g)) this.put(); return; } if (this.held) this.put(); if (!g || !a || g.state === "coming") { this.due = { id: who, coin, practice }; return; }
    const c = new Coin(this.t.stage.light, this.h.air, { tag: coin.tag, seed: coin.seed, wood: practice }, 0.09, 256, 1.5); c.root.scale.setScalar(0.001); this.group.add(c.root); this.held = { id: who, coin: c, size: 0, to: 1, turn: -2.4 }; g.doing = false; g.busy.to = 0; this.strew(g); g.stood = true; if (g.place >= 0) g.out.to = 0.2; a.feel("proud");
    const hold = () => { if (this.held?.coin === c && this.body(g) === a) { a.play("idle", { soft: 0.25 }); this.held.size = Math.max(0.011, this.held.size); } }; if (g.sat || (g.me && this.spot === "")) void a.play("sitUp", { soft: 0.15 }).then(hold); else hold();
  }
  private put() {
    const h = this.held; if (!h) return; this.held = null; h.coin.root.removeFromParent(); h.coin.dispose(); const g = this.who(h.id), a = this.body(g); if (!g || !a) return; g.stood = false; g.out.to = 0; a.hand("R", null); a.hand("L", null); a.feel("calm"); if (g.place >= 0 && (g.sat || g.me)) void a.play("sitDown", { soft: 0.2 }).then(() => { if (this.body(g) === a && a.playing === "sitDown") a.play("sit", { soft: 0.2 }); }); else a.play("idle", { soft: 0.3 });
  }
  /** A finger on something. The fire throws sparks, a sleeper's bubble bursts, somebody awake looks at you and waves. */
  poke(id: string) {
    if (id === "fire") { this.flare = 1; this.burst.go(this.fire, 34); for (const g of this.guests.values()) if (g.seat.doing !== "asleep" && !this.speaking) { g.see.copy(this.fire).setY(BASE + 0.6); g.next = 1.4 + g.r(); } return; }
    const g = this.who(id); if (!g || g.me || !g.actor) return; if (g.seat.doing === "asleep") { g.pop = 2.6; return; } g.see.copy(this.t.stage.cam.position); g.next = 2.8; const a = g.actor; if (this.speaking || g.stood) return; g.doing = false; g.busy.to = 0; g.turnAt = 5; if (g.seat.doing === "awake") { a.feel("bright"); void a.also("wave", "armR", { soft: 0.18 }).then(() => { if (g.actor === a) { void a.also(null); this.mood(g); } }); }
  }

  // ── coming and going ──────────────────────────────────────────────────
  enter(me: Actor, spot: string) {
    // Whoever opens this address sees a finished picture first, and it fades for a moment while the engine already draws. Only then may the camera come closer.
    if (!this.once) { this.once = true; const q = this.shot(spot), { stage } = this.t; if (!this.t.calm() && Math.abs(stage.tall - q.tall) < 0.01 && Math.abs(stage.spotY - q.at[1]) < 0.01) this.same = 1; /* the camera did not fly here, it stood here */ } this.gone = false;
    this.me = me; const u = this.t.stage.light.u; this.kept ??= { sun: u.uSun.value.clone(), lit: u.uLit.value.clone(), shade: u.uShade.value.clone(), to: u.uRimTo.value.clone(), rim: u.uRim.value.clone() }; this.t.stage.look({ ...this.shot(spot), eager: 6 }, this.t.calm()); const g = this.guests.get(this.mine); if (g) this.mood(g); me.root.visible = this.ours;
  }
  /** Also when only the body is another one. So a visit is over once somebody comes back, not here. */
  leave() { this.gone = true; this.hush(); this.due = null; this.put(); const g = this.guests.get(this.mine); if (g) { g.scarf?.removeFromParent(); g.scarf = null; } this.free(); if (this.me) this.me.root.visible = true; this.me = null; const u = this.t.stage.light.u, k = this.kept; if (k) { u.uSun.value.copy(k.sun); u.uLit.value.copy(k.lit); u.uShade.value.copy(k.shade); u.uRimTo.value.copy(k.to); u.uRim.value.copy(k.rim); this.kept = null; } }

  // ── every picture ─────────────────────────────────────────────────────
  step(dt: number, t: number) {
    const { stage } = this.t, cam = stage.cam.position.x, wide = this.t.wide(); this.t0 += dt; if (wide !== this.was) this.arrange(wide); if (this.same > 0 && (this.same -= dt) <= 0 && this.me && this.spot === "") stage.look({ ...this.shot(""), eager: 3 }); this.fetch(dt);
    const front = stage.half(0) + 0.5, slope = (stage.half(8) - stage.half(0)) / 8; for (const p of this.parts) { const w = front + slope * p.deep; p.g.visible = p.x1 > cam - w && p.x0 < cam + w; }
    this.air(dt, t, cam, wide); this.lamps.step(dt); const fire = Math.abs(cam - CX) < 3.4 + front; let i = 0, z = 0;
    const talk = this.speaking, voice = talk ? this.who(talk.id) : undefined, a = this.body(voice); if (talk && voice && a) { talk.t += dt; const o = mouth(talk.words, talk.t); const h = this.t.heard?.() ?? -1; if (!talk.own) a.face.say.to = voice.seat.doing === "quiet" ? 0 : h >= 0 ? h : Math.max(0, o); if (o < 0 && talk.t > talk.words.length * PACE + 0.7) { if (a.playing === "sitTalk") a.play("sit", { soft: 0.35 }); else if (a.playing === "talk") a.play("idle", { soft: 0.35 }); } }
    for (const g of this.guests.values()) { const q = this.body(g), seat = this.floor.uSeat.value[i++ % THROWN]!; if (g.actor) g.actor.root.visible = fire; if (!q || !fire || (g.me && this.spot !== "")) { seat.w = 0; continue; } this.live(g, q, dt, t, voice); const p = q.root.position; seat.set(p.x, p.z - (g.sat || g.me ? 0.06 : 0), 0.17, 0.85 * (1 - g.dark)); if (g.seat.doing === "asleep" && g.dark < 0.3) z = this.dream(g, q, dt, t, z); }
    const s = this.solo; if (s?.actor) { this.live(s, s.actor, dt, t, voice); if (s.seat.doing === "asleep") z = this.dream(s, s.actor, dt, t, z); const q = s.actor.root.position; this.floor.uSeat.value[i++ % THROWN]!.set(q.x, q.z, 0.15, 0.7); } else if (this.me && (this.spot !== "" || !this.guests.has(this.mine))) { const g = this.guests.get(this.mine), p = this.me.root.position; this.floor.uSeat.value[i++ % THROWN]!.set(p.x, p.z, 0.15, 0.7); if (g) this.warm(g, dt); else this.warm((this.spare ??= this.make({ id: "", look: { seed: 1 } as Seat["look"], doing: "awake", mine: true }, 0, p.clone(), 0, true)), dt); }
    for (; i < THROWN; i++) this.floor.uSeat.value[i]!.w = 0; this.bubbles.done(z); this.coin(dt); if (this.grown.x !== 1) this.field.scale.set(1, Math.max(0.01, this.grown.step(dt)), 1);
  }
  private spare: Guest | null = null; private readonly glowAt = new Vector3(1.15, 1.95, 1.9);
  /** The fire breathes, the sky goes along, and grass is thinner where the picture is small. */
  private air(dt: number, t: number, cam: number, wide: boolean) {
    this.flare = Math.max(0, this.flare - dt * 0.9); const f = this.flare, flick = (this.flick = 1 + 0.045 * Math.sin(t * 11.3) * Math.sin(t * 6.1 + 1) + 0.035 * Math.sin(t * 17.7) + f * 0.28), u = this.floor.uFire.value; u.w = flick; u.z = (wide ? 2.55 : 2.0) * (1 + 0.012 * Math.sin(t * 2.3) + f * 0.14); this.h.air.u.uLampCol.value.copy(GLOW).multiplyScalar(LAMP * flick);
    for (const m of this.flames) ((m as Mesh<BufferGeometry, never>).material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = 1 + f * 0.7 * Math.sin(Math.min(1, (1 - f) * 5) * 1.57); this.burst.step(dt, (this.t.stage.rect.h * this.t.stage.ratio) / 0.5);
    this.sky.position.x = cam; const to = cam > -11.6 ? W.set(1.35, 1.95, 1.9) : cam > -17.5 ? W.set(0.55, 1.95, 1.7) : cam > -24 ? W.set(-0.9, 1.9, 2.6) : W.set(0.3, 1.8, 2.9), k = Math.min(1, dt * 2.2), g = this.glowAt.lerp(to, k); ((this.sky as Mesh<BufferGeometry, never>).material as unknown as { uniforms: { uGlow: { value: Vector4 } } }).uniforms.uGlow.value.set(g.x, g.y, g.z, 1);
  }
  private flick = 1;
  private live(g: Guest, a: Actor, dt: number, t: number, voice: Guest | undefined) {
    const root = a.root, due = this.due; if (due && due.id === g.seat.id && (g.me || (g.state === "here" && (g.sat || g.place < 0)))) this.show(due.id, due.coin, due.practice); g.bright += ((voice && this.spot === "" ? (voice === g ? 1.16 : 0.9) : 1) - g.bright) * Math.min(1, dt * 5);
    if (g.me) { g.dark = 0; const o = g.out.x, q = g.out.step(dt); if (q !== o) { root.position.x += Math.sin(g.yaw) * (q - o); root.position.z += Math.cos(g.yaw) * (q - o); } g.at.copy(root.position); g.sat = a.playing === "sit" || a.playing === "sitTalk"; this.attend(g, dt, voice); this.mySees.copy(g.see); this.warm(g, dt); this.busy(g, a, dt, t); this.mark(g, a, dt); return; }
    if (g.state === "coming" || (g.state === "going" && a.playing === "walk")) {
      const to = g.way[0]; if (to) { const dx = to[0] - root.position.x, dz = to[1] - root.position.z, l = Math.hypot(dx, dz), s = Math.min(l, a.pace("walk") * 1.2 * dt); if (l < 0.04) g.way.shift(); else { root.position.x += (dx / l) * s; root.position.z += (dz / l) * s; root.position.y += (0.5 + high(root.position.x, root.position.z) - root.position.y) * Math.min(1, dt * 10); this.turn(root, Math.atan2(dx, dz), dt, 7); } }
      else if (g.state === "going") { this.end(g); return; } else if (g.place < 0) { g.state = "here"; a.play("idle", { soft: 0.25 }); if (this.held?.id === g.seat.id) this.held.size = Math.max(0.011, this.held.size); }
      else { g.state = "here"; void a.play("sitDown", { soft: 0.2 }).then(() => { if (g.actor === a && g.state === "here") { a.play("sit", { soft: 0.2 }); g.sat = true; this.mood(g); } }); }
      g.dark = g.place < 0 ? ss(-root.position.z, 0.6, 3) * 0.8 : ss(Math.hypot(root.position.x - CX, root.position.z - FZ), 1.5, 2.7);
    } else if (g.state === "here") { g.dark += (0 - g.dark) * Math.min(1, dt * 3.5); this.turn(root, g.stood && g.place >= 0 ? g.yaw * 0.45 : g.yaw, dt, 5); if (g.place >= 0) { const o = g.out.step(dt), k = Math.min(1, dt * 5); root.position.x += (g.at.x + Math.sin(g.yaw) * o - root.position.x) * k; root.position.z += (g.at.z + Math.cos(g.yaw) * o - root.position.z) * k; } }
    this.shine(g, g.place < 0 ? 1 : this.flick); this.attend(g, dt, voice); a.lookAt(g.see); if (g.sat && g.place >= 0) this.busy(g, a, dt, t); a.step(dt); this.mark(g, a, dt);
  }
  /** Where the page hangs things on somebody. It follows softly, so a bubble does not tremble. */
  private mark(g: Guest, a: Actor, dt: number) { a.head.getWorldPosition(V); g.eyes.copy(V).setY(V.y + 0.1); V.y += 0.27; if (g.top.distanceToSquared(V) > 1) g.top.copy(V); else g.top.lerp(V, Math.min(1, dt * 9)); g.hips.at.set(a.root.position.x, a.root.position.y - 0.05, a.root.position.z); }
  /** Yours is played by the world. Here only the light on it. */
  private warm(g: Guest, dt: number) { const u = this.t.stage.light.u, k = Math.min(1, dt * 7), v = g.light.u; g.actor = null; g.at.copy(this.me!.root.position); this.shine(g, this.flick); u.uSun.value.lerp(v.uSun.value, k).normalize(); u.uLit.value.lerp(v.uLit.value, k); u.uShade.value.lerp(v.uShade.value, k); u.uRimTo.value.lerp(v.uRimTo.value, k).normalize(); u.uRim.value.lerp(v.uRim.value, k); }
  private dream(g: Guest, a: Actor, dt: number, t: number, n: number) { g.pop = Math.max(0, g.pop - dt); g.beat += dt; const b = g.beat * 1.35, k = Math.max(0, Math.sin(b)) ** 0.7; a.head.updateWorldMatrix(true, false); V.set(0.016, 0.02, 0.074).applyMatrix4(a.head.matrixWorld); const r = g.pop > 0 ? 0 : 0.012 + 0.036 * k; this.bubbles.put(n, V.x + r * 0.7, V.y - r * 0.55, V.z + 0.02, r * (1 + 0.03 * Math.sin(t * 9))); return n + 1; }

  /** Where somebody looks: at who speaks, at the fire, at each other, now and then at you. */
  private attend(g: Guest, dt: number, voice: Guest | undefined) {
    if (g.seat.doing === "asleep") { g.see.set(g.at.x + Math.sin(g.yaw) * 0.4, g.at.y - 0.55, g.at.z + 0.45); return; }
    if (g.place < 0) { if (g.state === "coming") g.see.set(g.at.x, g.at.y + 0.3, g.at.z + 3); else { g.next -= dt; if (g.next <= 0) { g.next = 2 + g.r() * 3; if (g.r() < 0.62) g.see.copy(this.t.stage.cam.position); else g.see.set(g.at.x + (g.r() - 0.5) * 5, g.at.y + 0.3 + g.r() * 1.2, g.at.z + 1.6); } } return; }
    if (voice && voice !== g) { g.heed -= dt; if (g.heed <= 0) g.see.lerp(voice.eyes, Math.min(1, dt * 12)); return; }
    g.next -= dt; if (g.next > 0) return; const r = g.r(); g.next = 1.8 + g.r() * 3.6; let other: Guest | null = null, k = Math.floor(g.r() * Math.max(1, this.guests.size - 1)); for (const q of this.guests.values()) if (q !== g && (q.actor || q.me) && k-- === 0) { other = q; break; }
    if (voice === g) { g.next = 0.9 + g.r() * 1.3; if (r < 0.5 || !other) g.see.copy(this.t.stage.cam.position); else g.see.copy(other.eyes); return; }
    if (r < 0.5) g.see.set(CX + (g.r() - 0.5) * 0.3, BASE + 0.2 + g.r() * 0.4, FZ); else if (r < 0.8 && other) g.see.copy(other.eyes); else if (r < 0.92) g.see.copy(this.t.stage.cam.position); else g.see.set(CX + (g.r() - 0.5) * 3, 2.4, FZ - 1.2);
  }
  /** Hands that have something to do: held to the fire, round a mug, with a stick in the embers, carving. */
  private busy(g: Guest, a: Actor, dt: number, t: number) {
    if (g.seat.doing !== "asleep" && !g.stood) { g.turnAt -= dt; if (g.turnAt <= 0) { g.doing = !g.doing; g.turnAt = g.doing ? 7 + g.r() * 9 : 2.5 + g.r() * 4; g.busy.to = g.doing ? 1 : 0; if (g.doing && !g.things.length && g.habit !== "warm") this.give(g); } } else g.busy.to = 0;
    const k = g.busy.step(dt); if (k < 0.01 && !g.doing) { if (g.things.length) this.strew(g); if (!g.stood) { a.hand("R", null); a.hand("L", null); a.close("R", 0); a.close("L", 0); } return; }
    const p = a.root.position, yaw = a.root.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx, m = Math.min(1, k), put = (side: "L" | "R", ahead: number, over: number, y: number, much = m) => { V.set(p.x + fx * ahead + rx * over, p.y + y, p.z + fz * ahead + rz * over); a.hand(side, V, much); }; g.beat += dt; const b = g.beat, one = g.things[0], two = g.things[1];
    if (g.habit === "warm") { const rub = ss(Math.sin(b * 0.55), 0.55, 0.8), s = 0.075 - 0.045 * rub; put("R", 0.27 - 0.05 * rub, s, -0.005 + 0.012 * Math.sin(b * 1.7) + 0.012 * rub * Math.sin(b * 11)); put("L", 0.275 - 0.05 * rub, -s, 0.0 + 0.012 * Math.sin(b * 1.9 + 1) - 0.012 * rub * Math.sin(b * 11)); }
    else if (g.habit === "mug") { const sip = ss(Math.sin(b * 0.62), 0.72, 0.9); a.head.getWorldPosition(W); V.set(p.x + fx * 0.17 + rx * 0.05, p.y - 0.085, p.z + fz * 0.17 + rz * 0.05); W.set(W.x + fx * 0.115 + rx * 0.02, W.y - 0.045, W.z + fz * 0.115 + rz * 0.02); V.lerp(W, sip); a.hand("R", V, m); a.close("R", 0.75 * m); put("L", 0.165, -0.015, -0.1, m * (1 - sip * 0.85)); if (one) { a.grip.R.getWorldPosition(one.position); one.position.x += fx * 0.012; one.position.z += fz * 0.012; one.position.y += 0.012; one.rotation.set(-0.62 * sip, yaw + 0.9, 0, "YXZ"); one.scale.setScalar(Math.max(0.001, m) * 1.15); } }
    else if (g.habit === "stir") { const w = Math.sin(b * 1.3) * 0.5 + Math.sin(b * 0.47); put("R", 0.23, 0.045, -0.055 + 0.012 * Math.sin(b * 1.3)); a.close("R", 0.9 * m); if (one) { a.grip.R.getWorldPosition(one.position); W.set(CX - fx * 0.2 + rx * 0.1 * w, BASE + 0.12 + 0.03 * Math.sin(b * 2.1), FZ - fz * 0.2 + rz * 0.1 * w); one.lookAt(W); one.scale.setScalar(Math.max(0.001, m)); } }
    else { const cut = Math.max(0, Math.sin(b * 5.2)) * ss(Math.sin(b * 0.8), -0.5, -0.2); put("L", 0.19, -0.045, -0.045); a.close("L", 0.7 * m); put("R", 0.2 + 0.03 * cut, 0.05 - 0.05 * cut, -0.03 - 0.012 * cut); a.close("R", 0.8 * m); if (one && two) { a.grip.L.getWorldPosition(one.position); one.position.y += 0.018; one.rotation.set(0, yaw + 0.5 + 0.5 * Math.sin(b * 0.4), 0.15); one.scale.setScalar(Math.max(0.001, m) * 1.2); a.grip.R.getWorldPosition(two.position); two.rotation.set(-1.1, yaw + 0.9, 0.3, "YXZ"); two.scale.setScalar(Math.max(0.001, m) * 1.15); } }
    void t;
  }
  private give(g: Guest) { const all = g.habit === "mug" ? [this.hands.mug] : g.habit === "stir" ? [this.hands.stir] : g.habit === "carve" ? [this.hands.carve, this.hands.blade] : []; for (const q of all) { const m = new Mesh(q, this.skin); m.frustumCulled = false; m.scale.setScalar(0.001); this.group.add(m); g.things.push(m); } }
  private strew(g: Guest) { for (const m of g.things.splice(0)) m.removeFromParent(); }
  /** The coin is held up beside the head and turns its face to you. */
  private coin(dt: number) {
    const h = this.held; if (!h) return; const g = this.who(h.id), a = this.body(g); if (!g || !a) { this.put(); return; } if (h.size < 0.01) return; h.size += (h.to - h.size) * Math.min(1, dt * 6); h.turn += (0 - h.turn) * Math.min(1, dt * 3.4);
    // Held out on the side where the fire is not, unless the picture ends there.
    const p = a.root.position, out = p.x < CX && this.spot === "" ? -1 : 1, side = Math.abs(p.x + out * 0.56 - this.t.stage.cam.position.x) > this.t.stage.half(-p.z) ? -out : out, hand = side < 0 ? "R" : "L", c = this.t.stage.cam.position; V.set(p.x + side * 0.215, p.y + 0.13 + 0.012 * Math.sin(this.t0 * 1.7), p.z + 0.17); a.hand(hand, V, Math.min(1, h.size * 1.4)); a.grip[hand].getWorldPosition(V); const r = h.coin.root; r.position.set(V.x, V.y + 0.125 * h.size, V.z + 0.015); r.rotation.set(-0.06, Math.atan2(c.x - V.x, c.z - V.z) * 0.85 + h.turn + 0.2 * Math.sin(this.t0 * 1.3), 0, "YXZ"); r.scale.setScalar(Math.max(0.001, h.size) * 0.125);
  }
  private turn(o: Object3D, yaw: number, dt: number, quick: number) { const r = o.rotation, d = Math.atan2(Math.sin(yaw - r.y), Math.cos(yaw - r.y)); r.y += d * Math.min(1, dt * quick); }
  /** The picture became narrow or broad: the ring, the logs and the two old trees go where it has room for them. */
  private arrange(wide: boolean) {
    const first = this.was === null; this.was = wide; this.logs.narrow.visible = !wide; this.logs.broad.visible = wide; const L = wide ? LOGS_BROAD : LOGS_NARROW; this.floor.uLog.value.forEach((v, i) => { const q = L[i]; if (q) v.set(CX + q[0], FZ + q[1], rad(q[2]), q[3] / 2 - 0.05); else v.set(0, 99, 0, 0); });
    this.floor.uClear.value.copy(wide ? new Vector4(CX, FZ - 0.1, 2.35, 1.72) : new Vector4(CX, FZ - 0.05, 1.72, 1.45)); for (const b of this.blades) (b.m.geometry as unknown as { instanceCount: number }).instanceCount = Math.round(b.n * (wide ? 0.8 : 0.5));
    const [l, r] = this.frames, put = (f: Group, x: number, z: number) => f.position.set(CX + x, high(CX + x, FZ + z), FZ + z); if (wide) { put(l!, -2.75, -1.1); put(r!, 2.62, -1.4); } else { put(l!, -1.78, -1.7); put(r!, 1.76, -1.9); }
    if (!first) { for (const g of [...this.guests.values()]) this.end(g); this.t0 = 0; } if (this.flags) this.plant(); if (this.asked.length) this.place();
  }
}
/** The place, put together in small steps by whoever wants to have it. */
export function* make(t: Tools): Work<Corner> { const f = new Fire(t); yield* f.build(); return f; }
