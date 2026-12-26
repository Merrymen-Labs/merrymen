/**
 * THINGS THAT STAND IN THE COUNTRY AND THINGS HE HOLDS. Each one is drawn into a `Shape`, so whoever builds a place
 * can put many of them into one draw. One unit is as tall as a person.
 */
import { CylinderGeometry, Vector3 } from "three";
import { seeded, type Shape } from "./shape";

type Point = [number, number, number];

/** A ridge tent with a striped cloth, one flap tied back, crossed poles and four pegged ropes. The door looks along +z. */
export function tent(s: Shape, o: { cloth?: [string, string]; inside?: string; wood?: string; open?: number } = {}) {
  const [a, b] = o.cloth ?? ["#f3cfa3", "#cf5f72"], dark = o.inside ?? "#5a2747", wood = o.wood ?? "#7d5040", H = 0.96, W = 0.62, D = 1.2, open = o.open ?? 1;
  const rough = s.rough; s.rough = 0;
  // The cloth hangs a little between the ridge and the ground, and the ridge itself is not a ruler.
  const ridge = (t: number) => H - 0.035 * Math.sin(Math.PI * t), roof = (side: 1 | -1, t: number, v: number): Point => { const sag = Math.sin(Math.PI * v) * 0.055; return [side * (W * v - sag * 0.7), ridge(t) * (1 - v) - sag * 0.45 + 0.012 * Math.sin(t * 19) * v, D / 2 - D * t]; };
  for (const side of [1, -1] as const) for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6; s.sheet(2, 7, (u, v) => roof(side, side > 0 ? t0 + (t1 - t0) * u : t1 + (t0 - t1) * u, v), i % 2 ? b : a); }
  // The back wall, seen through the door, and a lit floor.
  s.sheet(1, 1, (u, v) => { const x = (u - 0.5) * 2 * W * v; return [x, H * (1 - v) - 0.01, -D / 2 + 0.02]; }, dark); s.sheet(1, 1, (u, v) => [(u - 0.5) * 1.7 * W, 0.012, D / 2 - v * D], "#8d3f52");
  // Two halves of the front: one hangs, the other is rolled back and tied.
  s.sheet(3, 6, (u, v) => { const q = 1 - v; return [-W * v * (1 - u * 0.93), H * q - 0.01, D / 2 + 0.012 + 0.03 * Math.sin(u * 6 + v * 3) * v]; }, (p) => (p.y > 0.14 ? a : b));
  s.sheet(3, 6, (u, v) => { const q = 1 - v, k = 1 - open * (0.62 * Math.sin(Math.PI * Math.min(1, v * 0.86))) * u; return [W * v * (1 - (1 - 0.08) * u * k * (1 - 0.55 * open)), H * q - 0.01, D / 2 + 0.014 + 0.07 * u * v * open]; }, (p) => (p.y > 0.14 ? a : b));
  s.rough = 0.004;
  for (const z of [D / 2 + 0.03, -D / 2 - 0.03]) for (const k of [1, -1]) s.rope([[k * (W + 0.02), -0.04, z], [k * W * 0.5, H * 0.5 - 0.02, z], [-k * 0.1, H + 0.15, z]], 0.02, wood, 6, 5);
  s.rope([[0, H + 0.012, D / 2 + 0.1], [0, H - 0.02, 0], [0, H + 0.012, -D / 2 - 0.1]], 0.017, wood, 6, 8);
  for (const [x, z] of [[W + 0.3, D / 2 + 0.34], [-W - 0.3, D / 2 + 0.34], [W + 0.3, -D / 2 - 0.3], [-W - 0.3, -D / 2 - 0.3]] as const) { const zs = Math.sign(z) * (D / 2 + 0.03); s.rope([[0, H + 0.02, zs], [x * 0.55, H * 0.42, (z + zs) / 2], [x, 0.02, z]], 0.0055, "#e9cfa8", 4, 6); s.down(x, -0.02, z, Math.sign(z) * 0.35, 0, -Math.sign(x) * 0.35).stick(0.014, 0.009, 0.1, wood, 5).up(); }
  s.rough = rough; return s;
}
/** A pennant on a stick, for the top of anything. */
export function pennant(s: Shape, x: number, y: number, z: number, colour = "#ffc93c", size = 0.24) {
  const sw = s.sway, r = s.rough; s.rough = 0; s.down(x, y, z); s.stick(0.008, 0.006, size * 1.25, "#7d5040", 5); s.sway = 0;
  s.sheet(5, 1, (u, v) => [0.006 + u * size, size * 1.22 - v * size * 0.5 * (1 - u) - u * size * 0.25, 0.02 * Math.sin(u * 5)], colour, { sway: (p) => p.x * 0.35 }); s.up(); s.sway = sw; s.rough = r; return s;
}
/** Logs laid in a star, and a ring of stones round them. */
export function hearth(s: Shape, o: { ring?: number; logs?: number } = {}) {
  const n = o.logs ?? 5, r = seeded(9), ring = o.ring ?? 0.26;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.3; s.down(Math.cos(a) * 0.17, 0.025, Math.sin(a) * 0.17, 0, -a, 0).down(0, 0, 0, 0, 0, 1.12).stick(0.03, 0.021, 0.24, i % 2 ? "#5b3440" : "#6d3f42", 6).up().up(); }
  const m = Math.round(ring * 34); for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + r() * 0.2, q = 0.03 + r() * 0.018; s.down(Math.cos(a) * ring, q * 0.45, Math.sin(a) * ring, r() * 3, r() * 3, 0, 1.15, 0.8, 1).ball(q, i % 3 ? "#8f7ba6" : "#b39cb6", 7, 5).up(); }
  return s;
}
/** A paper lantern on its string. Its light is a `glow` put behind it. */
export function lantern(s: Shape, x: number, y: number, z: number, colour: string, k = 1, cord = 0.36) {
  s.down(x, y, z, 0, 0, 0, k); if (cord) s.rope([[0, 0.1, 0], [0.006, 0.1 + cord * 0.5, 0], [0, 0.1 + cord, -0.01]], 0.004, "#2b1a33", 4, 3);
  s.pot([[0.0, -0.1], [0.03, -0.1], [0.062, -0.076], [0.082, -0.03], [0.082, 0.03], [0.062, 0.076], [0.03, 0.1], [0, 0.1]], colour, 12); s.down(0, 0.098, 0).stick(0.032, 0.028, 0.018, "#4a2a3c", 8).up(); s.down(0, -0.114, 0).stick(0.026, 0.032, 0.018, "#4a2a3c", 8).up(); return s.up();
}
/** Two sloping doors over the way down, in a frame of stones, with a ring to pull. */
export function hatch(s: Shape, o: { open?: number } = {}) {
  const r = seeded(4), up = o.open ?? 0, tilt = -0.34;
  for (let i = 0; i < 15; i++) { const a = (i / 15) * 6.283, x = Math.cos(a) * 0.27, z = Math.sin(a) * 0.21, q = 0.042 + r() * 0.02; s.down(x, 0.02 + Math.max(0, -z) * 0.42, z, r(), r() * 3, r(), 1.1, 0.85, 1).ball(q, ["#8c78a8", "#a892b4", "#76639a"][i % 3]!, 7, 5).up(); }
  s.down(0, 0.075, 0, -tilt, 0, 0);
  for (const side of [-1, 1]) { s.down(side * 0.2, 0.012, 0, 0, 0, side * -up); for (let i = 0; i < 2; i++) s.down(-side * (0.05 + i * 0.098), 0.012, 0).box(0.09, 0.026, 0.31, i ? "#b97a4a" : "#a4683f", 2).up(); for (const z of [-0.1, 0.1]) s.down(-side * 0.1, 0.031, z).box(0.185, 0.012, 0.028, "#51313f").up(); s.down(-side * 0.165, 0.045, 0).rope([[-0.022, 0, 0], [-0.018, 0.034, 0.004], [0.018, 0.034, 0.004], [0.022, 0, 0]], 0.0065, "#3a2a38", 5, 8).up(); s.up(); }
  return s.up();
}
/** Small wild flowers, standing in families. No ink: ink would turn them into pins. */
export function flowers(s: Shape, x: number, z: number, y: (x: number, z: number) => number, o: { n?: number; colour?: string; heart?: string; stem?: string; seed?: number; size?: number } = {}) {
  const r = seeded(o.seed ?? 1), n = o.n ?? 5, k = o.size ?? 1, stem = o.stem ?? "#5d3f86", v = new Vector3(), rough = s.rough; s.rough = 0;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 0.13 * k, X = x + Math.cos(a) * d * 1.5, Z = z + Math.sin(a) * d, h = (0.07 + r() * 0.075) * k, bx = (r() - 0.5) * 0.05, w = 0.0032 * k, q = (0.0115 + r() * 0.006) * k; v.set(X, y(X, Z), Z); s.sway = 0.0;
    s.sheet(1, 3, (u, t) => [v.x + bx * t * t + (u - 0.5) * w * 2, v.y + h * t, v.z], stem, { sway: (p) => (p.y - v.y) * 0.5 });
    const lean = 0.55 + r() * 0.5, turn = (r() - 0.5) * 1.4; s.down(v.x + bx, v.y + h, v.z + 0.002, lean, turn, 0);
    for (let j = 0; j < 5; j++) s.down(0, 0, 0, 0, j * 1.2566, 0).sheet(2, 2, (u, t) => [(u - 0.5) * q * 1.5 * Math.sin(Math.PI * (0.18 + t * 0.72)), 0.25 * q * t * t, q * 0.18 + t * q * 1.55], o.colour ?? "#fff3dc", { sway: h * 0.5 }).up();
    s.down(0, q * 0.12, 0, 0, 0, 0, 1, 0.55, 1).bud(q * 0.42, o.heart ?? "#ffb13c", h * 0.5).up(); s.up();
  }
  s.rough = rough; return s;
}

/** A dry stone wall, a person wide and chest high. */
export function wall(s: Shape, o: { w?: number; h?: number } = {}) {
  const w = o.w ?? 1.5, h = o.h ?? 0.62, r = seeded(12), tones = ["#8f7fae", "#a08fbb", "#7d6da0", "#b3a2c6", "#8a7596"]; let y = 0;
  for (let row = 0; y < h; row++) { const tall = 0.13 + r() * 0.05; let x = -w / 2 + (row % 2 ? -0.04 : 0.02) + r() * 0.03; while (x < w / 2) { const l = 0.14 + r() * 0.16, sag = Math.abs(x + l / 2) > w * 0.42 ? 0.86 : 1; s.down(x + l / 2, y + tall / 2, (r() - 0.5) * 0.03, (r() - 0.5) * 0.12, (r() - 0.5) * 0.16, (r() - 0.5) * 0.1, l * 0.52, tall * 0.54 * sag, 0.13).ball(1, tones[Math.floor(r() * 5)]!, 9, 6).up(); x += l * 0.96; } y += tall * 0.9; }
  // Moss, and a few tufts where the wall leans on the ground.
  for (let i = 0; i < 7; i++) s.down((r() - 0.5) * w * 0.9, h * (0.86 + r() * 0.16), 0.02, 0, 0, 0, 0.07 + r() * 0.05, 0.022, 0.08).ball(1, i % 2 ? "#6f7f45" : "#87964f", 7, 5).up(); return s;
}
/** A field gate on its post. The post is at x = -0.75, so turning the whole thing swings it. */
export function gate(s: Shape) {
  const wood = "#a5654a", dark = "#7d4a3a"; s.down(-0.78, 0, 0).box(0.1, 1.76, 0.1, dark).up(); s.down(0.8, 0, 0).box(0.1, 1.76, 0.1, dark).up();
  for (const [x, k] of [[-0.78, 1], [0.8, 1]] as const) s.down(x, 0.88 * k, 0, 0, 0.78, 0).stick(0.085, 0.01, 0.08, wood, 4).up(); s.down(0, 0.44, 0);
  for (let i = 0; i < 4; i++) s.down(0, -0.3 + i * 0.22, 0.045, 0, 0, (i % 2 ? 1 : -1) * 0.012).box(1.5, 0.085, 0.036, i % 2 ? "#b87a58" : wood).up(); s.down(0, 0.03, 0.075, 0, 0, 0.4).box(1.52, 0.075, 0.03, "#8f5640").up(); for (const x of [-0.62, 0.62]) s.down(x, 0.03, 0.02).box(0.075, 0.86, 0.036, dark).up(); s.up();
  s.down(0.62, 0.48, 0.12).box(0.15, 0.13, 0.05, "#c9a24b").down(0, 0.06, 0).rope([[-0.045, 0, 0], [-0.045, 0.075, 0], [0.045, 0.075, 0], [0.045, 0, 0]], 0.013, "#6f6a86", 6, 12).up().up(); return s;
}
/** A hand lantern: it hangs from the point where it is held. */
export function lamp(s: Shape) {
  const iron = "#4a3f5e", r = s.rough; s.rough = 0; s.rope([[-0.045, -0.045, 0], [-0.034, 0, 0], [0.034, 0, 0], [0.045, -0.045, 0]], 0.0065, iron, 6, 14); s.down(0, -0.075, 0).stick(0.062, 0.018, 0.034, iron, 8).up(); s.down(0, -0.086, 0).stick(0.066, 0.066, 0.012, iron, 8).up(); s.down(0, -0.182, 0).stick(0.052, 0.058, 0.096, "#5b4f78", 8).up();
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; s.down(Math.cos(a) * 0.059, -0.184, Math.sin(a) * 0.059).stick(0.0055, 0.0055, 0.1, iron, 5).up(); } s.down(0, -0.2, 0).stick(0.068, 0.064, 0.02, iron, 8).up(); s.rough = r; return s;
}
export function leaf(s: Shape) { s.sheet(6, 8, (u, v) => { const w = Math.sin(Math.PI * Math.min(1, v * 1.05)) ** 0.8 * 0.05; return [(u - 0.5) * 2 * w, (v - 0.5) * 0.2, 0.02 * Math.cos((u - 0.5) * 3) + Math.sin(v * 3) * 0.018]; }, (p) => (Math.abs(p.x) < 0.006 ? "#b8622f" : "#e8954a")); s.rope([[0, -0.1, 0.005], [0.01, -0.15, 0]], 0.004, "#8f4a2c", 5, 4); return s; }
/** A full sack, tied with cord. */
export function sack(s: Shape) {
  s.pot([[0, 0], [0.17, 0.004], [0.225, 0.05], [0.235, 0.13], [0.205, 0.22], [0.135, 0.3], [0.066, 0.338], [0.058, 0.352], [0.08, 0.38], [0.112, 0.425], [0.095, 0.43], [0.05, 0.4], [0, 0.39]], (p) => (p.y > 0.345 ? "#e6c79a" : p.y < 0.05 ? "#b98a62" : "#d6ae7e"), 16);
  s.rope(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * 6.2832; return [Math.cos(a) * 0.066, 0.348, Math.sin(a) * 0.066] as Point; }), 0.012, "#8a4a34", 6, 20); s.down(0, 0.15, 0.222, -0.12, 0, 0).add(coinPatch(), "#ffc93c", { rough: 0 }).up(); return s;
}
const coinPatch = () => new CylinderGeometry(0.075, 0.075, 0.018, 16).rotateX(Math.PI / 2);
/** A bow as tall as his chest and head, held at its middle, belly towards +z. */
export function bow(s: Shape, o: { drawn?: number } = {}) {
  const k = o.drawn ?? 0, wood = "#9a5a38", bend = (t: number): Point => { const a = t * 2 - 1; return [0, a * 0.42 * (1 - 0.05 * k), 0.06 - 0.17 * a * a - 0.05 * k * a * a + (Math.abs(a) > 0.86 ? (Math.abs(a) - 0.86) * 0.5 : 0)]; }, pts = Array.from({ length: 13 }, (_, i) => bend(i / 12));
  s.rope(pts, (t) => 0.0135 - 0.009 * Math.abs(t * 2 - 1) ** 1.6, wood, 7, 30); s.rope([bend(0.44), bend(0.5), bend(0.56)], 0.0185, "#5a2f4a", 8, 8); s.rope([pts[0]!, [0, 0, pts[0]![2] - 0.012 - 0.2 * k], pts[12]!], 0.0028, "#fff1d6", 4, k ? 2 : 6); return s;
}
/** A stump with rings on its top: something to sit on. */
export function stump(s: Shape, o: { r?: number; h?: number } = {}) {
  const r = o.r ?? 0.17, h = o.h ?? 0.3; s.pot([[0, 0], [r * 1.5, -0.01], [r * 1.16, 0.05], [r * 1.02, 0.12], [r, h - 0.02], [r * 0.96, h], [0, h + 0.004]], (p) => (p.y > h - 0.012 ? (Math.hypot(p.x, p.z) > r * 0.84 ? "#8a4a34" : Math.hypot(p.x, p.z) % (r * 0.3) < r * 0.07 ? "#c98a5a" : "#e6b283") : "#8a4a3a"), 18);
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; s.rope([[Math.cos(a) * r * 0.9, 0.07, Math.sin(a) * r * 0.9], [Math.cos(a) * r * 1.5, 0.02, Math.sin(a) * r * 1.5], [Math.cos(a) * r * 2, -0.03, Math.sin(a) * r * 2]], (t) => 0.03 * (1 - 0.7 * t), "#7d4232", 6, 8); } return s;
}
