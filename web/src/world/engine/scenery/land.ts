/**
 * THE LAND: one evening meadow on a path, cut open at the front like a cake. Home is in the middle of it, the fire
 * is to the left, the tent to the right, the oak goes up to the market and the earth goes down to the money. So from
 * where they stand you can see every place there is, and touching one takes you there.
 */
import { Group, Mesh, Vector3, type Object3D } from "three";
import { wideOf } from "../api";
import { atOnce, type Work } from "../chores";
import type { Light } from "../ink";
import { Air, field, flame, foliage, glow, inkLine, meadow, paint, petals, sparks, type Blade } from "../paper";
import { flowers, hatch, hearth, lantern, pennant, tent } from "../props";
import { long } from "../reach";
import { blend, noise, seeded, Shape } from "../shape";

const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export { blend };
/** The sun goes down this far to the right for every step away, and the hills make room for it. */
export const SUNK = 0.09, SUN = new Vector3(SUNK * 60, 1.5, -60);
/** Where the front of the land is cut off. */
export const EDGE = 1.62;

/** How high the ground is. The path along z = 0 is level, so nobody has to climb while they walk. */
export function ground(x: number, z: number): number {
  const off = Math.abs(z + 0.04 * Math.sin(x * 0.8)), away = ss(off, 0.42, 1.7);
  const back = ss(-z, 1.6, 9) * (0.16 + 0.42 * noise(x * 0.2 + 4, z * 0.16)), bumps = (0.055 + 0.10 * noise(x * 0.62, z * 0.62 + 9)) * away;
  return bumps + back + (z > 0.4 ? -0.03 * (z - 0.4) : 0);
}
/** Where the path runs and how wide it is there: written with sines only, because the graphics card works out the same line. */
const way = (x: number) => 0.07 * Math.sin(x * 0.9) + 0.03 * Math.sin(x * 2.3 + 1), wide = (x: number) => 0.34 + 0.05 * Math.sin(x * 1.7 + 0.6) + 0.02 * Math.sin(x * 4.1);
const PATH = /* glsl */ `float trod(vec2 p){ float c = 0.07 * sin(p.x * 0.9) + 0.03 * sin(p.x * 2.3 + 1.0), w = 0.34 + 0.05 * sin(p.x * 1.7 + 0.6) + 0.02 * sin(p.x * 4.1); return abs(p.y - c) / w; }`;
/** 1 in the middle of the trodden path, 0 in the grass. */
export const trodden = (x: number, z: number) => 1 - ss(Math.abs(z - way(x)) / wide(x), 0.72, 1.12);
const TURF: [string, string, string] = ["#4f3380", "#66408a", "#834a90"], DUST: [string, string] = ["#dba695", "#f6d9b6"];
export function turf(x: number, z: number): string { const k = 0.5 + 0.5 * noise(x * 0.5 + 3, z * 0.7), far = ss(-z, 1, 9); return blend(blend(TURF[0], TURF[2], k * 0.8 + 0.1), "#8b4f94", far * 0.55); }

/** The doors down to the money: behind the path, a step to the right. */
export const HATCH: [number, number] = [0.56, -0.66];
const dim = (m: Mesh, k: number) => { (m.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = k; return m; };

export type Spot = { id: string; at: Vector3; r: number };

/** Gets a piece ready to be seen before it is shown. */
type Warm = (piece: Object3D) => Work<void>;

export class Land {
  readonly group = new Group();
  readonly spots: Spot[] = [];
  /** Things that are moved so that they stand well in a narrow picture and in a wide one. */
  private oakG!: Group; private fireG!: Group; private tentG!: Group;
  private readonly fires: Mesh[] = []; private readonly blades: Mesh[] = [];
  private readonly parts: { g: Group; x0: number; x1: number; y0: number; /** The glade of the fire lies on top of it. */ glade?: boolean }[] = [];
  /** Whoever cannot wait gets all of it at once; the page has it made in small pieces, and stays quick meanwhile. */
  constructor(private readonly light: Light, readonly air: Air, whole = true) { if (whole) { atOnce(this.build()); atOnce(this.rest()); } }
  /** What the first picture shows, in small steps. `rest` brings what nobody sees from there. */
  static *make(light: Light, air: Air): Work<Land> { const l = new Land(light, air, false); yield* l.build(); return l; }
  private *build(): Work<void> { yield* this.hills(); yield* this.floor(); this.group.add(this.deep); yield* this.oak(); yield* this.afar(); yield* this.near(); }
  private readonly deep = new Group(); private later: ((warm?: Warm) => Work<void>)[] = [];
  /** The earth under the grass, and in a narrow picture the meadow to both sides of it. */
  *rest(warm?: Warm): Work<void> {
    this.deep.visible = false; yield* this.earth(); if (warm) yield* warm(this.deep); this.deep.visible = true;
    for (const f of this.later.splice(0)) yield* f(warm);
  }
  private solid(s: Shape, into: Object3D, o: { ink?: number; shadow?: boolean; fog?: number; glow?: number; /** It runs through the whole land. */ long?: boolean } = {}) {
    const g = s.geometry(), m = new Mesh(g, paint(this.light, this.air, { shadow: o.shadow, fog: o.fog, glow: o.glow })), all = [m]; into.add(m);
    if (o.ink) { const l = new Mesh(g, inkLine(this.light, this.air, o.ink)); into.add(l); all.push(l); } if (o.long) long(all); return m;
  }

  /** Four ridges, each paler than the one before it, all sinking towards the place where the sun goes down. */
  private *hills(): Generator<void> {
    const g = new Group(); this.group.add(g);
    const ridge = (z: number, y: number, amp: number, f: number, seed: number, top: string, foot: string, trees: number) => {
      const s = new Shape(0), W = 24 + -z * 1.3, sink = 3 + -z * 0.17;
      const line = (x: number) => { const q = (x - SUNK * -z) / sink; return y + amp * (noise(x * f + seed, seed) * 0.7 + noise(x * f * 2.3 + seed, 1) * 0.3 + 0.35) * (1 - 0.92 * Math.exp(-q * q)) - amp * 0.35; };
      s.sheet(72, 5, (u, v) => { const x = (u - 0.5) * W; return [x, line(x) - (v ** 1.4) * (y + amp + 2.4), z + v * 0.4]; }, (p) => blend(top, foot, ss(line(p.x) - p.y, 0, 1.7 + y * 0.35)));
      const r = seeded(seed * 9 + 1);
      for (let i = 0; i < trees; i++) {
        const x = (r() - 0.5) * W * 0.9, h = (0.42 + r() * 0.5) * (0.6 + -z * 0.05), t = blend(top, "#2b1a52", 0.35); if (noise(x * 0.5, seed * 3) < -0.15) continue;
        s.down(x, line(x) - 0.08, z + 0.05); for (let k = 0; k < 3; k++) s.down(0, h * (0.12 + k * 0.24), 0).stick(h * (0.24 - k * 0.055), 0.004, h * 0.42, blend(t, top, k * 0.2), 6).up(); s.up();
      }
      const m = this.solid(s, g, { fog: 0, long: true }); m.renderOrder = -5;
    };
    ridge(-40, 1.5, 2.4, 0.1, 2.3, "#c56c98", "#f7ab84", 0); yield;
    ridge(-29, 0.8, 1.5, 0.13, 5.1, "#a25a97", "#e58c8c", 22); yield;
    ridge(-20, 0.4, 0.95, 0.17, 8.4, "#7d4691", "#c06d96", 30); yield;
    ridge(-12.5, 0.12, 0.45, 0.24, 3.7, "#5d3985", "#8d4f92", 26); yield;
  }

  private *floor(): Work<void> {
    const s = new Shape(0), X0 = -14, X1 = 14, Z0 = -11.6;
    s.sheet(110, 34, (u, v) => { const x = X0 + (X1 - X0) * u, z = EDGE + (Z0 - EDGE) * (v ** 1.7); return [x, ground(x, z), z]; }, "#ffffff");
    const m = new Mesh(s.geometry(), field(this.light, this.air, { path: PATH, patches: TURF, dust: DUST })); m.renderOrder = -4; long([m]); this.group.add(m); yield;
    // Grass grows in tufts, and tufts in patches with calm ground between them. A blade begins in the colour of the
    // ground it stands on, so only its lit end is seen: that is how a meadow is painted.
    const lay = function* (this: Land, g: Group, x0: number, x1: number, tufts: number, seed: number, warm?: Warm): Work<void> {
      const r = seeded(seed), out: Blade[] = [];
      for (let i = 0; i < tufts; i++) {
        if (i % 250 === 249) yield;
        const near = r(), z = EDGE - 0.03 - near ** 1.7 * 8, x = x0 + r() * (x1 - x0), k = trodden(x, z); if (k > 0.3 || r() < k * 2) continue;
        const patch = noise(x * 0.9 + 11, z * 1.3), front = ss(z, 0.75, EDGE), rim = ss(k, 0.02, 0.2); if (patch < -0.05 && r() < 0.8 - front * 0.7 - rim * 0.3) continue; if (Math.hypot((x - HATCH[0]) / 0.42, (z - HATCH[1]) / 0.34) < 1) continue;
        const gold = ss(noise(x * 0.42 - 3, z * 0.5 + 1), -0.2, 0.5), base = turf(x, z), deep = ss(front, 0.25, 1), n = 4 + Math.floor(r() * 4), tall = (0.075 + 0.085 * r()) * (1 - rim * 0.45) * (1 + front * 0.75) * (1 + ss(-z, 1.5, 7) * 0.7) * (0.75 + 0.5 * ss(patch, -0.1, 0.6)), wide = 0.016 + front * 0.006 + ss(-z, 1.5, 6) * 0.014;
        const lit = blend(blend(base, "#e08aa6", 0.42), "#ffc286", gold * 0.62), tip = blend(lit, "#3d2560", deep * 0.72), root = blend(base, "#38205c", 0.06 + deep * 0.6);
        for (let j = 0; j < n; j++) { const q = n > 1 ? (j / (n - 1) - 0.5) * 2 : 0, a = q >= 0 ? 0 : Math.PI, bx = x + q * 0.026 + (r() - 0.5) * 0.012, bz = z + (r() - 0.5) * 0.03; out.push({ x: bx, y: ground(bx, bz) - 0.006, z: bz, h: tall * (1 - 0.34 * Math.abs(q)) * (0.82 + r() * 0.3), w: wide * (0.8 + r() * 0.4), turn: a + (r() - 0.5) * 1.3, lean: Math.abs(q) * 0.72 + r() * 0.16, root, tip: blend(tip, r() < 0.5 ? lit : base, r() * 0.28) }); }
      }
      yield; const m = meadow(this.light, this.air, out); g.add(m); this.blades.push(m); this.thin(this.much); if (warm) { g.visible = false; yield* warm(g); } this.parts.push({ g, x0, x1, y0: -3, glade: x1 < 0 });
    };
    const middle = new Group(), sides = [new Group(), new Group()] as const; this.group.add(middle, ...sides); yield* lay.call(this, middle, -3.6, 3.6, 1500, 21); yield;
    const beside = [(w?: Warm) => lay.call(this, sides[0], -13, -3.6, 1500, 22, w), (w?: Warm) => lay.call(this, sides[1], 3.6, 13, 1500, 23, w)]; if (wideOf()) for (const f of beside) yield* f(); else this.later = beside;
    // Families of small flowers and a few stones, where the eye rests.
    const wild = new Shape(0), r = seeded(77), kinds: [string, string][] = [["#fff3dc", "#ffb13c"], ["#ffd66b", "#e8783c"], ["#ffb3c4", "#fff0d8"], ["#d3c4ff", "#ffd66b"]];
    for (let i = 0; i < 74; i++) { if (i % 12 === 11) yield; const x = (r() - 0.5) * 25, z = i % 3 ? -0.55 - r() ** 1.4 * 2.6 : 0.5 + r() * 0.5, c = kinds[Math.floor(r() * 4)]!; if (trodden(x, z) > 0.05 || Math.hypot(x - HATCH[0], z - HATCH[1]) < 0.36) continue; flowers(wild, x, z, ground, { n: 3 + Math.floor(r() * 5), colour: c[0], heart: c[1], seed: i + 3, size: 0.62 + r() * 0.42 }); }
    yield; this.solid(wild, this.group, { shadow: false, long: true }); yield;
    const f = new Shape(0.003); for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 25, z = 0.36 * (r() < 0.5 ? -1 : 1) * (1 + r() * 0.6), q = 0.016 + r() * 0.034; if (z > 1.3) continue; f.down(x, ground(x, z) + q * 0.2, z, r() * 3, r() * 3, 0, 1.15, 0.66, 1).ball(q, blend("#8c78a8", "#d8c2cf", r()), 7, 5).up(); }
    this.solid(f, this.group, { ink: 1.1, shadow: false, long: true }); yield;
  }

  /** What is under the grass: darker and older the deeper it goes, with stones, roots and a bone or two. */
  private *earth(): Generator<void> {
    const s = new Shape(0), r = seeded(5), X = 14, D = -11, MY = -6.13, g = this.deep;
    // Layer upon layer, each a strip of paper with a cut edge, a little lighter where it was torn.
    const beds = ["#4a2a55", "#8a4a34", "#74392c", "#5a2c2c", "#40203a"], lips = ["#4a2a55", "#b36c49", "#95513c", "#774139", "#5b3350"], under = [0.34, 1.5, 3.4, 6.8];
    const edge = (x: number, i: number) => (i < 0 ? ground(x, EDGE) : i > 3 ? D : -under[i]! + 0.35 * noise(x * 0.5, 2 + i * 3) + 0.1 * noise(x * 2, 5 + i) + 0.03 * noise(x * 7, i)), bed = (x: number, y: number) => { let i = 0; while (i < 4 && y < edge(x, i)) i++; return beds[i]!; };
    // The burrow is cut out of the front: a mouth as wide as the room behind it, see soil.ts.
    const tall = (x: number) => 1.18 * Math.max(0, 1 - Math.abs(x / 3.3) ** 3) ** (1 / 3), up = (x: number) => MY + tall(x) * (1 + 0.035 * noise(x * 2.6, 4)), low = (x: number) => MY - tall(x) * (1 + 0.035 * noise(x * 2.6, 9));
    const M = 54, mouth = Array.from({ length: M + 1 }, (_, i) => { const c = -Math.cos((Math.PI * i) / M); return [Math.sign(c) * Math.abs(c) ** (2 / 3) * 3.3, true] as const; }), side = Array.from({ length: 61 }, (_, i) => 3.3 + ((X - 3.3) * i) / 60), all = [...side.map((x) => [-x, false] as const).reverse(), ...mouth, ...side.map((x) => [x, false] as const)];
    const strip = (cols: readonly (readonly [number, boolean])[], a: (x: number, open: boolean) => number, b: (x: number, open: boolean) => number, z: number, c: string) => s.sheet(cols.length - 1, 1, (u, v) => { const [x, open] = cols[Math.round(u * (cols.length - 1))]!; return [x, v < 0.5 ? a(x, open) : b(x, open), EDGE + z]; }, c);
    for (const [i, c] of beds.entries()) {
      yield;
      const above = (y: (x: number) => number) => (x: number, open: boolean) => (open ? Math.max(y(x), up(x)) : y(x)), below = (y: (x: number) => number) => (x: number) => Math.min(y(x), low(x)), a = (x: number) => edge(x, i - 1), b = (x: number) => edge(x, i), lip = (x: number) => a(x) - 0.018 - 0.03 * Math.max(0, noise(x * 5, i + 20));
      strip(all, above(a), above(b), 0, c); strip(mouth, below(a), below(b), 0, c); if (i) { strip(all, above(a), above(lip), 0.003, lips[i]!); if (i > 2) strip(mouth, below(a), below(lip), 0.003, lips[i]!); }
    }
    // Lenses of darker and lighter soil, pebbles, and what was lost here long ago.
    const round = (x: number, y: number, a: number, b: number, z: number, n: number, turn: number, c: string) => s.sheet(n, 1, (u, v) => { const q = turn + u * 6.2832, k = v * (1 - 0.14 * Math.max(0, Math.sin(u * 31 + turn * 9))); return [x + Math.cos(q) * a * k, y + Math.sin(q) * b * k, EDGE + z]; }, c), free = (x: number, y: number, a: number, b: number) => Math.abs(x) > 3.35 + a || Math.abs(y - MY) > tall(x) + 0.14 + b;
    for (let i = 0; i < 74; i++) { const x = (r() - 0.5) * 2 * X * (i % 3 ? 1 : 0.2), y = -0.75 - r() * 9.4, a = 0.25 + r() * 0.8, b = 0.035 + r() * 0.07; if (free(x, y, a, b)) round(x, y, a, b, 0.0015, 10, 0, blend(bed(x, y), i % 2 ? "#2c1430" : "#e09a72", 0.13)); }
    yield; for (let i = 0; i < 130; i++) { if (i % 40 === 39) yield; const x = (r() - 0.5) * 2 * X * (i % 3 ? 1 : 0.2), y = -0.5 - r() * 9.6, q = 0.035 + r() ** 2.4 * 0.17, t = r() * 6, c = blend(bed(x, y), ["#d59a76", "#b98a94", "#8c6b8f"][i % 3]!, 0.5); if (!free(x, y, q, q)) continue; round(x, y - q * 0.12, q * 1.36, q * 0.86, 0.005, 8, t, blend(bed(x, y), "#2c1430", 0.35)); round(x, y, q * 1.3, q * 0.8, 0.006, 8, t, c); round(x - q * 0.25, y + q * 0.26, q * 0.7, q * 0.28, 0.008, 6, 0, blend(c, "#fff0e0", 0.2)); }
    yield; const bone = "#dcbcae", at = (x: number, y: number, turn: number, k: number, f: () => void) => { s.down(x, y, EDGE + 0.012, 0, 0, turn, k); f(); s.up(); }, shank = () => { s.rope([[-0.2, 0, 0], [0, 0.006, 0], [0.2, 0, 0]], 0.02, bone, 5, 2); for (const x of [-0.21, 0.21]) for (const y of [-0.02, 0.022]) s.down(x, y, 0).ball(0.032, bone, 6, 4).up(); };
    at(-0.72, -2.35, 0.16, 1, () => { s.rope([[-0.5, 0, 0], [-0.1, 0.03, 0], [0.36, 0, 0]], 0.012, bone, 4, 8); for (let i = 0; i < 9; i++) { const x = -0.36 + i * 0.072, l = 0.16 * Math.sin((i + 1.6) * 0.29); for (const q of [-1, 1]) s.rope([[x, 0.02, 0], [x + 0.03, q * l * 0.6, 0.004], [x + 0.075, q * l, 0]], 0.0075, bone, 3, 4); } s.plate((o) => { o.moveTo(0.34, 0.1); o.quadraticCurveTo(0.56, 0.08, 0.62, -0.02); o.quadraticCurveTo(0.48, -0.13, 0.33, -0.09); o.quadraticCurveTo(0.4, 0, 0.34, 0.1); }, 0.008, bone, 0, 5); s.plate((o) => { o.moveTo(-0.48, 0); o.lineTo(-0.68, 0.14); o.lineTo(-0.62, 0); o.lineTo(-0.68, -0.13); }, 0.008, bone); });
    yield; at(0.95, -3.55, 0.4, 1.5, () => { s.rope(Array.from({ length: 24 }, (_, i) => { const q = 0.13 * (1 - (i / 23) * 0.88), a = i * 0.62; return [Math.cos(a) * q, Math.sin(a) * q, 0] as [number, number, number]; }), (t) => 0.03 * (1 - t * 0.8), (p) => (Math.sin(Math.atan2(p.y, p.x) * 22) > 0.1 ? bone : "#b98f8e"), 4, 50); }); at(0.5, -1.22, -0.5, 0.8, shank); at(-1.5, -4.3, 0.9, 0.9, shank);
    // The edge of the mouth is as thick as an arm: it bulges, turns inwards and goes back to the walls of the room.
    yield; const torn = [...mouth.map(([x]) => [x, up(x)] as const), ...mouth.slice(1, -1).reverse().map(([x]) => [x, low(x)] as const), [mouth[0]![0], up(mouth[0]![0])] as const], N = torn.length - 1;
    const turn: [number, number][] = [[0, 0], [0.012, 0.05], [-0.03, 0.055], [-0.062, 0], [-0.05, -0.1], [0.01, -0.24]]; s.sheet(N, 5, (u, v) => { const i = Math.round(u * N), [x, y] = torn[i]!, [o, z] = turn[Math.round(v * 5)]!, l = Math.hypot(x, y - MY) || 1, k = o * (1 + 0.5 * noise((i % N) * 0.7, 4)); return [x + (x / l) * k, y + ((y - MY) / l) * k, EDGE + z]; }, (p) => blend(bed(p.x, p.y), p.z > EDGE + 0.02 ? "#a8644a" : "#3a1c2c", p.z > EDGE + 0.02 ? 0.5 : 0.35));
    for (let i = 0; i < 40; i++) { const [x, y] = torn[Math.floor(r() * N)]!, q = 0.03 + r() ** 2 * 0.075, l = Math.hypot(x, y - MY) || 1, o = (r() - 0.35) * 0.09; s.down(x + (x / l) * o, y + ((y - MY) / l) * o, EDGE + 0.02 + r() * 0.03, r(), r(), r() * 3, 1, 0.74, 0.7).ball(q, blend(bed(x, y), ["#d59a76", "#b98a94", "#7a4638"][i % 3]!, 0.5), 6, 4).up(); }
    yield; s.rough = 0.004;
    for (let i = 0; i < 30; i++) { const x = (r() - 0.5) * 2 * X * (i % 3 ? 1 : 0.25), L = 0.5 + r() * 1.4, d = r() < 0.5 ? -1 : 1; if (Math.abs(x) < 0.3) continue; s.rope([[x, ground(x, EDGE) - 0.06, EDGE + 0.01], [x + d * 0.08, -L * 0.4, EDGE + 0.05], [x + d * 0.3 * r(), -L * 0.75, EDGE + 0.04], [x + d * 0.42, -L, EDGE + 0.01]], (t) => 0.024 * (1 - t * 0.8), "#a86f58", 4, 8); }
    yield;
    // Dark earth far behind, for the moment before the room itself is there.
    s.sheet(1, 1, (u, v) => [-3.8 + 7.6 * u, -4.4 - 3.5 * v, -1.75], "#2a1424");
    this.solid(s, g, { fog: 0, long: true }); this.parts.push({ g, x0: -14, x1: 14, y0: 0 }); yield;
  }

  /** The oak that goes up to the market. Its lanterns are lit from the first evening on. */
  private *oak(): Generator<void> {
    const g = (this.oakG = new Group()); this.group.add(g);
    const s = new Shape(0.01), bark = (p: Vector3) => blend("#4a2b52", "#9a5f62", ss(0.5 + 0.5 * noise(Math.atan2(p.x, p.z) * 3.4, p.y * 1.3), 0.35, 0.6));
    s.rope([[0, -0.12, 0], [0.05, 0.6, 0.02], [-0.05, 1.35, 0], [0.04, 2.05, -0.03], [0.02, 2.95, 0]], (t) => 0.27 - t * 0.13 + 0.2 * Math.exp(-t * 15), bark as unknown as string, 12, 34);
    for (const [a, l] of [[0.5, 0.56], [1.7, 0.44], [2.8, 0.58], [4.4, 0.4], [5.6, 0.5]] as const) s.rope([[Math.cos(a) * 0.2, 0.13, Math.sin(a) * 0.2], [Math.cos(a) * 0.36, 0.03, Math.sin(a) * 0.36], [Math.cos(a) * l, -0.06, Math.sin(a) * l]], (t) => 0.085 * (1 - t * 0.7), "#6b4059", 7, 8);
    yield;
    // A limb leaves from the side of the trunk and is thick where it leaves, or it looks stuck on.
    const limb = (y: number, a: number, l: number, up: number) => { const c = Math.cos(a), z = Math.sin(a); s.rope([[c * 0.05, y - 0.16, z * 0.05], [c * l * 0.4, y + up * 0.22, z * l * 0.4], [c * l * 0.76, y + up * 0.62, z * l * 0.76], [c * l, y + up, z * l]], (t) => (0.075 * (1 - t * 0.68) + 0.1 * Math.exp(-t * 7)) * ss(t, -0.04, 0.12), "#80506a", 7, 12); };
    limb(2.02, 0.12, 1.3, 0.62); limb(1.86, 2.95, 1.25, 0.72); limb(2.42, 5.9, 1.05, 0.72); limb(2.45, 3.5, 0.95, 0.8); limb(2.6, 1.6, 0.7, 0.6);
    yield; this.solid(s, g, { ink: 1.4, shadow: false }); yield;
    g.add(foliage(this.light, this.air, [
      { x: -1.3, y: 2.72, z: 0.2, r: 0.56 }, { x: -0.72, y: 2.98, z: 0.5, r: 0.6 }, { x: 0.02, y: 3.02, z: 0.62, r: 0.6 }, { x: 0.78, y: 2.94, z: 0.46, r: 0.62 }, { x: 1.38, y: 2.72, z: 0.12, r: 0.56 }, { x: 0.98, y: 3.46, z: 0.1, r: 0.72 }, { x: 0.22, y: 3.72, z: 0.2, r: 0.8 }, { x: -0.62, y: 3.56, z: 0.05, r: 0.74 }, { x: -1.22, y: 3.18, z: -0.15, r: 0.58 }, { x: 0.3, y: 4.1, z: -0.2, r: 0.52 },
    ], { seed: 4, per: 34, size: 0.5, dark: "#3b2166", mid: "#8c3f7e", light: "#f58f6a", through: 0.34 }));
    yield; const lamp = new Shape(0.001), put: [number, number, number, string, number][] = [[-1.0, 1.98, 0.5, "#ffb347", 1.1], [-0.48, 2.2, 0.8, "#ff8f7b", 0.85], [0.62, 2.12, 0.74, "#ffe08a", 1], [1.2, 2.02, 0.4, "#ff9f5c", 1.15]];
    for (const [x, y, z, c, k] of put) { lantern(lamp, x, y, z, c, k); const l = dim(glow(this.air, c, 0.5 * k, { flicker: 0.08 }), 0.4); l.position.set(x, y, z); g.add(l); }
    this.solid(lamp, g, { ink: 1.1, glow: 0.62 });
    this.spots.push({ id: "market", at: new Vector3(), r: 0.8 }); this.parts.push({ g, x0: -5, x1: 2, y0: -3 }); yield;
  }

  /** Far off: a fire with room round it, and a lit tent. */
  private *afar(): Generator<void> {
    const f = (this.fireG = new Group()), t = (this.tentG = new Group()); this.group.add(f, t);
    this.solid(hearth(new Shape(0.004)), f, { ink: 0.9 }); yield;
    const fl = flame(this.air, 0.46); fl.position.y = 0.03; f.add(fl); this.fires.push(fl);
    const l = dim(glow(this.air, "#ff8a3c", 1.25, { flicker: 0.14, hard: 2.4 }), 0.4); l.position.set(0, 0.22, -0.05); f.add(l);
    f.add(sparks(this.air, Array.from({ length: 9 }, () => ({ x: 0, y: 0.16, z: 0, size: 0.05, colour: "#ffb04a", kind: "ember" as const }))));
    const q = new Shape(0.004); q.down(0, 0, 0, 0, -0.62, 0); tent(q); pennant(q, 0, 1.08, 0.62, "#ffc93c", 0.26); q.up(); this.solid(q, t, { ink: 1.1 });
    const tl = dim(glow(this.air, "#ffbf6b", 0.62, { flicker: 0.05 }), 0.55); tl.position.set(-0.24, 0.3, 0.3); t.add(tl);
    this.spots.push({ id: "agents", at: new Vector3(), r: 0.6 }, { id: "settings", at: new Vector3(), r: 0.7 }); this.parts.push({ g: f, x0: -4, x1: 5, y0: -3 }, { g: t, x0: -4, x1: 5, y0: -3 }); yield;
  }
  /** Puts the oak, the far fire and the far tent where this picture has room for them. `half` says how far one sees to the side at a depth. */
  compose(half: (behind: number) => number) {
    const slim = half(0) < 1, set = (g: Group, id: string, x: number, z: number, k: number, up: number, side = 0) => { g.position.set(x, ground(x, z), z); g.scale.setScalar(k); const s = this.spots.find((q) => q.id === id)!; s.at.set(x + side * k, g.position.y + up * k, z); };
    if (slim) { set(this.oakG, "market", -half(6.6) * 0.74, -6.6, 0.37, 3.2); set(this.fireG, "agents", -half(3.6) * 0.56, -3.6, 0.7, 0.25); set(this.tentG, "settings", half(4.2) * 0.72, -4.2, 0.72, 0.45); }
    else { set(this.oakG, "market", -half(2.7) * 0.74, -2.7, 1, 2.1, 0.6); set(this.fireG, "agents", -half(4.6) * 0.26, -4.6, 1.05, 0.25); set(this.tentG, "settings", half(4.4) * 0.66, -4.4, 1, 0.45); }
    const f = this.fireG.position; this.air.u.uLamp.value.set(f.x, f.y + 0.3, f.z, 2.1 * this.fireG.scale.x);
  }

  /** Fireflies, petals, and the doors down to the money with gold light in their cracks. */
  private *near(): Generator<void> {
    const g = new Group(); this.group.add(g); const r = seeded(31);
    g.add(sparks(this.air, Array.from({ length: 24 }, () => ({ x: (r() - 0.5) * 7, y: 0.2 + r() * 1.4, z: -3.4 + r() * 4, size: 0.03 + r() * 0.03, colour: r() < 0.8 ? "#ffe08a" : "#ffc4d4", kind: "fly" as const }))));
    g.add(petals(this.light, this.air, { n: 46, box: [6.4, 2.6, 4.4], at: [0, -0.1, -1.1], size: 0.0165, colours: ["#ff9fb8", "#ffc1a0", "#f7809a", "#ffe0c4"] })); yield;
    const [hx, hz] = HATCH, hy = ground(hx, hz), s = new Shape(0.003); s.down(hx, hy, hz, 0, -0.16, 0); hatch(s); s.up(); this.solid(s, g, { ink: 1.3, shadow: true });
    const l = dim(glow(this.air, "#ffb23c", 0.46, { flicker: 0.05, hard: 1.7 }), 0.42); l.position.set(hx, hy + 0.1, hz + 0.06); g.add(l);
    this.spots.push({ id: "money", at: new Vector3(hx, hy + 0.08, hz), r: 0.28 }); this.parts.push({ g, x0: -4, x1: 4, y0: -3 });
  }

  /** Only what the camera can see is drawn. `glade`: the ground round the fire is shown, and covers the meadow it lies on. */
  see(x: number, y: number, half: number, glade = false) { for (const p of this.parts) p.g.visible = p.x1 > x - half && p.x0 < x + half && (p.y0 >= 0 ? y < 2.2 : y > p.y0) && !(glade && p.glade); }
  /** How thick the grass stands: 1, or less on a slow machine. */
  private much = 1;
  thin(k: number) { this.much = k; for (const b of this.blades) { const g = b.geometry as unknown as { instanceCount: number; userData: { n?: number } }; g.userData.n ??= g.instanceCount; g.instanceCount = Math.round(g.userData.n * k); } }
}
