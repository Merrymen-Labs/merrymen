/**
 * WHAT STANDS ROUND THE FIRE AND WHAT HANGS IN THE MARKET'S SKY.
 *
 * The evening wood is darker than home, so it has an hour of its own: its own light and its own air. Only the wind and
 * the clock are the country's. The fire itself is the lamp: it lies on the ground in rings, everybody who sits there
 * throws a long shadow away from it, and it breathes.
 */
import {
  AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, Points, ShaderMaterial, Vector2, Vector3, Vector4,
} from "three";
import { Light } from "../ink";
import { Air, BUMPS, LIGHTS, OUT, TONE } from "../paper";
import { noise, seeded, type Shape } from "../shape";
import type { Stage } from "../stage";
import { blend } from "./land";

type Point = [number, number, number];
const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const OVER = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, transparent: true, depthWrite: false } as const;
const QUAD = () => { const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** An hour of its own for one corner of the country. Clock, wind and the loss of all colour stay everybody's. */
export type Hour = { light: Light; air: Air };
export function hour(stage: Stage): Hour {
  const light = new Light(), air = new Air(), a = stage.air.u; light.u.uPx = stage.light.u.uPx; air.u.uTime = a.uTime; air.u.uWind = a.uWind; air.u.uGrey = a.uGrey; return { light, air };
}

/** How many people, logs and stones may throw a shadow at once. */
export const THROWN = 14;
/**
 * The ground of the clearing: patches of night meadow, trodden earth with fallen leaves, and the firelight on it. The
 * light is painted: five colours with an edge between them, and the edges are never still. `uSeat` holds who stands in
 * that light (where, how broad, how dark), `uLog` the logs that lie on the ground (where, which way, half as long).
 */
export function glade(h: Hour, o: { trod: string; patches: [string, string, string]; dust: [string, string]; /** From the outermost ring to the innermost. */ hot: [string, string, string, string, string] }) {
  const own = { uSeat: { value: Array.from({ length: THROWN }, () => new Vector4()) }, uLog: { value: Array.from({ length: 5 }, () => new Vector4(0, 99, 0, 0)) }, uFire: { value: new Vector4(0, 0, 3, 1) }, uClear: { value: new Vector4(0, 0, 1, 1) }, uHot: { value: o.hot.map((c) => new Color(c)) }, /* The rings below are the firelight here, so the lamp of the air must not shine twice. */ uLamp: { value: new Vector4(0, 0, 0, 0.001) } };
  const m = new ShaderMaterial({
    uniforms: { ...h.light.u, ...h.air.u, ...own, uA: { value: new Color(o.patches[0]) }, uB: { value: new Color(o.patches[1]) }, uC: { value: new Color(o.patches[2]) }, uD: { value: new Color(o.dust[0]) }, uE: { value: new Color(o.dust[1]) } }, side: DoubleSide,
    vertexShader: /* glsl */ `varying vec3 vN, vW, vE; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; vec4 v = viewMatrix * w; vFar = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${TONE} ${BUMPS} #define N ${THROWN}
      uniform float uTime; uniform vec3 uA, uB, uC, uD, uE, uHot[5]; uniform vec4 uSeat[N], uLog[5], uFire, uClear; varying vec3 vN, vW, vE; varying float vFar;
      ${o.trod}
      float thrown(vec2 p) {
        vec2 f = p - uFire.xy; float s = 0.0;
        for (int i = 0; i < N; i++) { vec4 q = uSeat[i]; if (q.w < 0.01) continue; float k = float(i); vec2 g = q.xy - uFire.xy; float R = max(length(g), 0.05); vec2 d = g / R; float along = dot(f, d) + 0.02 * sin(uTime * 7.0 + k * 2.1), past = max(along - R, 0.0), off = abs(dot(f, vec2(-d.y, d.x)) + 0.05 * sin(uTime * 5.3 + k * 1.7) * past);
          float w = q.z * (0.6 + 0.4 * along / R), e = 0.02 + 0.09 * past; s = max(s, q.w * smoothstep(R - 0.14, R - 0.06, along) * (1.0 - smoothstep(w - e, w + e, off)) * (1.0 - smoothstep(0.9, 3.2, past)));
          s = max(s, q.w * 0.9 * (1.0 - smoothstep(0.75, 1.0, length((p - q.xy) / vec2(q.z * 1.25, q.z * 0.85))))); }
        for (int i = 0; i < 5; i++) { vec4 q = uLog[i]; vec2 a = vec2(cos(q.z), -sin(q.z)), g = p - q.xy - normalize(q.xy - uFire.xy + 1e-4) * 0.05; float d = length(g - a * clamp(dot(g, a), -q.w, q.w)); s = max(s, 0.85 * (1.0 - smoothstep(0.15, 0.2, d))); }
        return s; }
      // Leaves that fell last autumn.
      vec2 fallen(vec2 p) { vec2 i = floor(p), f = fract(p) - 0.5; float r = h2(i + 0.5); if (r < 0.66) return vec2(0.0); float a = r * 61.0; f -= (vec2(h2(i + 3.1), h2(i + 7.7)) - 0.5) * 0.55; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f; float l = abs(f.y) / (0.085 * max(1.0 - f.x * f.x * 26.0, 0.0) + 1e-3); return vec2(1.0 - smoothstep(0.86, 1.0, l), h2(i + 11.0)); }
      void main(){ vec2 p = vW.xz; float far = smoothstep(2.0, 11.0, -p.y), soft = 0.010 + vFar * 0.0025;
        float k = bumps(p * vec2(0.55, 0.95) + 3.0) * 0.72 + bumps(p * vec2(1.9, 3.1) + 9.0) * 0.28, grain = bumps(p * vec2(7.0, 26.0));
        vec3 c = mix(uA, uB, smoothstep(0.42 - soft, 0.42 + soft, k + (grain - 0.5) * 0.05)); c = mix(c, uC, smoothstep(0.62 - soft, 0.62 + soft, k + (grain - 0.5) * 0.07)); c = mix(c, mix(uB, uC, 0.55), far * 0.7);
        float d = trod(p) + (bumps(p * vec2(6.0, 7.0)) - 0.5) * 0.24 + (bumps(p * vec2(17.0, 19.0)) - 0.5) * 0.10, q = 1.0 - smoothstep(0.98 - soft, 1.0 + soft, d), rim = smoothstep(0.88, 0.98, d) * q;
        float s = bumps(p * vec2(2.3, 4.3) + 4.0) * 0.7 + bumps(p * vec2(6.1, 11.0) + 2.0) * 0.3, worn = smoothstep(0.5 - soft, 0.5 + soft, s) * 0.55 + smoothstep(0.66 - soft, 0.66 + soft, s) * 0.45; vec3 dust = mix(uD, uE, worn); dust = mix(dust, uD * 0.8, rim * 0.8); c = mix(c * (1.0 - 0.2 * (smoothstep(1.25, 1.0, d) - q)), dust, q);
        vec2 f = (p - uFire.xy) * vec2(1.0, 1.08); float r = length(f), k1 = uTime * 0.55; vec2 n = f / max(r, 1e-3); float wob = (bumps(n * 1.7 + vec2(7.0 + k1, 3.0 - k1)) - 0.5) * 0.17 + (bumps(n * 5.6 + vec2(1.0 - k1 * 1.6, 9.0 + k1 * 1.4)) - 0.5) * 0.08, z = r / uFire.z + wob * (0.3 + 0.7 * r / uFire.z) + (s - 0.5) * 0.05 - (uFire.w - 1.0) * 0.22, g = soft * 0.5;
        // Between the stones the light gets out in broad rays.
        float ray = smoothstep(0.35, 0.65, bumps(n * 4.7 + 20.0)) * (1.0 - smoothstep(0.12, 0.42, z)) * 0.05; z += ray;
        float t = thrown(p); vec3 hot = uHot[0]; float e = 1.0 - smoothstep(0.93 - g, 0.93 + g, z); hot = mix(hot, uHot[1], 1.0 - smoothstep(0.70 - g, 0.70 + g, z)); hot = mix(hot, uHot[2], 1.0 - smoothstep(0.50 - g, 0.50 + g, z)); hot = mix(hot, uHot[3], 1.0 - smoothstep(0.32 - g, 0.32 + g, z)); hot = mix(hot, uHot[4], 1.0 - smoothstep(0.19 - g, 0.19 + g, z));
        vec3 lit = mix(hot * vec3(0.52, 0.5, 0.74), hot, q) * (0.93 + 0.14 * worn); c = mix(c, lit, e * (1.0 - 0.92 * t)); c *= 1.0 - 0.34 * t;
        vec2 w = fallen(p * vec2(3.1, 3.4)); vec2 w2 = fallen(p * vec2(5.3, 5.9) + 9.0); float on = max(w.x, w2.x * 0.8) * (1.0 - smoothstep(6.0, 12.0, vFar)); c = mix(c, c * mix(vec3(0.62, 0.55, 0.72), vec3(1.5, 1.12, 0.9), step(0.55, w.x > 0.0 ? w.y : w2.y)), on);
        gl_FragColor = vec4(aired(c, vFar, 1.0), 1.0); ${OUT} }`,
  });
  return { m, own };
}

// ── the wood ──────────────────────────────────────────────────────────────
/** Bark: streaks that run up the tree, darker in the cracks. */
export const bark = (dark: string, light: string, seed = 0) => ((p: Vector3, n: Vector3) => blend(dark, light, ss(0.5 + 0.5 * noise(Math.atan2(n.x, n.z) * 2.6 + seed, p.y * 1.15 + seed), 0.36, 0.62))) as unknown as string;
/** Marks of a brush along something round: thin, pointed at both ends, a hair above the skin. `at` gives a point for a turn round it, a place along it and how far off the skin. */
export function strokes(s: Shape, n: number, seed: number, colours: string[], at: (turn: number, along: number, off: number) => Point, o: { long: [number, number]; wide: number; from?: number; to?: number; half?: number }) {
  const r = seeded(seed), rough = s.rough; s.rough = 0;
  for (let i = 0; i < n; i++) { const a = ((o.half ?? 1) * (r() - 0.5)) * 6.283, l = o.long[0] + r() * (o.long[1] - o.long[0]), y = (o.from ?? 0) + r() * Math.max(0.01, (o.to ?? 1) - (o.from ?? 0) - l), w = o.wide * (0.6 + r() * 0.8), bend = (r() - 0.5) * w * 1.6; s.sheet(1, 4, (u, v) => at(a + (u - 0.5) * w * Math.sin(Math.PI * Math.min(1, v * 1.04 + 0.02)) ** 0.7 + bend * Math.sin(v * 4), y + v * l, 0.0016), colours[i % colours.length]!); }
  s.rough = rough; return s;
}
export type Trunk = { x: number; y: number; z: number; r: number; h: number; lean?: number; turn?: number; seed?: number; sides?: number; dark: string; light: string; roots?: number; rows?: number; /** Brush marks in these colours. */ marks?: string[]; /** Height, way it points, length, how far it climbs. */ limbs?: [number, number, number, number][] };
/** A tree without its leaves: a stem that is never quite straight, feet that hold on, limbs that grow out of it. */
export function trunk(s: Shape, o: Trunk) {
  const seed = o.seed ?? 1, r = seeded(seed), lean = o.lean ?? 0, sides = o.sides ?? 11, w = o.r, b = bark(o.dark, o.light, seed), rough = s.rough; s.down(o.x, o.y, o.z, 0, o.turn ?? 0, 0);
  const way = (t: number): Point => [lean * t * t * o.h * 0.4 + Math.sin(t * 5 + seed) * w * 0.32 * t, -0.08 + (o.h + 0.08) * t, Math.cos(t * 4 + seed) * w * 0.2 * t];
  s.rough = Math.min(rough, w * 0.05); s.rope([0, 0.12, 0.3, 0.52, 0.76, 1].map(way), (t) => w * (1 - t * 0.42) + w * 0.72 * Math.exp(-t * (o.h * 5.5)), b, sides, o.rows ?? Math.round(8 + o.h * 5));
  if (o.marks) strokes(s, 46, seed + 3, o.marks, (a, k, off) => { const [px, py, pz] = way(k), q = w * (1 - k * 0.42) + w * 0.72 * Math.exp(-k * (o.h * 5.5)) + off * 2; return [px + Math.sin(a) * q, py, pz + Math.cos(a) * q]; }, { long: [0.05, 0.16], wide: 0.2, from: 0.01, to: 0.8, half: 0.62 });
  for (let i = 0; i < (o.roots ?? 0); i++) { const a = (i / o.roots!) * 6.283 + r() * 0.6, l = w * (2.1 + r() * 1.1), c = Math.cos(a), z = Math.sin(a); s.rope([[c * w * 0.55, w * 0.95, z * w * 0.55], [c * w * 1.35, w * 0.3, z * w * 1.35], [c * l, -0.05, z * l]], (t) => w * 0.42 * (1 - t * 0.72), o.dark, 7, 7); }
  for (const [y, a, l, up] of o.limbs ?? []) { const t = y / o.h, [px, py, pz] = way(t), c = Math.cos(a), z = Math.sin(a), q = w * (1 - t * 0.42); s.rope([[px, py - q * 1.2, pz], [px + c * l * 0.36, py + up * 0.2, pz + z * l * 0.36], [px + c * l * 0.74, py + up * 0.6, pz + z * l * 0.74], [px + c * l, py + up, pz + z * l]], (k) => q * 0.62 * (1 - k * 0.72) + q * 0.4 * Math.exp(-k * 8), b, Math.min(8, sides), o.rows ? 6 : 12); }
  s.rough = rough; return s.up();
}
/** A pine far off: ragged skirts, one on the other, flat as a silhouette; its foot stands in the mist. */
export function pine(s: Shape, x: number, y: number, z: number, h: number, dark: string, mist: string, seed = 1) {
  const r = seeded(seed), n = 5, tone = ((k: number) => (p: Vector3) => blend(dark, mist, ss(k + p.y / h, 0.5, 0.02) * 0.85)) as unknown as (k: number) => string, rough = s.rough; s.rough = 0;
  s.down(x, y, z); s.stick(h * 0.026, h * 0.016, h * 0.24, tone(0), 5);
  for (let k = 0; k < n; k++) { const w = h * (0.205 - k * 0.033) * (0.9 + r() * 0.2), up = h * (0.1 + k * 0.168), tall = h * 0.26, sides = 8, turn = r() * 3; s.down(0, up, 0, (r() - 0.5) * 0.06, turn, (r() - 0.5) * 0.06); s.pot([[w, 0], [w * 0.62, tall * 0.3], [w * 0.3, tall * 0.66], [0.002, tall]], tone(up / h), sides); s.up(); }
  s.rough = rough; return s.up();
}
/** A log to sit on. It lies across the way somebody on it looks, with the saw's rings at both ends. */
export function log(s: Shape, x: number, y: number, z: number, yaw: number, long: number, r: number, seed = 1, tones: [string, string, string] = ["#4a2b45", "#744552", "#8f5a58"]) {
  const q = seeded(seed), rough = s.rough; s.rough = 0; s.down(x, y + r * 0.84, z, 0, yaw, (q() - 0.5) * 0.03);
  const skin = ((_: Vector3, n: Vector3) => (n.y > 0.72 ? tones[2] : n.y > -0.1 ? tones[1] : tones[0])) as unknown as string, dents = Array.from({ length: 5 }, () => [(q() - 0.5) * r * 0.08, (q() - 0.5) * r * 0.1]);
  s.rope(Array.from({ length: 5 }, (_, i) => [(i / 4 - 0.5) * long, dents[i]![0], dents[i]![1]] as Point), (t) => r * (1 + 0.035 * Math.sin(t * 9 + seed)), skin, 18, 8);
  strokes(s, Math.round(long * 34), seed + 5, [tones[0], "#5b3448", tones[0], "#a86f62"], (a, k, off) => [(k - 0.5) * long, Math.cos(a) * (r * 1.035 + off), Math.sin(a) * (r * 1.035 + off)], { long: [0.05, 0.2], wide: 0.17, half: 0.72 });
  const rings = ((p: Vector3) => { const k = Math.hypot(p.x, p.z) / r; return k > 0.86 ? tones[0] : Math.abs(((k * 4.6) % 1) - 0.5) < 0.13 ? "#b97c62" : "#e0a984"; }) as unknown as string;
  for (const e of [-1, 1]) s.down(e * long * 0.5, 0, 0, 0, 0, -e * Math.PI / 2).pot([[r * 1.02, -0.012], [r * 1.02, 0.004], [r * 0.87, 0.012], [r * 0.7, 0.012], [r * 0.62, 0.012], [r * 0.52, 0.012], [r * 0.42, 0.012], [r * 0.3, 0.012], [r * 0.2, 0.012], [0, 0.012]], rings, 18).up();
  // The stump of a branch.
  s.down((q() - 0.5) * long * 0.5, r * 0.5, r * 0.55, 0.95, 0, (q() - 0.5) * 0.5).stick(r * 0.26, r * 0.2, r * 0.62, tones[1], 9).down(0, r * 0.62, 0).pot([[r * 0.2, 0], [r * 0.12, 0.003], [0, 0.004]], "#e0a984", 9).up().up();
  s.rough = rough; return s.up();
}
/** The big fire's bed: a ring of stones, crossed logs, and three that lean together. */
export function firebed(s: Shape, x: number, y: number, z: number, ring: number) {
  const r = seeded(12); s.down(x, y, z);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.4; s.down(Math.cos(a) * ring * 0.55, 0.035, Math.sin(a) * ring * 0.55, 0, -a, 0).down(0, 0, 0, 0, 0, 1.2).stick(0.04, 0.026, ring * 0.9, i % 2 ? "#4b2938" : "#6d3f42", 8).up().up(); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.75; s.down(Math.cos(a) * ring * 0.7, 0, Math.sin(a) * ring * 0.6, Math.sin(a) * -0.95, 0, Math.cos(a) * 0.95).stick(0.034, 0.024, ring * 0.98, ((p: Vector3) => (p.y > ring * 0.55 ? "#2a1626" : "#75454a")) as unknown as string, 8, 3).up(); }
  const m = Math.round(ring * 46); for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + r() * 0.12, q = 0.036 + r() * 0.022; s.down(Math.cos(a) * ring, q * 0.5, Math.sin(a) * ring, r() * 0.5, r() * 6, 0, 1.2, 0.82, 1).ball(q, ["#5f4c80", "#76628f", "#4d3b70"][i % 3]!, 9, 7).up(); }
  return s.up();
}
/** A cord from tree to tree that hangs under its own weight. Returns where along it things can hang. */
export function cord(s: Shape, a: Point, b: Point, sag: number, n: number, colour = "#2b1a33"): Point[] {
  const at = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; s.rope(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.0055, colour, 5, 22); return Array.from({ length: n }, (_, i) => at((i + 1) / (n + 1)));
}

/** A paper lantern: ribs of split bamboo, darker where the caps are, brightest low in the middle where the candle stands. */
export function paperLight(s: Shape, x: number, y: number, z: number, k: number, paper: string, edge: string, o: { long?: number; cord?: number; sides?: number } = {}) {
  const long = o.long ?? 1, n = 7, rough = s.rough; s.rough = 0; s.down(x, y, z, 0, 0, 0, k); const H = 0.092 * long, line: [number, number][] = [];
  for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2), a = Math.sin(Math.PI * (0.13 + 0.74 * t)); line.push([0.086 * a ** 0.72 * (i % 2 ? 1 : 0.935), (t * 2 - 1) * H]); }
  s.pot(line, ((p: Vector3) => { const v = p.y / H, rib = Math.abs((((v + 1) / 2) * n) % 1 - 0) < 0.02; return blend(edge, paper, (rib ? 0.55 : 1) * ss(1 - Math.abs(v + 0.22) * 0.92, 0.12, 0.72)); }) as unknown as string, o.sides ?? 14);
  s.down(0, H - 0.004, 0).stick(0.036, 0.031, 0.02, "#3a2036", 10).up(); s.down(0, -H - 0.016, 0).stick(0.03, 0.036, 0.02, "#3a2036", 10).up(); s.rope([[0, -H - 0.014, 0], [0.004, -H - 0.055, 0], [0, -H - 0.085, 0]], 0.0045, edge, 5, 4);
  if (o.cord) s.rope([[0, H + 0.01, 0], [0.004, H + 0.01 + o.cord * 0.5, 0], [0, H + 0.01 + o.cord, 0]], 0.0045, "#2b1a33", 4, 3); s.rough = rough; return s.up();
}
/** A little flag that hangs from a cord by its broad side. */
export function flag(s: Shape, x: number, y: number, z: number, size: number, colour: string, turn = 0) {
  const w = s.sway; s.sway = 0; s.down(x, y, z, 0, turn, 0).sheet(2, 4, (u, v) => [(u - 0.5) * size * 0.72 * (1 - v) + 0.0001, -v * size, 0.014 * Math.sin(v * 3)], ((p: Vector3) => (p.y > -size * 0.16 ? blend(colour, "#fff6e6", 0.4) : colour)) as unknown as string, { sway: (p) => -p.y * 0.4 }).up(); s.sway = w; return s;
}

// ── light ─────────────────────────────────────────────────────────────────
export type Halo = { x: number; y: number; z: number; size: number; colour: string; much?: number; flick?: number };
/** Soft round light behind many lamps, in one draw. */
export function halos(air: Air, all: Halo[], hard = 2.2) {
  const g = QUAD(), n = all.length, at = new Float32Array(n * 4), c = new Float32Array(n * 4), q = new Color(); all.forEach((h, i) => { at.set([h.x, h.y, h.z, h.size], i * 4); q.set(h.colour).multiplyScalar(h.much ?? 0.5); c.set([q.r, q.g, q.b, h.flick ?? 0.06], i * 4); });
  g.setAttribute("iAt", new InstancedBufferAttribute(at, 4)); g.setAttribute("iC", new InstancedBufferAttribute(c, 4)); g.instanceCount = n;
  const m = new ShaderMaterial({ uniforms: { ...air.u, uHard: { value: hard }, uMuch: { value: 1 } }, ...LIGHTS, side: DoubleSide,
    vertexShader: `uniform float uTime; attribute vec4 iAt, iC; varying vec2 vP; varying vec3 vC; void main(){ vP = position.xy; float t = uTime + iAt.x * 7.0 + iAt.y * 3.0; vC = iC.rgb * (1.0 - iC.a * (0.5 + 0.5 * sin(t * 9.0) * sin(t * 5.7))); vec4 v = viewMatrix * modelMatrix * vec4(iAt.xyz, 1.0); v.xy += position.xy * iAt.w; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float uHard, uMuch; varying vec2 vP; varying vec3 vC; void main(){ float a = pow(max(1.0 - length(vP), 0.0), uHard); gl_FragColor = vec4(sqrt(vC) * a * uMuch, 0.0); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; return mesh;
}

/** One small paper light between the trees for everybody who has no seat: awake ones burn and sway, sleeping ones only glimmer. */
export class Lamps {
  readonly mesh: Mesh; private readonly k: Float32Array; private readonly most: number;
  constructor(air: Air, private readonly spots: { x: number; y: number; z: number; size: number }[]) {
    const n = (this.most = spots.length), g = QUAD(), at = new Float32Array(n * 4); this.k = new Float32Array(n * 4); const r = seeded(6);
    spots.forEach((s, i) => { at.set([s.x, s.y, s.z, s.size], i * 4); this.k.set([0, 0, r() * 9, r()], i * 4); });
    g.setAttribute("iAt", new InstancedBufferAttribute(at, 4)); g.setAttribute("iK", new InstancedBufferAttribute(this.k, 4)); g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...air.u }, ...OVER, side: DoubleSide,
      vertexShader: /* glsl */ `uniform float uTime; uniform vec3 uWind; attribute vec4 iAt, iK; varying vec2 vP; varying float vA, vOn;
        void main(){ vP = position.xy; vOn = iK.x; vA = iK.y; float t = uTime * 0.9 + iK.z, a = sin(t * 1.3) * 0.16 * iK.x; vec4 v = viewMatrix * modelMatrix * vec4(iAt.xyz + vec3(sin(t) * 0.02 + uWind.x * 0.03, sin(t * 0.7) * 0.012, 0.0) * iK.x, 1.0); vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * (position.xy * 4.4); v.xy += p * iAt.w * iK.y; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */ `uniform float uTime, uGrey; varying vec2 vP; varying float vA, vOn;
        void main(){ vec2 p = vP * 4.4; float e = length(p * vec2(1.15, 1.0)), body = 1.0 - smoothstep(0.93, 1.0, e), cap = (1.0 - smoothstep(0.42, 0.48, abs(p.x))) * smoothstep(0.80, 0.86, abs(p.y)) * (1.0 - smoothstep(1.10, 1.16, abs(p.y)));
          vec3 lit = mix(vec3(1.0, 0.60, 0.22), vec3(1.0, 0.95, 0.72), 1.0 - smoothstep(0.35, 0.62, length(p * vec2(1.3, 1.0) + vec2(0.0, 0.12)))), low = mix(vec3(0.36, 0.24, 0.46), vec3(0.92, 0.52, 0.36), 1.0 - smoothstep(0.18, 0.44, length(p + vec2(0.0, 0.2)))); lit *= 1.0 - 0.14 * step(0.5, fract(p.x * 1.6 + 0.5)) * step(0.3, abs(p.x));
          float glow = pow(max(1.0 - length(vP), 0.0), 2.4) * mix(0.10, 0.5, vOn); vec3 c = mix(low, lit, vOn), o = c * body; o = mix(o, vec3(0.16, 0.09, 0.2), cap); float a = max(body, cap); o += vec3(1.0, 0.56, 0.24) * glow * (1.0 - a); float g = dot(o, vec3(0.3, 0.6, 0.1)); gl_FragColor = vec4(mix(o, vec3(g), uGrey), a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  private awake = 0; private asleep = 0;
  /** As many as there are, and never more than are true. Awake ones take the first places, so nobody jumps about. */
  set(awake: number, asleep: number) { this.awake = Math.max(0, Math.min(this.most, Math.floor(awake))); this.asleep = Math.max(0, Math.min(this.most - this.awake, Math.floor(asleep))); }
  step(dt: number) {
    const g = this.mesh.geometry as InstancedBufferGeometry, n = this.awake + this.asleep; let moved = false, last = 0;
    for (let i = 0; i < this.most; i++) { const on = i < this.awake ? 1 : 0, big = i < n ? 1 : 0, a = this.k[i * 4]!, b = this.k[i * 4 + 1]!; if (Math.abs(a - on) > 0.002 || Math.abs(b - big) > 0.002) { const q = Math.min(1, dt * 2.6); this.k[i * 4] = a + (on - a) * q; this.k[i * 4 + 1] = b + (big - b) * q; moved = true; } if (this.k[i * 4 + 1]! > 0.01) last = i + 1; }
    if (moved) (g.getAttribute("iK") as BufferAttribute).needsUpdate = true; g.instanceCount = last;
  }
}

/** Sparks that fly out of the fire when somebody pokes it. */
export class Burst {
  readonly mesh: Points; private readonly k: Float32Array; private next = 0; private t = 0; private readonly r = seeded(8);
  constructor(private readonly most = 60) {
    const g = new BufferGeometry(), n = most; this.k = new Float32Array(n * 4).fill(-99); g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aV", new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aK", new BufferAttribute(this.k, 4));
    this.mesh = new Points(g, new ShaderMaterial({ uniforms: { uNow: { value: 0 }, uScale: { value: 900 } }, ...LIGHTS,
      vertexShader: /* glsl */ `uniform float uNow, uScale; attribute vec3 aV; attribute vec4 aK; varying vec3 vC; varying float vA; void main(){ float t = uNow - aK.x, l = clamp(t / max(aK.y, 0.01), 0.0, 1.0); vA = t >= 0.0 && l < 1.0 ? 1.0 - l * l : 0.0; vec3 p = position + aV * (1.0 - exp(-t * 2.6)) / 2.6 + vec3(sin(t * 6.0 + aK.w * 20.0) * 0.05 * l, -0.32 * t * t * aK.w, cos(t * 5.0 + aK.w * 11.0) * 0.05 * l); vC = mix(vec3(1.0, 0.92, 0.62), vec3(1.0, 0.36, 0.10), smoothstep(0.1, 0.8, l)); vec4 v = viewMatrix * modelMatrix * vec4(p, 1.0); gl_PointSize = vA > 0.0 ? aK.z * uScale / -v.z : 0.0; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(0.42, 0.3, d) + 0.5 * pow(max(1.0 - d, 0.0), 2.0); gl_FragColor = vec4(vC * a * vA, 0.0); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  go(at: Vector3, n = 26, hard = 1) {
    const g = this.mesh.geometry, p = g.getAttribute("position") as BufferAttribute, v = g.getAttribute("aV") as BufferAttribute, r = this.r;
    for (let i = 0; i < n; i++) { const j = this.next; this.next = (this.next + 1) % this.most; const a = r() * 6.283, q = 0.35 + r() * 0.75; p.setXYZ(j, at.x + Math.cos(a) * 0.08, at.y + 0.08, at.z + Math.sin(a) * 0.08); v.setXYZ(j, Math.cos(a) * q * hard, (1.9 + r() * 2.2) * hard, Math.sin(a) * q * hard); this.k.set([this.t + r() * 0.12, 0.7 + r() * 0.9, 0.018 + r() * 0.022, r()], j * 4); }
    p.needsUpdate = v.needsUpdate = true; (g.getAttribute("aK") as BufferAttribute).needsUpdate = true;
  }
  step(dt: number, scale: number) { this.t += dt; const u = (this.mesh.material as ShaderMaterial).uniforms; u.uNow!.value = this.t; u.uScale!.value = scale; }
}

/** The big fire: tongues that never agree, and scraps that tear off and go out. Hard edges, four flat colours. */
export function blaze(air: Air, size: number) {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -0.1, 0, 1, -0.1, 0, 1, 1.75, 0, -1, 1.75, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new ShaderMaterial({ uniforms: { ...air.u, uSize: { value: size }, uMuch: { value: 1 } }, side: DoubleSide, ...OVER,
    vertexShader: `uniform float uSize; varying vec2 vP; void main(){ vP = position.xy; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * uSize; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${BUMPS} uniform float uTime, uMuch, uGrey; uniform vec3 uWind; varying vec2 vP;
      // One tongue: broad low down, a long bent point, and a wave that runs up it.
      float lick(vec2 p, float cx, float w, float h, float t, float s) { float v = p.y / h; if (v > 1.0 || v < -0.3) return -1.0; float up = max(v, 0.0), wave = sin(up * 4.4 - t * 5.2 + s * 2.4) * 0.62 + sin(up * 8.3 - t * 8.1 + s * 5.1) * 0.26;
        float x = p.x - cx * (1.0 - 0.32 * up) - wave * (0.03 + 0.17 * up) * (0.55 + 0.45 * h) - uWind.x * 0.10 * up * up; float body = w * (1.0 + 0.35 * sin(min(up * 1.5, 1.0) * 3.14)) * pow(max(1.0 - up, 0.0), 0.95);
        return body * smoothstep(-0.12, 0.05, p.y) - abs(x); }
      float tongues(vec2 p, float t) { p.y /= 0.72 + 0.28 * uMuch;
        float f = lick(p, 0.03, 0.185, 1.18 + 0.16 * sin(t * 2.7) + 0.08 * sin(t * 6.9), t, 1.0); f = max(f, lick(p, -0.21, 0.155, 0.86 + 0.17 * sin(t * 3.4 + 1.0), t * 1.1 + 4.0, 2.0)); f = max(f, lick(p, 0.25, 0.15, 0.78 + 0.17 * sin(t * 3.1 + 2.2), t * 1.07 + 9.0, 3.0));
        f = max(f, lick(p, -0.39, 0.105, 0.47 + 0.14 * sin(t * 4.4 + 4.0), t * 1.2 + 2.0, 4.0)); f = max(f, lick(p, 0.42, 0.105, 0.42 + 0.13 * sin(t * 4.1 + 5.0), t * 1.2 + 6.0, 5.0)); f = max(f, lick(p, 0.13, 0.12, 0.62 + 0.18 * sin(t * 4.9 + 3.0), t * 1.3 + 1.0, 6.0));
        vec2 q = p / vec2(0.47, 0.30); return max(f, (1.0 - length(q - vec2(0.0, 0.12))) * 0.3); }
      float scrap(vec2 p, float t) { float f = -1.0; for (int i = 0; i < 5; i++) { float q = t * 0.66 + float(i) * 0.217, k = fract(q), n = floor(q) + float(i) * 17.0; vec2 c = vec2((h2(vec2(n, 3.0)) - 0.5) * 0.5 + sin(k * 5.0 + n) * 0.07, 0.72 + k * 0.92); vec2 d = p - c; float r = 0.07 * (1.0 - k) * smoothstep(0.0, 0.14, k), v = d.y / max(r * 3.0, 0.001) + 0.4; f = max(f, v < 0.0 || v > 1.0 ? -1.0 : r * sin(3.14 * pow(v, 0.62)) * (1.15 - v * 0.6) - abs(d.x + 0.03 * sin(v * 4.0 + t * 9.0) * v)); } return f; }
      void main(){ float t = uTime * 0.92; vec2 p = vP; float a = max(tongues(p, t), scrap(p, t)); if (a < 0.0) discard;
        vec3 c = vec3(0.86, 0.26, 0.10); c = mix(c, vec3(1.0, 0.50, 0.13), step(0.02, a)); c = mix(c, vec3(1.0, 0.77, 0.25), step(0.0, tongues(p * vec2(1.42, 1.34), t + 0.05))); c = mix(c, vec3(1.0, 0.96, 0.76), step(0.0, tongues(p * vec2(2.15, 2.1) + vec2(0.0, -0.01), t + 0.11)));
        float g = dot(c, vec3(0.3, 0.6, 0.1)); gl_FragColor = vec4(mix(c, vec3(g), uGrey), 1.0); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; return mesh;
}

/** What is left of the day behind the trees: the last light low down, long clouds lit from below, first stars, two rows of hills. Measured in the world's own units, from the middle of the lower edge. */
export function dusk(air: Air, w: number, h: number, o: { sky: [at: number, colour: string][]; glow: { x: number; y: number; colour: string; reach: number }; cloud: [string, string]; hills: [string, string]; hill: number; stars: number }) {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, w / 2, h, 0, -w / 2, h, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const n = o.sky.length;
  const m = new ShaderMaterial({ uniforms: { ...air.u, uSky: { value: o.sky.map(([, c]) => new Color(c)) }, uAt: { value: o.sky.map(([a]) => a) }, uGlow: { value: new Vector4(o.glow.x, o.glow.y, o.glow.reach, 1) }, uGlowCol: { value: new Color(o.glow.colour) }, uCl: { value: new Color(o.cloud[0]) }, uCh: { value: new Color(o.cloud[1]) }, uH1: { value: new Color(o.hills[0]) }, uH2: { value: new Color(o.hills[1]) }, uHill: { value: o.hill }, uStars: { value: o.stars } }, side: DoubleSide,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `${BUMPS} uniform vec3 uSky[${n}], uGlowCol, uCl, uCh, uH1, uH2; uniform float uAt[${n}], uTime, uGrey, uHill, uStars; uniform vec4 uGlow; varying vec2 vP;
      float cloud(vec2 p) { return bumps(vec2(p.x * 0.34 + uTime * 0.012, p.y * 1.7)) * 0.62 + bumps(vec2(p.x * 1.05 - uTime * 0.018, p.y * 5.2)) * 0.27 + bumps(vec2(p.x * 3.4, p.y * 9.0)) * 0.11; }
      void main(){ vec2 p = vP; float y = p.y + (bumps(p * vec2(0.3, 0.9)) - 0.5) * 0.7; vec3 c = uSky[0]; for (int i = 1; i < ${n}; i++) c = mix(c, uSky[i], smoothstep(uAt[i - 1], uAt[i], y));
        float s = length((p - uGlow.xy) * vec2(0.6, 1.0)) / uGlow.z + (bumps(p * vec2(1.3, 2.0)) - 0.5) * 0.12; c = mix(c, uGlowCol, (1.0 - smoothstep(0.15, 1.0, s)) * 0.85);
        float k = cloud(p), low = cloud(p - vec2(0.0, 0.07)), in1 = smoothstep(uHill + 0.2, uHill + 0.9, p.y) * (1.0 - smoothstep(uHill + 2.6, uHill + 4.6, p.y)), body = smoothstep(0.555, 0.575, k) * in1; c = mix(c, mix(uCh, uCl, smoothstep(0.02, -0.03, low - k)), body * 0.62);
        vec2 q = p * 2.6, i = floor(q), f = fract(q) - 0.5; float r = h2(i + 0.7); vec2 at = (vec2(h2(i + 4.0), h2(i + 9.0)) - 0.5) * 0.7; float tw = 0.65 + 0.35 * sin(uTime * (0.8 + r) + r * 40.0); c += vec3(0.95, 0.9, 1.0) * (1.0 - smoothstep(0.018, 0.034 + 0.016 * r, length(f - at))) * step(0.62, r) * smoothstep(uStars, uStars + 1.6, p.y) * tw * 0.8 * (1.0 - body);
        float h1 = uHill + 0.42 * bumps(vec2(p.x * 0.42 + 3.0, 1.0)) + 0.05 * bumps(vec2(p.x * 5.0, 2.0)), h2_ = uHill - 0.18 + 0.38 * bumps(vec2(p.x * 0.6 + 9.0, 4.0)) + 0.09 * bumps(vec2(p.x * 7.0, 5.0)); c = mix(c, uH1, 1.0 - smoothstep(h1 - 0.012, h1 + 0.012, p.y)); c = mix(c, uH2, 1.0 - smoothstep(h2_ - 0.012, h2_ + 0.012, p.y));
        float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(c, vec3(g), uGrey), 1.0); ${OUT} }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

/** Night behind the trees: a wash over far hills and sky, darker above, and the last light lying in the mist. */
export function wash(air: Air, w: number, h: number, bands: [at: number, colour: string, much: number][]) {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, w / 2, h, 0, -w / 2, h, 0]), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const n = bands.length, cols = bands.map(([, c, a]) => { const q = new Color(c); return new Vector4(q.r, q.g, q.b, a); });
  const m = new ShaderMaterial({ uniforms: { ...air.u, uBand: { value: cols }, uAt: { value: bands.map((b) => b[0]) }, uSun: { value: new Vector2(0.7, 0.2) }, uGold: { value: new Vector4(1, 0.5, 0.35, 0) } }, ...OVER, side: DoubleSide,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `${BUMPS} uniform vec4 uBand[${n}], uGold; uniform float uAt[${n}], uTime, uGrey; uniform vec2 uSun; varying vec2 vU; void main(){ float y = vU.y + (bumps(vec2(vU.x * 9.0 + uTime * 0.01, vU.y * 3.0)) - 0.5) * 0.03; vec4 c = uBand[0]; for (int i = 1; i < ${n}; i++) c = mix(c, uBand[i], smoothstep(uAt[i - 1], uAt[i], y)); float s = 1.0 - smoothstep(0.0, 0.34, length((vU - uSun) * vec2(1.6, 1.0))); c.rgb = mix(c.rgb, uGold.rgb, s * uGold.a); float g = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(c.rgb, vec3(g), uGrey), 1.0); ${OUT} gl_FragColor = vec4(gl_FragColor.rgb * c.a, c.a); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
