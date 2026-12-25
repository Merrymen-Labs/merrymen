/**
 * THE LAND: one evening meadow on a path, cut open at the front like a cake. Home is in the middle of it, the fire
 * is to the left, the tent to the right, the oak goes up to the market and the earth goes down to the money. So from
 * where they stand you can see every place there is, and touching one takes you there.
 */
import { Color, Group, Mesh, Vector3, type Object3D } from "three";
import type { Light } from "../ink";
import { Air, field, flame, foliage, glow, inkLine, meadow, paint, sparks } from "../paper";
import { noise, seeded, Shape } from "../shape";

const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const C1 = new Color(), C2 = new Color();
export const blend = (a: string, b: string, k: number) => "#" + C1.set(a).lerp(C2.set(b), Math.max(0, Math.min(1, k))).getHexString();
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

export type Spot = { id: string; at: Vector3; r: number };

export class Land {
  readonly group = new Group();
  readonly spots: Spot[] = [];
  /** Things that are moved so that they stand well in a narrow picture and in a wide one. */
  private oakG!: Group; private fireG!: Group; private tentG!: Group;
  private readonly lights: Object3D[] = []; private readonly fires: Mesh[] = []; private readonly blades: Mesh[] = [];
  private readonly parts: { g: Group; x0: number; x1: number; y0: number }[] = [];
  constructor(private readonly light: Light, readonly air: Air) {
    this.hills(); this.floor(); this.earth(); this.oak(); this.afar(); this.near();
  }
  private solid(s: Shape, into: Object3D, o: { ink?: number; shadow?: boolean; fog?: number; glow?: number } = {}) {
    const g = s.geometry(), m = new Mesh(g, paint(this.light, this.air, { shadow: o.shadow, fog: o.fog, glow: o.glow })); into.add(m);
    if (o.ink) { const l = new Mesh(g, inkLine(this.light, this.air, o.ink)); into.add(l); } return m;
  }

  /** Four ridges, each paler than the one before it, all sinking towards the place where the sun goes down. */
  private hills() {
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
      const m = this.solid(s, g, { fog: 0 }); m.renderOrder = -5;
    };
    ridge(-40, 1.5, 2.4, 0.1, 2.3, "#c56c98", "#f7ab84", 0);
    ridge(-29, 0.8, 1.5, 0.13, 5.1, "#a25a97", "#e58c8c", 22);
    ridge(-20, 0.4, 0.95, 0.17, 8.4, "#7d4691", "#c06d96", 30);
    ridge(-12.5, 0.12, 0.45, 0.24, 3.7, "#5d3985", "#8d4f92", 26);
  }

  private floor() {
    const s = new Shape(0), X0 = -14, X1 = 14, Z0 = -11.6;
    s.sheet(110, 34, (u, v) => { const x = X0 + (X1 - X0) * u, z = EDGE + (Z0 - EDGE) * (v ** 1.7); return [x, ground(x, z), z]; }, "#ffffff");
    const m = new Mesh(s.geometry(), field(this.light, this.air, { path: PATH, patches: TURF, dust: DUST })); m.renderOrder = -4; this.group.add(m);
    // Blades: thick where he lives, thin along the way, none on the path.
    const lay = (x0: number, x1: number, much: number, seed: number) => {
      const r = seeded(seed), out: Parameters<typeof meadow>[2] = [];
      for (let i = 0; i < much; i++) {
        const near = r(), z = EDGE - 0.02 - (near ** 1.9) * 7.5, x = x0 + r() * (x1 - x0), k = trodden(x, z); if (r() < k * 1.25 || (k > 0.35 && r() < 0.9)) continue;
        // It grows in clumps with calm ground between them, and only some clumps stand where the last light gets to.
        const clump = noise(x * 1.5 + 11, z * 1.9), front = ss(z, 0.7, EDGE); if (clump < -0.12 && r() < 0.86 - front * 0.5) continue; if (Math.hypot((x + 0.62) / 0.3, (z - 0.92) / 0.3) < 1) continue;
        const gold = ss(noise(x * 0.42 - 3, z * 0.5 + 1), -0.15, 0.55), base = turf(x, z), t = r(), h = (0.07 + 0.13 * r()) * (1 - k * 0.6) * (1 + front * 0.5) * (1 + ss(-z, 1, 6) * 0.5) * (0.72 + 0.55 * ss(clump, -0.1, 0.6));
        const tip = t < 0.975 ? blend(blend(base, "#d77fae", 0.38 + r() * 0.2), "#ffbd7e", gold * (0.35 + 0.55 * t)) : "#8fd9b6";
        out.push({ x, y: ground(x, z) - 0.008, z, h, w: 0.017 + r() * 0.017 + (z < -2 ? 0.014 : 0), root: blend(base, "#2f1b57", 0.22), tip });
      }
      const g = new Group(); g.add(meadow(this.light, this.air, out)); this.blades.push(g.children[0] as Mesh); this.group.add(g); this.parts.push({ g, x0, x1, y0: -3 });
    };
    lay(-3.6, 3.6, 5200, 21); lay(-13, -3.6, 5600, 22); lay(3.6, 13, 5600, 23);
    // Small flowers and stones where the eye rests.
    const f = new Shape(0.003), r = seeded(77);
    for (let i = 0; i < 90; i++) {
      const x = (r() - 0.5) * 25, z = EDGE - 0.08 - r() ** 1.5 * 3.4; if (trodden(x, z) > 0.12) continue; const h = 0.09 + r() * 0.12, y = ground(x, z), col = ["#fff3dc", "#ffc93c", "#ff9fb8", "#c7b6ff"][Math.floor(r() * 4)]!;
      f.sway = 0; f.down(x, y, z, 0, r() * 6, 0); f.stick(0.004, 0.003, h, "#3f6b5c", 4); for (let k = 0; k < 5; k++) f.down(Math.cos(k * 1.2566) * 0.014, h + 0.003, Math.sin(k * 1.2566) * 0.014, 0.4, -k * 1.2566, 0.35).ball(0.0125, col, 5, 4).up(); f.down(0, h + 0.008, 0).ball(0.009, "#ffb13c", 5, 4).up(); f.up();
    }
    for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 25, z = 0.36 * (r() < 0.5 ? -1 : 1) * (1 + r() * 0.7), q = 0.02 + r() * 0.045; if (z > 1.3) continue; f.down(x, ground(x, z) + q * 0.2, z, r() * 3, r() * 3, 0, 1, 0.68, 1).ball(q, blend("#8c78a8", "#d8c2cf", r()), 7, 5).up(); }
    this.solid(f, this.group, { ink: 1.1, shadow: false });
  }

  /** What is under the grass: darker and older the deeper it goes, with stones, roots and a bone or two. */
  private earth() {
    const s = new Shape(0), r = seeded(5), X = 14, D = -11; const g = new Group(); this.group.add(g);
    const hole = (x: number, y: number) => { const a = (x + 0.0) / 2.05, b = (y + 5.75) / 1.32; return Math.hypot(a, b) + 0.05 * noise(x * 3, y * 3) < 1; };
    const layer = (x: number, y: number) => { const d = -y + 0.35 * noise(x * 0.5, 2) + 0.1 * noise(x * 2, 5); return d < 0.34 ? "#4a2a55" : d < 1.5 ? "#8a4a34" : d < 3.4 ? "#74392c" : d < 6.8 ? "#5a2c2c" : "#40203a"; };
    s.sheet(170, 120, (u, v) => { const x = (u - 0.5) * 2 * X, y0 = ground(x, EDGE); return [x, y0 + (D - y0) * v, EDGE + 0.03 * noise(x * 4, v * 40)]; }, (p) => layer(p.x, p.y));
    // The burrow is cut out of the front by moving its points back into the hill, which makes its walls at the same time.
    void hole;
    for (let i = 0; i < 120; i++) { const x = (r() - 0.5) * 2 * X, y = -0.5 - r() * 9.6, q = 0.05 + r() ** 2 * 0.2; if (Math.hypot(x / 2.5, (y + 5.75) / 1.75) < 1) continue; s.down(x, y, EDGE + 0.012, 0, 0, r() * 3, 1, 0.72, 0.35).ball(q, blend(layer(x, y), ["#d59a76", "#b98a94", "#8c6b8f"][i % 3]!, 0.55), 9, 6).up(); }
    s.rough = 0.004;
    for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 2 * X, L = 0.5 + r() * 1.4, d = r() < 0.5 ? -1 : 1; if (Math.abs(x) < 0.5) continue; s.rope([[x, ground(x, EDGE) - 0.06, EDGE + 0.01], [x + d * 0.08, -L * 0.4, EDGE + 0.05], [x + d * 0.3 * r(), -L * 0.75, EDGE + 0.04], [x + d * 0.42, -L, EDGE + 0.01]], (t) => 0.024 * (1 - t * 0.8), "#a86f58", 5, 9); }
    this.solid(s, g, { fog: 0 }); this.parts.push({ g, x0: -14, x1: 14, y0: 0 });
  }

  /** The oak that goes up to the market. Seen from home it stands behind, to the right, its lanterns lit. */
  private oak() {
    const g = (this.oakG = new Group()); this.group.add(g);
    const s = new Shape(0.012), bark = (p: Vector3) => blend("#4b2c50", "#8a5560", 0.5 + 0.5 * noise(Math.atan2(p.x, p.z) * 3.2, p.y * 1.4)), y0 = 0;
    s.rope([[0, y0 - 0.1, 0], [0.03, 0.8, 0.02], [-0.05, 1.7, 0], [0.05, 2.7, -0.02], [0, 4, 0], [0.05, 6.2, 0], [0, 8.4, 0]], (t) => 0.27 - t * 0.11 + 0.16 * Math.exp(-t * 26), bark as unknown as string, 11, 40);
    for (const [a, l] of [[0.4, 0.5], [1.9, 0.42], [3.3, 0.55], [4.7, 0.46]] as const) s.rope([[Math.cos(a) * 0.14, y0 + 0.16, Math.sin(a) * 0.14], [Math.cos(a) * 0.32, y0 + 0.03, Math.sin(a) * 0.32], [Math.cos(a) * l, y0 - 0.05, Math.sin(a) * l]], (t) => 0.075 * (1 - t * 0.6), "#5b3657", 6, 7);
    const limb = (y: number, a: number, l: number, up: number) => s.rope([[0, y, 0], [Math.cos(a) * l * 0.45, y + up * 0.35, Math.sin(a) * l * 0.45], [Math.cos(a) * l, y + up, Math.sin(a) * l]], (t) => 0.085 * (1 - t * 0.7), "#6b4159", 6, 8);
    limb(2.0, 2.7, 1.25, 0.45); limb(2.35, 0.5, 1.2, 0.5); limb(2.7, 4.4, 1.1, 0.55); limb(3.1, 1.5, 0.9, 0.5);
    this.solid(s, g, { ink: 1.3, shadow: false });
    const leaf = { dark: "#3a2163", mid: "#8a3f7c", light: "#ff9d6a" };
    g.add(foliage(this.light, this.air, [
      { x: -1.15, y: 2.65, z: 0.35, r: 0.62 }, { x: -0.5, y: 3.05, z: 0.55, r: 0.66 }, { x: 0.25, y: 2.95, z: 0.6, r: 0.62 }, { x: 1.05, y: 2.95, z: 0.3, r: 0.68 }, { x: 0.55, y: 3.6, z: 0.25, r: 0.82 }, { x: -0.4, y: 3.75, z: 0.05, r: 0.84 }, { x: 1.3, y: 3.6, z: -0.15, r: 0.66 }, { x: -1.15, y: 3.35, z: -0.1, r: 0.66 },
    ], { seed: 4, per: 40, size: 0.44, ...leaf, through: 0.5 }));
    // Lanterns hang where the market is.
    const lamp = new Shape(0.002), put: [number, number, number, string][] = [[-1.12, 2.02, 0.55, "#ffb347"], [-0.52, 2.3, 0.95, "#ff8f6b"], [0.98, 2.26, 0.72, "#ffd36b"]];
    for (const [x, y, z, c] of put) { lamp.down(x, y, z); lamp.rope([[0, 0.10, 0], [0.01, 0.42, -0.03]], 0.004, "#2b1a33", 4, 3); lamp.pot([[0.02, -0.095], [0.062, -0.07], [0.078, 0], [0.062, 0.07], [0.02, 0.095]], c, 10); lamp.up(); const l = glow(this.air, c, 0.42, { flicker: 0.08 }); (l.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = 0.42; l.position.set(x, y, z); g.add(l); }
    this.solid(lamp, g, { ink: 1.1, glow: 0.75 });
    this.spots.push({ id: "market", at: new Vector3(), r: 0.8 }); this.parts.push({ g, x0: -1.5, x1: 5, y0: -3 });
  }

  /** Far off: a fire with somebody at it, and a lit tent. */
  private afar() {
    const f = (this.fireG = new Group()), t = (this.tentG = new Group()); this.group.add(f, t);
    const s = new Shape(0.01); for (let i = 0; i < 5; i++) s.down(0, 0.03, 0, 0, i * 1.2566, 0).down(0.09, 0, 0, 0, 0, 1.25).stick(0.028, 0.02, 0.2, "#4b2c40", 6).up().up(); this.solid(s, f, { ink: 0.9 });
    const fl = flame(this.air, 0.36); fl.position.y = 0.03; f.add(fl); this.fires.push(fl);
    const dim = (m: Mesh, k: number) => { (m.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = k; return m; };
    const l = dim(glow(this.air, "#ff8a3c", 1.1, { flicker: 0.16, hard: 2.2 }), 0.42); l.position.set(0, 0.2, -0.05); f.add(l);
    f.add(sparks(this.air, Array.from({ length: 9 }, () => ({ x: 0, y: 0.1, z: 0, size: 0.05, colour: "#ffb04a", kind: "ember" as const }))));
    const q = new Shape(0.006); q.down(0, 0, 0, 0, -0.5, 0, 0.92);
    q.sheet(8, 6, (u, v) => { const a = (v - 0.5) * 2; return [a * 0.52, 0.86 * (1 - Math.abs(a) ** 1.08), (u - 0.5) * 1.05]; }, (p) => (Math.floor((p.z + 0.6) * 5) % 2 ? "#e8b48f" : "#c8776f")); q.up(); this.solid(q, t, { ink: 0.9 });
    const tl = dim(glow(this.air, "#ffbf6b", 0.75, { flicker: 0.05 }), 0.45); tl.position.set(-0.2, 0.3, 0.5); t.add(tl);
    this.spots.push({ id: "agents", at: new Vector3(), r: 0.6 }, { id: "settings", at: new Vector3(), r: 0.7 }); this.parts.push({ g: f, x0: -4, x1: 5, y0: -3 }, { g: t, x0: -4, x1: 5, y0: -3 });
  }
  /** Puts the oak, the far fire and the far tent where this picture has room for them. `half` says how far one sees to the side at a depth. */
  compose(half: (behind: number) => number) {
    const slim = half(0) < 1, set = (g: Group, id: string, x: number, z: number, k: number, up: number, side = 0) => { g.position.set(x, ground(x, z), z); g.scale.setScalar(k); const s = this.spots.find((q) => q.id === id)!; s.at.set(x + side * k, g.position.y + up * k, z); };
    if (slim) { set(this.oakG, "market", half(6.2) * 0.66, -6.2, 0.52, 2.8); set(this.fireG, "agents", -half(5.4) * 0.7, -5.4, 1, 0.25); set(this.tentG, "settings", half(3.9) * 0.74, -3.9, 0.62, 0.4); }
    else { set(this.oakG, "market", Math.min(1.75, half(2.9) * 0.8), -2.9, 1, 2.55, -0.45); set(this.fireG, "agents", -Math.min(2.2, half(5.2) * 0.62), -5.2, 1, 0.25); set(this.tentG, "settings", Math.min(1.5, half(6.4) * 0.2), -6.4, 0.9, 0.4); }
  }

  /** Fireflies, and a hatch in the grass with gold light in its cracks. */
  private near() {
    const g = new Group(); this.group.add(g); const r = seeded(31);
    g.add(sparks(this.air, Array.from({ length: 26 }, () => ({ x: (r() - 0.5) * 7, y: 0.2 + r() * 1.5, z: -3.4 + r() * 4.4, size: 0.035 + r() * 0.03, colour: r() < 0.7 ? "#ffe08a" : "#b6ffce", kind: "fly" as const }))));
    const hx = -0.62, hz = 0.86, hy = ground(hx, hz), s = new Shape(0.004); s.down(hx, hy + 0.012, hz, 0.06, 0.22, 0);
    for (let i = 0; i < 4; i++) s.down((i - 1.5) * 0.086, 0.012, 0).box(0.076, 0.024, 0.26, blend("#8a5a3c", "#b57b4b", (i * 0.37) % 1), 2).up();
    for (const z of [-0.085, 0.085]) s.down(0, 0.03, z).box(0.36, 0.014, 0.03, "#4a3040").up(); s.down(0.1, 0.045, 0.02).rope([[-0.03, 0, 0], [-0.02, 0.035, 0], [0.02, 0.035, 0], [0.03, 0, 0]], 0.007, "#3a2a38", 5, 8).up(); s.up(); this.solid(s, g, { ink: 1.3, shadow: true });
    const l = glow(this.air, "#ffb23c", 0.42, { flicker: 0.05, hard: 1.7 }); l.position.set(hx, hy + 0.03, hz + 0.02); (l.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = 0.5; g.add(l);
    this.spots.push({ id: "money", at: new Vector3(hx, hy, hz), r: 0.26 }); this.parts.push({ g, x0: -4, x1: 4, y0: -3 });
  }

  /** Only what the camera can see is drawn. */
  see(x: number, y: number, half: number) { for (const p of this.parts) p.g.visible = p.x1 > x - half && p.x0 < x + half && (p.y0 >= 0 ? y < 2.2 : y > p.y0); }
  /** How thick the grass stands: 1, or less on a slow machine. */
  thin(k: number) { for (const b of this.blades) { const g = b.geometry as unknown as { instanceCount: number; userData: { n?: number } }; g.userData.n ??= g.instanceCount; g.instanceCount = Math.round(g.userData.n * k); } }
}
