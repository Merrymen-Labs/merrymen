/**
 * THE MARKET: a round deck high up in the oak, and in front of it the whole evening, full of lanterns.
 *
 * Every coin is a paper lantern, every stock a kite. How high one flies is how much it has changed, in steps that get
 * wider the further it is from the chalk rope, which means "no change"; how big it is, is how much money was traded; how
 * brightly it burns, how many bought. If two would touch, they first move sideways, then as little up or down as they
 * need, but never past each other and never across the rope. What nobody knows hangs apart, from a bough, not in the air.
 *
 * One coin's prices are a piece of country cut out of paper. Its edge is the price. Where no price is known there is a
 * hole in it, and whoever walks there has to jump.
 */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type Object3D } from "three";
import type { Actor } from "../actor";
import type { Facts } from "../api";
import type { Work } from "../chores";
import { coinColours, hashOf } from "../coin";
import type { Corner, Stand, Tools } from "../corner";
import { Film, type Script } from "../film";
import type { Move } from "../moves";
import type { Light } from "../ink";
import { BUMPS, foliage, inkLine, OUT, paint, petals, type Air, type Tuft } from "../paper";
import { seeded, Shape } from "../shape";
import type { Shot } from "../stage";
import { clamp, smooth, Spring } from "../turn";
import { SUN } from "./land";
import { cloudsea, deck, Glows, KITE, railing, REACH, skyPaint, skyThing, Strings, swifts, trunk } from "./things-fire-market";

/** The planks, whoever stands there, which way they face, and the tree the deck goes round. */
const FLOOR = 8, YAW = 0.92, R = 1.3, STEM = { x: -Math.sin(YAW) * (R - 0.31), z: -Math.cos(YAW) * (R - 0.31), r: 0.4 }, RAIL = 0.565, /** So many hang at most; as many again may be on their way out. */ PACK = 14, SLOTS = 30;
const COIN = 10.5, TAN = Math.tan((14 * Math.PI) / 180), V = new Vector3(), WARM = new Color("#ffb45e");
type Sky = Facts["sky"]; type Thing = Sky["things"][number];
type Spot = "" | "coin" | "list";
type Box = [x0: number, y0: number, x1: number, y1: number];
/** Something that hangs in the sky, or is about to, or is leaving. */
type Kite = { id: string; what: Thing; n: number; shape: number; root: Group; fill: Mesh; line: Mesh; ribbon: Mesh | null; burn: Spring; much: { value: number }; fly: { value: number }; x: Spring; y: Spring; z: number; wide: Spring; swing: Spring; phase: number; hangs: boolean; going: boolean; wait: number; mid: Vector3; name: Vector3; nx: number; ny: number; /** There was no room for it. */ out: boolean; colour: Color; blank: boolean; /** Which one of the page's list it is. */ place: number };
/** A place on the page: middle, width, and where its name's room begins (its upper edge, halfway along), seen from the middle. */
type Put = { k: Kite; x: number; y: number; wide: number; name: [number, number] | null; own: Box[] };
/** Somebody who looks for a place: the size, the width of the name, the boxes that takes, and how far they reach. */
type One = { q: Kite; s: number; nw: number; own: Box[]; l: number; r: number; u: number; d: number };
/** One percent is a tenth of the way, ten a third, a hundred two thirds, a thousand all of it. */
const step = (up: number) => Math.sign(up) * Math.min(1, Math.log(1 + Math.abs(up) * 100) / Math.log(1001));

class Market implements Corner {
  readonly group = new Group(); readonly box = { x: 4, y: 9, w: 14, h: 4 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  private readonly air0 = new Group(); private readonly tree = new Group(); private readonly left = new Group(); private readonly right = new Group(); private readonly under = new Group();
  private far!: Mesh; private readonly ropes: Mesh[] = []; private readonly ropeY: Spring[] = []; private strings!: Strings; private glows!: Glows; private shapes: BufferGeometry[] = []; private knot!: BufferGeometry;
  private readonly kites = new Map<string, Kite>(); private sky: Sky | null = null; private spot: Spot = ""; private room = ""; private t0 = 0; private came = 0; private me: Actor | null = null; private lit = false;
  private readonly look = new Vector3(1.4, 9.6, 0.9); private lookAt = 0; private see: Vector3 | null = null; private film: Film | null = null; private scarf = new Color("#ff7a5c");
  private slope!: Slope; private where: Stand | null = null;

  constructor(private readonly t: Tools) { this.group.add(this.air0, this.tree, this.left, this.right, this.under); }
  /** Everything that stands and hangs here, one small piece after the other. */
  *build(): Generator<void> {
    const { light, air } = this.t.stage; this.far = cloudsea(air, { w: 44, up: 12, down: 9 }); this.air0.add(this.far, swifts(air, 7, { at: [2.4, 10.1, -9], wide: 4.6, size: 0.17 })); yield;
    for (const i of [0, 1, 2, 3, KITE]) { this.shapes.push(skyThing(i)); yield; } this.strings = new Strings(air, light, SLOTS); this.glows = new Glows(air, SLOTS); this.air0.add(this.glows.mesh, this.strings.mesh); yield;
    const r = new Shape(0); r.sheet(120, 1, (u, v) => [(u - 0.5) * 16, (v - 0.5) * 0.017, 0], "#fff2dc"); for (let i = 0; i < 40; i++) r.down((i - 19.5) * 0.4, 0, 0.002, 0, 0, i % 2 ? 0.5 : -0.4).sheet(1, 1, (u, v) => [(u - 0.5) * 0.022, (v - 0.5) * 0.06, 0], "#fff2dc").up();
    const chalk = r.geometry(); for (let i = 0; i < 3; i++) { const m = new Mesh(chalk, new ShaderMaterial({ uniforms: { uA: { value: 0 }, uGrey: air.u.uGrey }, transparent: true, depthWrite: false, side: DoubleSide, vertexShader: "varying float vX; void main(){ vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uA; varying float vX; void main(){ gl_FragColor = vec4(1.0, 0.94, 0.86, uA * (0.78 + 0.22 * step(0.25, fract(vX * 23.0 + sin(vX * 7.0))))); }" })); m.frustumCulled = false; m.renderOrder = -1; this.ropes.push(m); this.ropeY.push(new Spring(9.4, 9.4, 3)); this.air0.add(m); }
    yield; const k = new Shape(0); k.rope([[-0.13, 0.0, 0.05], [0, 0.03, 0.075], [0.13, 0.0, 0.05], [0.1, -0.01, -0.06], [0, 0.01, -0.09], [-0.1, -0.01, -0.06], [-0.13, 0, 0.05]], 0.034, "#ffffff", 7, 22); for (const [e, l] of [[-1, 0.42], [1, 0.34]] as const) k.sheet(2, 7, (u, v) => [e * (0.02 + v * 0.13) + (u - 0.5) * (0.07 + v * 0.07), -v * l, 0.09 + 0.03 * Math.sin(v * 4)], "#ffffff", { sway: (p) => p.y * p.y * 1.6 }); this.knot = k.geometry(); yield;
    yield* this.wood(); this.air0.add(petals(light, air, { n: 34, box: [6, 4, 3.4], at: [1.2, 8.2, -0.6], size: 0.021, colours: ["#ff9fb8", "#ffc1a0", "#f7809a", "#ffe0c4"] })); yield;
    this.slope = new Slope(light, air); this.slope.group.position.set(COIN, FLOOR, 0); this.group.add(this.slope.group);
  }
  private solid(s: Shape, into: Object3D, ink = 1.3) { const { light, air } = this.t.stage, g = s.geometry(), m = new Mesh(g, paint(light, air, { fog: 0 })), l = new Mesh(g, inkLine(light, air, ink)); m.frustumCulled = l.frustumCulled = false; into.add(m, l); return m; }
  private *wood(): Generator<void> {
    const { light, air } = this.t.stage, leaves = { dark: "#3b2166", mid: "#8c3f7e", light: "#f58f6a", through: 0.3 }, r = seeded(5);
    // The stem, the round deck, struts, posts and the rail one leans on.
    const s = new Shape(0.01); trunk(s, { x: STEM.x, y: FLOOR - 2.2, z: STEM.z, r: STEM.r, h: 6.4, lean: -0.05, seed: 6, sides: 15, rows: 34, dark: "#4a2b52", light: "#9a5f62", marks: ["#3d2244", "#b47a6c", "#3d2244"], limbs: [[4.5, 0.5, 1.5, 0.9], [4.9, 2.5, 1.2, 1.0], [5.2, -0.4, 1.3, 1.0], [2.05, 1.2, 0.9, 0.25]] }); yield; this.solid(s, this.tree, 1.5); yield;
    const d = new Shape(0.003); deck(d, STEM.x - R, STEM.x + R, FLOOR, STEM.z, R, STEM.x); yield;
    const ring = (a: number, q: number, y: number): [number, number, number] => [STEM.x + Math.sin(a) * q, y, STEM.z + Math.cos(a) * q], posts = Array.from({ length: 8 }, (_, i) => ring(YAW - 1.62 + i * 0.62 - 0.27, R - 0.05, FLOOR)); d.rope(Array.from({ length: 25 }, (_, i) => ring((i / 24) * 6.2832, R - 0.07, FLOOR - 0.085)), 0.042, "#7a4640", 7, 48);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4, [x, , z] = ring(a, R - 0.12, 0), [u, , w] = ring(a, STEM.r * 0.9, 0); d.rope([[x, FLOOR - 0.1, z], [u, FLOOR - 0.95, w]], 0.036, "#6b4059", 7, 4); }
    yield;
    railing(d, posts, RAIL - 0.02, { ropes: [0.52], sag: 0.05 }); d.rope(Array.from({ length: 23 }, (_, i) => ring(YAW - 1.9 + i * 0.205, R - 0.05, FLOOR + RAIL + 0.006 * Math.sin(i * 1.7))), 0.027, "#a5654a", 8, 60); yield;
    // A basket with folded paper and a coil of string: somebody lights these every evening.
    const [bx, , bz] = ring(YAW - 1.02, R - 0.42, 0); d.down(bx, FLOOR, bz, 0, 0.4, 0).pot([[0, 0.01], [0.13, 0], [0.16, 0.07], [0.175, 0.19], [0.16, 0.2], [0.15, 0.1], [0, 0.09]], ((p: Vector3) => (Math.sin(p.y * 170) * Math.sin(Math.atan2(p.x, p.z) * 14) > 0 ? "#c08a58" : "#9a6545")) as unknown as string, 18); for (const [x, z, c, a] of [[-0.05, 0.02, "#e9dccb", 0.5], [0.06, -0.03, "#d9c6d2", -0.4], [0.02, 0.07, "#efe3cf", 0.1]] as const) d.down(x, 0.19, z, 0.5, a, 0.3).stick(0.05, 0.05, 0.14, c, 10).up(); d.up(); yield; this.solid(d, this.tree, 1.3); yield;
    const crown: Tuft[] = []; for (let i = 0; i < 15; i++) { const a = i * 2.399 + 0.6, q = 0.55 + 0.75 * Math.sqrt((i + 0.5) / 15), [x, , z] = ring(a, q * R, 0); crown.push({ x, y: FLOOR - 0.5 - r() * 0.45, z: z - 0.15, r: 0.34 + r() * 0.2 }); } this.tree.add(foliage(light, air, crown, { seed: 8, per: 24, size: 0.4, sway: 0.05, ...leaves })); yield;
    // Boughs that come into the picture from its two upper corners, and leaves close by at its foot. They stand where this picture ends.
    const bough = (into: Group, side: 1 | -1, seed: number) => { const b = new Shape(0.004), q = seeded(seed), tufts: Tuft[] = []; b.rope([[-side * 0.5, 0.2, -0.3], [side * 0.25, 0.06, -0.25], [side * 0.85, -0.02, -0.2], [side * 1.5, 0.12, -0.2]], (t) => 0.075 * (1 - t * 0.75), "#80506a", 8, 18); b.rope([[side * 0.5, 0.02, -0.22], [side * 0.72, -0.16, -0.12], [side * 0.86, -0.3, -0.06]], (t) => 0.03 * (1 - t * 0.6), "#80506a", 6, 8); this.solid(b, into, 1.3); for (let i = 0; i < 9; i++) { const u = i / 8; tufts.push({ x: side * (-0.3 + u * 1.75), y: 0.2 - 0.16 * Math.sin(u * 3) + (q() - 0.5) * 0.22 + u * 0.08, z: -0.2 + (q() - 0.5) * 0.4, r: 0.36 - u * 0.17 + q() * 0.06 }); } into.add(foliage(light, air, tufts, { seed, per: 26, size: 0.36, sway: 0.09, ...leaves })); };
    bough(this.left, 1, 3); yield; bough(this.right, -1, 4); yield;
    const low: Tuft[] = [[-0.1, 0, 0, 0.34], [-0.5, -0.1, 0.05, 0.3], [-0.85, -0.22, 0, 0.26]].map(([x, y, z, q]) => ({ x: x!, y: y!, z: z!, r: q! })); this.under.add(foliage(light, air, low, { seed: 12, per: 24, size: 0.4, sway: 0.08, ...leaves, dark: "#2a1650", mid: "#5f2c68", light: "#b9566c" })); yield;
  }

  // ── how it is looked at ───────────────────────────────────────────────
  /** Over a list a phone has only a strip of evening left: nothing hangs in it. A wide window keeps its whole sky. */
  private get strip() { return this.spot === "list" && !this.t.wide(); }
  private get size() { const g = this.t.stage.goal, wide = this.t.wide(), px = wide ? clamp(g.h * 0.275, 120, 225) : clamp(g.h * 0.46, 86, 150), foot = wide ? g.h * 0.265 : 26 + Math.max(0, g.h - 300) * 0.36; return { w: g.w, h: g.h, y: g.y, wide, px, foot: Math.min(foot, wide ? 230 : 104), him: wide ? Math.max(150, g.w * 0.235) : clamp(g.w * 0.2, 56, 80) }; }
  shot(at: string): Shot {
    this.spot = (["coin", "list"].includes(at) ? at : "") as Spot; const { w, h, px, foot, him } = this.size;
    if (this.spot === "coin") return this.slope.shot(this.t.stage.goal, this.t.wide(), this.t.stage.words);
    // Over a list on a phone: a low strip. They lean on the rail between the frame's lantern and Stop.
    if (this.strip) { const q = clamp(h / 0.8, 84, 260); return { at: [((0.5 - 0.55) * w) / q, FLOOR + 0.5, 0], tall: h / q, pitch: 0.02, low: 1 - (0.06 * q) / h }; }
    return { at: [(w / 2 - him) / px, FLOOR + 0.5, 0], tall: h / px, pitch: 0.04, low: 1 - foot / h };
  }
  stand(at: string): Stand {
    const was = this.spot; this.shot(at); this.film?.end(); const me = this.me; this.see = this.look;
    if (this.spot === "coin") { const s = this.slope.start(); this.where = s; if (me && was !== "coin") { me.root.position.set(s.at[0] - 0.3, s.at[1], s.at[2]); me.still(); } return s; }
    // The land lets go of them first, or it would hold them until it is out of sight.
    this.slope.walks(null, null); if (me && was === "coin") { me.root.position.set(-0.5, FLOOR + 0.5, -0.3); me.still(); }
    // Over a list they stand a small step to the side: a place that is not the same is a place somebody arrives at.
    return (this.where = { at: [this.spot === "list" ? 0.08 : 0, FLOOR + 0.5, 0], yaw: YAW - (this.spot === "list" ? 0.35 : 0), does: "lean", mood: this.spot === "list" ? "calm" : "bright", sees: this.look });
  }
  enter(me: Actor) { this.me = me; this.came = this.t0; this.t.stage.look({ ...this.shot(this.spot), eager: 6 }); if (this.spot === "coin") this.slope.walks(me, this.where!); let i = 0; for (const k of [...this.kites.values()].sort((a, b) => b.what.light - a.what.light || b.what.size - a.what.size)) { k.burn.jump(0); k.wait = 0.35 + i++ * 0.07; } }
  leave() { this.film?.end(); this.slope.walks(null, null); this.me = null; }

  // ── the things in the sky ─────────────────────────────────────────────
  tell<K extends keyof Facts>(what: K, facts: Facts[K]) { if (what === "sky") { this.sky = facts as Sky; this.hang(); } else if (what === "land") this.slope.tell(facts as Facts["land"], this.points, this.touch); }
  /** Where a place of the page lies in the world, on a plane so far back, once the camera has arrived. */
  private there(x: number, y: number, z: number, out: Vector3) { const { w, h } = this.size, q = this.shotOf(), d = q.tall / 2 / TAN, sin = Math.sin(q.pitch!), cos = Math.cos(q.pitch!), X = ((x / w) * 2 - 1) * (w / h) * TAN, Y = (1 - (y / h) * 2 + (q.low! - 0.5) * 2) * TAN, cy = q.at[1] + sin * d, cz = q.at[2] + cos * d, t = (z - cz) / (-cos - sin * Y); out.set(q.at[0] + X * t, cy + (cos * Y - sin) * t, z); return h / 2 / TAN / t; }
  private shotOf(): Shot { const keep = this.spot, q = this.shot(""); this.spot = keep; return q; }
  private hang() {
    const sky = this.sky, wide = this.t.wide(), most = wide ? PACK : 8; if (!sky) return; let things = sky.things.slice(0, most); this.lit = sky.lit;
    // Nothing is known yet: a few unlit lanterns without a name wait on a cord.
    if (!sky.lit && !things.length) things = Array.from({ length: wide ? 7 : 4 }, (_, i) => ({ id: `blank:${i}`, tag: "", seed: `blank${i * 5}`, kind: "coin" as const, up: null, size: (1 + (i % 2)) as 1 | 2, light: 0 as const }));
    const want = new Set(things.map((q) => q.id)); for (const k of this.kites.values()) if (!want.has(k.id) && !k.going) { k.going = true; this.points.delete(k.id); this.points.delete(`name:${k.id}`); this.touch.delete(k.id); }
    things.forEach((what, i) => { let k = this.kites.get(what.id); if (k && k.what.kind === what.kind) { k.what = what; k.going = false; this.bind(k); } else { if (k) this.drop(k); k = this.make(what); } k.place = i; }); this.layout();
  }
  private make(what: Thing): Kite {
    const { light, air } = this.t.stage, h = hashOf(what.seed || what.tag), blank = what.id.startsWith("blank:"), kite = what.kind === "stock", shape = kite ? KITE : h % 4, colours: [string, string, string] = blank ? ["#a796b4", "#b9a8bf", "#7f6f97"] : coinColours(what.seed || what.tag), p = skyPaint(light, air, { kite, colours, cut: (h >>> 4) % 6, seed: h >>> 6 }), g = this.shapes[shape]!, root = new Group(), fill = new Mesh(g, p.fill), line = new Mesh(g, p.line); fill.frustumCulled = line.frustumCulled = false; root.add(fill, line); this.air0.add(root);
    if (this.kites.size >= SLOTS) for (const q of [...this.kites.values()]) if (q.going) this.drop(q); const used = new Set([...this.kites.values()].map((q) => q.n)); let n = 0; while (used.has(n)) n++; const colour = new Color(colours[0]).lerp(WARM, 0.62);
    const k: Kite = { id: what.id, what, n, shape, root, fill, line, ribbon: null, burn: new Spring(0, 0, 5), much: p.burn, fly: p.fly, x: new Spring(0, 0, 2.4), y: new Spring(-99, -99, 2.4), z: -1.35 - ((h >>> 10) % 5) * 0.11, wide: new Spring(0.01, 0.3, 3), swing: new Spring(0, 0, 4.2, 0.14), phase: ((h >>> 9) % 628) / 100, hangs: false, going: false, wait: 0.05 * n, mid: new Vector3(), name: new Vector3(), nx: 0, ny: 0, out: false, colour, blank, place: 0 }; this.kites.set(what.id, k); this.bind(k); return k;
  }
  private bind(k: Kite) {
    if (k.what.mine && !k.ribbon) { const { light, air } = this.t.stage, m = paint(light, air, { fog: 0 }); k.ribbon = new Mesh(this.knot, tint(m, this.scarf)); k.ribbon.frustumCulled = false; k.ribbon.position.set(0, REACH[k.shape]![0] - 0.1, 0); k.root.add(k.ribbon); } else if (!k.what.mine && k.ribbon) { k.ribbon.removeFromParent(); (k.ribbon.material as ShaderMaterial).dispose(); k.ribbon = null; }
  }
  private drop(k: Kite) { k.root.removeFromParent(); for (const m of [k.fill, k.line, k.ribbon]) (m?.material as ShaderMaterial | undefined)?.dispose(); this.kites.delete(k.id); if (this.points.get(k.id) === k.mid) { this.points.delete(k.id); this.points.delete(`name:${k.id}`); this.touch.delete(k.id); } this.strings.from[k.n]!.w = 0; this.glows.put(k.n, 0, -99, 0, 0.001, k.colour, 0); }

  /** Who hangs where. In page pixels first, because names need their room there; then in the world. */
  private layout() {
    const { w, h, y: top, wide, px, foot, him } = this.size; this.room = `${w}|${h}|${top}`; const all = [...this.kites.values()].filter((k) => !k.going).sort((a, b) => a.place - b.place), known = all.filter((k) => k.what.up !== null), rows = !this.lit || !known.length, /* a few in a large sky may be larger */ most = all.length <= (wide ? 7 : 3) ? 1.3 : 1, sizes = wide ? [58, 78, 100] : [42, 54, 68], NH = wide ? 26 : 22;
    // The room for a name is as wide as its tag is in small bold letters. Whatever is not lit has no name.
    const letters = (k: Kite) => (this.lit && !k.blank ? clamp(k.what.tag.length * 7.6 + 8, 54, wide ? 124 : 114) : 0), zone: Box = [wide ? 26 : 4, wide ? 34 : Math.max(6, 50 - top), w - (wide ? 26 : 4), h - (wide ? 40 : 32)];
    const closed: Box[] = [[him - px * 0.3, h - foot - px * 0.57, him + px * 0.27, h + 99], [-99, h - foot - px * 0.13, him + px * 0.56, h + 99], [-99, -99, him - px * 0.3, h + 99]];
    // The frame's lantern with its words hangs in one corner and Stop stands in the other. On a phone the hill's grass grows up into the foot of the picture as well.
    if (!wide) closed.push([-99, -99, 80, 104 - top], [79, -99, 146, 88 - top], [w - 110, -99, w + 99, 106 - top]); else closed.push([-99, -99, him + px * 0.55, h * 0.34], [w - 140, -99, w + 99, 150 - top]);
    /** What a thing of width `s` takes, seen from its middle. A lantern has its name underneath, a kite beside its tail. */
    const takes = (k: Kite, s: number, nw: number, side: number): Box[] => { const [u, d] = REACH[k.shape]!; if (k.shape !== KITE) return nw ? [[-s / 2, -u * s, s / 2, d * s], [-nw / 2, d * s + 1, nw / 2, d * s + 1 + NH]] : [[-s / 2, -u * s, s / 2, d * s]]; const l = side > 0 ? 0.15 * s : -0.15 * s - nw, all: Box[] = [[-s / 2, -u * s, s / 2, 0.4 * s], [-0.14 * s, 0.4 * s, 0.14 * s, d * s]]; if (nw) all.push([l, 0.46 * s, l + nw, 0.46 * s + NH]); return all; };
    const name = (k: Kite, s: number, nw: number, side: number): [number, number] => (k.shape === KITE ? [side * (0.15 * s + nw / 2), 0.46 * s] : [0, REACH[k.shape]![1] * s + 1]);
    // Whoever has to do without a name stands back a little.
    const one = (q: Kite, k: number, named: boolean): One => { const nw = named ? letters(q) : 0, s = sizes[q.what.size - 1]! * k * (nw || !letters(q) ? 1 : 0.8), own = takes(q, s, nw, 1); return { q, s, nw, own, l: Math.min(...own.map((c) => c[0])), r: Math.max(...own.map((c) => c[2])), u: -Math.min(...own.map((c) => c[1])), d: Math.max(...own.map((c) => c[3])) }; };
    const taken: Box[] = [], take = (o: Put) => { for (const c of o.own) taken.push([o.x + c[0], o.y + c[1], o.x + c[2], o.y + c[3]]); };
    /** Where on this height all these boxes touch nobody. */
    const gaps = (y: number, own: Box[]): [number, number][] => {
      const stop: [number, number][] = []; let lo = zone[0], hi = zone[2]; for (const o of own) { lo = Math.max(lo, zone[0] - o[0]); hi = Math.min(hi, zone[2] - o[2]); for (const l of [closed, taken]) for (const c of l) if (c[1] < y + o[3] + 2 && c[3] > y + o[1] - 2) stop.push([c[0] - o[2] - 3, c[2] - o[0] + 3]); }
      stop.sort((m, n) => m[0] - n[0]); const free: [number, number][] = []; let at = lo; for (const [l, r] of stop) { if (l > at) free.push([at, Math.min(l, hi)]); at = Math.max(at, r); } if (at <= hi) free.push([at, hi]); return free.filter(([l, r]) => r >= l);
    };
    /** Puts some beside each other between these heights and shares out what room is left. Answers how many found some. */
    const beside = (who: One[], ys: number[], gap: number, xs: number[]): number => {
      let y0 = 1e9, y1 = -1e9; who.forEach((o, i) => { y0 = Math.min(y0, ys[i]! - o.u); y1 = Math.max(y1, ys[i]! + o.d); }); const strips: [number, number][] = [], stop = closed.filter((c) => c[1] < y1 && c[3] > y0).sort((a, b) => a[0] - b[0]); let at = zone[0], i = 0; for (const c of stop) { if (c[0] > at) strips.push([at, Math.min(c[0], zone[2])]); at = Math.max(at, c[2] + 3); } if (at < zone[2]) strips.push([at, zone[2]]);
      for (const [l, r] of strips) { const from = i; let x = 0; for (; i < who.length; i++) { const o = who[i]!; if (i === from) x = l - o.l; else { let next = x; for (const c of who[i - 1]!.own) for (const e of o.own) if (ys[i - 1]! + c[1] < ys[i]! + e[3] + 2 && ys[i - 1]! + c[3] > ys[i]! + e[1] - 2) next = Math.max(next, x + c[2] - e[0] + gap); x = next; } if (x + o.r > r) break; xs[i] = x; } if (i === from) continue; const slack = (r - xs[i - 1]! - who[i - 1]!.r) / (i - from + 1); for (let j = from; j < i; j++) xs[j] = xs[j]! + slack * (j - from + 1); if (i >= who.length) break; }
      return i;
    };
    let done: Put[] = [], line = h * 0.5, cords: number[] = []; const edges = closed.filter((c) => c[1] < 0 && c[3] < h * 0.6).map((c) => c[3] + 2);
    if (rows) {
      // Rows that mean nothing, on cords. Neighbours hang a little higher and lower. Whoever finds no room even then is in the list.
      const gap = wide ? 34 : 8, room = wide ? 18 : 6, n0 = all.length, full = !wide ? 6 : n0 <= 3 ? 3 : Math.ceil(n0 / (n0 <= 10 ? 2 : 3)); for (const y0 of wide ? [h * (n0 <= 3 ? 0.24 : n0 <= 10 ? 0.17 : 0.13), h * 0.13] : [Math.max(zone[1], 30 - top), Math.max(zone[1], ...edges) - 6]) for (let k = most; k > 0.6; k *= 0.94) {
        const out: Put[] = [], strung: number[] = []; let wait = all.map((q) => one(q, k, true)); for (let y = y0; wait.length && y < zone[3]; ) {
          // In a narrow place the narrow ones go first.
          let best: One[] = [], xs: number[] = []; for (const order of [wait, [...wait].sort((a, b) => a.r - a.l - b.r + b.l)]) for (let n = Math.min(order.length, full); n > best.length; n--) { const who = order.slice(0, n), ys = who.map((o, i) => y + room + (i % 2) * room + o.u), at: number[] = []; if (Math.max(...who.map((o, i) => ys[i]! + o.d)) <= zone[3] && beside(who, ys, gap, at) === n) { best = who; xs = at; } }
          if (!best.length) { y += 10; continue; } if (strung.length < 3) strung.push(y); let low = y; best.forEach((o, i) => { const at = y + room + (i % 2) * room + o.u; low = Math.max(low, at + o.d); out.push({ k: o.q, x: xs[i]!, y: at, wide: o.s, name: o.nw ? name(o.q, o.s, o.nw, 1) : null, own: o.own }); }); wait = wait.filter((o) => !best.includes(o)); y = low + (wide ? 30 : 5); if (strung.length === 3) break;
        }
        if (out.length > done.length) { done = out; cords = strung; } if (done.length === all.length) break;
      }
    } else {
      const ups = known.filter((k) => k.what.up! >= 0).sort((a, b) => a.what.up! - b.what.up!), downs = known.filter((k) => k.what.up! < 0).sort((a, b) => b.what.up! - a.what.up!), lost = all.filter((k) => k.what.up === null), queue = [...lost, ...ups, ...downs];
      const a = zone[1] + sizes[1]! * 0.5, b = zone[3] - sizes[1]! * 0.55 - NH * 0.7, share = clamp((ups.length + 0.7) / (known.length + 1.4), 0.22, 0.82), height = (up: number, rope: number) => (up >= 0 ? rope - step(up) * (rope - a) : rope - step(up) * (b - rope)), alike = (m: number, n: number) => Math.abs(m - n) < 5e-5;
      /** They look for their places one by one, the smallest change first. Whoever finds none sends the one before away again. */
      const attempt = (k: number, rope: number, named: Set<Kite>, tight: boolean): Put[] | null => {
        const out: Put[] = [], who = queue.map((q) => one(q, k, named.has(q))); taken.length = 0; let levels = tight ? 420 : wide ? 160 : 110;
        const go = (i: number): boolean => {
          if (i >= who.length) return true; const o = who[i]!, q = o.q, up = q.what.up, way = up === null ? 0 : up < 0 ? 1 : -1, sides = q.shape === KITE && o.nw ? [1, -1] : [1]; let bound = rope + (up ? way * 5 : 0); if (up !== null) for (const p of out) { const v = p.k.what.up; if (v !== null && v < 0 === up < 0 && !alike(v, up)) bound = way < 0 ? Math.min(bound, p.y) : Math.max(bound, p.y); }
          const want = up === null ? zone[3] - o.d - 2 : way < 0 ? Math.min(bound, height(up, rope)) : Math.max(bound, height(up, rope)), hi = zone[1] + o.u, lo = zone[3] - o.d; let tried = 0;
          for (let e = 0; e < h * 0.8 && tried < 4; e += e < 24 ? 4 : 7) for (const dir of e ? [way || -1, way ? -way : 0] : [1]) for (const side of sides) {
            const y = want + e * dir; if (!dir || y < hi || y > lo || (way < 0 && y > bound + 0.5) || (way > 0 && y < bound - 0.5)) continue; if (--levels < 0) return false; const own = side > 0 ? o.own : takes(q, o.s, o.nw, side), free = gaps(y, own); if (!free.length) continue; tried++;
            // Few of them look for a lonely place. Many stand close at first, from both sides, or somebody finds none.
            let pick: number[]; if (!way) pick = [free[free.length - 1]![1]]; else if (tight) pick = i % 2 ? [free[0]![0], free[free.length - 1]![1]] : [free[free.length - 1]![1], free[0]![0]]; else { const spots: [number, number][] = []; for (const [l, r] of free) for (let j = 0; j <= 4; j++) { const x = l + ((r - l) * j) / 4; let near = Math.min(x - zone[0], zone[2] - x) * 0.8; for (const p of out) near = Math.min(near, Math.hypot(p.x - x, (p.y - y) * 1.25)); spots.push([x, near]); } spots.sort((m, n) => n[1] - m[1]); pick = [spots[0]![0], spots[spots.length >> 1]![0], spots[spots.length - 1]![0]]; }
            for (const x of pick) { const n = taken.length, put: Put = { k: q, x, y, wide: o.s, name: o.nw ? name(q, o.s, o.nw, side) : null, own }; take(put); out.push(put); if (go(i + 1)) return true; out.pop(); taken.length = n; if (levels < 0) return false; }
          }
          return false;
        };
        return go(0) ? out : null;
      };
      /** Many in a small sky: rows first, from the highest to the lowest, because rows find the most room. Afterwards nobody sees them. */
      const shelves = (k: number, rope: number, named: Set<Kite>): Put[] | null => {
        const who = [...[...ups].reverse(), ...downs].map((q) => one(q, k, named.has(q))), out: Put[] = []; let best: Put[] | null = null, least = Infinity, tries = 90;
        const go = (i: number, y: number, off: number) => {
          if (--tries < 0 || off >= least) return; if (i >= who.length) { taken.length = 0; out.forEach(take); const n = out.length; for (const q of lost) { const o = one(q, k, named.has(q)); let found = false; for (let at = zone[3] - o.d - 1; at > zone[1] + o.u && !found; at -= 6) { const free = gaps(at, o.own); if (!free.length) continue; found = true; const put: Put = { k: q, x: free[free.length - 1]![1], y: at, wide: o.s, name: o.nw ? name(q, o.s, o.nw, 1) : null, own: o.own }; take(put); out.push(put); } if (!found) { out.length = n; return; } } best = out.map((p) => ({ ...p })); least = off; out.length = n; return; }
          for (const y0 of [y, ...edges.filter((e) => e > y && e < y + 70)]) { let fits = 0; for (let n = Math.min(who.length - i, 6); n > 0 && fits < 3; n--) {
            const row = who.slice(i, i + n), split = row.findIndex((o) => o.q.what.up! < 0), U = Math.max(...row.map((o) => o.u)), at = row.map((o, j) => ({ o, y: y0 + U + j * 2 + (split > 0 && j >= split ? 10 : 0) })), low = Math.max(...at.map((p) => p.y + p.o.d)); if (low > zone[3]) continue;
            // Side by side in an order of their own, so that they do not change places whenever a number does.
            at.sort((m, q) => m.o.q.phase - q.o.q.phase); const xs: number[] = []; if (beside(at.map((p) => p.o), at.map((p) => p.y), 5, xs) < n) continue; fits++; let more = 0; at.forEach((p, j) => { more += Math.abs(p.y - height(p.o.q.what.up!, rope)); out.push({ k: p.o.q, x: xs[j]!, y: p.y, wide: p.o.s, name: p.o.nw ? name(p.o.q, p.o.s, p.o.nw, 1) : null, own: p.o.own }); }); go(i + n, low + 3, off + more); out.length -= n;
          } }
        };
        go(0, zone[1], 0); return best;
      };
      /** Everybody has room. Now each goes as near to its true height as the others let it, and they spread out sideways, as people do on a meadow. */
      const loosen = (out: Put[], rope: number) => {
        for (let pass = 0; pass < 6; pass++) for (const p of out) {
          const up = p.k.what.up; if (up === null) continue; taken.length = 0; for (const o of out) if (o !== p) take(o); let hi = zone[1] - Math.min(...p.own.map((c) => c[1])), lo = zone[3] - Math.max(...p.own.map((c) => c[3])); if (up < 0) hi = Math.max(hi, rope + 5); else lo = Math.min(lo, rope - (up ? 5 : 0)); for (const o of out) { const v = o.k.what.up; if (o === p || v === null || alike(v, up)) continue; if (v > up) hi = Math.max(hi, o.y + 1); else lo = Math.min(lo, o.y - 1); }
          const want = hi < lo ? clamp(height(up, rope), hi, lo) : p.y; for (const f of [1, 0.6, 0.3, 0.12]) { const y = p.y + (want - p.y) * f; if (Math.abs(y - p.y) < 0.5) break; let x = NaN, near = 60; for (const [l, r] of gaps(y, p.own)) { const q = clamp(p.x, l, r); if (Math.abs(q - p.x) < near) { near = Math.abs(q - p.x); x = q; } } if (x === x) { p.x = x; p.y = y; break; } }
          let best = -1, x = p.x; for (const [l, r] of gaps(p.y, p.own)) for (let j = 0; j <= 6; j++) { const q = l + ((r - l) * j) / 6; let near = Math.min(q - zone[0], zone[2] - q) * 0.9; for (const o of out) if (o !== p) near = Math.min(near, Math.hypot(o.x - q, (o.y - p.y) * 1.25)); if (near > best) { best = near; x = q; } } p.x = x;
        }
      };
      // First as large as they may be, and all with their names. Then smaller. Then the last of the page's list do without a name in the sky.
      const rope0 = a + (b - a) * share; for (let n = all.length; !done.length && n >= 0; n--) { const named = new Set(all.slice(0, n)); for (let k = most; !done.length && k > (n ? 0.58 : 0.25); k *= 0.93) { for (const e of wide ? [0, -0.09, 0.09] : [0]) if (!done.length) { line = a + (b - a) * clamp(share + e, 0.16, 0.86); done = attempt(k, line, named, false) ?? []; } if (!done.length) { line = rope0; done = shelves(k, rope0, named) ?? []; } if (!done.length && wide) done = attempt(k, rope0, named, true) ?? []; } }
      // The rope hangs between the last one that rose and the first one that fell.
      let high = zone[1], low = zone[3]; for (const p of done) { const up = p.k.what.up; if (up === null) continue; if (up >= 0) high = Math.max(high, p.y + (up ? 5 : 0)); else low = Math.min(low, p.y - 5); } line = high <= low ? clamp(line, high, low) : (high + low) / 2; loosen(done, line); cords.push(line);
      // A change that nobody knows is not "no change": it never hangs at the height of the rope. If there is no other room for it, only the list has it.
      const beyond = (y: number, s: number) => Math.abs(y - line) > s * 0.62 + 6; done = done.filter((p) => {
        if (p.k.what.up !== null || beyond(p.y, p.wide)) return true; taken.length = 0; for (const o of done) if (o !== p) take(o);
        for (const named of p.name ? [true, false] : [false]) { const own = named ? p.own : takes(p.k, p.wide, 0, 1), u = -Math.min(...own.map((c) => c[1])), d = Math.max(...own.map((c) => c[3])); for (let y = zone[3] - d - 1; y > zone[1] + u; y -= 4) { const free = beyond(y, p.wide) ? gaps(y, own) : []; if (!free.length) continue; p.own = own; if (!named) p.name = null; p.x = free[free.length - 1]![1]; p.y = y; return true; } } return false;
      });
    }
    // From the page into the world.
    for (const k of all) {
      const p = done.find((q) => q.k === k), first = k.y.x < -50; k.hangs = rows || k.what.up === null; if (!p) { k.out = true; k.wide.to = 0; if (first) { k.x.jump(0.6); k.y.jump(FLOOR + 1); k.wide.jump(); } this.points.delete(k.id); this.points.delete(`name:${k.id}`); this.touch.delete(k.id); continue; }
      const unit = this.there(p.x, p.y, k.z, V), hidden = k.out; k.out = false; k.x.to = V.x; k.y.to = V.y; k.wide.to = p.wide / unit; if (hidden) { k.x.jump(); k.y.jump(); } else if (first) { if (this.t0 < 0.5 || !this.me) { k.x.jump(); k.y.jump(); k.wide.jump(); } else { k.x.x = V.x * 0.3 + 0.25; k.y.x = FLOOR + 0.35; } }
      if (!k.blank) { this.points.set(k.id, k.mid); this.touch.set(k.id, { at: k.mid, r: Math.max(k.wide.to * 0.62, 0.12) }); } if (p.name) { k.nx = p.name[0] / unit; k.ny = p.name[1] / unit; this.points.set(`name:${k.id}`, k.name); } else this.points.delete(`name:${k.id}`);
    }
    for (let i = 0; i < 3; i++) { const y = cords[i]; if (y === undefined) { this.ropeY[i]!.w = 3; continue; } this.there(0, y, -1.95, V); this.ropeY[i]!.to = V.y; if (this.t0 < 0.5 || !this.me || this.ropeA[i]! < 0.02) this.ropeY[i]!.jump(); } this.cords = this.lit && !all.length ? 0 : cords.length;
    if (!rows) { this.there(wide ? him + px * 0.3 : 6, line, -1.95, V); this.ends[0]!.copy(V); this.there(w - 8, line, -1.95, V); this.ends[1]!.copy(V); this.points.set("line", this.ends[0]!); this.points.set("line:right", this.ends[1]!); } else { this.points.delete("line"); this.points.delete("line:right"); }
    this.there(0, 0, 0.1, V); this.left.position.set(V.x - 0.12, V.y + (wide ? 0.06 : 0.1), 0.1); this.there(w, 0, -0.1, V); this.right.position.set(V.x + 0.12, V.y + (wide ? 0.02 : 0.12), -0.1); this.there(w, h, 0.5, V); this.under.position.set(V.x + 0.05, V.y - (wide ? -0.02 : 0.1), 0.5); const big = wide ? 1.35 : 0.8; this.left.scale.setScalar(big); this.right.scale.setScalar(big); this.under.scale.setScalar(wide ? 1.3 : 0.8);
  }
  private cords = 0; private readonly ropeA = [0, 0, 0]; private readonly ends = [new Vector3(), new Vector3()];

  // ── a finger, a leap ──────────────────────────────────────────────────
  /** It swings when it is touched, or when the page points at its row. */
  poke(id: string) { const k = this.kites.get(id); if (!k || k.going || k.out) return; k.swing.v += k.shape === KITE ? 5 : 3.6; this.look.set(k.mid.x, k.mid.y, 0.9); this.lookAt = 2.2; }
  /** A leap from the rail to a lantern's string, a moment in the air, and back on the planks. One that hangs lower than the rail is landed on instead. The promise ends when it is caught. */
  catch(id: string): Promise<void> {
    const me = this.me, k = this.kites.get(id), stage = this.t.stage; if (!me || !k || k.going || k.out || this.film || this.spot === "coin" || this.strip || this.t.calm()) return Promise.resolve();
    return new Promise((done) => {
      const self = this, at0 = this.where, yaw = at0?.yaw ?? YAW, home = new Vector3(...(at0?.at ?? [0, FLOOR + 0.5, 0])), root = me.root, hold = new Vector3(), was = root.rotation.y, run: { film: Film | null } = { film: null }, move = (secs: number, f: (q: number) => void, curve?: (q: number) => number) => run.film?.tween(secs, f, curve);
      const [up, down] = REACH[k.shape]!, under = k.shape === KITE ? 0.56 : down, below = k.y.to - under * k.wide.to - 0.6 < FLOOR + 0.42, dip = new Spring(0, 0, 9, 0.35); let last = 0;
      /** The place on the string for the hand, or on top of the lantern for the boots. The string runs past one side of the head. */
      const grip = () => { hold.set(k.mid.x, below ? k.mid.y + up * k.wide.x * 0.9 : k.mid.y - under * k.wide.x - 0.05, k.mid.z); /* in front of every other lantern, on the same line of sight */ const eye = stage.cam.position, f = (eye.z + 1.1) / (eye.z - hold.z); return hold.sub(eye).multiplyScalar(f).add(eye); }, put = (p: Vector3) => (below ? p.set(hold.x, hold.y + 0.5, hold.z) : p.set(hold.x + 0.185 + k.swing.x * 0.12, hold.y - 0.56, hold.z - 0.09)), at = new Vector3();
      const s: Script = (function* (): Script {
        self.look.set(k.mid.x, k.mid.y, 0.9); self.lookAt = 9; me.feel("bright"); void me.play("jumpUp", { soft: 0.08, speed: 1.35 }); yield 0.2; const turn = below ? 0.5 : 0.12; move(0.24, (q) => { root.rotation.y = was + (turn - was) * q; });
        void me.play("air", { soft: 0.12 }); const from = root.position.clone(), far = from.distanceTo(put(at.copy(grip()))), rise = clamp(0.32 + far * 0.055, 0.36, 0.56), arc = 0.2 + far * 0.05;
        move(rise, (q) => { grip(); put(at); root.position.set(from.x + (at.x - from.x) * q, from.y + (at.y - from.y) * q + Math.sin(q * Math.PI) * arc, from.z + (at.z - from.z) * q); if (!below && q > 0.45) me.hand("R", hold, (q - 0.45) / 0.55); }, (q) => q * (2 - q) * 0.4 + q * 0.6); yield rise - 0.06; if (!below) me.close("R", 1); else void me.play("land", { soft: 0.06, speed: 1.3 }); yield 0.06;
        k.swing.v += below ? 1.4 : 3.2; dip.v = 0.9; done(); last = 0; const stay = below ? 0.42 : 0.95; move(stay, (q) => { const t = q * stay; dip.to = below ? 0.05 : 0.1; dip.step(Math.max(0, t - last)); last = t; self.dip = { id, much: dip.x }; grip(); root.position.copy(put(at)); if (!below) { root.rotation.z = k.swing.x * 0.42; me.hand("R", hold, 1); } }, (q) => q); yield stay;
        me.hand("R", null); me.close("R", 0); self.dip = null; k.swing.v -= 2.2; void me.play("air", { soft: 0.1 }); const p = root.position.clone(), back = clamp(0.4 + p.distanceTo(home) * 0.05, 0.44, 0.62); move(back, (q) => { root.position.set(p.x + (home.x - p.x) * q, p.y + (home.y - p.y) * q * (below ? 1 : q) + Math.sin(q * Math.PI) * (below ? 0.5 : 0.22), p.z + (home.z - p.z) * q); root.rotation.z *= 1 - q; root.rotation.y += (yaw - root.rotation.y) * q * 0.2; }, (q) => q); yield back; void me.play("land", { soft: 0.05, speed: 1.5 }); stage.shake(0.4); yield 0.4;
      })();
      const film = (run.film = new Film(s, 4)); this.film = film; film.later(() => { this.film = null; this.dip = null; me.hand("R", null); me.close("R", 0); root.rotation.z = 0; if (this.me === me && this.where === at0 && this.spot !== "coin") { root.position.copy(home); void me.play("lean", { soft: 0.3 }); me.feel("bright"); } this.lookAt = 1.4; done(); });
    });
  }
  private dip: { id: string; much: number } | null = null;

  // ── every picture ─────────────────────────────────────────────────────
  step(dt: number) {
    const { stage } = this.t, cam = stage.cam.position; this.t0 += dt; const t = this.t0, g = stage.goal; if (`${g.w}|${g.h}|${g.y}` !== this.room && this.spot !== "coin" && !this.strip) this.layout(); const near = cam.x - stage.half(4) < 3.8;
    this.tree.visible = this.left.visible = this.right.visible = this.under.visible = near; this.slope.group.visible = cam.x + stage.half(2) > COIN - this.slope.W / 2 - 1.4; this.far.position.set(cam.x, cam.y, -16); const sea = (this.far.material as ShaderMaterial).uniforms, out = (cam.z + 16) / (cam.z - SUN.z); sea.uAside!.value = cam.x; sea.uGlowAt!.value.set((SUN.x - cam.x) * out, (SUN.y - cam.y) * out); sea.uRise!.value = smooth(3.2, 7.4, cam.y); sea.uQuiet!.value = smooth(COIN - 6, COIN - 1, cam.x);
    this.film?.step(dt); this.slope.step(dt, this.t.calm()); const hung = near && !this.strip; let shown = hung;
    for (const k of this.kites.values()) {
      k.wait -= dt; if (k.going) { k.y.to = k.y.x + 1.2; k.wide.to = 0.0; k.burn.to = 0; if (k.wide.x < 0.02) { this.drop(k); continue; } } else if (k.wait <= 0) k.burn.to = this.lit ? [0, 0.42, 0.72, 1][k.what.light]! : 0;
      const wide = k.wide.step(dt), still = this.lit || k.what.up !== null ? 1 : 0.3, u = 1 / Math.max(60, stage.unit), sway = 3 * u * still, a = Math.sin(t * 0.83 + k.phase) * sway, b = Math.sin(t * 0.61 + k.phase * 1.7) * sway, dip = this.dip?.id === k.id ? this.dip.much : 0, kite = k.shape === KITE, swing = k.swing.step(dt); k.much.value = k.burn.step(dt); k.fly.value = kite ? 0.4 + 0.6 * still : 1;
      const x = k.x.step(dt) + a + (k.hangs ? swing * 0.05 : swing * 0.1), y = k.y.step(dt) + b - dip; k.root.position.set(x, y, k.z); k.root.scale.setScalar(Math.max(0.001, wide)); k.root.rotation.set(kite ? -0.16 : 0.02, kite ? 0.18 * Math.sin(t * 0.5 + k.phase) : 0.35 * Math.sin(t * 0.21 + k.phase), swing * (k.hangs ? 0.34 : 0.26) + (kite ? 0.1 * Math.sin(t * 0.9 + k.phase) * still : 0.035 * Math.sin(t * 0.83 + k.phase + 0.6) * still)); k.root.visible = shown;
      const [up, down] = REACH[k.shape]!; k.mid.set(x, y, k.z); k.name.set(k.x.x + k.nx, k.y.x - k.ny, k.z); const f = this.strings.from[k.n]!, to = this.strings.to[k.n]!, seen = shown && !k.out ? (k.going ? clamp(wide * 5) : 1) : 0;
      // Whoever is not in the list any more has been let go: it flies off with its string.
      if (k.going) { f.set(x, y - (kite ? -0.1 : down - 0.12) * wide, k.z + (kite ? 0.03 : 0), seen); to.set(x - 0.05 + 0.05 * Math.sin(t * 2.2 + k.phase), y - down * wide - 0.4, k.z, 0.04); }
      else if (k.hangs) { f.set(x, y + up * wide * 0.96, k.z, seen); const rope = this.lit && k.what.up === null && this.cords === 1 ? y + 6 : this.over(y); to.set(x, rope, this.cords ? -1.95 : k.z, 0); }
      else { const q = YAW + 0.62 - ((k.n * 0.618) % 1) * 1.5; f.set(x, y - (kite ? -0.1 : down - 0.12) * wide, k.z + (kite ? 0.03 : 0), seen); to.set(STEM.x + Math.sin(q + 0.55) * (R - 0.05), FLOOR + RAIL, STEM.z + Math.cos(q + 0.55) * (R - 0.05), 0.10); }
      this.glows.put(k.n, x, y - 0.04 * wide, k.z - 0.06, wide * (0.95 + 0.75 * k.much.value), k.colour, shown ? (k.shape === KITE ? 0.24 : 0.62) * k.much.value * k.much.value : 0);
    }
    this.glows.done(); shown = this.cords > 0 && hung; for (let i = 0; i < 3; i++) { const m = this.ropes[i]!, /* on the way to a coin it is gone before its end comes into the picture */ on = shown && this.spot !== "coin" && i < this.cords ? (this.points.has("line") ? 0.92 : 0.4) : 0; this.ropeA[i]! += (on - this.ropeA[i]!) * Math.min(1, dt * (on ? 3 : 14)); m.position.set(0.9, this.ropeY[i]!.step(dt), -1.95); (m.material as ShaderMaterial).uniforms.uA!.value = this.ropeA[i]; m.visible = this.ropeA[i]! > 0.01; }
    // Where they look: from lantern to lantern, now and then at you; over the list, down at it.
    if (this.me && !this.film) { this.lookAt -= dt; if (this.spot === "list") this.look.set(0.5 + 0.3 * Math.sin(t * 0.4), FLOOR - 0.6, 2.2); else if (this.lookAt <= 0) { const all = [...this.kites.values()].filter((k) => !k.going), k = all[Math.floor(((Math.sin(t * 12.9) + 1) / 2) * all.length)]; this.lookAt = 1.8 + ((t * 7.3) % 1) * 2.4; if (k && (t * 3.7) % 1 < 0.78) this.look.set(k.mid.x, k.mid.y, 1.0); else if ((t * 1.9) % 1 < 0.5) this.look.copy(cam); else this.look.set(2.2, FLOOR + 2, 0.8); } }
  }
  /** The nearest cord over something that hangs in a row. */
  private over(y: number) { let best = y + 6; for (let i = 0; i < this.cords; i++) { const q = this.ropeY[i]!.x; if (q > y && q < best) best = q; } return best; }
}
// ── one coin ────────────────────────────────────────────────────────────
type Land = NonNullable<Facts["land"]>; type Col = { x: number; e: number[]; /** where its sheets were until now */ o?: number[]; t: number[] };
/** The sheets of paper from the ridge to the foot. Only the ridge is a price. */
const LAYERS = ["#b35589", "#873e7e", "#5e2d6f", "#3b1c56"];
/** How far in front of the land's face somebody walks: a leg less, and it would be inside the hill. */
const FRONT = 0.17;
/** A land is remembered as numbers: at this many places from left to right its four sheets and what the boots find there, and last the sheets beyond its two ends. */
const PLACES = 240, NONE = new Float32Array(0);
/** One of the five numbers at a place between 0 and 1. */
const lie = (a: Float32Array, at: number, k: number) => { const q = clamp(at) * PLACES, i = Math.min(PLACES - 1, Math.floor(q)), u = a[i * 5 + k]!; return u + (a[i * 5 + 5 + k]! - u) * (q - i); };
/** The country beyond an end, from there (0) to where nobody sees it any more (1): lower and lower. */
const beyond = (c: number, d: number, q: number) => { const b = c * (1 - q * q * 0.75) - 0.02 * Math.sin(q * 9); return [b, b, b, Math.min(b - 0.05, d * (1 - q * 0.4))]; };
/** One coin's closing prices as a piece of country, cut out of paper. The bright ridge is the price and nothing else is. */
class Slope {
  readonly group = new Group(); W = 4.6;
  private readonly hill: Mesh; private readonly mist: Mesh; /** how wide the land was when the flags were planted */ private wide = 4.6; private readonly poles: { root: Group; x: number; /** its place from left to right, whatever the width */ q: number; /** where its foot is */ y: number; /** how far from there it was, to the side and in height */ dx: number; dy: number; top: Vector3; grow: Spring; id: string; tall: number; /** A cloth turns with the wind, a board does not. */ cloth: boolean }[] = []; private t = 0; private readonly cloth: [BufferGeometry, BufferGeometry]; private readonly dyes: ShaderMaterial; private readonly ink: ShaderMaterial;
  private readonly u = { uShow: { value: -99 }, uFog: { value: 1 }, uWave: { value: 1 } }; private high = 1.3; private low = 0.4; private room = ""; private land: Land | null = null; private n = 0; private h = new Float32Array(0); private m = new Float32Array(0);
  private me: Actor | null = null; private stand: Stand | null = null; private x = 0; private v = 0; private on = false; private first = true; private fog = 1; private air = 0; private sunk = 0;
  /** How the land lies, and how it lay before. The new one rises and falls out of the old one: `wave` goes from 0 to 1, `rolls` is how much of the old one is still seen. */
  private lies = NONE; private lay = NONE; private wave = 1; private rolls = 0; private readonly sees = new Vector3(); private show = 9;
  readonly from = new Vector3(); readonly to = new Vector3(); readonly foot = new Vector3(); readonly hi = new Vector3(); readonly lo = new Vector3();
  constructor(light: Light, air: Air) {
    const own = Object.fromEntries(LAYERS.map((c, i) => [`uL${i}`, { value: new Color(c) }])), m = new ShaderMaterial({ uniforms: { ...light.u, ...air.u, ...own, uShow: this.u.uShow, uWave: this.u.uWave, uRidge: { value: new Color("#ffe3ae") }, uDust: { value: new Color("#f2b98f") }, uFibre: { value: new Color("#fff1de") }, uTip: { value: new Color("#ffb37c") } }, side: DoubleSide,
      vertexShader: /* glsl */ `attribute vec4 aE, aO, aT; uniform float uShow, uTime, uWave; varying vec4 vE, vT; varying vec2 vP; varying float vZ;
        void main(){ vec3 p = position; vec4 e = mix(aO, aE, uWave); if (p.y > -0.69) p.y += e.x - aE.x; vE = e; vT = aT; vP = p.xy; vZ = p.z; float k = clamp((uShow - p.x) / 0.9, 0.0, 1.0), q = 1.0 - k; k = 1.0 - q * q * (1.0 - 1.6 * k); p.y -= (1.0 - k) * (e.x + 0.7); if (aT.w > 2.5) p.x += (p.y - e.x) * (0.35 * sin(uTime * 1.3 + p.x * 2.2) + 0.22 * sin(uTime * 2.9 + p.x * 7.0)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `${BUMPS} uniform vec3 uL0, uL1, uL2, uL3, uRidge, uDust, uFibre, uTip; uniform float uGrey; varying vec4 vE, vT; varying vec2 vP; varying float vZ;
        float torn(float side, float y) { return 0.015 + 0.055 * bumps(vec2(y * 6.0, side)) + 0.022 * bumps(vec2(y * 27.0, side + 3.0)); }
        void main(){ float y = vP.y, aa = fwidth(vP.y) + 1e-5; vec3 c; float layer = 0.0;
          if (y < vE.y) layer = 1.0; if (y < vE.z) layer = 2.0; if (y < vE.w) layer = 3.0;
          float t = min(vT.x - torn(1.0, y), vT.y - torn(5.0, y)); if (t < 0.0) discard;
          if (vT.w > 2.5) { c = mix(uL0 * 0.9, uTip, clamp((y - vE.x) * 13.0, 0.0, 1.0)); }
          else if (vT.w > 1.5) { float f = -vZ / 0.36; c = mix(uDust * 1.06, uL0 * 1.25, smoothstep(0.55, 0.62, f + (bumps(vec2(vP.x * 9.0, 2.0)) - 0.5) * 0.3)); c *= 0.94 + 0.12 * bumps(vec2(vP.x * 26.0, vZ * 40.0)); }
          else {
            float edge = layer < 0.5 ? vE.x : layer < 1.5 ? vE.y : layer < 2.5 ? vE.z : vE.w, next = layer < 0.5 ? vE.y : layer < 1.5 ? vE.z : layer < 2.5 ? vE.w : -9.0, d = edge - y;
            c = layer < 0.5 ? uL0 : layer < 1.5 ? uL1 : layer < 2.5 ? uL2 : uL3; c *= 1.0 + 0.34 * exp(-d * 6.0); c *= 0.95 + 0.10 * bumps(vP * vec2(18.0, 34.0));
            // Every sheet throws a soft shadow on the one behind it, and shows its own cut edge.
            c *= mix(0.62, 1.0, smoothstep(0.0, 0.085, y - next)); if (layer > 0.5) c = mix(c * 1.55 + vec3(0.02, 0.006, 0.012), c, smoothstep(0.007, 0.007 + aa, d));
            if (vT.z > 0.5 && layer < 0.5) { c = mix(uRidge, c, smoothstep(0.026, 0.026 + aa, d + 0.006 * (bumps(vec2(vP.x * 22.0, 4.0)) - 0.5))); }
          }
          float fibre = 1.0 - smoothstep(0.0, aa, t - 0.012 - 0.024 * bumps(vec2(y * 19.0, vT.x > vT.y ? 8.0 : 2.0))); if (vT.w < 2.5) c = mix(c, uFibre * (0.80 + 0.2 * bumps(vP * 60.0)), fibre);
          float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(c, vec3(g), uGrey), 1.0); ${OUT} }` });
    this.hill = new Mesh(new BufferGeometry(), m); this.hill.frustumCulled = false;
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mist = new Mesh(g, new ShaderMaterial({ uniforms: { ...air.u, uMuch: this.u.uFog }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide, vertexShader: "varying vec2 vP; varying float vY, vX; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xy; vY = position.y; vX = position.x; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: /* glsl */ `${BUMPS} uniform float uMuch, uTime, uGrey; varying vec2 vP; varying float vY, vX; void main(){ float a = 0.0; vec3 c = vec3(0.0); for (int i = 0; i < 3; i++) { float f = float(i), s = 1.1 - 0.2 * f; vec2 q = vec2(vP.x * s + uTime * (0.10 + 0.05 * f) + f * 7.0, f * 5.0); float top = 0.86 - 0.23 * f + (bumps(q) - 0.5) * 0.26 + (bumps(q * 2.7) - 0.5) * 0.12 + (bumps(q * 6.1) - 0.5) * 0.05, in1 = smoothstep(0.0, 0.012, top - vY); vec3 k = mix(mix(vec3(0.72, 0.26, 0.34), vec3(0.42, 0.13, 0.32), f * 0.5), vec3(0.98, 0.52, 0.42), (1.0 - smoothstep(0.0, 0.05, top - vY)) * (0.9 - 0.3 * f)); float b = in1 * (0.55 + 0.17 * f); c = mix(c, k, b); a = b + a * (1.0 - b); } a *= uMuch * (1.0 - smoothstep(0.30, 0.47, abs(vX))); float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(c, vec3(g), uGrey), 1.0); ${OUT} gl_FragColor = vec4(gl_FragColor.rgb * a, a); }` })); this.mist.frustumCulled = false; this.mist.renderOrder = 3;
    this.dyes = paint(light, air, { fog: 0 }); this.ink = inkLine(light, air, 1.3); this.group.add(this.hill, this.mist);
    // A settled entry flies a cloth. One that was only practice is a board on a stake, with a dashed line for a rim.
    const real = new Shape(0.002); real.stick(0.013, 0.010, 0.62, "#f2d7a8", 7, 2); real.down(0, 0.632, 0).ball(0.024, "#ffc93c", 8, 6).up(); real.sheet(12, 4, (u, v) => { const fold = 0.021 * Math.sin(u * 7.4 + 0.3) * Math.min(1, u * 2.4); return [0.012 + u * (0.315 - 0.085 * (1 - Math.abs(2 * v - 1)) * u * u), 0.605 - v * 0.18 * (1 - 0.12 * u) + fold - 0.03 * u, 0.02 * Math.cos(u * 7.4 + 0.3) * u]; }, ((p: Vector3) => { const u = (p.x - 0.012) / 0.315, top = 0.605 + 0.021 * Math.sin(u * 7.4 + 0.3) * Math.min(1, u * 2.4) - 0.03 * u - p.y; return top < 0.05 ? (Math.cos(u * 7.4 + 0.3) < -0.35 ? "#f3d59c" : "#fff0c4") : Math.cos(u * 7.4 + 0.3) < -0.35 ? "#ee9a26" : "#ffb838"; }) as unknown as string, { sway: (p) => Math.max(0, p.x) * 3.4 });
    const wood = new Shape(0.004); wood.stick(0.015, 0.012, 0.6, "#8a5a4a", 6, 2); wood.down(0.145, 0.52, 0.012).box(0.26, 0.16, 0.022, ((p: Vector3) => (Math.sin(p.y * 90 + Math.sin(p.x * 22) * 0.7) > 0.72 ? "#8a5a4a" : "#b98566")) as unknown as string, 5).up(); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) wood.down(0.045 + i * 0.05, 0.52 + e * 0.062, 0.026).box(0.026, 0.009, 0.004, "#5d3a3a").up(); this.cloth = [real.geometry(), wood.geometry()];
  }
  /** Measures the picture: how wide the land may be, and how high. Whoever walks there must fit over the highest price, and on a phone the ridge stays under the `words` in the sky. */
  shot(g: { w: number; h: number }, wide: boolean, words: number): Shot {
    const { w, h } = g, px = wide ? clamp(h * 0.17, 100, 150) : clamp(h * 0.245, 62, 96), side = wide ? 58 : 21, top = wide ? 150 : Math.round(Math.max(Math.min(98, h * 0.33), words + 24 - 1.1 * px)), key = `${w}|${h}|${top}`, low = (wide ? 0.15 : 0.1) * h, eye = 0.6;
    if (key !== this.room) { this.room = key; const was = this.W; this.W = (w - side * 2) / px; this.x *= this.W / was; this.low = low / px; this.high = Math.max(0.55, (h - top - low) / px - 1.1); this.build(); }
    return { at: [COIN, FLOOR + (eye * h) / px, 0], tall: h / px, pitch: 0, low: 1 - eye };
  }
  // ── the prices ────────────────────────────────────────────────────────
  private at(i: number) { return this.n > 1 ? (i / (this.n - 1) - 0.5) * this.W : 0; }
  private index(x: number) { return this.n > 1 ? clamp(x / this.W + 0.5) * (this.n - 1) : 0; }
  private known(i: number) { return i >= 0 && i < this.n && this.h[i]! >= 0; }
  /** The ridge at a place, or -1 where nobody knows a price. Between two prices it never rises over the higher or falls under the lower one. */
  private ridge(q: number) {
    const i = Math.min(this.n - 1, Math.floor(q + 1e-4)), t = q - i, a = this.h[i]!; if (t < 1e-3) return a; if (a < 0) return t > 0.999 && this.known(i + 1) ? this.h[i + 1]! : -1; if (!this.known(i + 1)) return -1; const b = this.h[i + 1]!, t2 = t * t, t3 = t2 * t;
    return a * (2 * t3 - 3 * t2 + 1) + this.m[i]! * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + this.m[i + 1]! * (t3 - t2);
  }
  /** What the boots find there: the ridge a little smoothed, and over a hole the way a leap goes. */
  private ground(x: number) {
    if (!this.n) return this.perch(x); const q = this.index(x), y = this.ridge(q); if (y >= 0) { let s = y * 2, k = 2; for (let e = -0.09; e < 0.1; e += 0.045) { const w = this.ridge(this.index(x + e)); if (w >= 0) { s += w; k++; } } return s / k; }
    let a = Math.floor(q), b = Math.ceil(q); while (a >= 0 && !this.known(a)) a--; while (b < this.n && !this.known(b)) b++; if (a < 0) return this.h[b] ?? this.low; if (b >= this.n) return this.h[a]!; const t = (q - a) / (b - a), wide = this.at(b) - this.at(a); return this.h[a]! + (this.h[b]! - this.h[a]!) * t + 4 * t * (1 - t) * (0.24 + 0.2 * wide);
  }
  private perch(x: number) { const k = (x + this.W / 2 - 0.62) / 0.85; return this.low * 0.5 + (this.low * 0.5 + this.high * 0.12) * Math.exp(-k * k); }
  tell(land: Facts["land"], points: Map<string, Object3D | Vector3>, touch: Map<string, { at: Object3D | Vector3; r: number }>) {
    const some = land && land.line.some((p) => p) ? land : null, was = this.land; for (const p of this.poles) { points.delete(p.id); touch.delete(p.id); } const mark = () => { for (const p of this.poles) { points.set(p.id, p.top); touch.set(p.id, { at: p.top, r: 0.2 }); } };
    if (some && was && some.id === was.id && some.line.length === was.line.length && some.flags.length === was.flags.length && some.flags.every((f, i) => { const o = was.flags[i]!; return f.id === o.id && f.t === o.t && f.practice === o.practice; }) && some.line.every((p, i) => p?.v === was.line[i]?.v)) { this.land = some; mark(); return; }
    this.land = some; if (!some || some.id !== was?.id) this.lies = NONE; this.build(); if (!some || some.id !== was?.id) { this.first = true; this.show = -this.W / 2 - 0.2; for (const p of this.poles) p.grow.jump(0); if (some) { this.x = this.at(this.end(1)); this.v = 0; } }
    for (const [k, p] of [["from", this.from], ["to", this.to], ["foot", this.foot], ["hi", this.hi], ["lo", this.lo]] as const) if (some || k === "foot") points.set(k, p); else points.delete(k); mark();
  }
  /** The first price that is known, from the left or from the right. */
  private end(way: 1 | -1) { let i = way > 0 ? 0 : this.n - 1; while (i >= 0 && i < this.n && !this.known(i)) i += way; return clamp(i, 0, Math.max(0, this.n - 1)); }
  private build() {
    // What can be seen at this moment, also in the middle of a change, is what the next land comes out of.
    const was = this.lies, lay = this.lay; if (lay.length) for (let i = 0; i < was.length; i++) was[i] = was[i]! + (lay[i]! - was[i]!) * this.rolls;
    const line = this.land?.line ?? [], n = (this.n = line.length), W = this.W, seen = line.filter((p) => p) as { t: number; v: number }[], lo = Math.min(...seen.map((p) => p.v)), hi = Math.max(...seen.map((p) => p.v)); this.h = new Float32Array(n); this.m = new Float32Array(n);
    for (let i = 0; i < n; i++) { const p = line[i]; this.h[i] = p ? this.low + this.high * (hi > lo ? (p.v - lo) / (hi - lo) : 0.5) : -1; }
    for (let i = 0; i < n; i++) { if (!this.known(i)) continue; const a = this.known(i - 1) ? this.h[i]! - this.h[i - 1]! : null, b = this.known(i + 1) ? this.h[i + 1]! - this.h[i]! : null; this.m[i] = a === null ? (b ?? 0) : b === null ? a : a * b <= 0 ? 0 : (2 * a * b) / (a + b); }
    const old = n && was.length ? was : null, before = (x: number) => (old ? [0, 1, 2, 3].map((k) => lie(old, x / W + 0.5, k)) : undefined), pos: number[] = [], e4: number[] = [], o4: number[] = [], t4: number[] = [], ix: number[] = [], put = (x: number, y: number, z: number, e: readonly number[], t: readonly number[], o: readonly number[] = e) => { pos.push(x, y, z); e4.push(e[0]!, e[1]!, e[2]!, e[3]!); o4.push(o[0]!, o[1]!, o[2]!, o[3]!); t4.push(t[0]!, t[1]!, t[2]!, t[3]!); return pos.length / 3 - 1; };
    // The sheets in front follow the ridge, but calmer and calmer.
    const full = Array.from({ length: 241 }, (_, i) => { const q = (i / 240) * Math.max(0, n - 1), y = n ? this.ridge(q) : 0; if (!n || y >= 0) return y; let a = Math.floor(q), b = Math.ceil(q); while (a >= 0 && !this.known(a)) a--; while (b < n && !this.known(b)) b++; const u = a < 0 ? this.h[b]! : this.h[a]!, w = b >= n ? this.h[a]! : this.h[b]!; return a < 0 || b >= n ? (a < 0 ? w : u) : u + ((w - u) * (q - a)) / (b - a); }), read = (x: number) => { const q = clamp(x / W + 0.5) * 240, i = Math.min(239, Math.floor(q)); return full[i]! + (full[i + 1]! - full[i]!) * (q - i); };
    const flat = (x: number, r: number) => { let s = 0, k = 0; for (let j = -12; j <= 12; j++) { const w = 1 - Math.abs(j) / 13; s += read(x + (j / 12) * r) * w; k += w; } return s / k; }, wave = (x: number, f: number, p: number) => 0.5 + 0.5 * Math.sin(x * f + p) * Math.cos(x * f * 0.43 + p * 2);
    const s = this.high, sheets = (x: number, top: number): number[] => { const a = Math.min(top - 0.075, flat(x, 0.3) - 0.10 - 0.10 * s * (0.35 + 0.65 * wave(x, 2.6, 1))), b = Math.min(a - 0.06, flat(x, 0.9) * 0.86 - 0.14 * s - 0.12 * wave(x, 1.9, 4)), c = Math.min(b - 0.06, flat(x, 1.8) * 0.58 - 0.16 * s - 0.14 * wave(x, 1.4, 2)); return [top, a, b, c]; };
    const strip = (cols: Col[], kind: number, z0: number, z1: number) => { let last = -1; for (const c of cols) { const t = [...c.t, kind], a = kind === 2 ? put(c.x, c.e[0]!, z0, c.e, t, c.o) : put(c.x, -0.7, z0, c.e, t, c.o); put(c.x, c.e[0]!, z1, c.e, t, c.o); if (last >= 0) ix.push(last, a, last + 1, a, a + 1, last + 1); last = a; } }, r = seeded(17);
    const blade = (x: number, y: number, z: number, e: number[], k: number, o: number[] = e) => { for (let j = -2; j <= 2; j++) { const h = (0.052 + r() * 0.045) * k * (1 - Math.abs(j) * 0.17), w = 0.0085, l = j * 0.016 + (r() - 0.35) * 0.02, u = x + j * 0.011, a = put(u - w, y - 0.012, z, e, [9, 9, 0, 3], o); put(u + w, y - 0.012, z, e, [9, 9, 0, 3], o); put(u + l, y + h, z, e, [9, 9, 0, 3], o); ix.push(a, a + 1, a + 2); } };
    if (n) {
      const per = Math.max(1, Math.min(8, Math.round(420 / n)));
      for (let i = 0; i < n; ) { if (!this.known(i)) { i++; continue; } let b = i; while (this.known(b + 1)) b++; const L = i > 0, R = b < n - 1, x0 = this.at(i), x1 = this.at(b), cols: Col[] = [], add = (x: number, top: number) => { cols.push({ x, e: sheets(x, top), o: before(x), t: [L ? x - x0 + 0.07 : 9, R ? x1 + 0.07 - x : 9, 1] }); };
        if (L || i === b) add(x0 - 0.07, this.h[i]!); for (let j = i; j < b; j++) for (let k = 0; k < per; k++) add(this.at(j + k / per), this.ridge(j + k / per)); add(x1, this.h[b]!); if (R || i === b) add(x1 + 0.07, this.h[b]!); strip(cols, 1, 0, 0); strip(cols, 2, 0, -0.36);
        // Grass only where the land is not steep. It would look like thorns there.
        for (let k = 1; k < cols.length - 1; k++) { const c = cols[k]!, p = cols[k - 1]!, q = cols[k + 1]!, steep = Math.abs((q.e[0]! - p.e[0]!) / Math.max(1e-4, q.x - p.x)); if (c.x < x0 + 0.05 || c.x > x1 - 0.05 || steep > 1.1) continue; if (r() < (q.x - p.x) * 4.6) blade(c.x, c.e[0]! + 0.004, -0.35 - r() * 0.02, c.e, 1.35, c.o); if (r() < (q.x - p.x) * 1.5) blade(c.x, c.e[0]! - 0.006, 0.006, c.e, 0.9, c.o); } i = b + 1; }
      // Beyond the first and the last price the country goes on in the shade, lower and lower. That is nobody's price.
      const now = (this.lies = new Float32Array((PLACES + 1) * 5 + 4)); for (let i = 0; i <= PLACES; i++) { const x = (i / PLACES - 0.5) * W; now.set(sheets(x, full[i]!), i * 5); now[i * 5 + 4] = this.ground(x); }
      for (const way of [-1, 1] as const) { const i = this.end(way < 0 ? 1 : -1), x = this.at(i), e = sheets(x, this.h[i]!), z = now.length - (way < 0 ? 4 : 2), cols: Col[] = []; now[z] = e[2]!; now[z + 1] = e[3]!; for (let k = 0; k <= 10; k++) { const q = k / 10; cols.push({ x: x + way * q * (1.3 + Math.abs(way * W * 0.5 - x)), e: beyond(e[2]!, e[3]!, q), o: old ? beyond(old[z]!, old[z + 1]!, q) : undefined, t: [9, 9, 0] }); } if (way < 0) cols.reverse(); strip(cols, 0, -0.004, -0.004); }
      const find = (v: number) => line.findIndex((p) => p?.v === v), put3 = (o: Vector3, i: number, h: number) => o.set(COIN + this.at(i), FLOOR + h, 0); put3(this.from, 0, this.h[this.end(1)]!); put3(this.to, n - 1, this.h[this.end(-1)]!); put3(this.hi, find(hi), this.h[find(hi)]!); put3(this.lo, find(lo), this.h[find(lo)]!);
    } else { this.lies = NONE; const cols: Col[] = []; for (let k = 0; k <= 60; k++) { const x = -W / 2 - 1.2 + (k / 60) * (W + 2.4), y = this.perch(x); cols.push({ x, e: [y, y, y, y * 0.62 - 0.05 + 0.05 * Math.sin(x * 2.1)], t: [9, 9, 0] }); if (Math.abs(x + W / 2 - 0.62) < 0.8) { const q = x + r() * 0.05; blade(q, this.perch(q), -0.02, [this.perch(q), 0, 0, 0], 1.1); } } strip(cols, 0, 0, 0); }
    this.lay = old ?? NONE; this.wave = old ? 0 : 1; this.rolls = old ? 1 : 0; this.u.uWave.value = 1 - this.rolls;
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aE", new BufferAttribute(new Float32Array(e4), 4)); g.setAttribute("aO", new BufferAttribute(new Float32Array(o4), 4)); g.setAttribute("aT", new BufferAttribute(new Float32Array(t4), 4)); g.setIndex(ix); this.hill.geometry.dispose(); this.hill.geometry = g; this.mist.position.set(0, -0.3, 0.42); this.mist.scale.set((W + 2) * 1.7, this.low + this.high * 0.75 + 0.3, 1); this.plant();
  }
  /** The flags stand at the moment of a buy. Those that would touch stand at different heights. */
  private plant() {
    const all = (this.land?.flags ?? []).slice(0, 18), line = this.land?.line ?? [], old = new Map(this.poles.map((p) => [p.id, p])); for (const p of this.poles) p.root.removeFromParent(); this.poles.length = 0;
    const when = (t: number) => { let a = -1, b = -1; for (let i = 0; i < line.length; i++) { const p = line[i]; if (!p) continue; if (p.t <= t) a = i; else { b = i; break; } } if (a < 0) return Math.max(0, b); if (b < 0) return a; const p = line[a]!, q = line[b]!; return a + ((t - p.t) / Math.max(1e-9, q.t - p.t)) * (b - a); };
    const xs: number[] = []; for (const f of [...all].sort((a, b) => a.t - b.t)) { const q = when(f.t), x = this.at(q), crowd = xs.filter((o) => Math.abs(o - x) < 0.3).length % 3, y = this.ridge(q), foot = y >= 0 ? y : -0.6, root = new Group(), g = this.cloth[f.practice ? 1 : 0], tall = (y >= 0 ? 1 : (this.ground(x) + 0.6) / 0.62 + 0.4) + crowd * 0.34; xs.push(x);
      // A little way, as when one new price comes in, a flag slides along with the land. A long way it is planted anew.
      const o = old.get(f.id), slides = o !== undefined && Math.abs(o.q - x / this.W) < Math.max(0.05, 1.5 / this.n), dx = slides && this.rolls ? o.root.position.x * (this.W / this.wide) - x : 0;
      const fill = new Mesh(g, this.dyes), ink = new Mesh(g, this.ink); fill.frustumCulled = ink.frustumCulled = false; root.add(fill, ink); root.position.set(x, foot - 0.03, y >= 0 ? -0.16 - crowd * 0.05 : -0.2); this.group.add(root); this.poles.push({ id: f.id, root, x, q: x / this.W, y: foot - 0.03, dx, dy: this.rolls && y >= 0 ? lie(this.lay, (x + dx) / this.W + 0.5, 0) - foot : 0, tall, /* the page holds on to this point while the room changes */ top: (o?.top ?? new Vector3()).set(COIN + x + 0.13, FLOOR + foot + 0.55 * tall, -0.16), grow: new Spring(slides ? o.grow.x : 0, 1, 11, 0.5), cloth: !f.practice }); } this.wide = this.W;
  }
  // ── the walk ──────────────────────────────────────────────────────────
  /** Where a finger, or the end of the line, puts whoever walks here: never into a hole. */
  private goal() { const at = this.land?.at, n = this.n; if (!n) return -this.W / 2 + 0.62; const last = this.end(-1); if (at === null || at === undefined) return this.at(last); const q = clamp(at) * (n - 1); if (this.ridge(q) >= 0) return clamp(this.at(q), this.at(this.end(1)), this.at(last)); let a = Math.floor(q), b = Math.ceil(q); while (a >= 0 && !this.known(a)) a--; while (b < n && !this.known(b)) b++; return this.at(a < 0 ? b : b >= n ? a : q - a < b - q ? a : b); }
  start(): Stand { this.wave = 1; this.rolls = 0; this.on = false; this.fog = this.n ? 0 : 1; this.first = true; this.v = 0; this.x = this.n ? this.at(this.end(1)) : -this.W / 2 + 0.62; this.show = -this.W / 2 - 0.2; for (const p of this.poles) p.grow.jump(0); return (this.stand = { at: [COIN + this.x, FLOOR + this.ground(this.x) + 0.5, FRONT], yaw: 0.9, does: "idle", mood: "calm", sees: null }); }
  walks(me: Actor | null, stand: Stand | null) { if (!me && this.me) this.me.root.rotation.z = 0; this.me = me; this.stand = stand; this.on = false; }
  step(dt: number, calm: boolean) {
    if (!this.group.visible) return; this.t += dt; const W = this.W; this.show = calm && this.n ? W : Math.min(W, this.show + (dt * (W + 1.5)) / 1.15); this.u.uShow.value = this.n ? this.show : W + 9; this.fog += ((this.n ? 0 : 1) - this.fog) * Math.min(1, dt * 2.6); this.u.uFog.value = this.fog; this.mist.visible = this.fog > 0.01;
    if (this.wave < 1) this.wave = calm ? 1 : Math.min(1, this.wave + dt / 0.6); const rolls = (this.rolls = (1 - this.wave) * (1 - this.wave) * (1 - 1.6 * this.wave)); this.u.uWave.value = 1 - rolls;
    for (const p of this.poles) { p.root.position.x = p.x + p.dx * rolls; p.root.position.y = p.y + p.dy * rolls; p.grow.to = this.show > p.x + 1.1 ? 1 : 0; const k = Math.max(0.001, p.grow.step(dt)); p.root.scale.set(k, k * p.tall, k); p.root.visible = k > 0.01; if (p.cloth && !calm) p.root.rotation.y = 0.12 + 0.2 * Math.sin(this.t * 1.5 + p.x * 2.3) + 0.08 * Math.sin(this.t * 3.7 + p.x); }
    const me = this.me, s = this.stand; if (!me || !s) return; const root = me.root; if (!this.on) { if (me.playing !== "idle") { this.foot.set(root.position.x, root.position.y - 0.5, FRONT); return; } this.on = true; }
    const to = this.goal(), far = to - this.x, edge = this.show - 0.75; let want = clamp(far * 8, -6.4, 6.4); if (this.first && this.n) want = Math.sign(far) * Math.min(Math.abs(far) * 7, Math.max(1.6, W / 1.35)); if (want > 0 && this.x > edge) want = 0; if (calm) { this.x = to; this.v = 0; } else { this.v += (want - this.v) * Math.min(1, dt * 13); this.x += this.v * dt; } if (Math.abs(far) < 0.02 && Math.abs(this.v) < 0.25) { this.x = to; this.v = 0; if (this.n && this.show >= W) this.first = false; }
    const flat = this.ground(this.x), y = rolls ? flat + (lie(this.lay, this.x / W + 0.5, 4) - flat) * rolls : flat, speed = Math.abs(this.v), way = Math.sign(this.v) || 1, rise = ((this.ground(this.x + 0.05) - this.ground(this.x - 0.05)) / 0.1) * way, hole = this.n > 0 && this.ridge(this.index(this.x)) < 0; 
    // Who stands still on a steep place has the lower boot on the ground, and the other one is in front of the land, not inside it. A summit and the two ends of the
    // land are stood on; there the body moves a hand's breadth inwards, so that no boot is beside the land.
    const rim = W / 2, l = this.ground(this.x - 0.1) - flat, r = this.ground(this.x + 0.1) - flat, down = hole || speed > 0.5 ? 0 : this.x - 0.1 < -rim ? Math.min(0, r) * 0.3 : this.x + 0.1 > rim ? Math.min(0, l) * 0.3 : l < 0 && r < 0 ? Math.max(l, r) * 0.3 : Math.min(0, l, r), aside = this.n ? 0.08 * (clamp((-rim + 0.12 - this.x) / 0.12) - clamp((this.x - rim + 0.12) / 0.12)) : 0;
    this.sunk += (down - this.sunk) * Math.min(1, dt * 12); root.position.set(COIN + this.x + aside, FLOOR + y + this.sunk + 0.5, FRONT); this.foot.set(root.position.x, root.position.y - 0.5, FRONT);
    this.air = hole || (speed > 0.5 && Math.abs(rise) > 2.7) ? 0.08 : this.air - dt; const flies = this.air > 0;
    if (speed > 0.22) { s.yaw = way * (flies ? 0.95 : 1.2); s.sees = this.sees.set(root.position.x + way * 2, root.position.y + 0.4 + clamp(rise, -1, 1) * 0.6, 1.4); if (flies) void me.play("air", { soft: 0.09 }); else { const gait: Move = speed > 3.6 ? "sprint" : speed > 1.3 ? "jog" : "walk"; void me.play(gait, { soft: 0.12, speed: clamp(speed / Math.max(0.2, me.pace(gait)), 0.6, 1.7) }); } }
    else { s.yaw = 0.16; s.sees = null; if (me.playing !== "idle" && me.playing !== "land") { if (me.playing === "air") void me.play("land", { soft: 0.06, speed: 1.9 }).then(() => { if (this.me === me && me.playing === "land") void me.play("idle", { soft: 0.2 }); }); else void me.play("idle", { soft: 0.2 }); } }
    const lean = speed > 0.22 && !hole ? clamp(-rise * way * 0.13, -0.24, 0.24) : 0; root.rotation.z += (lean - root.rotation.z) * Math.min(1, dt * 10);
  }
}

/** Cloth in one colour, whatever the hand that cut it had in mind. */
const tint = (m: ShaderMaterial, c: Color) => { m.uniforms.uTint = { value: c }; m.fragmentShader = m.fragmentShader.replace("void main(){", "uniform vec3 uTint; void main(){").replace(/\bvC\b(?!;)/g, "uTint"); return m; };
/** The place, put together in small steps by whoever wants to have it. */
export function* make(t: Tools): Work<Corner> { const m = new Market(t); yield* m.build(); return m; }
