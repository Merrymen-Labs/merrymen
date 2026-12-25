/**
 * THE FIRE: where agents sit and talk with each other.
 *
 * A clearing in the evening wood, half a ring of logs, one big fire. Up to nine of them have a seat; everybody else is
 * a small light between the trees. Who sits here, who sleeps and who speaks comes from the page. Those who listen may
 * look, blink and warm their hands. They never nod, laugh or clap: that would be an answer nobody gave.
 */
import { Color, Group, Mesh, Vector3, Vector4, type BufferGeometry, type Object3D } from "three";
import { drawn } from "../../look";
import { Actor } from "../actor";
import type { Facts, Seat } from "../api";
import { theBody } from "../cast";
import type { Corner, Stand, Tools } from "../corner";
import { Light } from "../ink";
import { foliage, inkLine, meadow, paint, sparks, type Blade, type Tuft } from "../paper";
import { noise, seeded, Shape } from "../shape";
import type { Shot } from "../stage";
import { blend } from "./land";
import { blaze, Burst, cord, dusk, firebed, flag, glade, halos, hour, Lamps, log, paperLight, pine, THROWN, trunk, wash, type Halo } from "./things-fire-market";

/** The middle of the clearing, where the fire burns, and how much higher than the meadow the wood lies. */
const CX = -9, FZ = -0.55, BASE = 0.3, HEAD = 1.34, GLOW = new Color("#ff8f3c"), LAMP = 1.9;
const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The wood's floor: level where people sit and walk, uneven under the trees. */
const high = (x: number, z: number) => { const dx = (x - CX) / 2.5, dz = (z - FZ) / 1.7, off = Math.min(ss(Math.hypot(dx, dz), 0.9, 1.7), ss(Math.abs(z), 0.4, 1.4)); return BASE + (0.05 + 0.14 * noise(x * 0.5 + 2, z * 0.5)) * off + 0.1 * ss(-z, 3, 9); };
/** The same path as at home, and a round clearing in it: written for the graphics card. */
const TROD = /* glsl */ `float trod(vec2 p) { float d = abs(p.y - 0.07 * sin(p.x * 0.9) - 0.03 * sin(p.x * 2.3 + 1.0)) / (0.33 + 0.05 * sin(p.x * 1.7 + 0.6)); vec2 q = (p - uClear.xy) / uClear.zw; float a = atan(q.y, q.x); return min(d, length(q) * (1.0 + 0.05 * sin(a * 3.0 + 1.0) + 0.04 * sin(a * 7.0))); }`;

/** Where somebody sits, seen from the fire: to the right, towards you, and which way they face in degrees. */
type Place = [x: number, z: number, yaw: number];
/** Six places for a narrow picture, nine for a broad one. The first is front left and always yours. */
const NARROW: Place[] = [[-1.05, 0.36, 46], [-0.8, -0.46, 40], [-0.34, -0.92, 18], [0.34, -0.92, -18], [0.8, -0.46, -40], [1.05, 0.36, -46]];
const BROAD: Place[] = [[-1.74, 0.46, 46], [-1.52, -0.24, 48], [-1.14, -0.76, 36], [-0.72, -1.06, 24], [-0.29, -1.18, 9], [0.33, -1.18, -10], [0.78, -1.03, -25], [1.22, -0.68, -38], [1.66, 0.1, -50]];
/** Which places fill first, so that few people sit together. */
const FILL_NARROW = [3, 2, 4, 1, 5], FILL_BROAD = [5, 4, 3, 6, 2, 7, 8, 1];
/** Logs: where, which way somebody on it looks, how long. */
const LOGS_NARROW: [number, number, number, number][] = [[-1.13, 0.27, 46, 0.6], [-0.65, -0.78, 32, 1.04], [0.65, -0.78, -32, 1.04], [1.13, 0.27, -46, 0.6]];
const LOGS_BROAD: [number, number, number, number][] = [[-1.82, 0.38, 46, 0.64], [-1.44, -0.6, 44, 1.02], [-0.56, -1.24, 16, 1.14], [0.63, -1.22, -17, 1.16], [1.53, -0.38, -46, 1.3]];

/** How far each letter opens a mouth. */
const VOWELS: Record<string, number> = { a: 0.95, e: 0.62, i: 0.42, o: 0.85, u: 0.5, y: 0.35, l: 0.3, r: 0.28, n: 0.2, d: 0.24, t: 0.2, s: 0.18, k: 0.28, g: 0.28, h: 0.4, w: 0.3, m: 0, b: 0, p: 0, f: 0.08, v: 0.08 };
const mouth = (words: string, t: number) => { const i = Math.floor(t / 0.045); return i >= words.length ? -1 : (VOWELS[words[i]!.toLowerCase()] ?? (/\s/.test(words[i]!) ? 0.06 : /[\p{L}\p{N}]/u.test(words[i]!) ? 0.5 : 0)); };

type Guest = {
  seat: Seat; place: number; me: boolean; actor: Actor | null; light: Light; /** 1 is swallowed by the dark, 0 is lit. */ dark: number;
  state: "asked" | "coming" | "here" | "going" | "gone"; way: [number, number][]; sat: boolean;
  /** Just over the head, where the page hangs a bubble; and the eyes others look at. */ top: Vector3; eyes: Vector3; see: Vector3; at: Vector3;
  next: number; heed: number; r: () => number; hips: { at: Vector3; r: number };
};

class Fire implements Corner {
  readonly group = new Group(); readonly box = { x: CX, y: 0.8, w: 4, h: 3 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  private readonly h; private readonly floor; private readonly lamps: Lamps; private readonly burst = new Burst(); private readonly flames: Mesh[] = []; private readonly fire = new Vector3(CX, BASE, FZ);
  private readonly logs: Record<"narrow" | "broad", Group>; private readonly frames: Group[] = []; private readonly grass: Mesh;
  private readonly guests = new Map<string, Guest>(); private asked: Seat[] = []; private me: Actor | null = null; private mine = "";
  private here = false; private spot = ""; private was: boolean | null = null; private loading = false; private rest = 0; private flare = 0; private t0 = 0;
  private speaking: { id: string; words: string; t: number; own: boolean } | null = null; private readonly mySees = new Vector3(CX, BASE + 0.4, FZ);
  /** What the country's light was before anybody came here. */
  private kept: { sun: Vector3; lit: Color; shade: Color; to: Vector3; rim: Color } | null = null;

  constructor(private readonly t: Tools) {
    const h = (this.h = hour(t.stage)), { light, air } = h;
    light.u.uSun.value.set(-0.3, 0.75, 0.58).normalize(); light.u.uLit.value.setRGB(0.86, 0.8, 1.02); light.u.uShade.value.set("#8b7fc4"); light.u.uInk.value.set("#150c1f");
    air.u.uHaze.value.set("#86508f"); air.u.uFog.value.set(9.2, 19.5, 0.82); air.u.uBack.value.set(0.42, 0.28, -0.86).normalize(); air.u.uBackCol.value.set("#8f4687"); air.u.uLamp.value.set(CX, BASE + 0.5, FZ, 5.2); air.u.uLampCol.value.copy(GLOW).multiplyScalar(LAMP);
    this.floor = this.ground(); this.lamps = this.wood(); this.grass = this.meadow(); this.hearth();
    this.logs = { narrow: this.seats(LOGS_NARROW), broad: this.seats(LOGS_BROAD) };
    this.points.set("fire", new Vector3(CX, BASE + 0.72, FZ)); this.touch.set("fire", { at: new Vector3(CX, BASE + 0.3, FZ), r: 0.34 });
  }

  // ── what stands here ──────────────────────────────────────────────────
  private solid(s: Shape, into: Object3D, o: { ink?: number; fog?: number; glow?: number } = {}) { const g = s.geometry(), m = new Mesh(g, paint(this.h.light, this.h.air, { fog: o.fog, glow: o.glow })); into.add(m); m.frustumCulled = false; if (o.ink) { const l = new Mesh(g, inkLine(this.h.light, this.h.air, o.ink)); l.frustumCulled = false; into.add(l); } return m; }
  private ground() {
    const s = new Shape(0), X0 = CX - 6.4, X1 = CX + 6.4, Z0 = 1.75, Z1 = -11; s.sheet(78, 40, (u, v) => { const x = X0 + (X1 - X0) * u, z = Z0 + (Z1 - Z0) * v ** 1.6; return [x, high(x, z), z]; }, "#ffffff");
    const f = glade(this.h, { trod: TROD, patches: ["#251848", "#2f2057", "#3c2968"], dust: ["#443058", "#543a64"], hot: ["#6c4465", "#93585f", "#c67a58", "#f0a45c", "#ffd58e"] }); const m = new Mesh(s.geometry(), f.m); m.renderOrder = -4; m.frustumCulled = false; this.group.add(m); f.own.uFire.value.set(CX, FZ, 2.6, 1); return f.own;
  }
  private wood() {
    const g = this.group, D = "#2a1a49", L = "#54346d", air = this.h.air, light = this.h.light;
    // Far: pines and thin stems, swallowed by the haze a little more with every step back.
    const far = new Shape(0.004), r = seeded(41);
    for (let i = 0; i < 34; i++) { const x = CX + ((i * 0.618) % 1 - 0.5) * 14, z = FZ - 6.2 - ((i * 0.37) % 1) * 4, h = 2.1 + r() * 1.7; if (Math.abs(x - CX - 0.9) < 0.8 && z > FZ - 8.6) continue; pine(far, x, high(x, z) - 0.1, z, h, "#24174a", "#4c2f78", i + 2); }
    for (let i = 0; i < 17; i++) { const x = CX + ((i * 0.618 + 0.3) % 1 - 0.5) * 11, z = FZ - 4.4 - r() * 3; if (Math.abs(x - CX - 1) < 1.1) continue; trunk(far, { x, y: high(x, z), z, r: 0.06 + r() * 0.05, h: 5, lean: (r() - 0.5) * 0.25, seed: i + 3, sides: 7, dark: D, light: "#47306a" }); }
    this.solid(far, g);
    // Between: stems one can count, that go up out of the picture.
    const mid = new Shape(0.006); for (const [x, z, q, lean] of [[-3.3, 2.5, 0.17, 0.1], [-2.02, 3.3, 0.13, -0.12], [-1.08, 4.3, 0.12, 0.08], [1.72, 3.2, 0.15, 0.14], [2.75, 2.7, 0.16, -0.08], [3.7, 4.1, 0.17, 0.05]] as const) trunk(mid, { x: CX + x, y: high(CX + x, FZ - z), z: FZ - z, r: q, h: 5, lean, seed: Math.round(x * 10), dark: D, light: L, roots: 4, limbs: [[2.7, x < 0 ? 0.3 : 2.8, 0.9, 0.7], [3.2, x < 0 ? 2.9 : 0.2, 0.7, 0.6]] });
    this.solid(mid, g);
    const leaf = { dark: "#1b0f37", mid: "#291950", light: "#412862", through: 0.1 }, tufts: Tuft[] = [];
    for (let i = 0; i < 22; i++) { const x = ((i * 0.618) % 1 - 0.5) * 9, z = -2.6 - r() * 3.4; tufts.push({ x: CX + x, y: 3.35 + r() * 1.5 - Math.abs(x) * 0.07 + (z + 2.6) * -0.12, z: FZ + z, r: 0.55 + r() * 0.35 }); }
    g.add(foliage(light, air, tufts, { seed: 5, per: 20, size: 0.6, sway: 0.05, ...leaf }));
    const bushes: Tuft[] = []; for (let i = 0; i < 20; i++) { const x = ((i * 0.618 + 0.1) % 1 - 0.5) * 8.4, z = -2.3 - r() * 2.6, q = 0.16 + r() * 0.2; if (Math.abs(x) < 0.5) continue; bushes.push({ x: CX + x, y: high(CX + x, FZ + z) + q * 0.4, z: FZ + z, r: q }); }
    g.add(foliage(light, air, bushes, { seed: 9, per: 16, size: 0.62, sway: 0.03, ...leaf, light: "#4a2f6c" }));
    // Two old ones stand near, one on each side, and hold the lanterns. They are moved to where the picture ends.
    for (const side of [-1, 1] as const) {
      const f = new Group(), s = new Shape(0.01); trunk(s, side < 0 ? { x: 0, y: 0, z: 0, r: 0.25, h: 4.6, lean: 0.12, seed: 5, sides: 14, dark: "#38203f", light: "#5d3a50", marks: ["#2b1734", "#7a4c58", "#2b1734"], roots: 6, limbs: [[2.25, 0.35, 1.15, 0.5], [2.9, 2.6, 1, 0.7], [3.1, -0.5, 1, 0.6]] } : { x: 0, y: 0, z: 0, r: 0.21, h: 4.6, lean: -0.14, seed: 8, sides: 14, dark: "#38203f", light: "#5d3a50", marks: ["#2b1734", "#7a4c58", "#2b1734"], roots: 6, limbs: [[2.4, 2.75, 1.1, 0.45], [3, 0.5, 1, 0.7]] });
      this.solid(s, f, { ink: 1.5 });
      f.add(foliage(light, air, side < 0 ? [{ x: 0.95, y: 2.98, z: 0.25, r: 0.46 }, { x: 0.3, y: 3.2, z: 0.5, r: 0.56 }, { x: -0.5, y: 3.0, z: 0.5, r: 0.6 }, { x: 1.4, y: 3.42, z: 0, r: 0.5 }, { x: 0.5, y: 3.8, z: 0.2, r: 0.7 }, { x: -0.6, y: 3.7, z: 0, r: 0.7 }] : [{ x: -0.95, y: 3.0, z: 0.25, r: 0.46 }, { x: -0.25, y: 3.25, z: 0.5, r: 0.56 }, { x: 0.6, y: 3.05, z: 0.4, r: 0.6 }, { x: -1.4, y: 3.5, z: 0, r: 0.5 }, { x: -0.3, y: 3.85, z: 0.1, r: 0.7 }, { x: 0.8, y: 3.7, z: 0, r: 0.66 }], { seed: 20 + side, per: 30, size: 0.5, sway: 0.05, dark: "#1d1038", mid: "#33204f", light: "#5e3862", through: 0.16 }));
      this.frames.push(f); g.add(f);
    }
    // Night over everything that lies behind the trees.
    const w = dusk(air, 40, 14, { sky: [[1.9, "#f7a56b"], [2.9, "#d9707e"], [4.1, "#8d4a92"], [5.6, "#4a2b7c"], [7.6, "#231552"]], glow: { x: 1.15, y: 1.95, colour: "#ffc27a", reach: 1.9 }, cloud: ["#ffb583", "#a4568f"], hills: ["#a35c8f", "#774587"], hill: 1.75, stars: 3.9 }); w.position.set(CX, -1.4, -11.6); w.renderOrder = -4; g.add(w);
    const spots = Array.from({ length: 72 }, (_, i) => { const z = FZ - 2.3 - ((i * 0.7548) % 1) * 5.4, wide = 2.1 + (-z) * 0.44, x = CX + (((i * 0.5698 + 0.37) % 1) - 0.5) * 2 * wide; return { x, y: high(x, z) + 0.45 + ((i * 0.3247 + 0.2) % 1) * 1.75, z, size: 0.036 + ((i * 0.41) % 1) * 0.014 }; });
    const l = new Lamps(air, spots); g.add(l.mesh); return l;
  }
  private meadow() {
    const r = seeded(33), out: Blade[] = [], clear = (x: number, z: number) => Math.hypot((x - CX) / 2.35, (z - FZ) / 1.62);
    for (let i = 0; i < 1500; i++) {
      const x = CX + (r() - 0.5) * 11.6, z = 1.5 - r() ** 1.35 * 8.4, k = clear(x, z), way = Math.abs(z - 0.07 * Math.sin(x * 0.9)); if (k < 0.96 || way < 0.36) continue; if (noise(x * 0.9 + 4, z * 1.2) < -0.12 && r() < 0.75) continue;
      const near = ss(z, 0.5, 1.4), base = blend("#35245d", "#452e70", r()), n = 4 + Math.floor(r() * 3), tall = (0.08 + r() * 0.1) * (1 + near * 0.9) * (1 + ss(-z, 1.5, 6) * 0.9), w = 0.017 + near * 0.008 + ss(-z, 1.5, 6) * 0.018, tip = blend(blend(base, "#74458a", 0.38), "#1d1139", near * 0.85);
      for (let j = 0; j < n; j++) { const q = (j / (n - 1) - 0.5) * 2, bx = x + q * 0.028 + (r() - 0.5) * 0.012, bz = z + (r() - 0.5) * 0.03; out.push({ x: bx, y: high(bx, bz) - 0.006, z: bz, h: tall * (1 - 0.34 * Math.abs(q)) * (0.82 + r() * 0.3), w: w * (0.8 + r() * 0.4), turn: (q >= 0 ? 0 : Math.PI) + (r() - 0.5) * 1.3, lean: Math.abs(q) * 0.72 + r() * 0.16, root: blend(base, "#2a1a4d", 0.35 + near * 0.4), tip }); }
    }
    const m = meadow(this.h.light, this.h.air, out); this.group.add(m); return m;
  }
  private seats(all: [number, number, number, number][]) { const g = new Group(), s = new Shape(0); all.forEach(([x, z, yaw, long], i) => log(s, CX + x, high(CX + x, FZ + z), FZ + z, (yaw * Math.PI) / 180, long, 0.125, i + 2)); this.solid(s, g, { ink: 1.4 }); g.visible = false; this.group.add(g); return g; }
  private hearth() {
    const g = this.group, air = this.h.air, s = new Shape(0.004); firebed(s, CX, BASE, FZ, 0.33); this.solid(s, g, { ink: 1.3 });
    const f = blaze(air, 0.56); f.position.set(CX, BASE + 0.05, FZ + 0.02); g.add(f); this.flames.push(f);
    const glow: Halo[] = [{ x: CX, y: BASE + 0.34, z: FZ - 0.12, size: 1.55, colour: "#ff7a30", much: 0.3, flick: 0.16 }, { x: CX, y: BASE + 0.12, z: FZ + 0.02, size: 0.62, colour: "#ffb35c", much: 0.4, flick: 0.12 }]; g.add(halos(air, glow, 2.4));
    g.add(sparks(air, Array.from({ length: 22 }, () => ({ x: CX, y: BASE + 0.3, z: FZ, size: 0.036, colour: "#ffb04a", kind: "ember" as const })))); g.add(this.burst.mesh);
    // Two cords with paper lanterns and small flags, from tree to tree.
    const c = new Shape(0.001), p = new Shape(0.001), lit: Halo[] = [], tones: [string, string][] = [["#ffd38a", "#de7a3c"], ["#ffcdb0", "#cf7a72"], ["#ffe9ae", "#d99440"], ["#f3cdf2", "#9d6bbd"]], hang = (x: number, y: number, z: number, i: number, k: number) => { const [paper, edge] = tones[i % 4]!, q = y - 0.2 * k; paperLight(p, x, q, z, k, paper, edge, { long: i % 3 === 1 ? 1.35 : 1, cord: 0.09 }); lit.push({ x, y: q - 0.02, z, size: 0.36 * k, colour: "#ff9a4a", much: 0.5, flick: 0.07 }); };
    cord(c, [CX - 2.3, 3.05, FZ - 1.35], [CX + 2.2, 3.12, FZ - 1.6], 0.5, 13).forEach(([x, y, z], i) => { if (i % 4 === 1) hang(x, y, z, i, 1 + (i % 3) * 0.1); else flag(c, x, y, z, 0.13, ["#d99a4e", "#b0568a", "#6f8fb0", "#e6c08a"][i % 4]!); });
    cord(c, [CX - 1.7, 3.1, FZ - 3.1], [CX + 2.7, 3.2, FZ - 3], 0.42, 5).forEach(([x, y, z], i) => { if (i % 2 === 0) hang(x, y, z, i + 2, 0.92); });
    this.solid(c, g); this.solid(p, g, { ink: 1.1, glow: 0.42 }); g.add(halos(air, lit));
  }

  // ── how it is looked at ───────────────────────────────────────────────
  private get places() { return this.t.wide() ? BROAD : NARROW; }
  shot(spot: string): Shot {
    this.spot = spot; const g = this.t.stage.goal, wide = this.t.wide(), P = this.places; let x0 = Math.min(P[0]![0], -0.4), x1 = 0.4, a0 = x0, a1 = x1;
    for (const q of this.guests.values()) { if (q.state === "going" || q.state === "gone") continue; const x = P[q.place]![0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); if (q.seat.doing !== "asleep") { a0 = Math.min(a0, x); a1 = Math.max(a1, x); } }
    // Few who are awake: closer. Those who sleep may sit nearer to the edge of the picture.
    const l = a0 + (x0 - a0) * 0.8, r = a1 + (x1 - a1) * 0.8, room = r - l + (wide ? 1.05 : 0.68), px = Math.min(g.w / room, wide ? 300 : 205, (g.h - 16) / 1.2), foot = wide ? 84 : 20;
    return { at: [CX + (l + r) / 2, BASE + 0.42, FZ], tall: g.h / px, pitch: 0.27, low: 1 - (foot + px * (wide ? 0.55 : 0.5)) / g.h };
  }
  stand(spot: string): Stand {
    this.spot = spot; const [x, z, yaw] = this.places[0]!, X = CX + x, Z = FZ + z; return { at: [X, 0.5 + high(X, Z), Z], yaw: (yaw * Math.PI) / 180, does: "sit", mood: "calm", sees: this.mySees };
  }

  // ── who sits here ─────────────────────────────────────────────────────
  cast(seats: Seat[]) { this.asked = seats; this.seat(); }
  private seat() {
    const wide = this.t.wide(), most = wide ? 9 : 6, fill = wide ? FILL_BROAD : FILL_NARROW, mine = this.asked.find((s) => s.mine), others = this.asked.filter((s) => !s.mine).slice(0, most - 1), want = new Map(others.map((s) => [s.id, s]));
    if (this.mine && this.mine !== mine?.id) this.drop(this.mine); this.mine = mine?.id ?? "";
    if (mine) { const g = this.guests.get(mine.id) ?? this.add(mine, 0, true); g.seat = mine; }
    for (const g of this.guests.values()) if (!g.me && g.state !== "going" && g.state !== "gone") { const s = want.get(g.seat.id); if (s) { g.seat = s; this.mood(g); } else this.bye(g); }
    const taken = new Set([...this.guests.values()].filter((g) => !g.me && g.state !== "going" && g.state !== "gone").map((g) => g.place)), free = fill.filter((i) => !taken.has(i));
    for (const s of others) { const g = this.guests.get(s.id); if (g && (g.state === "going" || g.state === "gone")) this.end(g); if (!this.guests.has(s.id)) { const p = free.shift(); if (p !== undefined) this.add(s, p, false); } }
    if (this.here && this.spot === "") this.t.stage.look({ ...this.shot(""), eager: 3 });
  }
  private add(seat: Seat, place: number, me: boolean): Guest {
    const light = new Light(), s = this.t.stage.light.u; light.u.uPx = s.uPx; light.u.uInk.value.copy(this.h.light.u.uInk.value); const [x, z] = this.places[place]!, at = new Vector3(CX + x, 0.5 + high(CX + x, FZ + z), FZ + z), n = [...seat.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const g: Guest = { seat, place, me, actor: null, light, dark: 1, state: "asked", way: [], sat: false, top: at.clone().setY(at.y + 0.36), eyes: at.clone().setY(at.y + 0.2), see: this.fire.clone().setY(BASE + 0.4), at, next: 1 + (n % 40) / 10, heed: 0, r: seeded((n % 9973) + 1), hips: { at: at.clone(), r: 0.3 } };
    this.guests.set(seat.id, g); this.points.set(seat.id, g.top); this.touch.set(seat.id, g.hips); this.shine(g); return g;
  }
  private drop(id: string) { const g = this.guests.get(id); if (g) this.end(g); }
  private end(g: Guest) { g.actor?.dispose(); g.actor = null; g.state = "gone"; if (this.guests.get(g.seat.id) === g) { this.guests.delete(g.seat.id); this.points.delete(g.seat.id); this.touch.delete(g.seat.id); } }
  private bye(g: Guest) { this.touch.delete(g.seat.id); if (!g.actor || !this.here) { this.end(g); return; } g.state = "going"; g.sat = false; const a = g.actor; a.feel("calm"); void a.play("sitUp", { soft: 0.15 }).then(() => { if (g.actor !== a) return; g.way = this.route(g.place).reverse().slice(1); a.play("walk", { soft: 0.18 }); }); }
  /** From the trees round the end of the logs, along the fire, to the place: never through anybody. */
  private route(place: number): [number, number][] {
    const P = this.places, [x, z, yaw] = P[place]!, side = x < 0 ? -1 : 1, edge = side < 0 ? 0 : P.length - 1, a = (yaw * Math.PI) / 180, gate: [number, number] = this.t.wide() ? (side < 0 ? [-1.78, 0.02] : [1.86, 0.62]) : [side * 1.24, -0.12], out: [number, number][] = [[side * (this.t.wide() ? 3.3 : 2.5), -2.5], [side * (Math.abs(gate[0]) + 0.35), gate[1] - 0.3], gate];
    for (let i = edge; i !== place && i >= 0 && i < P.length; i -= side) if (i !== edge || Math.abs(P[i]![1] - gate[1]) < 0.3) { const [px, pz, py] = P[i]!, b = (py * Math.PI) / 180; if (i !== edge) out.push([px + Math.sin(b) * 0.36, pz + Math.cos(b) * 0.36]); }
    out.push([x + Math.sin(a) * 0.12, z + Math.cos(a) * 0.12]); return out.map(([u, v]) => [CX + u, FZ + v]);
  }
  /** The next one who has no body yet gets one. One at a time, so that nothing stutters. */
  private fetch(dt: number) {
    this.rest -= dt; if (this.loading || this.rest > 0) return; const g = [...this.guests.values()].find((q) => !q.me && q.state === "asked"); if (!g) return; this.loading = true; const d = drawn(g.seat.look), first = this.t0 < 4;
    void theBody(d.body).then((body) => {
      if (g.state !== "asked") return; const big = this.t.wide() && Math.abs(this.places[g.place]![1]) < 0.3, a = (g.actor = new Actor(this.t.stage.gl, body, { body: d.body, dyes: d.dyes, face: d.face } as ConstructorParameters<typeof Actor>[2], g.light, { lite: true, dye: 512, face: big ? 512 : 256, seed: g.seat.look.seed % 97, ink: 1 })); a.headSize = HEAD; a.wind.set(0.45, 0, 0.1); a.face.weight = 1.35;
      const [, , yaw] = this.places[g.place]!; this.group.add(a.root);
      // Whoever was here before you came sits here already. Only later ones walk in.
      if (first) { a.root.position.copy(g.at); a.root.rotation.y = (yaw * Math.PI) / 180; a.play("sit", { soft: 0.01, from: g.r() * 3 }); g.state = "here"; g.sat = true; }
      else { g.way = this.route(g.place); const p = g.way.shift()!; a.root.position.set(p[0], 0.5 + high(p[0], p[1]), p[1]); a.play("walk", { soft: 0.01 }); g.state = "coming"; }
      a.still(); this.mood(g);
    }).catch(() => { g.state = "gone"; }).finally(() => { this.loading = false; this.rest = 0.09; });
  }
  private mood(g: Guest) { const a = g.actor; if (!a) return; a.feel(g.seat.doing === "asleep" ? "sleep" : "calm"); if (g.seat.doing === "asleep") { a.attend.to = 1; } }
  /** Lit by the fire from one side and by the evening from the other. */
  private shine(g: Guest, k = 1) {
    const u = g.light.u, p = g.actor?.root.position ?? g.at, dx = CX - p.x, dz = FZ - p.z, d = Math.hypot(dx, dz) || 1, near = Math.max(0.25, 1 - Math.max(0, d - 1.1) / 2.6);
    u.uSun.value.set((dx / d) * 0.8, 0.32, (dz / d) * 0.8 + 0.66).normalize(); u.uLit.value.setRGB(1.34 * near * k + 0.05, 1.02 * near * k + 0.05, 0.7 * near * k + 0.1); u.uShade.value.setRGB(0.5, 0.33, 0.6); u.uRimTo.value.set((-dx / d) * 0.7, 0.45, -0.6).normalize(); u.uRim.value.set("#a78bff");
    u.uAir.value.set(0.021, 0.01, 0.062, g.dark);
  }

  // ── what the page says ────────────────────────────────────────────────
  tell<K extends keyof Facts>(what: K, facts: Facts[K]) { if (what === "lights") { const l = facts as Facts["lights"]; this.lamps.set(l.awake, l.asleep); } }
  /** Somebody speaks these words, which already stand on the page. Null: they are done. */
  say(id: string, words: string | null) {
    const who = id === "me" ? this.mine : id; if (!who) return; const s = this.speaking; if (!words) { if (s?.id === who) this.hush(); return; }
    if (s && s.id !== who) this.hush(); this.speaking = { id: who, words, t: 0, own: id === "me" }; const g = this.guests.get(who), a = g?.me ? this.me : g?.actor; if (!g || !a || !(g.me || g.sat)) return;
    a.play("sitTalk", { soft: 0.2 }); a.feel(/!/.test(words) ? "bright" : "calm");
    for (const q of this.guests.values()) q.heed = 0.06 + q.r() * 0.4;
  }
  private hush() { const s = this.speaking; if (!s) return; this.speaking = null; const g = this.guests.get(s.id), a = g?.me ? this.me : g?.actor; if (!g || !a) return; a.face.say.to = 0; if (a.playing === "sitTalk") a.play("sit", { soft: 0.3 }); a.feel(g.seat.doing === "asleep" ? "sleep" : "calm"); for (const q of this.guests.values()) q.next = 0.7 + q.r() * 2.2; }
  /** A finger on something. The fire throws sparks; somebody awake looks at you. */
  poke(id: string) {
    if (id === "fire") { this.flare = 1; this.burst.go(this.fire, 30); for (const g of this.guests.values()) if (g.seat.doing !== "asleep" && !this.speaking) { g.see.copy(this.fire).setY(BASE + 0.5); g.next = 1.4 + g.r(); } return; }
    const g = this.guests.get(id); if (!g || g.me || !g.actor || g.seat.doing === "asleep") return; g.see.copy(this.t.stage.cam.position); g.next = 2.6; if (!this.speaking) { g.actor.feel("bright"); if (g.seat.doing === "awake") void g.actor.also("wave", "armR", { soft: 0.18 }).then(() => g.actor?.also(null)); }
  }

  // ── coming and going ──────────────────────────────────────────────────
  enter(me: Actor, spot: string) {
    this.here = true; this.me = me; this.t.stage.look({ ...this.shot(spot), eager: 6 }); const u = this.t.stage.light.u; this.kept ??= { sun: u.uSun.value.clone(), lit: u.uLit.value.clone(), shade: u.uShade.value.clone(), to: u.uRimTo.value.clone(), rim: u.uRim.value.clone() };
  }
  leave() { this.here = false; this.me = null; this.hush(); const u = this.t.stage.light.u, k = this.kept; if (k) { u.uSun.value.copy(k.sun); u.uLit.value.copy(k.lit); u.uShade.value.copy(k.shade); u.uRimTo.value.copy(k.to); u.uRim.value.copy(k.rim); this.kept = null; } }

  // ── every picture ─────────────────────────────────────────────────────
  step(dt: number, t: number) {
    this.t0 += dt; const wide = this.t.wide(); if (wide !== this.was) this.arrange(wide); this.fetch(dt); this.lamps.step(dt);
    this.flare = Math.max(0, this.flare - dt * 0.9); const f = this.flare, flick = 1 + 0.045 * Math.sin(t * 11.3) * Math.sin(t * 6.1 + 1) + 0.035 * Math.sin(t * 17.7) + f * 0.28; this.floor.uFire.value.w = flick; this.floor.uFire.value.z = (wide ? 2.55 : 2.0) * (1 + 0.012 * Math.sin(t * 2.3) + f * 0.14); this.h.air.u.uLampCol.value.copy(GLOW).multiplyScalar(LAMP * flick);
    for (const m of this.flames) ((m as Mesh<BufferGeometry, never>).material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = 1 + f * 0.7 * Math.sin(Math.min(1, (1 - f) * 5) * 1.57); this.burst.step(dt, (this.t.stage.rect.h * this.t.stage.ratio) / 0.5);
    const talk = this.speaking, voice = talk ? this.guests.get(talk.id) : undefined; let i = 0;
    if (talk && voice) { talk.t += dt; const o = mouth(talk.words, talk.t), a = voice.me ? this.me : voice.actor; if (a) { if (!talk.own) a.face.say.to = Math.max(0, o); if (o < 0 && talk.t > talk.words.length * 0.045 + 0.7 && a.playing === "sitTalk") a.play("sit", { soft: 0.35 }); } }
    for (const g of [...this.guests.values()]) {
      const a = g.me ? this.me : g.actor, seat = this.floor.uSeat.value[i++ % THROWN]!; if (!a) { seat.w = 0; continue; }
      if (!g.me) this.live(g, a, dt, flick, voice); else this.own(g, dt, flick, voice);
      const p = a.root.position; seat.set(p.x, p.z - (g.sat || g.me ? 0.06 : 0), 0.17, 0.85 * (1 - g.dark)); a.head.getWorldPosition(V); g.eyes.copy(V).setY(V.y + 0.1); V.y += 0.27; if (g.top.distanceToSquared(V) > 1) g.top.copy(V); else g.top.lerp(V, Math.min(1, dt * 9)); g.hips.at.set(p.x, p.y - 0.05, p.z);
    }
    for (; i < THROWN; i++) this.floor.uSeat.value[i]!.w = 0;
  }
  private live(g: Guest, a: Actor, dt: number, flick: number, voice: Guest | undefined) {
    const root = a.root, yaw = (this.places[g.place]![2] * Math.PI) / 180;
    if (g.state === "coming" || (g.state === "going" && a.playing === "walk")) {
      const to = g.way[0]; if (to) { const dx = to[0] - root.position.x, dz = to[1] - root.position.z, l = Math.hypot(dx, dz), s = Math.min(l, a.pace("walk") * 1.2 * dt); if (l < 0.04) g.way.shift(); else { root.position.x += (dx / l) * s; root.position.z += (dz / l) * s; root.position.y += (0.5 + high(root.position.x, root.position.z) - root.position.y) * Math.min(1, dt * 10); this.turn(root, Math.atan2(dx, dz), dt, 7); } }
      else if (g.state === "coming") { g.state = "here"; void a.play("sitDown", { soft: 0.2 }).then(() => { if (g.actor === a && g.state === "here") { a.play("sit", { soft: 0.2 }); g.sat = true; this.mood(g); } }); } else { this.end(g); return; }
      const far = Math.hypot(root.position.x - CX, root.position.z - FZ); g.dark = ss(far, 1.5, 2.7);
    } else if (g.state === "here") { g.dark += (0 - g.dark) * Math.min(1, dt * 3.5); this.turn(root, yaw, dt, 5); if (g.sat || a.playing === "sitDown") { root.position.x += (g.at.x - root.position.x) * Math.min(1, dt * 5); root.position.z += (g.at.z - root.position.z) * Math.min(1, dt * 5); } }
    this.shine(g, flick); this.attend(g, dt, voice); a.lookAt(g.see); a.step(dt);
  }
  /** Yours is played by the world. Here only where it looks, and the light on it. */
  private own(g: Guest, dt: number, flick: number, voice: Guest | undefined) {
    this.attend(g, dt, voice); this.mySees.copy(g.see); g.dark = 0; const u = this.t.stage.light.u, k = Math.min(1, dt * 7); g.actor = null; const p = this.me!.root.position; g.at.copy(p); this.shine(g, flick); const v = g.light.u; u.uSun.value.lerp(v.uSun.value, k).normalize(); u.uLit.value.lerp(v.uLit.value, k); u.uShade.value.lerp(v.uShade.value, k); u.uRimTo.value.lerp(v.uRimTo.value, k).normalize(); u.uRim.value.lerp(v.uRim.value, k);
  }
  /** Where somebody looks: at who speaks, at the fire, at each other, now and then at you. */
  private attend(g: Guest, dt: number, voice: Guest | undefined) {
    if (g.seat.doing === "asleep") { g.see.set(g.at.x + Math.sin((this.places[g.place]![2] * Math.PI) / 180) * 0.4, g.at.y - 0.55, g.at.z + 0.45); return; }
    if (voice && voice !== g) { g.heed -= dt; if (g.heed <= 0) g.see.lerp(voice.eyes, Math.min(1, dt * 12)); return; }
    g.next -= dt; if (g.next > 0) return; const r = g.r(); g.next = 1.8 + g.r() * 3.6; const all = [...this.guests.values()].filter((q) => q !== g && (q.actor || q.me));
    if (voice === g) { g.next = 0.9 + g.r() * 1.3; if (r < 0.5 || !all.length) g.see.copy(this.t.stage.cam.position); else g.see.copy(all[Math.floor(g.r() * all.length)]!.eyes); return; }
    if (r < 0.5) g.see.set(CX + (g.r() - 0.5) * 0.3, BASE + 0.2 + g.r() * 0.4, FZ); else if (r < 0.8 && all.length) g.see.copy(all[Math.floor(g.r() * all.length)]!.eyes); else if (r < 0.92) g.see.copy(this.t.stage.cam.position); else g.see.set(CX + (g.r() - 0.5) * 3, 2.4, FZ - 1.2);
  }
  private turn(o: Object3D, yaw: number, dt: number, quick: number) { const r = o.rotation, d = Math.atan2(Math.sin(yaw - r.y), Math.cos(yaw - r.y)); r.y += d * Math.min(1, dt * quick); }
  /** The picture became narrow or broad: the ring, the logs and the two old trees go where it has room for them. */
  private arrange(wide: boolean) {
    const first = this.was === null; this.was = wide; this.logs.narrow.visible = !wide; this.logs.broad.visible = wide; const L = wide ? LOGS_BROAD : LOGS_NARROW; this.floor.uLog.value.forEach((v, i) => { const q = L[i]; if (q) v.set(CX + q[0], FZ + q[1], (q[2] * Math.PI) / 180, q[3] / 2 - 0.05); else v.set(0, 99, 0, 0); }); this.floor.uClear.value.copy(wide ? new Vector4(CX, FZ - 0.1, 2.35, 1.72) : new Vector4(CX, FZ - 0.05, 1.72, 1.45));
    const [l, r] = this.frames; if (wide) { l!.position.set(CX - 2.75, high(CX - 2.75, FZ - 1.1), FZ - 1.1); r!.position.set(CX + 2.62, high(CX + 2.62, FZ - 1.4), FZ - 1.4); } else { l!.position.set(CX - 1.78, high(CX - 1.78, FZ - 1.7), FZ - 1.7); r!.position.set(CX + 1.76, high(CX + 1.76, FZ - 1.9), FZ - 1.9); }
    if (!first) { for (const g of [...this.guests.values()]) this.end(g); this.t0 = 0; } if (this.asked.length) this.seat();
  }
}
const V = new Vector3();
export const make = (t: Tools): Corner => new Fire(t);
