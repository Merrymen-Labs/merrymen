/**
 * ON THE HEAD AND BEFORE THE EYES. Everything is cut to the head it sits on: a hat knows how wide the skull is, where
 * the eyes are and what it does with the hair, the hood and the ponytail under it.
 */
import type { Body } from "./body";
import { Cut, girth, type Joint, type Made as Plain, type P3 } from "./worn-cut";

/** What a hat does to what is under it, in centimetres: its middle, how far it tips back, its half widths, from how high above that line hair is gone (null: a band that only presses), how far a high ponytail is let down, and how deep the shade under its edge is. */
export type Hat = { at: P3; tilt: number; r: [number, number]; cut: number | null; spring: number; band?: number; tail?: P3; shade: number };
export type Made = Plain & { hat?: Hat };
export type Maker = (s: Cut, f: Fit) => Made;

/** The measures of a body, in centimetres of a hundred. */
export type Fit = { body: Body; /** Middle of the face, height of the eyes, middle of the skull. */ x: number; eye: number; z: number; /** Half as wide as the face; the plane its middle lies on; the tip of the nose. */ a: number; front: number; nose: number; eyes: [P3, P3]; /** How wide and deep a hat has to be. */ r: [number, number]; hood: boolean; tail: boolean; joint: (bone: string) => P3 };
export function measure(body: Body): Fit {
  const f = body.face, c = 100, hood = body.name === "wren", tail = body.name === "john";
  return {
    body, x: f.cx * c, eye: f.eye * c, z: (f.z - 0.0565) * c, a: f.a * c, front: f.z * c, nose: f.nose * c, eyes: [[f.eR[0] * c, f.eR[1] * c, f.z * c], [f.eL[0] * c, f.eL[1] * c, f.z * c]],
    r: hood ? [7.55, 8.25] : tail ? [7.0, 7.55] : [6.95, 7.5], hood, tail, joint: (b) => { const i = body.at(b) * 3; return [body.pos[i]! * c, body.pos[i + 1]! * c, body.pos[i + 2]! * c]; },
  };
}

const dab = Cut.dab, by = Cut.by, PI = Math.PI, sin = Math.sin, cos = Math.cos;
/** From here on `y` is up through the hat and 1 is the edge of the head. */
const sit = (s: Cut, h: Hat, roll = 0) => s.down(h.at[0], h.at[1], h.at[2], -h.tilt, 0, roll, h.r[0], 1, h.r[1]);
/** The same without stretching, for things put onto a hat. */
const upon = (s: Cut, h: Hat, roll = 0) => s.down(h.at[0], h.at[1], h.at[2], -h.tilt, 0, roll);
const place = (h: Hat, x: number, y: number, z: number): P3 => { const c = cos(h.tilt), q = sin(h.tilt); return [h.at[0] + x, h.at[1] + y * c + z * q, h.at[2] - y * q + z * c]; };
const hatFor = (f: Fit, o: { lift: number; tilt: number; wide?: number; cut?: number | null; spring?: number; band?: number; back?: number; shade: number }): Hat => ({ at: [f.x, f.eye + o.lift, f.z + (o.back ?? 0)], tilt: o.tilt, r: [f.r[0] * (o.wide ?? 1), f.r[1] * (o.wide ?? 1)], cut: o.cut === undefined ? 0.5 : o.cut, spring: o.spring ?? 14, band: o.band ?? 0, shade: o.shade, tail: f.tail && o.cut !== null ? [0, -6.4, -1.6] : undefined });
/** Closes a hat from below, so nobody looks up into an empty one. */
const lid = (s: Cut, h: Hat) => { s.on(0).mark("none").inked(0); sit(s, h).pot([[0.97, 0.35], [0, 0.55]], dab("dark"), 20).up(); s.inked(1); };

/** One long feather over the right ear, as an archer wears it, and a small one behind it. */
export const feather: Maker = (s, f) => {
  const x = f.x - f.r[0] * (f.hood ? 0.97 : 0.95), y = f.eye + (f.hood ? 4.6 : 4.1), z = f.z + 2.2, pts: P3[] = [[x + 1.0, y - 1.5, z + 0.8], [x - 1.1, y + 2.4, z - 0.2], [x - 2.3, y + 6.8, z - 2.2], [x - 2.2, y + 10.8, z - 5.2], [x - 0.6, y + 13.6, z - 9.0]], vane = (t: number) => sin(PI * Math.min(1, 0.07 + 0.95 * t ** 0.8)) ** 0.6;
  s.bone("head").on(1).mark("barb").vane(pts, (t) => (t < 0.12 ? 0.17 : 2.05 * vane((t - 0.12) / 0.88)), (t) => 0.24 * (1 - t * 0.7), dab("accent", 1, "light"), { rows: 13, flat: [-0.42, 0.1, 0.9], bend: (t) => t ** 1.2 });
  s.vane([[x + 0.8, y - 1.3, z + 0.1], [x - 1.7, y + 0.9, z - 0.9], [x - 3.4, y + 3.4, z - 3.0], [x - 4.0, y + 5.6, z - 5.8]], (t) => (t < 0.14 ? 0.15 : 1.2 * vane((t - 0.14) / 0.86)), 0.15, dab("light", 0.96, "accent"), { rows: 8, flat: [-0.5, 0.2, 0.84], bend: (t) => t * 0.8 });
  s.on(0).mark("none").down(x + 0.1, y + 0.1, z + 0.55, 0.2, 0, 0.45).pebble(0.78, 0.78, 0.6, dab("gold"), 1).up();
  return { joints: [{ bone: "head", at: [x + 1, y - 1, z], to: [x - 1.6, y + 13, z - 8], k: 26, d: 0.16, g: 2, wind: 1.1, most: 0.62 }] };
};

/** A band of cloth tied round the brow, its two ends loose behind one ear. */
export const bandana: Maker = (s, f) => {
  const h = hatFor(f, { lift: 3.7, tilt: 0.2, cut: null, wide: 1, band: 1.0, spring: 30, shade: 1.75 }), n = 40, own = (b: string) => (f.hood ? /^(head|tip|hood|hair)/ : /^(head|hair)/).test(b), at = (from: number, to: number) => girth(f.body, { at: h.at, tilt: h.tilt, from, to, steps: n, who: own });
  // Its lower edge lies where the hair is widest, its upper one leans in with the head.
  const tight = (q: [number, number]): [number, number] => { const k = Math.max(1, Math.hypot(q[0] / h.r[0], q[1] / h.r[1]) / 1.045); return [q[0] / k, q[1] / k]; }, low = at(-1.7, 0.1).map(tight), high = at(0.2, 1.7).map(tight), ring = (k: number, y: number, out: number) => (u: number): P3 => { const i = Math.round(u * n) % n, a = u * 2 * PI, l = low[i]!, t = high[i]!; return place(h, l[0] + (t[0] - l[0]) * k + sin(a) * out, y, l[1] + (t[1] - l[1]) * k + cos(a) * out); }, rows = [ring(0, -1.0, -0.9), ring(0, -1.12, 0.12), ring(0.12, -0.75, 0.42), ring(0.88, 0.75, 0.42), ring(1, 1.12, 0.12), ring(1, 1.0, -0.9)];
  s.bone("head").on(0).mark("edge").pane(n, 5, (u, v) => rows[Math.round(v * 5)]!(u), (u, v) => [[0, 0.02, 0.17, 0.83, 0.98, 1][Math.round(v * 5)]!, u], dab("accent", 1, "light"));
  const a = 2.42, i = Math.round((a / (2 * PI)) * n), k = place(h, low[i]![0], 0, low[i]![1]), o: P3 = [sin(a), 0, cos(a)];
  s.mark("none").down(k[0] + o[0] * 0.7, k[1], k[2] + o[2] * 0.7, 0, a, 0).pebble(1.0, 0.9, 0.8, dab("accent", 0.94)).up();
  // The two ends. Each is on its own spring, the lower one longer.
  const end = (j: number, len: number, d: P3, w: number, flat: P3) => { const p: P3 = [k[0] + o[0] * 1.0, k[1] - 0.2, k[2] + o[2] * 1.0], q: P3 = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], m = (t: number, side: number, out: number): P3 => [p[0] + (q[0] - p[0]) * t + o[0] * out + o[2] * side, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t + o[2] * out - o[0] * side]; s.on(j).mark("edge", 1, 1).vane([p, m(0.28, 0.7, 1.1), m(0.62, -0.5, 0.7), q], (t) => w * (0.42 + 0.58 * Math.min(1, t * 2.2)) * (t > 0.96 ? 0.4 : 1), 0.12, dab("accent", j === 1 ? 1 : 0.9, "light"), { rows: 9, flat, bend: (t) => t ** 0.8 }); return { bone: "head", at: p, to: q, k: 1.5, d: 0.16, g: 7, wind: 1.5, most: 1.35 } as Joint; };
  return { hat: h, joints: [end(1, 14, [0.42, -0.72, -0.55], 1.2, [0.2, 0.35, -1]), end(2, 10.5, [0.72, -0.5, -0.48], 1.1, [1, 0.4, 0.25])] };
};

/** Knitted, with a turned-up edge and a bobble that wobbles. */
export const beanie: Maker = (s, f) => {
  const h = hatFor(f, { lift: 3.3, tilt: 0.16, wide: 1.02, shade: 2.3 }); s.bone("head").on(0);
  sit(s, h).mark("ribs", 30, 1).pot([[0.97, -0.9], [1.04, -1.25], [1.1, -0.9], [1.125, 0.5], [1.1, 1.75], [1.03, 2.05], [0.98, 1.7]], dab("accent", 0.96), 26); s.on(1).mark("knit", 26, 11);
  s.pot([[1.02, 1.5], [1.05, 2.9], [1.0, 4.7], [0.86, 6.4], [0.62, 7.7], [0.32, 8.45], [0, 8.6]], dab("accent"), 26, (y) => Math.max(0, (y - 3) / 5.6) ** 1.3).up();
  const top = place(h, 0.2, 9.6, -0.4); s.mark("none"); s.down(...top); s.sway = 1; s.fluff(2.25, 0.085, dab("light", 0.97), 2); s.sway = 0; s.up(); lid(s, h);
  return { hat: h, joints: [{ bone: "head", at: place(h, 0, 2.5, 0), to: place(h, 0, 11, -0.6), k: 34, d: 0.12, g: 5, wind: 0.5, most: 0.42 }] };
};

/** A wide soft brim and a tall point that has given way and nods behind him. */
export const wizard: Maker = (s, f) => {
  const h = hatFor(f, { lift: 4.0, tilt: 0.2, wide: 1.0, shade: 3.7 }), rim = (u: number) => { const a = u * 2 * PI, c = cos(a); return 0.55 * sin(a * 2 + 0.6) + 0.4 * sin(a * 3) + (c > 0 ? 1.5 * c ** 1.5 : -1.5 * c * c) - 0.7 * sin(a) ** 2; }; s.bone("head").on(0).mark("none");
  // The brim turns up over his eyes and hangs a little everywhere else.
  const ring = (r: number, y: number) => (u: number): P3 => { const a = u * 2 * PI, k = (r - 1) / 1.05; return [sin(a) * r * h.r[0], y + rim(u) * k * 1.25, cos(a) * r * h.r[1]]; }, rings = [ring(1.0, 0.25), ring(1.28, -0.12), ring(1.62, -0.3), ring(1.98, -0.15), ring(2.05, 0.02)], under = [ring(2.05, 0.02), ring(1.96, -0.45), ring(1.6, -0.62), ring(1.25, -0.42), ring(0.98, -0.1)];
  upon(s, h).sheet(34, 4, (u, v) => rings[4 - Math.round(v * 4)]!(u), dab("cloth", 0.92)).sheet(34, 4, (u, v) => under[4 - Math.round(v * 4)]!(u), dab("cloth", 0.72)).up();
  // The band and its buckle.
  sit(s, h).mark("none").pot([[1.0, -0.1], [1.05, 0.1], [1.03, 2.1], [0.97, 2.25]], dab("accent"), 28).up();
  upon(s, h).down(h.r[0] * 0.34, 1.15, h.r[1] * 1.0, 0.03, 0.36, 0).box(2.5, 2.35, 0.5, dab("gold")).down(0, 0, 0.14).box(1.35, 1.2, 0.5, dab("accent", 0.72)).up().up().up();
  // The cone leans before it breaks, which is why it looks old and not like a party hat.
  s.on(1).mark("stars", 7, 5); upon(s, h).loft([[0, 2.0, 0], [-0.3, 5.4, -0.2], [-1.3, 9.4, -0.9], [-1.4, 13.2, -2.4], [0.9, 16.4, -4.6], [4.6, 17.0, -7.0], [7.2, 14.6, -8.6]], (t) => { const r = (1 - t) ** 0.8 * (1 + 0.07 * sin(t * 21) * (1 - t));  return [h.r[0] * 0.985 * r + 0.06, h.r[1] * 0.985 * r + 0.06]; }, dab("cloth", 1, "gold"), { rows: 17, sides: 18, flat: [0, 0, 1], bend: (t) => Math.max(0, (t - 0.42) / 0.58) ** 1.2 }).up(); lid(s, h);
  const tip = place(h, 7.2, 14.6, -8.6), mid = place(h, -1.3, 11.2, -1.6);
  return { hat: h, joints: [{ bone: "head", at: mid, to: tip, k: 16, d: 0.17, g: 10, wind: 0.7, most: 0.8 }] };
};

/** A top hat worn a little to one side, with a card in its band. */
export const tophat: Maker = (s, f) => {
  const h = hatFor(f, { lift: 4.1, tilt: 0.15, wide: 0.97, shade: 2.9 }), roll = -0.07; s.bone("head").on(0).mark("none");
  sit(s, h, roll).pot([[0.97, 0.1], [1.02, 0.3], [0.985, 1.2], [0.955, 5.4], [0.985, 9.2], [1.05, 11.0], [1.03, 11.35], [0.92, 11.4], [0, 11.25]], by((p) => (p.y > 11.3 ? ["legs", 0.62] : ["legs", 0.5])), 28).pot([[1.03, 0.45], [1.035, 0.55], [1.0, 2.75], [0.97, 2.85]], dab("accent"), 28).up();
  const rim = (r: number, y: number) => (u: number): P3 => { const a = u * 2 * PI, k = Math.max(0, r - 1) / 0.5, c = Math.abs(sin(a)); return [sin(a) * h.r[0] * (1 + (r - 1) * (0.94 - 0.1 * c)), y + k * (2.5 * c ** 3 - 0.55 * (1 - c)), cos(a) * h.r[1] * (1 + (r - 1) * 1.06)]; }, top = [rim(1.0, 0.45), rim(1.25, 0.12), rim(1.46, 0.3), rim(1.52, 0.42)], low = [rim(1.52, 0.42), rim(1.46, -0.05), rim(1.24, -0.28), rim(0.97, -0.05)];
  upon(s, h, roll).sheet(32, 3, (u, v) => top[3 - Math.round(v * 3)]!(u), dab("legs", 0.56)).sheet(32, 3, (u, v) => low[3 - Math.round(v * 3)]!(u), dab("legs", 0.4));
  // The card: paper, with one leaf on it.
  s.down(-h.r[0] * 0.62, 3.9, h.r[1] * 0.82, -0.06, -0.62, 0.2).box(2.5, 3.6, 0.14, dab("paper")).inked(0.6).down(0, 0.1, 0.1).vane([[-0.05, -1.05, 0], [0, 0, 0.02], [0.05, 1.1, 0]], (t) => 0.72 * sin(PI * t) ** 0.8, 0.08, dab("leaf", 0.92), { rows: 4 }).up().up().inked(1).up(); lid(s, h);
  return { hat: h };
};

/** A plain good helmet: steel with a brass edge, a comb over the top and a plume that streams behind. */
export const helm: Maker = (s, f) => {
  const h = hatFor(f, { lift: 3.4, tilt: 0.14, wide: 1.02, shade: 2.3 }); s.bone("head").on(0);
  sit(s, h).mark("steel").pot([[1.01, 0.2], [1.045, 1.6], [1.03, 3.4], [0.94, 5.3], [0.76, 7.0], [0.48, 8.2], [0, 8.8]], dab("steel"), 24).mark("none").pot([[0.98, -0.9], [1.05, -1.1], [1.1, -0.7], [1.105, 0.55], [1.03, 0.95]], dab("gold"), 24).up();
  // Rivets on the edge, a short guard over the brow, a small round plate over each ear.
  const c = upon(s, h); c.inked(0.6); for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI + 0.31; c.down(sin(a) * h.r[0] * 1.1, -0.08, cos(a) * h.r[1] * 1.1).pebble(0.34, 0.34, 0.34, dab("gold", 1.12), 0).up(); } c.inked(1);
  c.mark("none").vane([[0, 1.5, h.r[1] * 1.1], [0, 0.2, h.r[1] * 1.15], [0, -1.7, h.r[1] * 1.14]], (t) => (t < 0.35 ? 1.5 : 1.5 * (1 - (t - 0.35) / 0.65) ** 0.55) + 0.1, 0.36, dab("gold"), { rows: 5, crisp: true });
  for (const k of [-1, 1]) c.down(k * h.r[0] * 1.07, -0.3, 0.4, 0, k * PI / 2, 0).mark("none").disc(1.9, 0.55, dab("gold", 0.96)).mark("steel").disc(1.25, 0.95, dab("steel")).up();
  // The comb follows the steel from brow to nape, and a plume grows out of the top of it.
  c.mark("none").vane([[0, 3.2, 1.03], [0, 5.3, 0.95], [0, 7.1, 0.77], [0, 8.35, 0.48], [0, 8.95, 0], [0, 8.35, -0.48], [0, 7.1, -0.77], [0, 5.3, -0.95], [0, 2.8, -1.03]].map(([x, y, z]): P3 => [x!, y!, z! * h.r[1]]), (t) => 1.0 * sin(PI * (0.06 + 0.88 * t)) ** 0.6, 0.5, dab("gold"), { rows: 11, flat: [1, 0, 0] }).up();
  const root = place(h, 0, 8.8, -0.4), P: P3[] = [root, place(h, 0, 12.2, -0.6), place(h, 0.3, 14.6, -4.2), place(h, 0.7, 12.8, -9.6), place(h, 1.0, 7.0, -13.2), place(h, 1.1, 1.2, -13.8)];
  s.on(1).mark("grain", 2.2, 1.4).loft(P, (t) => { const k = sin(PI * (0.09 + 0.905 * t ** 0.9)) ** 0.75; return [1.55 * k, 2.5 * k]; }, dab("accent"), { rows: 12, sides: 8, flat: [1, 0, 0], bend: (t) => t ** 1.3 }); lid(s, h);
  return { hat: h, joints: [{ bone: "head", at: root, to: place(h, 0.9, 8, -12), k: 11, d: 0.2, g: 8, wind: 1.1, most: 0.7 }] };
};

// ── before the eyes ─────────────────────────────────────────────────────

/** How far forward the face stands at a place on it: a flat front that turns away towards the ears. */
const face = (f: Fit, x: number) => { const r = Math.min(0.995, Math.abs(x - f.x) / f.a); return f.front - 7 + 7 * (1 - r ** 3) ** (1 / 3); };
/** A pane before one eye, bent with the face: `edge` gives its outline as x and y from the middle for a turn. */
const lens = (s: Cut, f: Fit, c: P3, edge: (a: number) => [number, number], off: number, tone: ReturnType<typeof dab>, n = 20) => { const at = (a: number, k: number): P3 => { const [x, y] = edge(a); return [c[0] + x * k, c[1] + y * k, face(f, c[0] + x * k) + off]; }; s.pane(n, 2, (u, v) => at(u * 2 * PI, v), (u, v) => { const [x, y] = edge(u * 2 * PI), w = 2.6; return [0.5 + (x * v) / w, 0.5 + (y * v) / w]; }, tone); };
const frame = (s: Cut, f: Fit, c: P3, edge: (a: number) => [number, number], off: number, r: number, tone: ReturnType<typeof dab>, n = 22) => { const pts: P3[] = Array.from({ length: n + 1 }, (_, i) => { const [x, y] = edge((i / n) * 2 * PI); return [c[0] + x, c[1] + y, face(f, c[0] + x) + off]; }); s.wire(pts, r, tone, 0, n + 4, 4); };
/** The bar over the ear, which goes in under the hair. */
const temples = (s: Cut, f: Fit, x: number, y: number, off: number, r: number, tone: ReturnType<typeof dab>) => { for (const k of [-1, 1]) { const X = f.x + k * x; s.wire([[X, y, face(f, X) + off], [f.x + k * (f.a + 0.35), y + 0.15, f.front - 2.4], [f.x + k * (f.a + 0.75), y + 0.1, f.front - 6]], r, tone); } };

/** Two big round lenses in thin brass. */
export const glasses: Maker = (s, f) => {
  const R = 1.86, ring = (a: number): [number, number] => [sin(a) * R, cos(a) * R * 0.95], off = 1.05, cs = f.eyes.map((e): P3 => [e[0] * 1.03, e[1] - 0.12, 0]); s.bone("head").on(0).mark("none").inked(0.55);
  for (const c of cs) frame(s, f, c, ring, off, 0.13, dab("gold")); const [l, r] = cs as [P3, P3]; s.wire([[l[0] + R * 0.95, l[1] + 0.35, face(f, l[0] + R) + off], [f.x, l[1] + 0.72, face(f, f.x) + off + 0.35], [r[0] - R * 0.95, r[1] + 0.35, face(f, r[0] - R) + off]], 0.13, dab("gold")); temples(s, f, Math.abs(r[0]) + R * 0.97, r[1] + 0.35, off, 0.13, dab("gold"));
  s.inked(0).mark("lens"); for (const c of cs) lens(s, f, c, ring, off, dab("paper")); return { glass: true };
};
/** Dark ones with a straight brow. */
export const shades: Maker = (s, f) => {
  const cut = (k: number) => (a: number): [number, number] => { const x = sin(a), y = cos(a), q = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p; return [q(x, 0.72) * 2.12 + (y > 0 ? k * 0.14 : 0), y > 0 ? q(y, 0.45) * 1.05 : q(y, 0.85) * 1.62]; }, off = 1.0; s.bone("head").on(0).mark("none").inked(0.7);
  const cs = f.eyes.map((e): P3 => [e[0] * 1.06, e[1] + 0.02, 0]), [l, r] = cs as [P3, P3]; cs.forEach((c, i) => frame(s, f, c, cut(i ? 1 : -1), off, 0.17, dab("dark", 0.7)));
  s.wire([[l[0] + 2.0, l[1] + 0.75, face(f, l[0] + 2) + off], [f.x, l[1] + 0.95, face(f, f.x) + off + 0.35], [r[0] - 2.0, r[1] + 0.75, face(f, r[0] - 2) + off]], 0.2, dab("dark", 0.7)); temples(s, f, Math.abs(r[0]) + 2.15, r[1] + 0.8, off, 0.2, dab("dark", 0.7));
  s.inked(0).mark("shade"); cs.forEach((c, i) => lens(s, f, c, cut(i ? 1 : -1), off + 0.02, dab("dark", 0.55, "accent"))); return { glass: true };
};
/** One lens before the left eye, on a chain that ends in the collar. */
export const monocle: Maker = (s, f) => {
  const e = f.eyes[1], c: P3 = [e[0] * 1.02, e[1] - 0.1, 0], R = 1.95, ring = (a: number): [number, number] => [sin(a) * R, cos(a) * R], off = 1.05, n = f.joint("neck"); s.bone("head").on(0).mark("none").inked(0.7); frame(s, f, c, ring, off, 0.2, dab("gold"), 24);
  const x = c[0] + R * 0.8, y = c[1] - R * 0.62, z = face(f, x) + off; s.down(x + 0.12, y - 0.1, z).pebble(0.32, 0.32, 0.32, dab("gold", 1.1), 0).up();
  // The chain hangs before his cheek and swings a little.
  s.on(1).inked(0.5); const from: P3 = [x + 0.15, y - 0.3, z], to: P3 = [f.x + f.a * 0.78, n[1] + 0.4, f.front - 0.6]; s.wire([from, [x + 0.95, y - 2.2, z - 0.5], [x + 0.75, y - 4.6, z - 0.6], to], 0.09, dab("gold", 1.05), (t) => sin(PI * t), 16);
  s.on(0).inked(0).mark("lens"); lens(s, f, c, ring, off, dab("paper")); return { glass: true, joints: [{ bone: "head", at: from, to, k: 14, d: 0.12, g: 8, most: 0.5 }] };
};
/** One pane of coloured glass from temple to temple. */
export const visor: Maker = (s, f) => {
  const W = f.a + 0.3, z = (x: number) => { const r = Math.min(0.999, Math.abs(x) / (W + 0.25)); return f.front - 6.4 + 7.75 * (1 - r ** 3.2) ** (1 / 3.2); }, top = (u: number) => f.eye + 1.75 - 0.5 * Math.abs(u) ** 3, low = (u: number) => f.eye - 1.72 + 0.65 * Math.abs(u) ** 2.2 + 0.5 * Math.max(0, 1 - Math.abs(u) * 5), line = (y: (u: number) => number): P3[] => Array.from({ length: 13 }, (_, i) => { const u = (i / 12) * 2 - 1; return [f.x + u * W, y(u), z(u * W)]; });
  s.bone("head").on(0).mark("none").inked(0.7).wire(line(top), 0.22, dab("dark", 0.95), 0, 26).wire(line(low), 0.12, dab("dark", 0.95), 0, 26);
  for (const k of [-1, 1]) s.down(f.x + k * (W + 0.1), f.eye + 0.1, f.front - 5.4, 0, k * PI / 2, 0).inked(1).disc(1.7, 0.7, dab("dark", 0.95)).disc(1.05, 1.0, dab("accent", 1.1)).up();
  s.inked(0).mark("visor").pane(24, 3, (u, v) => { const q = u * 2 - 1, a = low(q), b = top(q); return [f.x + q * W, a + (b - a) * v, z(q * W) + 0.04 + 0.22 * sin(PI * v)]; }, (u, v) => { const q = u * 2 - 1, a = low(q), b = top(q); return [0.5 + q * 0.95, 0.5 + (a + (b - a) * v - f.eye) / 5.2]; }, dab("accent")); return { glass: true };
};
