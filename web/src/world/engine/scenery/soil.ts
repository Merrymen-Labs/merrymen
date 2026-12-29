/**
 * THE BURROW: under the grass, where the money is. The land is cut open like a cake, and behind the cut lies a room dug
 * out of the earth: beams, lanterns, old bones, a ladder up into the last light of the day, and in the middle his chest.
 *
 * What lies in the chest is only about right and never exact: the page prints the number. What nobody has read yet lies
 * under a cloth, and nothing here ever looks like a payment on its way.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, ShaderMaterial, Vector3, Vector4, type Object3D } from "three";
import type { Actor } from "../actor";
import type { Facts } from "../api";
import type { Work } from "../chores";
import { Coin } from "../coin";
import type { Corner, Stand, Tools } from "../corner";
import { ease, Film, type Script } from "../film";
import { Puffs } from "../fx";
import { flame, glow, sparks } from "../paper";
import { sack } from "../props";
import { noise, seeded, Shape } from "../shape";
import type { Shot } from "../stage";
import { clamp, smooth, Spring } from "../turn";
import { EDGE } from "./land";
import {
  barrel, basket, Bench, chip, CHEST, chestBody, chestCloth, chestLid, crate, drops, fossil, gilt, heap, IRON, ironLantern, jar, key, ladder, Lent, mixed, much, mushrooms, NICHE, niche, overChest, overJar, plain, pole, pouch, puddle, restingCloth, Rope, roundDoor, rug, smallDoor, soilPaint, stoneWall, sunbeam, Swing, travelBag, WOOD, type P3,
} from "./things-soil-tent";

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), TURN = Math.PI * 2;
/** The floor, and how high the middle of him is when he stands on it. */
const F = -6.85, Y = F + 0.5;
/** The walls are one bowl lying on its side: this wide to either hand, this high, this deep. `Land.earth()` cuts the same mouth. */
const WIDE = 3.3, MY = F + 0.72, UP = 1.18, BEND = 3, DEEP = -1.2, OUT = 1.55;
/** Where the shaft comes in from above: he falls through it. */
const HOLE = { x: 0.52, z: -0.12, r: 0.33 };
/** Over the roof from the front and down the back wall: `s` from 0 to 1 is the way something takes that grows there. */
const skin = (x: number, s: number, out: number): P3 => { if (s < 0.5) { const z = 1.2 - 2.0 * (s / 0.5); return [x, roofAt(x, z) - out, z]; } const y = roofAt(x, -0.8) - (roofAt(x, -0.8) - F - 0.16) * ((s - 0.5) / 0.5); return [x, y, wallAt(x, y) + out]; };
const wallAt = (x: number, y: number) => { const q = Math.min(1, (Math.abs(x / WIDE) ** BEND + Math.abs(((y - MY) * (y < MY ? 0.4 : 1)) / UP) ** BEND) ** (1 / BEND)); return DEEP + (OUT - DEEP) * q ** 5 + 0.06 * noise(x * 1.7, y * 1.7) + 0.022 * noise(x * 5, y * 5); };
/** The height of the roof over a place of the floor. */
const roofAt = (x: number, z: number) => { const q = clamp((z - DEEP) / (OUT - DEEP), 0.0001) ** 0.2, a = Math.abs(x / WIDE) ** BEND; return MY + UP * Math.max(0, q ** BEND - a) ** (1 / BEND); };

const SPOTS = ["", "in", "out", "sign", "wall", "belt", "keys", "hut"] as const;
type Spot = (typeof SPOTS)[number];
/** Where he stands, where the camera looks, how wide it must see, and where the shared lamp is. */
type Place = { at: P3; yaw: number; does: Stand["does"]; mood: Stand["mood"]; see: P3 | null; c: number; need: [number, number]; tall: [number, number]; turn?: number; up?: number; lamp: [number, number, number, number]; seat?: boolean };
const PLACES: Record<Spot, Place> = {
  "": { at: [0.5, Y, 0.06], yaw: -0.36, does: "sit", mood: "glad", see: null, c: 0.04, need: [2.26, 3.1], tall: [0.42, 0.38], lamp: [0.1, F + 0.9, 0.75, 1.25] },
  in: { at: [0.27, Y, 0.12], yaw: 0.6, does: "idle", mood: "wonder", see: [0.58, F + 2.2, 0], c: 0.22, need: [1.9, 2.6], tall: [0.5, 0.46], lamp: [0.5, F + 1.1, 0.7, 1.2] },
  out: { at: [0.42, Y, 0.08], yaw: 0.5, does: "crouch", mood: "calm", see: [0.95, F + 0.5, 0.5], c: 0.74, need: [2.0, 2.6], tall: [0.5, 0.46], lamp: [0.7, F + 0.95, 0.8, 1.3] },
  sign: { at: [0.36, Y, 0.3], yaw: 0.14, does: "lantern", mood: "calm", see: null, c: 0.12, need: [1.8, 2.6], tall: [0.54, 0.48], lamp: [0.2, F + 0.62, 0.62, 1.05] },
  wall: { at: [-1.36, Y, -0.19], yaw: 0.26, does: "lean", mood: "calm", see: null, c: -1.72, need: [1.85, 2.5], tall: [0.53, 0.48], lamp: [-1.55, F + 1.0, 0.5, 1.5] },
  belt: { at: [-1.3, Y, 0.4], yaw: 0.5, does: "idle", mood: "firm", see: null, c: -1.42, need: [1.6, 2.2], tall: [0.6, 0.54], lamp: [-1.15, F + 1.0, 0.7, 1.4] },
  keys: { at: [1.07, Y, -0.16], yaw: 0.92, does: "idle", mood: "wonder", see: [1.5, F + 0.96, -0.3], c: 1.24, need: [1.7, 2.4], tall: [0.56, 0.5], lamp: [1.2, F + 1.0, 0.6, 1.3] },
  hut: { at: [1.56, Y, 0.02], yaw: 0.86, does: "peer", mood: "wonder", see: [2.2, F + 0.46, -0.6], c: 1.92, need: [1.8, 2.5], tall: [0.53, 0.48], lamp: [1.62, F + 0.95, 0.55, 1.4] },
};
const CHEST_AT: P3 = [-0.32, F, -0.24], CHEST_YAW = 0.13, POUCH_AT: P3 = [-0.98, F + 0.3, 0.04], BAG_AT: P3 = [0.93, F, 0.3], CLOTH_AT: P3 = [1.4, F, -0.02], WALL = { x: -1.95, z: -0.46, yaw: 0.26 }, POST: P3 = [1.5, F, -0.42];
/** What a sum looks like: a rough measure by tens, so ten dollars are a handful and ten thousand fill it. */
const heapOf = (d: number) => (d <= 0 ? 0 : clamp(0.06 + Math.log10(1 + d) / 4.3));

/** What can arrive. */
type Sent = "usd" | "eth" | "coin";
/** A disc on its way, or where it belongs. */
type Piece = { id: string; coin: Coin; goes: boolean; from: Vector3; to: Vector3; turn: Vector3; t: number; hold: "" | "wait" | "hand"; leaving: boolean };

class Soil implements Corner {
  readonly group = new Group(); readonly box = { x: 0, y: -5.4, w: 4, h: 2.6 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  /** On a phone there is less of what is small and far. */
  private readonly lean: boolean;
  private readonly bench: Bench; private readonly lent: Lent; private readonly dust: Puffs;
  private spot: Spot = ""; private me: Actor | null = null; private here = false; private landed = false; private film: Film | null = null; private stood: Stand; private t = 0; private quietNow = 0;
  private chest: Facts["chest"] = { open: false, dollars: null, eth: null }; private bag: Facts["bag"] = null;
  /** The lamps the earth is lit by: two lanterns, the gold, the evening from above, the lantern by the small gate and the one by the round door. */
  private readonly lights = [["#ffbe78", -1.02, F + 1.0, -0.42, 1.55], ["#ffb670", 1.2, F + 0.98, -0.36, 1.55], ["#ffc46a", -0.3, F + 0.72, -0.2, 1.45], ["#ffb8a0", HOLE.x, F + 1.62, HOLE.z, 1.4], ["#ffb670", -2.5, F + 0.92, 0.02, 1.5], ["#ffb670", 2.66, F + 0.94, 0.12, 1.6]].map(([c, x, y, z, w]) => ({ at: new Vector4(x as number, y as number, z as number, w as number), colour: new Color(c as string), full: w as number }));
  private readonly brow = new Group(); private readonly browY = new Spring(1.5, 1.5, 4.5); private readonly brows: Mesh[] = [];
  private readonly lanterns: { g: Group; sw: Swing; light: Mesh; k: number; at: Vector3 }[] = [];
  private readonly lid = new Group(); private readonly lidK = new Spring(0, 0, 5.4, 0.5); private readonly hop = new Spring(0, 0, 15, 0.32); private readonly cover = new Group(); private readonly coverK = new Spring(1, 1, 7, 0.8); private readonly goldHeap = new Group(); private gold!: Mesh; private fan!: Mesh; private heapNow = -1; private readonly chestG = new Group();
  private readonly purse = new Group(); private readonly tied = new Group(); private readonly wideOpen = new Group(); private readonly dropsG = new Group(); private blue!: Mesh; private readonly purseK = new Spring(0, 0, 13, 0.4); private ethNow = -1;
  private readonly parts = new Map<Spot | "bag", Group>(); private readonly pieces: Piece[] = [];
  private readonly basketG = new Group(); private readonly basketS = new Swing(0.9, 1.3); private line!: Rope; private readonly plunge = new Spring(0, 0, 9, 0.28);
  /** How far the basket is still up in the shaft: it is let down when he comes to it, and pulled up when he goes. */
  private readonly drawn = new Spring(1, 1, 6.2, 0.62);
  private readonly held = new Group(); private readonly heldS = new Swing(0.26, 1.6); private heldLight!: Mesh; private heldFire!: Mesh;
  private readonly sackG = new Group(); private readonly smallSack = new Group(); private dropping = false;
  private readonly beltR = new Group(); private beltLine!: Rope; private readonly ring = V(); private readonly keyG = new Group(); private readonly keyS = new Swing(0.2, 1.2); private readonly nail = V(POST[0] - 0.01, F + 0.98, POST[2] + 0.085); private keyIn = false; private hutLight!: Mesh; private readonly hutK = new Spring(0, 0, 4);
  private beam!: Mesh; private pool!: Mesh; private motes!: Object3D; private readonly mole = new Group(); private readonly moleK = new Spring(0, 0, 9, 0.55); private moleIn = 5;

  constructor(private readonly tools: Tools) {
    const { stage } = tools, { light, air } = stage; this.lean = !tools.wide(); this.bench = new Bench(light, air, !tools.wide()); this.dust = new Puffs(air, 60); this.group.add(this.dust.mesh); this.stood = { at: PLACES[""].at, yaw: 0, does: "sit" };
    this.lent = new Lent(stage, ["lamp", "lampCol", "sun", "lit", "shade", "rimTo", "rim", "back", "backCol"], (c) => smooth(-1.3, -4, c.y)); const m = this.lent.mine;
    m.sun.set(-0.5, 0.52, 0.72).normalize(); m.lit.set("#ffffff").setRGB(1.1, 0.96, 0.82); m.shade.set("#8d6a9c"); m.rimTo.set(0.2, 0.72, -0.62).normalize(); m.rim.set("#ffb48c"); m.back.set(0.12, 0.86, -0.5).normalize(); m.backCol.set("#d8765c"); m.lampCol.set("#ffa84a"); m.lamp.set(-0.3, F + 0.72, 0.1, 1.5);
  }
  /** Everything that stands here, one small piece after the other. */
  *build(): Generator<void> {
    const { air } = this.tools.stage; yield* this.earth(); yield* this.frame(); yield* this.wood();
    this.beam = sunbeam(air, [HOLE.x + 0.02, F + 1.86, -0.2], [HOLE.x - 0.04, F, -0.16], 0.23, 0.44, "#ff9c74"); this.group.add(this.beam); this.pool = this.onFloor(0.46, 0.27, "#ff9a78"); this.pool.position.set(HOLE.x - 0.04, F + 0.016, 0.08);
    const r = seeded(12); this.motes = sparks(air, Array.from({ length: 30 }, (_, i) => ({ x: HOLE.x + (r() - 0.5) * (i < 20 ? 0.55 : 2.6), y: F + 0.2 + r() * 1.35, z: -0.3 + r() * 0.8, size: 0.011 + r() * 0.012, colour: i < 20 ? "#ffd9b8" : "#ffb27a", kind: "dust" as const }))); (this.motes as unknown as { material: ShaderMaterial }).material.uniforms.uMuch!.value = 0.7; this.group.add(this.motes); yield;
    [this.gold, this.fan] = this.treasure(); yield; this.blue = this.fees(); yield; this.line = new Rope(this.bench, "#efc48c", 0.0135, 16, 6); this.beltLine = new Rope(this.bench, "#e8b478", 0.0145, 20, 6); this.roped(); yield; this.packing(); yield; yield* this.walled(); this.doors(); yield; this.small(); yield;
    [this.heldLight, this.heldFire] = this.lampInHand();
    for (const [id, at, r] of [["chest", V(CHEST_AT[0], F + 0.42, 0), 0.42], ["eth", V(POUCH_AT[0], F + 0.42, 0.04), 0.17], ["hut", V(2.18, F + 0.46, -0.5), 0.42], ["wall", V(WALL.x, F + 0.6, -0.4), 0.55], ["keys", this.keyG, 0.16], ["basket", this.basketG, 0.22], ["bag", V(BAG_AT[0], F + 0.22, BAG_AT[2]), 0.28], ["stays", V(CLOTH_AT[0], F + 0.05, CLOTH_AT[2]), 0.26], ["belt", V(-1.24, F + 0.52, 0.2), 0.2], ["lamp", this.held, 0.16]] as const) { this.points.set(id, at); this.touch.set(id, { at, r }); }
    for (const o of [this.dust.mesh, this.motes, this.line.mesh, this.line.line, this.beltLine.mesh, this.beltLine.line]) o.frustumCulled = false;
  }

  // ── the room ──────────────────────────────────────────────────────────
  private *earth(): Generator<void> {
    const { light, air } = this.tools.stage, N = this.lean ? 54 : 66, M = this.lean ? 14 : 18, pos: number[] = [], ix: number[] = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const q = (j / M) ** 0.72, a = (i / N) * TURN, c = Math.cos(a), s = Math.sin(a), e = 2 / BEND, x = Math.sign(c) * Math.abs(c) ** e * WIDE * q, y = MY + Math.sign(s) * Math.abs(s) ** e * UP * q * (1 + 0.03 * noise(x * 2.4, q * 6)); pos.push(x, y, wallAt(x, MY + (y - MY) * 0.999)); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals(); this.group.add(new Mesh(g, soilPaint(light, air, this.lights, { floor: F, hole: HOLE }))); yield;
    const f = this.bench.shape(0); f.sheet(34, 13, (u, v) => { const x = -3.7 + 7.4 * u, z = 1.72 - 3.0 * v; return [x, F - 0.012 + 0.014 * noise(x * 2.2, z * 2.6) * smooth(0.95, 1.4, Math.hypot(x - 0.02, (z - 0.34) / 0.82)) + 0.12 * smooth(-0.98, -1.28, z), z]; }, "#ffffff"); this.group.add(new Mesh(f.geometry(), soilPaint(light, air, this.lights, { tones: ["#4a2c46", "#61394c", "#7a4a54"], floor: F, mid: 1.06 }))); yield;
    // The shaft: a chimney of earth with the last light of the day on its walls. It begins in the roof itself.
    const up = this.bench.shape(0), rim = (a: number, k: number): P3 => { const q = HOLE.r * k * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7)), x = HOLE.x + Math.cos(a) * q, z = HOLE.z + Math.sin(a) * q; return [x, roofAt(x, z), z]; };
    up.sheet(36, 9, (u, v) => { const p = rim(u * TURN, 1.08 - v * 0.08); return [p[0], p[1] - 0.03 + v * 0.62, p[2]]; }, (p) => { const h = p.y - roofAt(p.x, p.z); return h < 0.03 ? "#d9765a" : h < 0.1 ? "#ff9d72" : h < 0.19 ? "#ffc08c" : h < 0.32 ? "#ffdba6" : "#fff0c8"; }); this.bench.put(up, this.group, { ink: 0, own: plain(air) }); yield;
    const s = this.bench.shape(0.004), r = seeded(21); s.rope(Array.from({ length: 25 }, (_, i) => { const p = rim((i / 24) * TURN, 1.12); return [p[0], p[1] - 0.012, p[2]] as P3; }), (t) => 0.034 + 0.012 * Math.sin(t * 44), (p) => (Math.hypot(p.x - HOLE.x, p.z - HOLE.z) < HOLE.r * 1.1 ? "#e58a66" : noise(p.x * 14, p.z * 14) > 0 ? "#7c4648" : "#653a44"), 6, 36);
    for (let i = 0; i < 15; i++) { const p = rim(r() * TURN, 1.13 + r() * 0.12); s.down(p[0], p[1] - 0.012, p[2], r() * 3, r() * 3, 0, 1, 0.75, 0.9).ball(0.022 + r() ** 2 * 0.04, ["#8d6f8f", "#7c4648", "#70587a"][i % 3]!, 6, 4).up(); }
    yield;
    // Roots come over the roof from the front and run down the back wall, thinner and thinner.
    const root = (x0: number, x1: number, s1: number, w: number, seed: number) => { const n = 9, pts: P3[] = []; for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t + 0.1 * noise(t * 4 + seed, seed); pts.push(skin(x, 0.06 + (s1 - 0.06) * t, w * 0.45)); } s.rope(pts, (t) => w * (1 - t * 0.86), (p) => (Math.sin(p.y * 38 + p.x * 22 + p.z * 30) > 0.45 ? "#8a5552" : "#6d4149"), 5, 17); };
    root(-1.15, -0.62, 0.84, 0.055, 3); root(-0.95, -1.28, 0.72, 0.034, 8); yield; root(1.3, 1.44, 0.7, 0.05, 12); root(2.5, 2.36, 0.8, 0.05, 6); yield; root(-2.3, -2.5, 0.72, 0.05, 9); yield; this.bench.put(s, this.group, { ink: 1.1, fog: 0 }); yield;
    const h = this.bench.shape(0, 0.05); for (let i = 0; i < 16; i++) { const x = -2.1 + r() * 4.4, z = -0.5 + r() * 1.2; if (Math.hypot(x - HOLE.x, z - HOLE.z) < 0.5) continue; const y = roofAt(x, z) + 0.02, l = 0.1 + r() ** 2 * 0.24, d = (r() - 0.5) * 0.12; h.add(this.hanging(x, y, z, l, d), "#7a4a4e", { sway: (p) => (y - p.y) * 0.32 }); } for (let i = 0; i < 9; i++) { const p = rim(i * 0.7 + r() * 0.4, 1.06), l = 0.09 + r() * 0.13; h.add(this.hanging(p[0], p[1] + 0.02, p[2], l, (r() - 0.5) * 0.1), "#5a3440", { sway: (q) => Math.max(0, p[1] - q.y) * 0.4 }); } yield; this.bench.put(h, this.group, { ink: 0, fog: 0 }); yield;
    // Old things: a snail of stone, ribs, a small skull; and pebbles in little families, as they were washed in.
    const o = this.bench.shape(0.002), old = (kind: 0 | 1 | 2, x: number, y: number, turn: number, k: number) => { o.down(x, F + y, wallAt(x, F + y) + 0.012, -0.05, 0, turn); fossil(o, kind, k); o.up(); }; old(0, -0.5, 1.19, 0.3, 0.62); old(1, 1.98, 1.24, 0.1, 0.95); old(2, 1.22, 0.36, -0.22, 0.86); old(0, -2.42, 1.36, 2, 0.8); yield;
    const tones = ["#7d6a98", "#8d7aa6", "#6d5b88", "#9a7a92", "#77648c"]; for (const [cx, cy, n] of [[-0.55, 0.62, 4], [0.72, 1.12, 5], [1.36, 0.78, 4], [-2.45, 0.95, 5], [2.72, 0.4, 4], [0.62, 0.3, 3], [-1.62, 1.42, 4], [1.98, 1.42, 4]] as const) for (let i = 0; i < (this.lean ? 2 : n); i++) { const x = cx + (r() - 0.5) * 0.42, y = F + cy + (r() - 0.5) * 0.24; o.down(x, y, wallAt(x, y), 0, 0, r() * 3, 1, 0.74, 0.42).ball((i ? 0.018 : 0.05) + r() ** 2 * 0.032, tones[i % 5]!, i ? 5 : 8, i ? 4 : 5).up(); }
    yield;
    for (let i = 0; i < (this.lean ? 10 : 20); i++) { const x = -2.3 + r() * 4.9, z = -0.66 - r() * 0.3; o.down(x, F + 0.03, z, r(), r() * 3, 0, 1.2, 0.62, 1).ball(0.018 + r() ** 2 * 0.045, tones[i % 5]!, 6, 4).up(); }
    for (const [x, z, n, c] of [[-0.9, 0.82, 4, "#ff8f7b"], [1.06, 0.88, 3, "#ffa24d"], [2.5, 0.1, 5, "#ff8f7b"], [-2.2, 0.55, 4, "#ffa24d"]] as const) { o.down(x, F, z, 0, x, 0, 1.25); mushrooms(o, n, Math.round(x * 10) + 24, c); o.up(); } yield; this.bench.put(o, this.group, { ink: 1.1, fog: 0, shadow: true }); yield;
    const m = this.bench.shape(0.001); for (const [x, z, n] of [[1.64, -0.86, 3], [-0.74, -0.88, 3], [2.86, -0.5, 4]] as const) { m.down(x, F + 0.05, z, 0, x, 0, 1.1); mushrooms(m, n, Math.round(x * 7) + 40, "", true); m.up(); } this.bench.put(m, this.group, { ink: 0, glow: 0.4, fog: 0 }); yield;
  }
  private hanging(x: number, y: number, z: number, l: number, d: number) { const t = this.bench.shape(0); t.rope([[x, y, z], [x + d * 0.3, y - l * 0.4, z], [x + d, y - l, z + 0.01]], (k) => 0.0085 * (1 - k * 0.8), "#fff", 4, 4); return t.geometry(); }
  /** Light lying on the floor, in two steps, as a brush would lay it. */
  private onFloor(w: number, d: number, colour: string) {
    const N = 40, pos = [0, 0, 0], ix: number[] = []; for (let i = 0; i < N; i++) { const a = (i / N) * TURN, k = 1 + 0.05 * Math.sin(a * 5) + 0.03 * Math.sin(a * 11); pos.push(Math.cos(a) * w * k, 0, Math.sin(a) * d * k); ix.push(0, i + 1, ((i + 1) % N) + 1); } const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix);
    const m = new Mesh(g, new ShaderMaterial({ uniforms: { uCol: { value: new Color(colour) }, uMuch: { value: 0.5 }, uR: { value: new Vector3(w, d, 1) } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: `varying vec2 vP; uniform vec3 uR; void main(){ vP = position.xz / uR.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `uniform vec3 uCol; uniform float uMuch; varying vec2 vP; void main(){ float r = length(vP); float a = 0.45 * smoothstep(1.0, 0.94, r) + 0.35 * smoothstep(0.76, 0.70, r) + 0.2 * smoothstep(0.7, 0.0, r); gl_FragColor = vec4(uCol * a * uMuch, 0.0); }` }));
    m.renderOrder = 1; this.group.add(m); return m;
  }
  /**
   * The torn earth between us and the room, cut from paper: four sheets behind each other, each with its own ragged edge,
   * the last one lit from inside. It hangs so low that the page has its calm dark place for the number.
   */
  private *frame(): Generator<void> {
    const W = 3.2, base = (x: number) => -0.34 * Math.min(2.4, Math.abs(x / 0.95) ** 2.1) + 0.05 * noise(x * 1.7, 2), s = this.bench.shape(0), r = seeded(33);
    const sheets = [{ z: 0, up: 0, lip: "#b06a4e", a: "#6e3f44", b: "#45273a" }, { z: 0.045, up: 0.085, lip: "#6d4249", a: "#4e2d40", b: "#331d34" }, { z: 0.09, up: 0.2, lip: "#4c2f45", a: "#38203a", b: "#281731" }, { z: 0.135, up: 0.37, lip: "#38223c", a: "#2a1831", b: "#23132b" }];
    for (const [i, q] of sheets.entries()) {
      const edge = (x: number) => base(x) * (1 + i * 0.05) + q.up * (1 + 0.35 * noise(x * 1.3, i * 9 + 1)) + 0.034 * noise(x * 6.5, i * 5 + 3) + 0.016 * noise(x * 17, i * 3), lip = (x: number) => 0.012 + 0.012 * Math.max(0, noise(x * 8, i + 11));
      s.sheet(66, 1, (u, v) => { const x = (u - 0.5) * 2 * W; return [x, edge(x) + v * lip(x), q.z]; }, q.lip); s.sheet(66, 3, (u, v) => { const x = (u - 0.5) * 2 * W, k = [0, 0.1, 0.34, 2.8 - i * 0.2][Math.round(v * 3)]!; return [x, edge(x) + lip(x) + k, q.z - 0.0005]; }, (p) => { const k = p.y - edge(p.x) - lip(p.x); return mixed(q.a, q.b, smooth(0.05, 0.3, k)); }); yield;
      const at = edge; for (let k = 0; k < [15, 11, 9, 16][i]!; k++) { const x = (r() - 0.5) * 4.2, far = i === 3 ? 0.08 + r() * 1.1 : 0.03 + r() * 0.07; if (i === 3 && Math.abs(x) < 0.5 && far > 0.3) continue; const c = mixed(q.a, "#9a86b4", 0.16 + r() * 0.16), R = 0.014 + r() ** 2 * (i === 3 ? 0.06 : 0.036); chip(s, x, at(x) + far, q.z + 0.002, R, c, r() * 6); }
      yield;
      for (let k = 0; k < 9; k++) { const x = (r() - 0.5) * 3.4, y = at(x) + 0.03, l = (0.05 + r() ** 2 * 0.2) * (0.55 + Math.min(1, Math.abs(x) * 0.7)), d = (r() - 0.5) * 0.09; s.add(this.hanging(x, y, q.z + 0.004, l, d), i ? q.a : "#8a5048", { rough: 0, sway: (p) => Math.max(0, y - p.y) * 1.4 }); }
      yield;
    }
    // Two older layers in the dark, hardly to be seen: enough that the place for the number is earth and not a hole.
    for (const [y0, k] of [[0.72, 0.05], [1.16, 0.035]] as const) s.sheet(60, 1, (u, v) => { const x = (u - 0.5) * 2 * W; return [x, y0 + 0.09 * noise(x * 0.9, y0 * 7) + 0.02 * noise(x * 5, y0) + v * k * (1 + 0.8 * noise(x * 2.2, y0 * 3)), 0.137]; }, "#2c1a34");
    yield; this.brows.push(this.bench.put(s, this.brow, { ink: 0, own: plain(this.tools.stage.air) })); this.brow.position.z = EDGE + 0.1; this.group.add(this.brow); yield;
  }
  /** Beams that hold the roof, the ladder, what he sits on, the carpet, the small place in the wall, and the two lanterns. */
  private *wood(): Generator<void> {
    const w = this.bench.shape(0.004), { air } = this.tools.stage, post = (x: number, z: number, h: number, lean: number) => { w.down(x, F, z, 0, 0, lean); pole(w, 0.066, 0.056, h, WOOD.mid); w.up(); w.down(x, F, z).pot([[0.125, 0], [0.13, 0.05], [0.105, 0.085], [0, 0.085]], (p) => (p.y > 0.08 ? "#a693b0" : "#7e6b92"), 7).up(); };
    post(-1.12, -0.62, 1.42, 0.02); post(POST[0], POST[2], 1.42, -0.02); w.down(-1.4, F + 1.355, -0.61, 0, -0.05, -Math.PI / 2 + 0.012); pole(w, 0.062, 0.068, 3.2, WOOD.warm, 9); w.up(); for (const [x, z, k] of [[-1.402, -0.61, 1], [1.8, -0.45, -1]] as const) w.down(x, F + 1.357, z, 0, 0, (k * Math.PI) / 2).stick(0.052, 0.052, 0.004, WOOD.end, 12).up(); for (const [x, z, q] of [[-1.12, -0.6, 1], [1.5, -0.46, -1]] as const) { w.down(x + 0.03 * q, F + 0.98, z, 0, 0, -0.82 * q); pole(w, 0.034, 0.03, 0.52, WOOD.mid, 7); w.up(); }
    for (const [x, z] of [[-1.145, -0.62], [1.525, -0.42]] as const) w.rope(Array.from({ length: 29 }, (_, i) => { const a = i * 0.9; return [x + Math.cos(a) * 0.066, F + 1.19 + i * 0.0036, z + Math.sin(a) * 0.066] as P3; }), 0.0108, "#d9b184", 4, 44);
    yield;
    // Two rafters come towards us over the beam and give the room its depth.
    for (const [x, q] of [[-1.3, -0.1], [1.62, 0.12]] as const) w.rope([[x, F + 1.45, -0.95], [x + q * 0.4, F + 1.52, -0.2], [x + q, roofAt(x + q, 1.1) - 0.05, 1.15]], 0.052, (p) => (Math.sin(p.z * 9 + p.x * 40) > 0.6 ? WOOD.dark : WOOD.mid), 7, 10);
    yield;
    w.down(0.04, F, -0.86, 0.27, 0.05, -0.2); ladder(w, 2.05, 0.3); w.up(); const seat = this.behind(PLACES[""], -0.05, -0.17); w.down(seat[0], F, seat[2], 0, PLACES[""].yaw, 0); crate(w, 0.35, 0.262, 0.29); w.up(); w.down(POUCH_AT[0], F, POUCH_AT[2]); barrel(w, 0.148, 0.3); w.up(); yield;
    const nx = 1.0, ny = F + 0.74, nz = wallAt(nx, ny + 0.1) + 0.02, lit = this.bench.shape(0); w.down(nx, ny, nz); lit.down(nx, ny, nz); niche(w, lit); w.up(); lit.up(); yield; this.bench.put(w, this.group, { ink: 1.2, fog: 0, shadow: true }); yield; this.bench.put(lit, this.group, { ink: 0, own: plain(air) }); yield;
    const fire = flame(air, 0.06); fire.position.set(nx + NICHE.flame[0], ny + NICHE.flame[1] - 0.022, nz + NICHE.flame[2] + 0.004); this.group.add(fire); const l = glow(air, "#ff9d4a", 0.36, { flicker: 0.12 }); l.position.set(nx, ny + 0.16, nz + 0.1); much(l, 0.3); this.group.add(l);
    const c = this.bench.shape(0); c.down(0.02, F + 0.008, 0.34, 0, 0.3, 0, 1, 1, 0.82); rug(c, 0.86); c.up(); yield; this.bench.put(c, this.group, { ink: 0, fog: 0, shadow: true }); yield;
    for (const [x, z, a, b] of [[CHEST_AT[0], CHEST_AT[2] + 0.02, 1.25, 0.85], [seat[0], seat[2], 0.56, 0.46], [POUCH_AT[0], POUCH_AT[2], 0.46, 0.4]] as const) { const p = puddle("#7a5a78", a, b); p.position.set(x, F + 0.02, z); this.group.add(p); }
    for (const [x, z, k] of [[-1.02, -0.5, 1.05], [1.24, -0.44, 0.95]] as const) { yield; const g = new Group(), s = this.bench.shape(0.002), p = this.bench.shape(0.001); g.position.set(x, F + 1.32, z); s.rope([[0, 0.03, 0], [0.003, -0.06, 0], [0, -0.13, 0]], 0.0075, "#d9b184", 5, 5); s.down(0, -0.36 * k, 0); p.down(0, -0.36 * k, 0); ironLantern(s, null, k); this.panes(p, k); s.up(); p.up(); this.bench.put(s, g, { ink: 1.2, fog: 0 }); this.bench.put(p, g, { ink: 0, own: plain(air) }); const light = glow(air, "#ff8a36", 0.66, { flicker: 0.06, hard: 1.8 }); light.position.set(0, -0.36 * k, 0.05); g.add(light); this.group.add(g); this.lanterns.push({ g, sw: new Swing(0.5, 0.9), light, k: x, at: V(x, F + 1, z) }); }
  }
  /** Behind the bars: orange glass, and the flame as a lighter heart in it. */
  private panes(p: Shape, k: number) { p.down(0, 0, 0, 0, 0, 0, k).pot([[0.045, -0.076], [0.05, 0], [0.045, 0.068]], "#ff9433", 8).up(); for (let i = 0; i < 4; i++) p.down(0, -0.018 * k, 0, 0, i * 1.5708, 0, k).down(0, 0, 0.0505).plate((o) => { o.moveTo(0, -0.034); o.quadraticCurveTo(0.028, -0.02, 0.004, 0.058); o.quadraticCurveTo(-0.028, -0.012, 0, -0.034); }, 0.001, "#ffd98a", 0, 7).up().up(); }
  /** A place behind him, in his own measure. */
  private behind(p: Place, x: number, z: number): P3 { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.at[0] + x * c + z * s, F, p.at[2] - x * s + z * c]; }

  // ── the chest ─────────────────────────────────────────────────────────
  private treasure(): [Mesh, Mesh] {
    const g = this.chestG, { air } = this.tools.stage; g.position.set(...CHEST_AT); g.rotation.y = CHEST_YAW; this.group.add(g); const s = this.bench.shape(0.003); chestBody(s); this.bench.put(s, g, { ink: 1.35, fog: 0, shadow: true }); const c = this.bench.shape(0); chestCloth(c); this.bench.put(c, g, { ink: 0, fog: 0 });
    const l = this.bench.shape(0.002), k = this.bench.shape(0); chestLid(l, k); this.lid.position.set(0, CHEST.h + 0.012, -CHEST.d / 2); this.bench.put(l, this.lid, { ink: 1.35, fog: 0 }); this.bench.put(k, this.lid, { ink: 0, fog: 0 }); g.add(this.lid, this.goldHeap); const o = this.bench.shape(0.001); overChest(o); this.bench.put(o, this.cover, { ink: 1.25, fog: 0, shadow: true }); g.add(this.cover);
    const gold = glow(air, "#ffb02e", 0.72, { flicker: 0.04, hard: 1.6 }); gold.position.set(0, CHEST.h + 0.17, 0.12); g.add(gold); const fan = sunbeam(air, [0, CHEST.h + 0.02, -0.02], [0.02, CHEST.h + 0.98, -0.08], 0.4, 0.62, "#ffa62b"); g.add(fan); return [gold, fan];
  }
  private pile() {
    const d = this.chest.dollars, k = d === null ? 0 : Math.round(heapOf(d) * 14) / 14, on = d !== null && d > 0 ? Math.max(k, 1 / 14) : 0; if (on === this.heapNow) return; this.heapNow = on;
    for (const m of [...this.goldHeap.children] as Mesh[]) { m.removeFromParent(); (m.material as ShaderMaterial).dispose(); m.geometry.dispose(); } if (on > 0) { const s = this.bench.shape(0.0008); heap(s, on, 3, this.lean ? 10 : 13); this.bench.put(s, this.goldHeap, { ink: 1, own: gilt(this.tools.stage.light, this.tools.stage.air) }); }
  }
  private fees(): Mesh {
    const g = this.purse; g.position.set(...POUCH_AT); g.scale.setScalar(1.06); this.group.add(g); const a = this.bench.shape(0.001), b = this.bench.shape(0.001); overJar(a); jar(b); this.bench.put(a, this.tied, { ink: 1.2, fog: 0 }); this.bench.put(b, this.wideOpen, { ink: 0, own: plain(this.tools.stage.air) }); g.add(this.tied, this.wideOpen, this.dropsG);
    const l = glow(this.tools.stage.air, "#5fb4ff", 0.27, { flicker: 0.05, hard: 1.8 }); l.position.set(0, 0.13, 0.13); g.add(l); return l;
  }
  private filled() {
    const e = this.chest.eth, k = e === null ? -1 : e <= 0 ? 0 : Math.max(0.12, Math.round(clamp(0.25 + Math.log10(e * 1000 + 0.2) / 4) * 6) / 6); if (k === this.ethNow) return; const first = this.ethNow === -1 && !this.here; this.ethNow = k; if (!first) this.purseK.v += 5;
    for (const m of [...this.dropsG.children] as Mesh[]) { m.removeFromParent(); (m.material as ShaderMaterial).dispose(); m.geometry.dispose(); } if (k > 0) { const s = this.bench.shape(0.0005); drops(s, k); this.bench.put(s, this.dropsG, { ink: 0.9, own: plain(this.tools.stage.air) }); } this.tied.visible = k < 0; this.wideOpen.visible = k >= 0; much(this.blue, k > 0 ? 0.2 + 0.24 * k : 0);
  }

  // ── what stands at the other places ───────────────────────────────────
  private part(id: Spot | "bag") { let g = this.parts.get(id); if (!g) { g = new Group(); this.group.add(g); this.parts.set(id, g); } return g; }
  /** A basket on a rope that comes down the shaft, and the sacks that fall past it. */
  private roped() {
    const g = this.part("in"), s = this.bench.shape(0.002); s.down(0, -0.44, 0); basket(s, 0.12, 0.165, 0.19, { handle: false }); s.up(); for (const [x, z] of [[-1, 0.4], [1, 0.4], [0, -1]] as const) s.rope([[0, 0, 0], [x * 0.085, -0.12, z * 0.085], [x * 0.155, -0.27, z * 0.155]], 0.0068, "#d9b184", 5, 8); s.down(0, 0.0, 0).ball(0.02, "#d9b184", 8, 6).up(); this.bench.put(s, this.basketG, { ink: 1.2, fog: 0 }); this.basketG.position.set(0.6, F + 0.84, 0.03); g.add(this.basketG, this.line.mesh, this.line.line);
    const a = this.bench.shape(0.002); sack(a); this.bench.put(a, this.sackG, { ink: 1.35, fog: 0 }); this.sackG.scale.setScalar(0.84); const b = this.bench.shape(0.001); pouch(b); this.bench.put(b, this.smallSack, { ink: 1.25, fog: 0 }); this.smallSack.scale.setScalar(1.35); this.sackG.visible = this.smallSack.visible = false; this.group.add(this.sackG, this.smallSack);
  }
  private packing() {
    const g = this.part("bag"), s = this.bench.shape(0.002); s.down(BAG_AT[0], F, BAG_AT[2], 0, -0.16, 0); travelBag(s); s.up(); s.down(CLOTH_AT[0], F, CLOTH_AT[2], 0, -0.2, 0); restingCloth(s); s.up(); this.bench.put(s, g, { ink: 1.25, fog: 0, shadow: true });
    for (const [x, z, a, b] of [[BAG_AT[0], BAG_AT[2], 0.8, 0.45], [CLOTH_AT[0], CLOTH_AT[2], 0.7, 0.42]] as const) { const p = puddle("#7a5a78", a, b); p.position.set(x, F + 0.02, z); g.add(p); }
  }
  /** The wall is the account's own limit; the cord round his waist is what our software counts. */
  private *walled(): Generator<void> {
    const s = this.bench.shape(0.004), door = { x: -0.44, w: 0.44, h: 0.64 }; s.down(WALL.x, F, WALL.z, 0, WALL.yaw, 0); yield* stoneWall(s, 2.0, 1.14, { door, deep: 0.26, seed: 14 }); yield; s.down(door.x - door.w / 2, 0, 0.04); smallDoor(s, door.w, door.h - 0.01, "#a5654a", "#ff9a3c"); s.up(); const ring = 0.24; s.down(ring, 0.6, 0.165); s.rope(Array.from({ length: 13 }, (_, i) => [Math.cos(i * 0.5236) * 0.055, Math.sin(i * 0.5236) * 0.055 - 0.05, 0.012] as P3), 0.0115, IRON.light, 6, 26); s.box(0.07, 0.07, 0.02, IRON.mid).up(); s.up(); yield; this.bench.put(s, this.group, { ink: 1.2, fog: 0, shadow: true });
    const c = Math.cos(WALL.yaw), q = Math.sin(WALL.yaw), at = (x: number, z: number) => [WALL.x + x * c + z * q, WALL.z - x * q + z * c] as const, [rx, rz] = at(ring, 0.19); this.ring.set(rx, F + 0.5, rz); const [lx, lz] = at(door.x, 0.16), l = glow(this.tools.stage.air, "#ff9a45", 0.3, { flicker: 0.06 }); l.position.set(lx, F + 0.4, lz); much(l, 0.34); this.group.add(l);
    yield;
    // An iron arm over the door carries a small lantern: whoever may pass is seen.
    const a = this.bench.shape(0.002), p = this.bench.shape(0.001), [ax, az] = at(door.x - 0.4, 0.24), y = F + 0.86; a.rope([[ax - 0.02, y + 0.12, az - 0.16], [ax, y + 0.27, az - 0.1], [ax, y + 0.27, az], [ax, y + 0.17, az]], 0.0115, IRON.dark, 6, 12); a.down(ax, y, az); p.down(ax, y, az); ironLantern(a, null, 0.95); this.panes(p, 0.95); a.up(); p.up(); this.bench.put(a, this.group, { ink: 1.15, fog: 0 }); this.bench.put(p, this.group, { ink: 0, own: plain(this.tools.stage.air) }); const al = glow(this.tools.stage.air, "#ff8a36", 0.6, { flicker: 0.06, hard: 1.8 }); al.position.set(ax, y, az + 0.05); much(al, 0.45); this.group.add(al);
    yield;
    // His cord: twice round the waist, a big knot, two ends.
    const g = this.part("belt"), b = this.bench.shape(0.001), tw = (p2: Vector3) => (Math.sin(Math.atan2(p2.z, p2.x) * 30 + p2.y * 200) > 0 ? "#e0a764" : "#b87840"); for (const [y0, k] of [[0.012, 1], [-0.022, 1.02]] as const) b.rope(Array.from({ length: 21 }, (_, i) => { const a2 = (i / 20) * TURN; return [Math.cos(a2) * 0.15 * k, y0 - Math.sin(a2) * 0.022, Math.sin(a2) * 0.122 * k] as P3; }), 0.0165, tw, 7, 44); b.down(0.06, -0.028, 0.12).ball(0.034, "#e0a764", 9, 7).up(); for (const [x, l2] of [[0.045, 0.15], [0.085, 0.11]] as const) { b.rope([[0.06, -0.03, 0.135], [x, -0.03 - l2 * 0.5, 0.16], [x + 0.005, -0.03 - l2, 0.15]], (t) => 0.0125 - t * 0.003, "#d99a58", 6, 8); b.down(x + 0.005, -0.045 - l2, 0.15).stick(0.017, 0.011, 0.03, "#b87840", 7).up(); } this.bench.put(b, this.beltR, { ink: 1.2, fog: 0 }); g.add(this.beltR, this.beltLine.mesh, this.beltLine.line);
  }
  /** The iron key on its nail, and the round door to what else he looks after. */
  private doors() {
    const { air } = this.tools.stage, n = this.bench.shape(0.002); n.down(POST[0], F + 1.0, POST[2] + 0.06).box(0.15, 0.24, 0.028, WOOD.light).up(); n.down(this.nail.x, this.nail.y + 0.02, this.nail.z - 0.035, 1.25, 0, 0).stick(0.0085, 0.0085, 0.075, IRON.light, 6).up(); this.bench.put(n, this.group, { ink: 1.2, fog: 0, shadow: true }); const q = this.bench.shape(0.002), dx = 2.2, dz = wallAt(dx, F + 0.42) + 0.2; q.down(dx, F - 0.01, dz, -0.02, -0.3, 0); roundDoor(q, 0.42); q.up();
    const k = this.bench.shape(0.001); key(k, 1.12, IRON.light, 0); this.bench.put(k, this.keyG, { ink: 1.25, fog: 0 }); this.group.add(this.keyG); this.keyG.position.copy(this.nail);
    const p = this.bench.shape(0.001), lx = 2.7, ly = F + 0.88, lz = 0.02; q.rope([[lx + 0.12, ly + 0.2, lz - 0.14], [lx + 0.04, ly + 0.28, lz - 0.05], [lx, ly + 0.26, lz], [lx, ly + 0.16, lz]], 0.0115, IRON.dark, 6, 12); q.down(lx, ly, lz); p.down(lx, ly, lz); ironLantern(q, null, 0.95); this.panes(p, 0.95); q.up(); p.up(); this.bench.put(q, this.group, { ink: 1.2, fog: 0, shadow: true }); this.bench.put(p, this.group, { ink: 0, own: plain(air) }); const al = glow(air, "#ff8a36", 0.55, { flicker: 0.06, hard: 1.8 }); al.position.set(lx, ly, lz + 0.06); much(al, 0.4); this.group.add(al);
    const l = (this.hutLight = glow(air, "#ff9d45", 0.4, { flicker: 0.05, hard: 1.7 })); l.position.set(dx - 0.02, F + 0.43, dz + 0.12); this.group.add(l);
  }
  private lampInHand(): [Mesh, Mesh] {
    const { air } = this.tools.stage, k = 1.3, s = this.bench.shape(0.001), p = this.bench.shape(0.001); s.down(0, -0.18 * k, 0); p.down(0, -0.18 * k, 0); ironLantern(s, null, k); this.panes(p, k); s.up(); p.up(); this.bench.put(s, this.held, { ink: 1.3, fog: 0 }); this.bench.put(p, this.held, { ink: 0, own: plain(air) }); this.held.visible = false; this.group.add(this.held); const a = glow(air, "#ff9a3c", 0.62, { flicker: 0.05, hard: 1.7 }), b = glow(air, "#ffdf9a", 0.13, { flicker: 0.08, hard: 3.5 }); for (const m of [a, b]) { m.position.set(0, -0.19 * k, 0.09); this.held.add(m); } return [a, b];
  }
  /** A mole lives here. It looks out now and then, and is gone when somebody comes near. */
  private small() {
    const x = 0.93, y = F + 0.2, z = wallAt(x, y), s = this.bench.shape(0.002); s.down(0, 0, 0, 0, 0, 0, 1, 1.12, 0.9).ball(0.075, "#5a4a78", 14, 11).up(); s.down(0, 0.014, 0.062, 0.2, 0, 0, 1, 0.8, 1.35).ball(0.036, "#e8a9a0", 10, 8).up(); s.down(0, 0.022, 0.108).ball(0.0135, "#d4607a", 7, 6).up(); for (const q of [-1, 1]) { s.down(q * 0.033, 0.045, 0.057).ball(0.0072, "#1d1330", 6, 5).up(); s.down(q * 0.066, -0.05, 0.045, 0.4, 0, q * 0.4, 1, 0.55, 1.1).ball(0.028, "#e8a9a0", 8, 6).up(); s.rope([[q * 0.02, 0.012, 0.09], [q * 0.06, 0.022, 0.095]], 0.0018, "#f6e3cf", 4, 3); } this.bench.put(s, this.mole, { ink: 1.1, fog: 0 });
    const h = this.bench.shape(0.002); h.down(x, y - 0.02, z + 0.018, 0, 0, 0, 1, 0.9, 0.25).ball(0.105, "#2a1424", 14, 10).up(); h.rope(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TURN; return [x + Math.cos(a) * 0.108, y - 0.02 + Math.sin(a) * 0.098, z + 0.03] as P3; }), (t) => 0.018 + 0.005 * Math.sin(t * 30), "#8a5044", 6, 30); this.bench.put(h, this.group, { ink: 0, fog: 0 }); this.mole.position.set(x, y - 0.03, z - 0.1); this.group.add(this.mole); this.touch.set("mole", { at: V(x, y, z), r: 0.12 });
  }

  // ── the bag he packs ──────────────────────────────────────────────────
  private slot(goes: boolean, i: number, n: number): [Vector3, Vector3] {
    if (goes) { const k = n > 1 ? i / (n - 1) - 0.5 : 0, w = Math.min(0.4, 0.15 * (n - 1)), back = i % 2, c = Math.cos(-0.16), s = Math.sin(-0.16), x = k * w, z = 0.03 - back * 0.055; return [V(BAG_AT[0] + x * c + z * s, F + 0.3 + 0.012 * Math.sin(i * 5) + back * 0.05, BAG_AT[2] - x * s + z * c), V(-0.16 + back * 0.05, -0.16, -k * 0.5)]; }
    const row = Math.min(n, 4), k = i % 4, line = Math.floor(i / 4), x = (k - (row - 1) / 2) * Math.min(0.115, 0.36 / Math.max(1, row)), z = 0.045 - line * 0.05, c = Math.cos(-0.2), s = Math.sin(-0.2); return [V(CLOTH_AT[0] + x * c + z * s, F + 0.29 + line * 0.02, CLOTH_AT[2] - x * s + z * c), V(-0.42, -0.2 + 0.1 * Math.sin(i * 3), 0.12 * Math.sin(i * 7))];
  }
  /** Where a disc comes from: the open chest. */
  private readonly source = V();
  private sort(now: boolean) {
    const { light, air } = this.tools.stage, b = this.bag, want = b ? [...b.goes.map((c, i) => ({ c, goes: true, i, n: b.goes.length })), ...b.stays.map((c, i) => ({ c, goes: false, i, n: b.stays.length }))] : []; this.chestG.updateWorldMatrix(true, false); const chest = this.chestG.localToWorld(this.source.set(0.3, 0.56, 0.12));
    for (const p of this.pieces) if (!want.some((w) => w.c.id === p.id) && !p.leaving) { p.leaving = true; p.from = p.coin.root.position.clone(); p.to = chest.clone(); p.t = now ? 1 : 0; p.hold = ""; }
    for (const w of want) {
      const [to, turn] = this.slot(w.goes, w.i, w.n), old = this.pieces.find((p) => p.id === w.c.id && !p.leaving); if (old) { if (old.to.distanceTo(to) > 1e-3 || old.goes !== w.goes) { const by = !now && w.goes && !old.goes; old.from = old.coin.root.position.clone(); old.to = to; old.turn = turn; old.goes = w.goes; old.t = now ? 1 : 0; old.hold = by ? "wait" : ""; } continue; }
      const coin = new Coin(light, air, { tag: w.c.tag, seed: w.c.seed, kind: /^USD/i.test(w.c.tag) ? "usd" : "coin" }, 0.09, 128, 1.3); this.part("bag").add(coin.root); coin.root.position.copy(w.goes ? chest : to); this.pieces.push({ id: w.c.id, coin, goes: w.goes, from: chest.clone(), to, turn, t: now || !w.goes ? 1 : 0, hold: !now && w.goes ? "wait" : "", leaving: false });
    }
  }
  private readonly touchAt = V();
  private carry(dt: number) {
    for (const p of [...this.pieces]) {
      const r = p.coin.root; if (p.hold === "wait") { r.visible = !p.goes || p.from.distanceTo(this.source) > 0.05; if (r.visible) r.position.copy(p.from); continue; } r.visible = true; if (p.hold === "hand") continue;
      const was = p.t; p.t = Math.min(1, p.t + dt / 0.46); const k = p.t, e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; r.position.lerpVectors(p.from, p.to, e); r.position.y += 0.2 * 4 * k * (1 - k) * Math.min(1, p.from.distanceTo(p.to) * 2); const spin = (1 - ease.out(k)) * TURN * Math.min(1, p.from.distanceTo(p.to) * 3); r.rotation.set(p.turn.x, p.turn.y + spin, p.turn.z);
      if (was < 1 && k >= 1) { if (p.leaving) { p.coin.dispose(); this.pieces.splice(this.pieces.indexOf(p), 1); continue; } this.dust.puff(this.touchAt.copy(p.to), { n: 4, out: 0.07, up: 0.02, size: 0.026, secs: 0.4, colours: ["#ffd9a0", "#e8b27c"] }); }
    }
  }
  // ── what the world asks ───────────────────────────────────────────────
  private of(spot: string): Spot { return (SPOTS as readonly string[]).includes(spot) ? (spot as Spot) : ""; }
  shot(spot: string): Shot {
    const p = PLACES[this.of(spot)], g = this.tools.stage.goal, wide = this.tools.wide();
    // A phone on its side is as wide as a wall and lower than any window: the floor lies at the foot of the picture there, or one looks under it.
    // The first still picture of the front is this many of him wide and always covers the window. With him any smaller here, the page would zoom out when the living one takes its place; but never so large that he or the lid reaches up to the lantern.
    const room = wide && g.h > 420, i = room ? 1 : 0, least = this.of(spot) === "" && wide === room ? Math.min(g.w / (room ? 3.38 : 3.24), g.h * (room ? 0.5 : 0.56)) : 0, unit = Math.max(Math.min(g.h * p.tall[i]!, g.w / p.need[i]!), least), foot = room ? 74 : 18, tall = g.h / unit, pitch = wide ? 0.09 : 0.085, low = (g.h - foot - unit * (0.5 + (p.up ?? 0))) / g.h, yaw = p.turn ?? 0;
    // Where the torn edge must hang so that it ends at a given line of the page.
    const line = this.of(spot) === "" ? (wide ? 30 : Math.min(204, g.h * 0.5)) : wide ? 6 : 4, d = tall / 0.49866, cy = Y + Math.sin(pitch) * d, cz = Math.cos(pitch) * d, q = ((low * g.h - line) * tall) / (g.h * d), fy = -Math.sin(pitch), fz = -Math.cos(pitch), ry = fy + q * Math.cos(pitch), rz = fz - q * Math.sin(pitch), far = (EDGE + 0.12 - cz) / rz; this.browY.to = cy + far * ry; this.brow.position.x = p.c; if (this.tools.calm()) this.browY.jump();
    return { at: [p.c, Y, 0], tall, yaw, pitch, low, eager: 4.6 };
  }
  stand(spot: string): Stand { const p = PLACES[this.of(spot)]; this.stood = { at: p.at, yaw: p.yaw, does: p.does, mood: p.mood, sees: p.see ? V(...p.see) : null }; return this.stood; }
  enter(me: Actor, spot: string) { this.quiet(); this.me = me; this.spot = this.of(spot); this.here = false; this.landed = false; if (this.spot === "out" && !this.tools.calm()) for (const p of this.pieces) if (p.goes && !p.leaving) { p.hold = "wait"; p.from = this.source.clone(); p.t = 0; } if (this.tools.calm()) { this.lidK.jump(this.opens() ? 1 : 0); this.sort(true); } }
  leave(me: Actor) { this.quiet(); if (this.me === me) this.me = null; this.here = false; this.landed = false; this.spot = ""; }
  private quiet() {
    this.film?.end(); this.film = null; const me = this.me; if (me) { me.hand("L", null); me.hand("R", null); me.close("L", 0); me.close("R", 0); void me.also(null); me.speed(1); } this.held.visible = false; this.heldS.loose(); this.sackG.visible = this.smallSack.visible = false; this.dropping = false; this.keyIn = false; this.keyS.loose(); this.quietNow = 0;
  }
  private run(s: Script) { this.film?.end(); this.film = new Film(s, 3600); }
  tell<K extends keyof Facts>(what: K, facts: Facts[K]) {
    if (what === "chest") { this.chest = facts as Facts["chest"]; } else if (what === "bag") { this.bag = facts as Facts["bag"]; this.unsorted = true; }
  }
  /** A page may empty the bag and fill it again in one go: only what it says last before the next picture counts, or he would pack everything anew. */
  private unsorted = false;
  private opens() { return this.chest.open && this.chest.dollars !== null; }
  /** Something heavy came down: everything that hangs or lies loose feels it. */
  private thud(at: Vector3, much = 1) {
    this.dust.puff(at, { n: 14, out: 0.42 * much, up: 0.05, size: 0.1 * much, secs: 0.8, flat: true, colours: ["#e8b9a0", "#c98f88", "#a8707e"] }); for (const l of this.lanterns) l.sw.push(l.k > 0 ? 1.7 * much : -1.5 * much, 0.6 * much); this.basketS.push(1.6 * much); this.hop.v += 1.35 * much; this.purseK.v += 2.4 * much; const r = seeded(Math.round(this.t * 10)); for (let i = 0; i < 3; i++) { const x = -0.9 + r() * 2, z = -0.2 + r() * 0.5; this.dust.puff(this.touchAt.set(x, roofAt(x, z) - 0.05, z), { n: 3, out: 0.05, up: 0, size: 0.03, secs: 0.9, rise: -0.7, colours: ["#8a5048", "#a8644a"] }); }
  }

  /**
   * What was sent has arrived: a sack falls down the shaft beside him; he carries it to the chest. Dollars unless it is
   * said otherwise. Asked for while he is still on his way, it falls as soon as he stands there.
   */
  drop(kind: Sent = "usd") {
    if (this.spot === "sign" || this.dropping) return; if (this.tools.calm()) { this.hop.v += 0.8; return; }
    this.owed = { kind, at: this.t }; if (this.me && this.here) this.fall(this.me, kind);
  }
  private owed: { kind: Sent; at: number } | null = null;
  private fall(me: Actor, kind: Sent) {
    const self = this, thing = kind === "eth" ? this.smallSack : this.sackG, rest = V(0.6, F, 0.3), high = kind === "eth" ? 0.12 : 0.2;
    if (this.spot !== "in") { this.run(this.straight(me, kind, thing)); return; }
    this.run((function* (): Script {
      self.dropping = true; yield 0.01; const film = self.film!; film.later(() => { self.dropping = false; thing.visible = false; me.hand("L", null); me.hand("R", null); }); me.hand("L", null, 0); const eye = (self.stood.sees = V(0.56, F + 2.1, 0.1)); me.feel("wonder"); yield 0.35;
      thing.visible = true; thing.scale.setScalar(kind === "eth" ? 1.35 : 0.84); film.tween(0.42, (k) => { thing.position.set(rest.x, rest.y + 2.3 * (1 - k * k), rest.z - 0.2 * (1 - k)); thing.rotation.set(0.5 * (1 - k), 0.4, 0.9 * (1 - k)); eye.copy(thing.position); }, ease.line); yield 0.42;
      self.owed = null; self.thud(rest, kind === "eth" ? 0.6 : 1.15); self.tools.stage.shake(kind === "eth" ? 0.25 : 0.55); film.tween(0.5, (k) => { const q = 1 - k, b = kind === "eth" ? 1.35 : 0.84; thing.scale.set(b * (1 + 0.22 * q * Math.cos(k * 14)), b * (1 - 0.3 * q * Math.cos(k * 14)), b * (1 + 0.22 * q * Math.cos(k * 14))); }, ease.line); me.feel("shock"); void me.play("startle", { soft: 0.05, speed: 1.15 }); yield 0.62;
      me.feel("star"); eye.copy(rest); void me.play("pickup", { soft: 0.16, speed: 1.35 }); const l = V(), r = V(), hold = () => { me.grip.L.getWorldPosition(l); me.grip.R.getWorldPosition(r); l.add(r).multiplyScalar(0.5); }; yield 0.72; let grab = 0; const from = V(); hold(); from.copy(thing.position); film.tween(0.2, (k) => { grab = k; }, ease.out); let on = true; self.carried = () => { if (!on) return; hold(); thing.position.lerpVectors(from, l.setY(l.y - high), grab); thing.rotation.set(0, me.root.rotation.y * 0.6, 0); }; film.later(() => { on = false; self.carried = null; }); yield 0.62;
      me.play("carry", { soft: 0.2 }); me.feel("bright"); const jar = kind === "eth" && self.tools.wide(), to = jar ? V(POUCH_AT[0], F + 0.44, POUCH_AT[2]) : self.chestG.localToWorld(V(0.02, 0.56, 0.05)); eye.copy(to); self.stood.yaw = -0.95; yield 0.55;
      void me.play("putback", { soft: 0.1, speed: 1.4, from: 0.25 }); yield 0.14; on = false; const a = thing.position.clone(), b0 = thing.scale.x, up = V(); film.tween(0.36, (k) => { up.lerpVectors(a, to, k); up.y += 0.3 * 4 * k * (1 - k); thing.position.copy(up); thing.rotation.z = -k * 1.4; thing.scale.setScalar(b0 * (1 - 0.35 * k)); }, ease.line); yield 0.36; thing.visible = false;
      if (kind === "eth") { self.purseK.v += 9; if (!jar) self.hop.v += 1.4; self.dust.puff(to, { n: 8, out: 0.13, up: 0.08, size: 0.035, secs: 0.6, colours: ["#bfe6ff", "#7fc4ff"] }); } else { self.hop.v += 1.9; self.flare = 1; self.dust.puff(to, { n: 9, out: 0.2, up: 0.1, size: 0.05, secs: 0.6, colours: ["#ffe1a0", "#ffc24a", "#e8b27c"] }); } for (const q of self.lanterns) q.sw.push(1.2); me.feel("laugh"); void me.play("proud", { soft: 0.2 }); yield 1.5; self.stood.sees = null; self.stood.yaw = 0.1; me.feel("glad"); void me.play("thumb", { soft: 0.2 }); yield 1.2; me.play("idle", { soft: 0.3 }); yield 0.8; self.stood.yaw = PLACES.in.yaw; self.stood.sees = V(...PLACES.in.see!); self.here = false;
    })());
  }
  /** He is busy elsewhere in the room: what was sent goes into the chest by itself, and he only looks up. */
  private *straight(me: Actor, kind: Sent, thing: Group): Script {
    this.dropping = true; yield 0.01; const film = this.film!, k0 = kind === "eth" ? 1.2 : 0.74, jar = kind === "eth" && this.tools.wide(), to = jar ? V(POUCH_AT[0], F + 0.44, POUCH_AT[2]) : this.chestG.localToWorld(V(0.02, 0.56, 0.05)); film.later(() => { this.dropping = false; thing.visible = false; this.here = false; });
    const eye = (this.stood.sees = V(to.x, F + 2, to.z)); me.feel("wonder"); yield 0.3; thing.visible = true; thing.scale.setScalar(k0); film.tween(0.44, (k) => { thing.position.set(to.x, to.y + 2.1 * (1 - k * k), to.z); thing.rotation.set(0.4 * (1 - k), 0.4, 0.7 * (1 - k)); eye.copy(thing.position); }, ease.line); yield 0.44;
    this.owed = null; this.thud(this.a.copy(to), kind === "eth" ? 0.4 : 0.7); this.tools.stage.shake(kind === "eth" ? 0.12 : 0.3); if (kind === "eth") this.purseK.v += 9; this.hop.v += 1.4; this.flare = 1; film.tween(0.2, (k) => { thing.scale.setScalar(k0 * (1 - 0.9 * k)); thing.position.y = to.y - 0.1 * k; }, ease.in); me.feel("star"); yield 0.2; thing.visible = false; yield 0.9; me.feel("laugh"); yield 1.2; this.stood.sees = null; me.feel("glad"); if (me.playing !== this.stood.does) void me.play(this.stood.does, { soft: 0.3 }); yield 1;
  }
  private carried: (() => void) | null = null; private flare = 0; private onRope = false;
  /** A finger is on something: it answers. `drop:usd`, `drop:eth` and `drop:coin` let a sack fall, see `drop`. */
  poke(id: string) { if (id.startsWith("drop:")) this.drop(id.slice(5) as Sent); else if (id === "chest") { this.hop.v += 1.1; this.flare = Math.max(this.flare, 0.5); } else if (id === "eth") this.purseK.v += 5; else if (id === "basket") this.basketS.push(3, 1); else if (id === "keys") this.keyS.push(5); else if (id === "mole") { this.moleK.to = 0; this.moleIn = 8; } else for (const l of this.lanterns) l.sw.push(2.4); }

  /** What he does when he has come to a place. */
  private *acts(me: Actor): Script {
    // The first breath: only after it does `this.film` know the film that is running.
    yield 0.01; const self = this, st = this.stood, film = () => self.film!;
    if (this.spot === "") { while (true) { yield 3.4; st.sees = this.chestG.localToWorld(V(0.12, 0.5, 0.1)); me.feel(this.opens() && (this.chest.dollars ?? 0) > 0 ? "glad" : "think"); yield 2.6; st.sees = null; me.feel("glad"); yield 4.2; st.sees = V(HOLE.x, F + 2, 0); me.feel("wonder"); yield 1.8; st.sees = null; me.feel("calm"); } }
    if (this.spot === "in") { me.close("L", 0.9); this.onRope = true; film().later(() => { self.onRope = false; }); while (true) { yield 2.4; this.basketS.push(0.3); me.feel("bright"); st.sees = null; yield 2.6; st.sees = V(...PLACES.in.see!); me.feel("wonder"); yield 1.4; this.basketS.push(-0.25); yield 1.6; } }
    if (this.spot === "out") {
      const eye = V(), grip = V(), at = V(), quick = clamp(4 / Math.max(1, this.pieces.filter((q) => q.goes).length), 0.55, 1); st.sees = eye; eye.set(...PLACES.out.see!); while (true) {
        const p = this.pieces.find((q) => q.hold === "wait" && q.goes); if (!p) { me.hand("R", null); yield 0.5; if (this.pieces.some((q) => q.hold)) continue; st.sees = null; me.feel("glad"); for (let i = 0; i < 6 && !this.pieces.some((q) => q.hold); i++) yield 0.35; st.sees = eye; eye.set(...PLACES.out.see!); me.feel("calm"); for (let i = 0; i < 8 && !this.pieces.some((q) => q.hold); i++) yield 0.35; continue; }
        // He takes it out of the chest, looks at it, and lets it slip into the bag.
        eye.copy(p.from); at.copy(p.from); me.hand("R", at, 1); yield 0.34 * quick; me.close("R", 0.7); p.hold = "hand"; p.coin.root.visible = true; const from = p.from.clone(), over = V(st.at[0] + 0.24, F + 0.52, 0.36); film().tween(0.36 * quick, (k) => { at.lerpVectors(from, over, k); at.y += 0.1 * Math.sin(k * Math.PI); me.hand("R", at, 1); }, ease.both); let on = true; this.carried = () => { if (!on) return; me.grip.R.getWorldPosition(grip); p.coin.root.position.copy(grip); p.coin.root.position.z += 0.03; p.coin.root.position.y += 0.03; p.coin.root.rotation.set(-0.15, 0.1, 0); eye.copy(grip); }; film().later(() => { on = false; this.carried = null; if (p.hold === "hand") p.hold = ""; }); yield 0.5 * quick;
        on = false; this.carried = null; p.from.copy(p.coin.root.position); p.t = 0; p.hold = ""; me.close("R", 0.1); eye.copy(p.to); yield 0.3 * quick; me.hand("R", null); yield 0.1;
      }
    }
    if (this.spot === "belt") {
      const l = V(), r = V(); this.tug = 0; const hands = (k: number) => { me.hips.getWorldPosition(l); const y = me.root.rotation.y, c = Math.cos(y), s = Math.sin(y); r.copy(l); l.x += 0.09 * c + 0.15 * s; l.z += -0.09 * s + 0.15 * c; l.y += 0.045; r.x += -0.1 * c + 0.14 * s; r.z += 0.1 * s + 0.14 * c; r.y += 0.06; me.hand("L", l, k); me.hand("R", r, k); }; me.close("L", 0.95); me.close("R", 0.95); const x0 = st.at[0]; film().later(() => { self.tug = 0; me.root.position.x = x0; });
      while (true) { hands(0.95); st.sees = this.ring; me.feel("firm"); yield 0.7; for (let i = 0; i < 2; i++) { film().tween(0.28, (k) => { self.tug = k; me.root.position.x = x0 + 0.055 * k; hands(0.95); }, ease.out); yield 0.5; film().tween(0.4, (k) => { self.tug = 1 - k; me.root.position.x = x0 + 0.055 * (1 - k); hands(0.95); }, ease.both); yield 0.55; } st.sees = null; me.feel("proud"); yield 3.4; }
    }
    if (this.spot === "keys") {
      const at = this.nail.clone(); at.y -= 0.045; while (true) { me.hand("L", at, 1); me.close("L", 0.35); yield 0.75; me.close("L", 0.95); this.keyIn = true; me.feel("bright"); yield 0.25; const front = V(st.at[0] + 0.35, F + 0.84, 0.08); st.sees = front; me.hand("L", front, 0.95); yield 2.8; st.sees = null; me.feel("glad"); yield 1.8; st.sees = at; me.hand("L", at, 1); yield 0.7; this.keyIn = false; this.keyS.push(3.5); me.close("L", 0); me.hand("L", null); me.feel("calm"); yield 3.6; }
    }
    if (this.spot === "hut") { while (true) { yield 1.5; me.play("idle", { soft: 0.3 }); st.sees = null; me.feel("bright"); yield 3.2; st.sees = V(...PLACES.hut.see!); me.feel("wonder"); void me.play("peer", { soft: 0.25 }); yield 1.4; } }
    if (this.spot === "wall") { while (true) { yield 4.2; st.sees = V(WALL.x - 0.4, F + 0.4, 0.3); yield 1.6; st.sees = null; me.feel("proud"); yield 2.6; me.feel("calm"); } }
  }
  private tug = 0; private readonly a = V(); private readonly b = V();

  step(dt: number, t: number) {
    this.t = t; const me = this.me, st = this.stood, calm = this.tools.calm(), still = this.spot === "sign" && this.here; this.pile(); this.filled(); if (this.unsorted) { this.unsorted = false; this.sort(!(this.spot === "out" && me) || calm); }
    this.quietNow += ((still ? 1 : 0) - this.quietNow) * Math.min(1, dt * 2); const life = 1 - this.quietNow * 0.92;
    if (me) {
      if (!this.landed && Math.abs(me.root.position.y - st.at[1]) < 0.012) { this.landed = true; if (!calm && Math.hypot(me.root.position.x - st.at[0], me.root.position.z - st.at[2]) < 0.05 && this.spot === "" && this.lidK.x < 0.05) this.thud(this.a.set(st.at[0], F + 0.02, st.at[2] + 0.05), 1); }
      if (!this.here && Math.hypot(me.root.position.x - st.at[0], me.root.position.z - st.at[2], me.root.position.y - st.at[1]) < 0.014 && me.playing === st.does) { this.here = true; const o = this.owed; if (calm) this.owed = null; else if (o && t - o.at < 6) this.fall(me, o.kind); else { this.owed = null; this.run(this.acts(me)); } }
    }
    this.film?.step(dt); this.carried?.(); this.dust.step(dt); this.flare *= Math.exp(-dt * 2.2);
    // The torn edge, and the light from above.
    this.brow.position.y = this.browY.step(dt); much(this.beam, 0.34 + 0.03 * Math.sin(t * 0.6) * life); much(this.pool, 0.3);
    // The lid opens with weight, jumps when something falls, and shuts what is not known.
    this.lidK.to = (this.opens() && (this.landed || !me)) || this.dropping ? 1 : 0; if (this.lidK.to) { this.lidK.w = 5.4; this.lidK.z = 0.46; } else { this.lidK.w = 7; this.lidK.z = 0.9; } this.lidK.step(dt); this.hop.step(dt); const lid = clamp(this.lidK.x, 0, 1.12), hop = Math.max(0, this.hop.x); this.lid.rotation.x = -lid * 1.86 - hop * (lid > 0.5 ? 0.35 : 1.5); this.chestG.position.y = F + hop * 0.12; this.goldHeap.position.y = hop * 0.1; this.goldHeap.visible = lid > 0.03;
    this.coverK.to = this.chest.dollars === null ? 1 : 0; this.coverK.step(dt); const cv = clamp(this.coverK.x); this.cover.visible = cv > 0.02 && lid < 0.2; this.cover.scale.set(1 + (1 - cv) * 0.25, Math.max(0.02, cv), 1 + (1 - cv) * 0.25);
    const rich = this.heapNow > 0 ? (0.45 + 0.55 * this.heapNow) * clamp(lid) : 0, breath = 1 + 0.05 * Math.sin(t * 1.3) * life; much(this.gold, (rich * 0.62 + this.flare * 0.7) * breath); much(this.fan, (rich * 0.3 + this.flare * 0.35) * breath); const g = this.lights[2]!; g.at.w = 0.02 + g.full * (0.35 + 0.65 * this.heapNow) * (rich > 0 ? clamp(lid) : 0) * (1 + 0.12 * this.flare);
    this.purseK.step(dt); this.purse.scale.set(1.06 * (1 - this.purseK.x * 0.5), 1.06 * (1 + this.purseK.x), 1.06 * (1 - this.purseK.x * 0.5));
    // Lanterns.
    this.lanterns.forEach((l, i) => { l.sw.step(l.at, dt); l.g.rotation.z = l.sw.a + 0.028 * Math.sin(t * 1.15 + i * 2) * life; l.g.rotation.x = l.sw.b + 0.02 * Math.sin(t * 0.9 + i) * life; much(l.light, 0.42 + 0.035 * Math.sin(t * 8 + i * 3) * Math.sin(t * 5.1) * life); const q = this.lights[i]!; q.at.w = q.full * (1 + 0.012 * Math.sin(t * 7 + i * 2) * life); q.at.x = l.at.x + Math.sin(l.g.rotation.z) * 0.36; });
    // The mole.
    this.moleIn -= dt; if (this.moleIn < 0) { this.moleK.to = this.moleK.to ? 0 : 1; this.moleIn = this.moleK.to ? 3.4 : 7 + 5 * Math.abs(Math.sin(t)); } if (still) this.moleK.to = 0; this.moleK.step(dt); const mk = this.moleK.x; this.mole.visible = mk > 0.03; const mz = wallAt(0.93, F + 0.2); this.mole.position.z = mz - 0.12 + 0.15 * mk; this.mole.rotation.y = -0.25 + 0.35 * Math.sin(t * 1.7) * mk; this.mole.rotation.x = 0.12 * Math.sin(t * 6) * mk;
    // What belongs to one place only.
    const cx = this.tools.stage.cam.position.x, rope = this.part("in"), pack = this.part("bag"), belt = this.part("belt"); this.drawn.to = this.spot === "in" ? 0 : 1; if (calm) this.drawn.jump(); else this.drawn.step(dt); rope.visible = this.drawn.x < 0.95; pack.visible = this.spot === "out" || (this.pieces.length > 0 && this.spot === "" && this.bag !== null && cx > 0.5); belt.visible = this.spot === "belt" && !!me; this.keyG.visible = true;
    if (rope.visible) { this.basketS.step(this.a.set(0.58, 0, 0), dt); this.plunge.step(dt); const w = 0.02 * Math.sin(t * 0.9) * life; this.basketG.rotation.set(this.basketS.b * 0.5, 0.3 * Math.sin(t * 0.35), this.basketS.a * 0.5 + w); this.basketG.position.set(0.605 + (this.basketS.a + w) * 0.5, F + 0.84 + this.plunge.x + 1.35 * this.drawn.x, 0.04 + this.basketS.b * 0.4); this.line.lay(this.a.set(0.55, F + 2.3, -0.1), this.basketG.position, 0); if (this.onRope && me && this.drawn.x < 0.25) { this.b.copy(this.basketG.position); this.b.y += 0.13; me.hand("L", this.b, 0.97); } }
    if (pack.visible) this.carry(dt);
    if (belt.visible && me) {
      me.hips.getWorldPosition(this.a); this.beltR.position.copy(this.a); this.beltR.position.y += 0.062; me.hips.getWorldQuaternion(this.beltR.quaternion); this.beltR.rotation.x = 0; this.beltR.rotation.z = 0; this.beltR.rotation.y = me.root.rotation.y; const y = me.root.rotation.y; this.b.set(this.a.x - 0.15 * Math.cos(y) - 0.02 * Math.sin(y), this.a.y + 0.055, this.a.z + 0.15 * Math.sin(y) - 0.02 * Math.cos(y)); this.beltLine.lay(this.b, this.ring, 0.075 * (1 - this.tug) + 0.004, this.tug * 0.004 * Math.sin(t * 60));
    }
    // The key hangs, or goes with his hand.
    if (this.keyIn && me) { me.grip.L.getWorldPosition(this.a); this.keyG.position.copy(this.a); } else this.keyG.position.copy(this.nail); this.keyS.step(this.keyG.position, dt); this.keyG.rotation.set(this.keyS.b, this.keyIn ? 0.5 : 0.08, this.keyS.a + 0.012 * Math.sin(t * 1.2) * life);
    this.hutK.to = this.spot === "hut" ? 1 : 0; this.hutK.step(dt); much(this.hutLight, 0.22 + 0.4 * clamp(this.hutK.x) * (1 + 0.05 * Math.sin(t * 3)));
    // The lamp he holds up while something is being signed. It burns; nothing else stirs.
    const lit = this.spot === "sign" && !!me && (me.playing === "lantern" || this.here); this.held.visible = lit; if (lit && me) { me.grip.R.getWorldPosition(this.a); this.held.position.copy(this.a); this.held.position.y -= 0.008; this.heldS.step(this.a, dt); this.held.rotation.set(this.heldS.b, 0.3, this.heldS.a); me.close("R", 0.95); much(this.heldLight, 0.62); much(this.heldFire, 0.9); }
    // The one lamp that all paint shares goes with him.
    const p = PLACES[this.spot].lamp, v = this.lent.mine.lamp, w = Math.min(1, dt * 3); v.x += (p[0] - v.x) * w; v.y += (p[1] - v.y) * w; v.z += (p[2] - v.z) * w; const reach = p[3] * (this.spot === "" ? 0.55 + 0.45 * clamp(rich + 0.2) : 1); v.w += (reach - v.w) * w;
  }
}
/** The place, put together in small steps by whoever wants to have it. */
export function* make(t: Tools): Work<Corner> { const s = new Soil(t); yield* s.build(); return s; }
