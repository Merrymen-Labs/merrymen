/**
 * WHAT STANDS ROUND THE FIRE AND WHAT HANGS IN THE MARKET'S SKY.
 *
 * The evening wood is darker than home, so it has an hour of its own: its own light and its own air. Only the wind and
 * the clock are the country's. The fire itself is the lamp: it lies on the ground in rings, everybody who sits there
 * throws a long shadow away from it, and it breathes.
 */
import {
  AddEquation, BackSide, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, Points, ShaderMaterial, Vector2, Vector3, Vector4,
} from "three";
import { Light } from "../ink";
import { Air, BUMPS, LIGHTS, OUT, TONE } from "../paper";
import { noise, seeded, Shape } from "../shape";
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
export const THROWN = 14, POOLS = 4;
/**
 * The ground of the clearing: patches of night meadow, trodden earth with fallen leaves, and the firelight on it. The
 * light is painted: five colours with an edge between them, and the edges are never still. `uSeat` holds who stands in
 * that light (where, how broad, how dark), `uLog` the logs that lie on the ground (where, which way, half as long).
 */
export function glade(h: Hour, o: { trod: string; patches: [string, string, string]; dust: [string, string]; /** From the outermost ring to the innermost. */ hot: [string, string, string, string, string] }) {
  const own = { uSeat: { value: Array.from({ length: THROWN }, () => new Vector4()) }, uLog: { value: Array.from({ length: 5 }, () => new Vector4(0, 99, 0, 0)) }, /* Lanterns on their poles: where, how far, how bright. */ uPool: { value: Array.from({ length: POOLS }, () => new Vector4(0, 99, 1, 0)) }, /* The mown field: the middle of it, how far the eye is, how broad one step of the scale is, on; and how the eye looks at it. */ uField: { value: new Vector4(0, 7, 0.5, 0) }, uEye: { value: new Vector4(0, 0, 0, 1) }, uFire: { value: new Vector4(0, 0, 3, 1) }, uClear: { value: new Vector4(0, 0, 1, 1) }, uHot: { value: o.hot.map((c) => new Color(c)) }, /* The rings below are the firelight here, so the lamp of the air must not shine twice. */ uLamp: { value: new Vector4(0, 0, 0, 0.001) } };
  const m = new ShaderMaterial({
    uniforms: { ...h.light.u, ...h.air.u, ...own, uA: { value: new Color(o.patches[0]) }, uB: { value: new Color(o.patches[1]) }, uC: { value: new Color(o.patches[2]) }, uD: { value: new Color(o.dust[0]) }, uE: { value: new Color(o.dust[1]) } }, side: DoubleSide,
    vertexShader: /* glsl */ `varying vec3 vN, vW, vE; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; vec4 v = viewMatrix * w; vFar = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${TONE} ${BUMPS}
      #define N ${THROWN}
      #define POOLS ${POOLS}
      uniform float uTime; uniform vec3 uA, uB, uC, uD, uE, uHot[5]; uniform vec4 uSeat[N], uLog[5], uPool[POOLS], uFire, uClear, uField, uEye; varying vec3 vN, vW, vE; varying float vFar;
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
        // The field is mown in stripes that stand straight in the picture: one stripe is one step of the scale. Chalk marks nothing gained and nothing lost.
        float vd = uField.y - ((vW.y - uEye.x) * uEye.z + (p.y - uEye.y) * uEye.w), x1 = (p.x - uField.x) * uField.y / vd, mown = uField.w * smoothstep(-3.96, -3.84, p.y + (k - 0.5) * 0.3) * (1.0 - smoothstep(6.0, 6.04, abs(x1) / uField.z + (grain - 0.5) * 0.05));
        if (mown > 0.0) { float q2 = abs(fract(x1 / uField.z * 0.5 + 0.25) - 0.5) * 4.0, sf = 0.003 + vFar * 0.0006, warm = smoothstep(0.6, -3.8, p.y); vec3 m = mix(vec3(0.050, 0.026, 0.128), vec3(0.082, 0.045, 0.180), smoothstep(0.95, 1.05, q2 + (grain - 0.5) * 0.10)); m = mix(m, m * vec3(1.9, 1.35, 1.25), warm * 0.8) * (0.96 + 0.14 * step(0.6, bumps(p * vec2(10.0, 44.0))));
          float n1 = abs(x1) / uField.z, tick = 1.0 - smoothstep(0.005, 0.005 + sf, abs(fract(n1 + 0.5) - 0.5) * uField.z), last = step(4.5, n1) * step(n1, 5.5); m = mix(m, vec3(0.80, 0.68, 0.80), tick * step(0.5, n1) * mix(0.16 * step(0.4, fract(p.y * 2.6)), 0.62, last));
          float chalk = 1.0 - smoothstep(0.017, 0.017 + sf * 1.4, abs(x1) + (bumps(p * vec2(26.0, 14.0)) - 0.5) * 0.010); m = mix(m, vec3(0.97, 0.90, 0.84), chalk * (0.80 + 0.20 * step(0.3, bumps(p * vec2(34.0, 40.0))))); c = mix(c, m, mown); }
        vec2 f = (p - uFire.xy) * vec2(1.0, 1.08); float r = length(f), k1 = uTime * 0.55; vec2 n = f / max(r, 1e-3); float wob = (bumps(n * 1.7 + vec2(7.0 + k1, 3.0 - k1)) - 0.5) * 0.17 + (bumps(n * 5.6 + vec2(1.0 - k1 * 1.6, 9.0 + k1 * 1.4)) - 0.5) * 0.08, z = r / uFire.z + wob * (0.3 + 0.7 * r / uFire.z) + (s - 0.5) * 0.05 - (uFire.w - 1.0) * 0.22, g = soft * 0.5;
        // Between the stones the light gets out in broad rays.
        float ray = smoothstep(0.35, 0.65, bumps(n * 4.7 + 20.0)) * (1.0 - smoothstep(0.12, 0.42, z)) * 0.05; z += ray;
        float t = thrown(p); vec3 hot = uHot[0]; float e = 1.0 - smoothstep(0.93 - g, 0.93 + g, z); hot = mix(hot, uHot[1], 1.0 - smoothstep(0.70 - g, 0.70 + g, z)); hot = mix(hot, uHot[2], 1.0 - smoothstep(0.50 - g, 0.50 + g, z)); hot = mix(hot, uHot[3], 1.0 - smoothstep(0.32 - g, 0.32 + g, z)); hot = mix(hot, uHot[4], 1.0 - smoothstep(0.19 - g, 0.19 + g, z));
        vec3 lit = mix(hot * vec3(0.48, 0.47, 0.86), hot, q) * (0.93 + 0.14 * worn); c = mix(c, lit, e * (1.0 - 0.92 * t)); c *= 1.0 - 0.34 * t;
        for (int i = 0; i < POOLS; i++) { vec4 l = uPool[i]; if (l.w < 0.01) continue; vec2 g2 = (p - l.xy) * vec2(1.0, 1.15); float z2 = length(g2) / l.z + (bumps(g2 / max(length(g2), 1e-3) * 2.3 + vec2(l.x, uTime * 0.4)) - 0.5) * 0.16 + (s - 0.5) * 0.08; vec3 h3 = mix(uHot[0], uHot[1], 1.0 - smoothstep(0.62 - g, 0.62 + g, z2)); h3 = mix(h3, uHot[2], 1.0 - smoothstep(0.36 - g, 0.36 + g, z2)); c = mix(c, mix(h3 * vec3(0.46, 0.46, 0.98), h3, max(q, mown)) * (0.93 + 0.14 * worn), (1.0 - smoothstep(0.95 - g, 0.95 + g, z2)) * l.w * (1.0 - 0.8 * t) * 0.85); }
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
  for (let i = 0; i < (o.roots ?? 0); i++) { const a = (i / o.roots!) * 6.283 + r() * 0.6, l = w * (2.1 + r() * 1.1), c = Math.cos(a), z = Math.sin(a); s.rope([[c * w * 0.55, w * 0.95, z * w * 0.55], [c * w * 1.35, w * 0.3, z * w * 1.35], [c * l, -0.05, z * l]], (t) => w * 0.42 * (1 - t * 0.72), o.dark, sides > 10 ? 7 : 5, sides > 10 ? 5 : 3); }
  for (const [y, a, l, up] of o.limbs ?? []) { const t = y / o.h, [px, py, pz] = way(t), c = Math.cos(a), z = Math.sin(a), q = w * (1 - t * 0.42); s.rope([[px, py - q * 1.2, pz], [px + c * l * 0.36, py + up * 0.2, pz + z * l * 0.36], [px + c * l * 0.74, py + up * 0.6, pz + z * l * 0.74], [px + c * l, py + up, pz + z * l]], (k) => q * 0.62 * (1 - k * 0.72) + q * 0.4 * Math.exp(-k * 8), b, sides > 10 ? 8 : 6, o.rows ? 5 : 12); }
  s.rough = rough; return s.up();
}
/** A pine far off: ragged skirts, one on the other, flat as a silhouette; its foot stands in the mist. It is only ever seen from the front, so it has no back. */
export function pine(s: Shape, x: number, y: number, z: number, h: number, dark: string, mist: string, seed = 1) {
  const r = seeded(seed), n = 7, rough = s.rough, tone = (k: number) => ((p: Vector3) => blend(dark, mist, ss(k + p.y / h, 0.55, 0.02) * 0.85)) as unknown as string; s.rough = 0; r(); s.down(x, y, z, 0, 0, (r() - 0.5) * 0.05); s.stick(h * 0.024, h * 0.012, h * 0.3, tone(0), 5);
  for (let k = 0; k < n; k++) { const q = k / (n - 1), w = h * (0.045 + 0.112 * (1 - q) ** 0.9) * (0.9 + r() * 0.2), tall = h * (0.2 - 0.05 * q), up = h * (0.12 + 0.745 * q ** 0.94), cols = 8, jag = Array.from({ length: cols + 1 }, () => 0.72 + r() * 0.42), at = (i: number) => jag[i]!;
    s.down((r() - 0.5) * h * 0.012, up, 0, (r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08).sheet(cols, 1, (u, v) => { const g = at(Math.round(u * cols)), a = 3.3 - u * 3.46, d = w * v * g; return [Math.cos(a) * d, tall * (1 - v) - v * (g - 0.72) * w * 0.55, Math.sin(a) * d]; }, tone(up / h)).up(); }
  s.rough = rough; return s.up();
}
/** A log to sit on. It lies across the way somebody on it looks, with the saw's rings at both ends. `plain` is only its outside: enough for the ink line round it. */
export function log(s: Shape, x: number, y: number, z: number, yaw: number, long: number, r: number, seed = 1, tones: [string, string, string] = ["#4a2b45", "#744552", "#8f5a58"], plain = false) {
  const q = seeded(seed), rough = s.rough; s.rough = 0; s.down(x, y + r * 0.84, z, 0, yaw, (q() - 0.5) * 0.03);
  const skin = ((_: Vector3, n: Vector3) => (n.y > 0.72 ? tones[2] : n.y > -0.1 ? tones[1] : tones[0])) as unknown as string, dents = Array.from({ length: 5 }, () => [(q() - 0.5) * r * 0.08, (q() - 0.5) * r * 0.1]);
  s.rope(Array.from({ length: 5 }, (_, i) => [(i / 4 - 0.5) * long, dents[i]![0], dents[i]![1]] as Point), (t) => r * (1 + 0.035 * Math.sin(t * 9 + seed)), skin, 15, 6);
  if (!plain) strokes(s, Math.round(long * 34), seed + 5, [tones[0], "#5b3448", tones[0], "#a86f62"], (a, k, off) => [(k - 0.5) * long, Math.cos(a) * (r * 1.035 + off), Math.sin(a) * (r * 1.035 + off)], { long: [0.05, 0.2], wide: 0.17, half: 0.72 });
  const rings = ((p: Vector3) => { const k = Math.hypot(p.x, p.z) / r; return k > 0.86 ? tones[0] : Math.abs(((k * 4.6) % 1) - 0.5) < 0.13 ? "#b97c62" : "#e0a984"; }) as unknown as string;
  for (const e of [-1, 1]) s.down(e * long * 0.5, 0, 0, 0, 0, -e * Math.PI / 2).pot(plain ? [[r * 1.02, -0.012], [r * 1.02, 0.004], [r * 0.87, 0.012], [0, 0.012]] : [[r * 1.02, -0.012], [r * 1.02, 0.004], [r * 0.87, 0.012], [r * 0.68, 0.012], [r * 0.6, 0.012], [r * 0.42, 0.012], [r * 0.34, 0.012], [0, 0.012]], rings, 15).up();
  // The stump of a branch.
  s.down((q() - 0.5) * long * 0.5, r * 0.5, r * 0.55, 0.95, 0, (q() - 0.5) * 0.5).stick(r * 0.26, r * 0.2, r * 0.62, tones[1], 9).down(0, r * 0.62, 0).pot([[r * 0.2, 0], [r * 0.12, 0.003], [0, 0.004]], "#e0a984", 9).up().up();
  s.rough = rough; return s.up();
}
/** The big fire's bed: a ring of stones, crossed logs, and three that lean together. */
export function firebed(s: Shape, x: number, y: number, z: number, ring: number) {
  const r = seeded(12); s.down(x, y, z);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.4; s.down(Math.cos(a) * ring * 0.55, 0.035, Math.sin(a) * ring * 0.55, 0, -a, 0).down(0, 0, 0, 0, 0, 1.2).stick(0.04, 0.026, ring * 0.9, i % 2 ? "#4b2938" : "#6d3f42", 8).up().up(); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.75; s.down(Math.cos(a) * ring * 0.7, 0, Math.sin(a) * ring * 0.6, Math.sin(a) * -0.95, 0, Math.cos(a) * 0.95).stick(0.034, 0.024, ring * 0.98, ((p: Vector3) => (p.y > ring * 0.55 ? "#2a1626" : "#75454a")) as unknown as string, 8, 3).up(); }
  const m = Math.round(ring * 46); for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + r() * 0.12, q = 0.036 + r() * 0.022; s.down(Math.cos(a) * ring, q * 0.5, Math.sin(a) * ring, r() * 0.5, r() * 6, 0, 1.2, 0.82, 1).ball(q, ["#5f4c80", "#76628f", "#4d3b70"][i % 3]!, 8, 6).up(); }
  return s.up();
}
/** A cord from tree to tree that hangs under its own weight. Returns where along it things can hang. */
export function cord(s: Shape, a: Point, b: Point, sag: number, n: number, colour = "#2b1a33"): Point[] {
  const at = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; s.rope(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.0055, colour, 5, 22); return Array.from({ length: n }, (_, i) => at((i + 1) / (n + 1)));
}

/** A paper lantern: ribs of split bamboo, darker where the caps are, brightest low in the middle where the candle stands. */
export function paperLight(s: Shape, x: number, y: number, z: number, k: number, paper: string, edge: string, o: { long?: number; cord?: number; sides?: number } = {}) {
  const long = o.long ?? 1, n = 6, rough = s.rough; s.rough = 0; s.down(x, y, z, 0, 0, 0, k); const H = 0.092 * long, line: [number, number][] = [];
  for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2), a = Math.sin(Math.PI * (0.13 + 0.74 * t)); line.push([0.086 * a ** 0.72 * (i % 2 ? 1 : 0.935), (t * 2 - 1) * H]); }
  s.pot(line, ((p: Vector3) => { const v = p.y / H, rib = Math.abs((((v + 1) / 2) * n) % 1 - 0) < 0.02; return blend(edge, paper, (rib ? 0.55 : 1) * ss(1 - Math.abs(v + 0.22) * 0.92, 0.12, 0.72)); }) as unknown as string, o.sides ?? 11);
  s.down(0, H - 0.004, 0).stick(0.036, 0.031, 0.02, "#3a2036", 10).up(); s.down(0, -H - 0.016, 0).stick(0.03, 0.036, 0.02, "#3a2036", 10).up(); s.rope([[0, -H - 0.014, 0], [0.004, -H - 0.055, 0], [0, -H - 0.085, 0]], 0.0045, edge, 5, 4);
  if (o.cord) s.rope([[0, H + 0.01, 0], [0.004, H + 0.01 + o.cord * 0.5, 0], [0, H + 0.01 + o.cord, 0]], 0.0045, "#2b1a33", 4, 3); s.rough = rough; return s.up();
}
/** A little flag that hangs from a cord by its broad side. */
export function flag(s: Shape, x: number, y: number, z: number, size: number, colour: string, turn = 0) {
  const w = s.sway; s.sway = 0; s.down(x, y, z, 0, turn, 0).sheet(2, 4, (u, v) => [(u - 0.5) * size * 0.72 * (1 - v) + 0.0001, -v * size, 0.014 * Math.sin(v * 3)], ((p: Vector3) => (p.y > -size * 0.16 ? blend(colour, "#fff6e6", 0.4) : colour)) as unknown as string, { sway: (p) => -p.y * 0.4 }).up(); s.sway = w; return s;
}

/** A scarf pulled up over the mouth. In the head's own measure: from under the nose to the breastbone, tied at the back. */
export function muffler(s: Shape, colour: string, hem: string) {
  const w = s.rough; s.rough = 0;
  s.sheet(20, 5, (u, v) => { const a = (u - 0.5) * 4.7, c = Math.cos(a), f = Math.max(0, c), top = 0.021 - 0.012 * (1 - f), low = -0.024 - 0.05 * f ** 3, r = 1 + 0.06 * Math.sin(v * 3.1) + 0.05 * v * f; return [Math.sin(a) * 0.0575 * r, top + (low - top) * v, 0.006 + c * (0.0625 * (c > 0 ? 1 : 0.86)) * r + v * f * 0.012]; }, ((p: Vector3) => (p.y < -0.052 || (p.y > -0.003 && p.y < 0.004) ? hem : colour)) as unknown as string);
  s.down(0.012, 0.0, -0.053, 0.4, 0, 0.3).ball(0.013, colour, 8, 6).up(); s.rope([[0.012, -0.004, -0.058], [0.03, -0.03, -0.072], [0.034, -0.07, -0.074]], (t) => 0.007 + 0.007 * t, colour, 5, 6); s.rope([[0.01, -0.004, -0.058], [0.004, -0.034, -0.076], [0.01, -0.06, -0.08]], (t) => 0.006 + 0.006 * t, hem, 5, 6); s.rough = w; return s;
}
/** A mug of something hot, held by its body. */
export function mug(s: Shape) { const w = s.rough; s.rough = 0; s.pot([[0, -0.03], [0.026, -0.03], [0.03, -0.022], [0.031, 0.03], [0.027, 0.032], [0.025, 0.018], [0, 0.017]], ((p: Vector3) => (p.y > 0.01 && Math.hypot(p.x, p.z) < 0.0262 ? "#7a3f2b" : p.y > 0.018 && p.y < 0.026 ? "#ffe0a6" : "#6f8fb0")) as unknown as string, 12); s.rope([[0.028, 0.02, 0], [0.05, 0.016, 0], [0.05, -0.012, 0], [0.028, -0.016, 0]], 0.005, "#6f8fb0", 5, 8); s.rough = w; return s; }
/** A stick to stir the fire with: held at its end, pointing along z, its tip aglow. */
export function poker(s: Shape, long = 0.66) { s.rope([[0, 0, -0.05], [0.006, 0.008, long * 0.3], [-0.006, -0.004, long * 0.7], [0, 0.004, long]], (t) => 0.0115 * (1 - t * 0.35), ((p: Vector3) => (p.z > long * 0.93 ? "#ffb45a" : p.z > long * 0.78 ? "#2a1626" : "#6b4246")) as unknown as string, 6, 9); return s; }
/** What somebody carves: a small bird that is not finished yet. */
export function carving(s: Shape) { const w = s.rough; s.rough = 0.001; s.down(0, 0, 0, 0, 0, 0, 1.15, 0.8, 0.72).ball(0.03, "#d9a577", 8, 6).up(); s.down(0.03, 0.021, 0).ball(0.016, "#e6b98c", 7, 5).up(); s.down(0.046, 0.021, 0, 0, 0, -1.5).stick(0.006, 0.001, 0.014, "#8a5a4a", 5).up(); s.down(-0.032, 0.006, 0, 0, 0, 1.2).stick(0.014, 0.006, 0.045, "#c08a60", 6).up(); s.rough = w; return s; }
export function blade(s: Shape) { s.stick(0.007, 0.007, 0.045, "#6b4246", 6); s.down(0, 0.045, 0).sheet(1, 3, (u, v) => [(u - 0.5) * 0.017 * (1 - v * v), v * 0.052, 0], "#d6dbea").up(); return s; }

/** A signpost at a fork: two arrows without a word on them, because words belong to the page, and an arm for a lantern. */
export function signpost(s: Shape, x: number, y: number, z: number) {
  const wood = ["#6b4246", "#8a5a50"], arrow = (at: number, turn: number, long: number, tone: string, seed: number) => { const r = seeded(seed); s.down(0, at, 0, 0, turn, (r() - 0.5) * 0.12).plate((o) => { o.moveTo(-0.12, -0.075); o.lineTo(long - 0.1, -0.08); o.lineTo(long, 0.002); o.lineTo(long - 0.1, 0.08); o.lineTo(-0.12, 0.07); o.lineTo(-0.09, 0.0); o.closePath(); }, 0.03, tone, 0.005, 2); for (let i = 0; i < 5; i++) { const u = -0.06 + r() * (long - 0.2), v = (r() - 0.5) * 0.1, l = 0.08 + r() * 0.1; s.sheet(1, 3, (a, b) => [u + b * l, v + (a - 0.5) * 0.007 * Math.sin(b * 3.1), 0.0372], "#5a3640"); } for (const [u, v] of [[-0.02, 0.035], [-0.02, -0.035], [0.02, 0.0]] as const) s.down(u, v, 0.036).ball(0.007, "#2c1a2c", 6, 4).up(); s.up(); };
  s.down(x, y, z, 0, 0, 0.035); s.stick(0.05, 0.04, 1.32, ((p: Vector3, n: Vector3) => blend(wood[0]!, wood[1]!, ss(0.5 + 0.5 * noise(Math.atan2(n.x, n.z) * 2.2, p.y * 3), 0.4, 0.6))) as unknown as string, 9, 7); s.down(0, 1.32, 0).stick(0.046, 0.004, 0.06, wood[1]!, 9).up();
  arrow(1.06, 0.3, 0.52, "#a8745c", 3); arrow(0.84, Math.PI - 0.42, 0.44, "#96634f", 5); s.rope([[0, 1.2, 0], [-0.13, 1.25, 0.02], [-0.25, 1.22, 0.04]], (t) => 0.018 - t * 0.008, wood[0]!, 6, 6);
  const r = seeded(4); for (let i = 0; i < 7; i++) { const a = r() * 6.28; s.down(Math.cos(a) * 0.075, 0.02, Math.sin(a) * 0.06, r(), r() * 6, 0, 1.2, 0.8, 1).ball(0.03 + r() * 0.025, ["#5f4c80", "#76628f", "#4d3b70"][i % 3]!, 7, 5).up(); } return s.up();
}
/** A crooked pole beside the way with a lantern on its end. Returns where the light hangs. */
export function crook(s: Shape, x: number, y: number, z: number, side: number, h = 1.05): Point { s.rope([[x, y - 0.05, z], [x - side * 0.02, y + h * 0.5, z], [x + side * 0.01, y + h * 0.92, z], [x + side * 0.1, y + h * 1.03, z], [x + side * 0.19, y + h * 0.97, z]], (t) => 0.02 * (1 - t * 0.5), "#5a3a4a", 6, 14); return [x + side * 0.19, y + h * 0.95, z]; }
/** Where somebody walked: the soles of two boots, one after the other. */
export function prints(s: Shape, along: (k: number) => Point, n: number, colour: string) {
  const w = s.rough; s.rough = 0; for (let i = 0; i < n; i++) { const a = along(i / n), b = along((i + 0.5) / n), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), side = (i % 2 ? 1 : -1) * 0.052, x = a[0] + Math.cos(yaw) * side, z = a[2] - Math.sin(yaw) * side; s.down(x, a[1] + 0.007, z, 0, yaw + side * 2.2, 0); for (const [dz, rx, rz] of [[0.032, 0.027, 0.04], [-0.034, 0.021, 0.022]] as const) s.down(0, 0, dz, 0, 0, 0, rx, 1, rz).pot([[1, 0], [0, 0.002]], colour, 9).up(); s.up(); } s.rough = w; return s;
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

/** The bubble at a sleeper's nose: it swells and shrinks with their breath, and bursts when it is touched. */
export class Bubbles {
  readonly mesh: Mesh; private readonly at: BufferAttribute;
  constructor(air: Air, private readonly most: number) {
    const g = QUAD(), n = new InstancedBufferAttribute(new Float32Array(most * 4), 4); g.setAttribute("iAt", (this.at = n as unknown as BufferAttribute)); g.instanceCount = most;
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { uGrey: air.u.uGrey }, ...OVER, side: DoubleSide,
      vertexShader: `attribute vec4 iAt; varying vec2 vP; void main(){ vP = position.xy; vec4 v = viewMatrix * vec4(iAt.xyz, 1.0); v.xy += position.xy * iAt.w; gl_Position = iAt.w > 0.0005 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform float uGrey; varying vec2 vP; void main(){ float d = length(vP); if (d > 1.0) discard; float rim = smoothstep(0.55, 0.98, d), shine = 1.0 - smoothstep(0.13, 0.17, length((vP - vec2(-0.32, 0.36)) * vec2(1.0, 1.35))); float a = 0.42 + 0.34 * rim; vec3 c = mix(vec3(0.70, 0.80, 1.0), vec3(0.86, 0.90, 1.0), rim) * a; c = mix(c, vec3(1.0), shine * 0.9); a = max(a, shine); float g = dot(c, vec3(0.3, 0.6, 0.1)); a *= 1.0 - smoothstep(0.94, 1.0, d); gl_FragColor = vec4(mix(c, vec3(g), uGrey) * (1.0 - smoothstep(0.94, 1.0, d)), a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  put(i: number, x: number, y: number, z: number, r: number) { if (i < this.most) this.at.setXYZW(i, x, y, z, r); }
  done(n: number) { for (let i = n; i < this.most; i++) this.at.setW(i, 0); this.at.needsUpdate = true; }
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
      float cloud(vec2 p) { return bumps(vec2(p.x * 0.27 + uTime * 0.010, p.y * 2.1)) * 0.80 + bumps(vec2(p.x * 1.3 - uTime * 0.012, p.y * 2.9 + 7.0)) * 0.14 + bumps(vec2(p.x * 4.2, p.y * 6.0)) * 0.06; }
      void main(){ vec2 p = vP; float y = p.y + (bumps(p * vec2(0.3, 0.9)) - 0.5) * 0.7; vec3 c = uSky[0]; for (int i = 1; i < ${n}; i++) c = mix(c, uSky[i], smoothstep(uAt[i - 1], uAt[i], y));
        float s = length((p - uGlow.xy) * vec2(0.6, 1.0)) / uGlow.z + (bumps(p * vec2(1.3, 2.0)) - 0.5) * 0.12; c = mix(c, uGlowCol, (1.0 - smoothstep(0.15, 1.0, s)) * 0.85);
        float k = cloud(p), low = cloud(p - vec2(0.0, 0.07)), edge = 0.60 + 0.16 * (1.0 - smoothstep(uHill + 0.2, uHill + 0.9, p.y)) + 0.17 * smoothstep(uHill + 1.9, uHill + 4.2, p.y), body = smoothstep(edge, edge + 0.013, k) * smoothstep(edge - 0.02, edge + 0.03, bumps(vec2(p.x * 0.27 + uTime * 0.010, p.y * 2.1)) * 0.8 + 0.115); c = mix(c, mix(uCh, uCl, smoothstep(0.02, -0.03, low - k)), body * 0.62);
        vec2 q = p * 2.6, i = floor(q), f = fract(q) - 0.5; float r = h2(i + 0.7); vec2 at = (vec2(h2(i + 4.0), h2(i + 9.0)) - 0.5) * 0.7; float tw = 0.65 + 0.35 * sin(uTime * (0.8 + r) + r * 40.0); c += vec3(0.95, 0.9, 1.0) * (1.0 - smoothstep(0.018, 0.034 + 0.016 * r, length(f - at))) * step(0.62, r) * smoothstep(uStars, uStars + 1.6, p.y) * tw * 0.8 * (1.0 - body);
        float h1 = uHill + 0.42 * bumps(vec2(p.x * 0.42 + 3.0, 1.0)) + 0.05 * bumps(vec2(p.x * 5.0, 2.0)), h2_ = uHill - 0.18 + 0.38 * bumps(vec2(p.x * 0.6 + 9.0, 4.0)) + 0.09 * bumps(vec2(p.x * 7.0, 5.0)); c = mix(c, uH1, 1.0 - smoothstep(h1 - 0.012, h1 + 0.012, p.y)); c = mix(c, uH2, 1.0 - smoothstep(h2_ - 0.012, h2_ + 0.012, p.y));
        float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(c, vec3(g), uGrey), 1.0); ${OUT} }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

// ── the market's sky ──────────────────────────────────────────────────────
/** How far a lantern or a kite of width 1 reaches over and under its middle. */
export const REACH: [up: number, down: number][] = [[0.56, 0.62], [0.68, 0.74], [0.64, 0.66], [0.6, 0.68], [0.52, 1.18]];
export const KITE = 4;
const PAPER = "#ffffff", LACQUER = "#4a2740", SILK = "#00ff00";
/** Four shapes of lantern and a kite, each one wide. White is paper and takes the pattern; pure green is silk in the second colour; the rest is what it looks like. */
export function skyThing(k: number): BufferGeometry {
  const s = new Shape(0), tassel = (y: number, r = 1) => { s.sway = 0; s.down(0, y, 0).ball(0.03 * r, "#ffd27a", 7, 5).up(); s.rope([[0, y, 0], [0, y - 0.07, 0], [0, y - 0.15, 0]], (t) => 0.012 + 0.022 * t, SILK, 6, 4); };
  if (k === 0 || k === 1) {
    const H = k ? 0.56 : 0.44, R = k ? 0.4 : 0.5, n = k ? 9 : 7, line: [number, number][] = []; for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2); line.push([R * Math.sin(Math.PI * (0.125 + 0.75 * t)) ** (k ? 0.5 : 0.78) * (i % 2 ? 1 : 0.95), (t * 2 - 1) * H]); }
    s.pot(line, PAPER, 22); s.down(0, H - 0.012, 0).pot([[R * 0.62, 0], [R * 0.6, 0.05], [R * 0.4, 0.07], [0, 0.075]], LACQUER, 14).up(); s.down(0, -H + 0.012, 0).pot([[0, -0.075], [R * 0.4, -0.07], [R * 0.6, -0.05], [R * 0.62, 0]], LACQUER, 14).up(); s.rope([[-0.07, H + 0.05, 0], [-0.05, H + 0.11, 0], [0.05, H + 0.11, 0], [0.07, H + 0.05, 0]], 0.012, LACQUER, 5, 8); tassel(-H - 0.06);
  } else if (k === 2) {
    s.pot([[0.27, -0.46], [0.3, -0.38], [0.37, -0.18], [0.46, 0.06], [0.5, 0.24], [0.47, 0.39], [0.36, 0.5], [0.18, 0.565], [0, 0.58]], PAPER, 18); s.down(0, -0.475, 0).pot([[0.25, 0], [0.285, 0], [0.285, 0.035], [0.25, 0.035], [0.25, 0]], LACQUER, 18).up();
    s.rope([[-0.26, -0.46, 0], [0, -0.475, 0], [0.26, -0.46, 0]], 0.01, LACQUER, 5, 6); s.down(0, -0.47, 0).pot([[0, -0.02], [0.05, 0.0], [0.06, 0.04], [0.03, 0.1], [0, 0.17]], "#fff0a8", 8).up(); s.rope([[0, -0.47, 0], [0, -0.56, 0], [0, -0.64, 0]], 0.01, LACQUER, 5, 3);
  } else if (k === 3) {
    // Six panes in a frame.
    const ring: [number, number][] = [[0.2, -0.46], [0.5, -0.1], [0.5, 0.14], [0.24, 0.47]], at = (i: number, j: number): Point => { const a = (i / 6) * 6.28318 + 0.5236, [r, y] = ring[j]!; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]; s.sheet(1, 1, (u, v) => [0, 1, 2].map((q) => (a[q]! * (1 - u) + b[q]! * u) * (1 - v) + (c[q]! * (1 - u) + d[q]! * u) * v) as Point, PAPER); s.rope([a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c], 0.013, LACQUER, 4, 2); s.rope([a, [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2], b], 0.013, LACQUER, 4, 2); }
    s.down(0, 0.46, 0).pot([[0.26, 0], [0.25, 0.04], [0.12, 0.09], [0, 0.1]], LACQUER, 6).up(); s.down(0, -0.47, 0).pot([[0, -0.05], [0.14, -0.04], [0.22, 0], [0.2, 0.02]], LACQUER, 6).up(); tassel(-0.52);
  } else {
    const M: Point = [0, 0.12, 0.05], T: Point = [0, 0.5, -0.01], B: Point = [0, -0.62, -0.01], L: Point = [-0.5, 0.12, -0.07], R: Point = [0.5, 0.12, -0.07];
    const pane = (end: Point, side: Point, tone: string) => { s.sheet(5, 5, (u, v) => { const q = u * (1 - v); return [0, 1, 2].map((i) => (M[i]! + (end[i]! - M[i]!) * v) * (1 - q) + side[i]! * q) as Point; }, tone); };
    pane(T, L, PAPER); pane(T, R, SILK); pane(B, L, SILK); pane(B, R, PAPER); s.rope([T, M, B], 0.011, LACQUER, 5, 6); s.rope([L, [-0.25, 0.12, 0.0], M, [0.25, 0.12, 0.0], R], 0.011, LACQUER, 5, 8);
    const sway = (p: Vector3) => Math.min(1, Math.max(0, (-0.6 - p.y) * 1.9)), tail = (t: number): Point => [0.05 * Math.sin(t * 7), -0.62 - t * 0.54, 0]; s.sheet(1, 9, (u, v) => { const [x, y] = tail(v); return [x + (u - 0.5) * 0.024, y, 0]; }, LACQUER, { sway });
    for (const [t, c] of [[0.32, SILK], [0.64, PAPER], [0.97, SILK]] as const) { const [x, y] = tail(t); for (const e of [-1, 1]) s.sheet(1, 1, (u, v) => [x + e * u * 0.105, y + (v - 0.5) * (0.02 + u * 0.12) + u * 0.018, 0.006], c, { sway }); }
  }
  return s.geometry();
}
/** What one thing in the sky is painted with. `uBurn` is how brightly it burns, 0 to 1. */
export function skyPaint(light: Light, air: Air, o: { kite: boolean; colours: [string, string, string]; cut: number; seed: number }) {
  const own = { uA: { value: new Color(o.colours[0]) }, uB: { value: new Color(o.colours[1]) }, uC: { value: new Color(o.colours[2]) }, uCut: { value: o.cut }, uN: { value: 4 + (o.seed % 4) }, uTurn: { value: ((o.seed >>> 3) % 63) / 10 }, uBurn: { value: 0 }, uKite: { value: o.kite ? 1 : 0 }, uPhase: { value: ((o.seed >>> 7) % 63) / 10 }, uFly: { value: 1 }, uWide: { value: 1.25 } };
  const FLOWN = /* glsl */ `attribute float aSway; uniform float uTime, uPhase, uFly; vec3 flown(vec3 p) { float k = aSway * uFly, t = uTime * 2.4 + uPhase - p.y * 5.0; return p + vec3(sin(t) * 0.12, 0.0, cos(t * 0.8) * 0.08) * k; }`;
  const fill = new ShaderMaterial({ uniforms: { ...light.u, ...air.u, ...own }, vertexColors: true, side: DoubleSide,
    vertexShader: /* glsl */ `${FLOWN} varying vec3 vN, vE, vC, vL, vW; void main(){ vC = color; vL = position; vec4 w = modelMatrix * vec4(flown(position), 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `${TONE} uniform vec3 uA, uB, uC, uRim, uRimTo; uniform float uCut, uN, uTurn, uBurn, uKite, uTime, uPhase; varying vec3 vN, vE, vC, vL, vW;
      float hard(float x) { float w = fwidth(x) * 0.8 + 1e-5; return smoothstep(-w, w, x); }
      // Six ways to cut paper, counted and turned by the address. A kite is four plain fields with a hem, as on its row in the list.
      float cutOut(vec3 p) {
        if (uKite > 0.5) return 0.0; float a = atan(p.x, p.z) + uTurn, v = p.y;
        if (uCut < 0.5) return hard(sin(a * uN));
        if (uCut < 1.5) { vec2 q = vec2(a * uN / 6.28318, v * uN * 0.62); q.x += 0.5 * mod(floor(q.y), 2.0); q = fract(q) - 0.5; return hard(0.36 - abs(q.x) * 1.25 - abs(q.y) * abs(q.y) * 1.9); }
        if (uCut < 2.5) return hard(sin(v * (13.0 + uN * 2.0) + sin(a * 4.0) * 1.25) - 0.1);
        if (uCut < 3.5) { vec2 q = vec2(a * uN / 6.28318 * 1.6, v * uN * 0.95); q.x += 0.5 * mod(floor(q.y), 2.0); return hard(0.29 - length(fract(q) - 0.5)); }
        float b = mod(a + 1.0472, 2.0944) - 1.0472; vec2 q = vec2(b * 0.46, v); float d = length(q), e = atan(q.y, q.x) + 1.5708;
        if (uCut < 4.5) { float n = uN + 1.0, s = abs(fract(e / 6.28318 * n + 0.5) - 0.5) * 2.0; return hard(mix(0.36, 0.15, s) - d); }
        return hard(sin(d * 34.0 + 0.8)) * hard(0.38 - d);
      }
      void main(){
        vec3 n = normalize(vN), e = normalize(vE); if (dot(n, e) < 0.0) n = -n; float paper = step(0.98, min(vC.r, min(vC.g, vC.b))), silk = step(0.98, vC.g) * step(vC.r, 0.02) * step(vC.b, 0.02);
        float cutIt = cutOut(vL), edge = uKite > 0.5 ? 0.0 : smoothstep(0.30, 0.34, abs(vL.y) * 0.84); vec3 sheet = mix(mix(uA, uB, cutIt * 0.86), uC, edge * 0.8), c = mix(mix(vC, uB, silk), sheet, paper); float glows = max(paper, silk * uKite); if (uKite > 0.5 && vL.y > -0.6) c = mix(c, uC, hard(abs(vL.x) * 2.0 + sqrt(abs(vL.y - 0.12) / (vL.y > 0.12 ? 0.38 : 0.74)) - 0.885) * glows * 0.85);
        float l = dot(n, uSun), a = smoothstep(-0.06, 0.12, l); vec3 day = mix(c * uShade, c * uLit * 0.94, a) + uBackCol * c * max(dot(n, uBack), 0.0) * 0.5 + uRim * pow(1.0 - max(dot(n, e), 0.0), 2.5) * smoothstep(0.0, 0.5, dot(n, uRimTo)) * 0.35; day *= mix(1.0, 0.66, glows * (1.0 - uBurn));
        // From inside: palest low in the middle, where the flame is, deep at the edge.
        float f = max(dot(n, e), 0.0), core = uKite > 0.5 ? 1.0 - smoothstep(0.0, 0.62, length(vL.xy - vec2(0.0, 0.08))) : smoothstep(0.45, 1.0, f) * (1.0 - smoothstep(0.0, 0.62, abs(vL.y + 0.10))); float flick = 1.0 + 0.05 * sin(uTime * 9.0 + uPhase) * sin(uTime * 5.3 + uPhase * 2.0);
        vec3 hot = c * (0.66 + 0.80 * core) + vec3(1.0, 0.62, 0.22) * (0.10 + 0.42 * core * core) * (0.4 + dot(c, vec3(0.33))); vec3 o = mix(day, hot * flick, uBurn * glows * (1.0 - 0.62 * uKite)); if (vC.r > 0.98 && vC.g > 0.8 && paper < 0.5) o = mix(day * 0.7, vec3(1.0, 0.86, 0.45), uBurn);
        o = mix(o, uHaze, smoothstep(uFog.x, uFog.y, length(vE)) * uFog.z * 0.4); float g = dot(o, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(o, vec3(g), uGrey), 1.0); ${OUT} }` });
  const line = new ShaderMaterial({ uniforms: { ...light.u, ...air.u, ...own }, side: BackSide,
    vertexShader: /* glsl */ `${FLOWN} attribute vec3 aSoft; uniform vec2 uPx; uniform float uWide; void main(){ vec4 v = modelViewMatrix * vec4(flown(position), 1.0), p = projectionMatrix * v; vec3 n = mat3(projectionMatrix) * mat3(modelViewMatrix) * aSoft; p.xy += normalize(n.xy + 1e-5) * uWide / uPx * 2.0 * p.w; p.z += 0.0004 * p.w; gl_Position = p; }`,
    fragmentShader: /* glsl */ `uniform vec3 uInk; uniform float uGrey; void main(){ gl_FragColor = vec4(uInk, 1.0); ${OUT} }` });
  return { fill, line, burn: own.uBurn, fly: own.uFly };
}

/** The strings of everything in the sky, in one draw: from a thing down to the rail, or up to the bough it hangs from. */
export class Strings {
  readonly mesh: Mesh; readonly from: Vector4[]; readonly to: Vector4[];
  constructor(air: Air, light: Light, readonly most: number) {
    const N = 12, pos: number[] = [], ix: number[] = []; for (let i = 0; i < most; i++) for (let k = 0; k <= N; k++) { const a = pos.length / 3; pos.push(i, k / N, -1, i, k / N, 1); if (k < N) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); this.from = Array.from({ length: most }, () => new Vector4(0, 0, 0, 0)); this.to = Array.from({ length: most }, () => new Vector4(0, 0, 0, 0));
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { uTime: air.u.uTime, uPx: light.u.uPx, uFrom: { value: this.from }, uTo: { value: this.to } }, ...OVER, side: DoubleSide,
      vertexShader: /* glsl */ `uniform float uTime; uniform vec2 uPx; uniform vec4 uFrom[${most}], uTo[${most}]; varying float vA; void main(){ int i = int(position.x + 0.5); float t = position.y; vec4 a = uFrom[i], b = uTo[i]; vA = a.w * (0.95 - 0.35 * t); vec3 p = mix(a.xyz, b.xyz, t); float s = sin(3.14159 * t); p.x += s * (b.w + 0.018 * sin(uTime * 1.1 + float(i) * 2.1 + t * 4.0)); vec4 q = projectionMatrix * viewMatrix * vec4(p, 1.0); q.x += position.z * 0.72 / uPx.x * 2.0 * q.w; gl_Position = a.w < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : q; }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(1.0, 0.86, 0.78) * vA * 0.62, vA * 0.62); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
}

/**
 * High up, the evening goes on below: towers of cloud lit by a sun that is already under them, hills like islands in the
 * mist. The quad lies on the horizon and always goes along with the eye. It is painted from the front to the back, so
 * that whatever is covered costs nothing. `uGlowAt` is the sun's place on the quad; `uQuiet` takes the light off the edges
 * where something else is to be read in front of them.
 */
export function cloudsea(air: Air, o: { w: number; up: number; down: number }) {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-o.w / 2, -o.down, 0, o.w / 2, -o.down, 0, o.w / 2, o.up, 0, -o.w / 2, o.up, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const tone = (n: string, all: string[]) => Object.fromEntries(all.map((c, i) => [`${n}${i}`, { value: new Color(c) }]));
  const m = new ShaderMaterial({ uniforms: { ...air.u, uAside: { value: 0 }, uGlowAt: { value: new Vector2(1.4, -2.3) }, uRise: { value: 1 }, uQuiet: { value: 0 }, ...tone("uNear", ["#a9528c", "#7f3a80", "#542868"]), ...tone("uAway", ["#58408a", "#3f2b6e", "#2b1d54"]), ...tone("uHot", ["#ffb07c", "#ff8a70", "#cf6286"]), ...tone("uCool", ["#9468ac", "#6c4794", "#46306f"]), uEmber: { value: new Color("#ff9a5e") }, uHill: { value: new Color("#4a2768") } }, ...OVER, side: DoubleSide,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `${BUMPS} uniform float uTime, uGrey, uAside, uRise, uQuiet; uniform vec2 uGlowAt; uniform vec3 uNear0, uNear1, uNear2, uAway0, uAway1, uAway2, uHot0, uHot1, uHot2, uCool0, uCool1, uCool2, uEmber, uHill; varying vec2 vP;
      // A bank of round heads: how deep inside it a place lies. Every head sits on a slope of its own, so no gap opens between two of them.
      float bank(vec2 p, float size, float seed, float tall) { float d = -9.0; for (int s = 0; s < 2; s++) { float w = s == 0 ? size : size * 0.46, c = floor(p.x / w); for (int k = -1; k <= 1; k++) { float i = c + float(k), a = h2(vec2(i, seed + float(s) * 7.0)), b = h2(vec2(i + 31.0, seed)); float r = w * (0.62 + 0.34 * a), top = tall * (0.25 + 0.75 * h2(vec2(floor((i + 0.5) * w / (size * 2.4)), seed + 3.0))) + (b - 0.5) * w * 0.7 + (s == 0 ? 0.0 : w * 0.55); vec2 q = p - vec2((i + 0.5 + (b - 0.5) * 0.5) * w, top - r); d = max(d, min(q.y > 0.0 ? r - length(q) : r - abs(q.x) - q.y * 0.62, (1.25 * w - abs(q.x)) * 3.0)); } } return d; }
      // One row of smaller heads that stand in front of their own bank. They only show as light on their backs.
      float row(vec2 p, float size, float seed) { float d = -9.0, c = floor(p.x / size); for (int k = -1; k <= 1; k++) { float i = c + float(k), a = h2(vec2(i, seed)), b = h2(vec2(i + 17.0, seed)), r = size * (0.56 + 0.3 * a); vec2 q = p - vec2((i + 0.5 + (b - 0.5) * 0.6) * size, (b - 0.5) * size * 0.9 - r); d = max(d, min(q.y > 0.0 ? r - length(q) : r - abs(q.x) - q.y * 0.62, (1.2 * size - abs(q.x)) * 3.0)); } return d; }
      vec4 o; void under(vec3 c, float a) { float k = (1.0 - o.a) * a; o.rgb += c * k; o.a += k; }
      void main(){ vec2 p = vP; p.y += (1.0 - uRise) * 5.0; o = vec4(0.0); vec2 sun = uGlowAt - p; float far = length(sun * vec2(0.62, 1.0)), warm = 1.0 - smoothstep(1.2, 7.4, far), side = smoothstep(1.0, 9.0, abs(p.x - uGlowAt.x + 1.6));
        for (int n = 0; n < 3; n++) { int i = 2 - n; float f = float(i);
          // Hills between the banks, with pines on their backs.
          if (i < 2) { float x = p.x + uAside * (0.09 + 0.05 * f) + f * 40.0, h = (i == 0 ? -0.95 : -1.85) + (i == 0 ? 0.75 : 0.9) * bumps(vec2(x * (i == 0 ? 0.42 : 0.33) + 5.0, f)); if (p.y < h + 0.6) { float cell = x * (i == 0 ? 4.6 : 3.4), id = floor(cell), t = h2(vec2(id, 9.0 + f)), pine = max(0.0, 1.0 - abs(fract(cell) - 0.5) * (3.0 + 3.0 * fract((p.y - h) * 7.0))) * step(0.45, t) * (0.16 + 0.26 * t); vec3 c = mix(uHill * (i == 0 ? 1.0 : 0.62), i == 0 ? mix(uAway0, uEmber, warm * 0.75) : mix(uAway1, uHot1, warm * 0.55), smoothstep(0.0, 1.5, h - p.y) * 0.85); under(c, 1.0 - smoothstep(-0.012, 0.012, p.y - h - pine)); if (o.a > 0.995) break; } }
          float size = i == 0 ? 2.1 : i == 1 ? 2.6 : 3.4, tall = (i == 0 ? 3.4 : i == 1 ? 1.7 : 0.6) * (0.38 + 0.82 * side); vec2 q = vec2(p.x + uAside * (0.06 + 0.05 * f) + uTime * (0.010 + 0.007 * f) + f * 13.0, p.y + (i == 0 ? 1.35 : i == 1 ? 2.1 : 3.1)); if (q.y > tall + size) continue; float d = bank(q, size, 3.0 + f * 5.0, tall); vec2 out1 = vec2(dFdx(d), dFdy(d)); if (d < -0.05) continue;
          // The sun stands low: only edges that turn towards it catch the light.
          float facing = max(0.0, dot(-normalize(out1 + 1e-6), normalize(sun))), rim = (0.022 + (i == 2 ? 0.05 : 0.13) * facing * facing) * (0.55 + 0.45 * warm), soft = d + (bumps(q * 2.6) - 0.5) * 0.10 * facing;
          vec3 near1 = i == 0 ? uNear0 : i == 1 ? uNear1 : uNear2, away = i == 0 ? uAway0 : i == 1 ? uAway1 : uAway2, hot = i == 0 ? uHot0 : i == 1 ? uHot1 : uHot2, cool = i == 0 ? uCool0 : i == 1 ? uCool1 : uCool2, body = mix(away, near1, warm), edge = mix(cool, hot, smoothstep(0.1, 0.75, warm)); body = mix(body, away, uQuiet * 0.45); edge = mix(edge, body, uQuiet * 0.62);
          vec3 c = mix(body, edge, (1.0 - smoothstep(rim * 2.1 + 0.05, rim * 2.1 + 0.11, soft)) * 0.36); c = mix(c, edge, 1.0 - smoothstep(rim, rim + 0.028, soft)); vec3 haze = mix(i == 0 ? uNear0 : i == 1 ? uAway0 : uAway1, i == 0 ? uEmber : i == 1 ? uHot2 : uNear1, warm); c = mix(c, haze, smoothstep(0.0, i == 0 ? 2.0 : 2.4, tall * 0.42 - q.y) * (0.88 - 0.10 * f)); if (d > rim) { float e = row(q - vec2(4.0, tall * (0.10 + 0.24 * side) - size * 0.10), size * 0.62, 21.0 + f), l = 1.0 - smoothstep(0.0, rim * 0.9 + 0.10, e); c = mix(c, mix(c, edge, 0.62), step(0.0, e) * l * l * (0.35 + 0.65 * facing)); }
          under(c, smoothstep(0.0, 0.03, d)); if (o.a > 0.995) break; }
        // What shines up through the gaps is light and no paint.
        vec3 shine = uEmber * vec3(1.0, 0.62, 0.95) * warm * warm * 0.34 * (1.0 - o.a); vec3 c = o.rgb / max(o.a, 1e-4); float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(mix(c, vec3(g), uGrey), 1.0); ${OUT} gl_FragColor = vec4(gl_FragColor.rgb * o.a + shine * (1.0 - uGrey), o.a); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -3; return mesh;
}

/** Birds, far out over the clouds, always seen from the side: two bent wings and a small body. They beat a few times, then glide. */
export function swifts(air: Air, n: number, o: { at: Point; wide: number; size: number; seed?: number }) {
  const r = seeded(o.seed ?? 9), g = new InstancedBufferGeometry(), k = new Float32Array(n * 4), q = new Float32Array(n * 4), pos: number[] = [], ix: number[] = [], N = 7;
  // x is how far out on the wing, y how far to the back of it, z which edge.
  for (const e of [-1, 1]) { const at = pos.length / 3; for (let i = 0; i <= N; i++) { const u = i / N; pos.push(e * u, 0, 1, e * u, 0, 0); if (i) ix.push(at + i * 2 - 2, at + i * 2 - 1, at + i * 2, at + i * 2, at + i * 2 - 1, at + i * 2 + 1); } } const b = pos.length / 3; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; pos.push(Math.cos(a) * 0.17, Math.sin(a) * 0.055 - 0.035, 2); if (i > 1) ix.push(b, b + i - 1, b + i); }
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix);
  for (let i = 0; i < n; i++) { k.set([r() * 6.28, 0.5 + r() * 0.5, r() * 9, 0.6 + r() * 0.6], i * 4); q.set([(r() - 0.5) * 1.6, (r() - 0.5) * 1.6, (r() - 0.5) * 3, r()], i * 4); } g.setAttribute("iK", new InstancedBufferAttribute(k, 4)); g.setAttribute("iQ", new InstancedBufferAttribute(q, 4)); g.instanceCount = n;
  const m = new ShaderMaterial({ uniforms: { ...air.u, uAt: { value: new Vector3(...o.at) }, uSpan: { value: o.wide }, uSize: { value: o.size } }, side: DoubleSide,
    vertexShader: /* glsl */ `uniform float uTime, uSpan, uSize; uniform vec3 uAt; attribute vec4 iK, iQ; void main(){ float t = uTime * 0.13 * iK.w + iK.x; vec3 c = uAt + vec3(cos(t) * uSpan * iK.y + iQ.x, sin(t * 2.0 + iK.z) * 0.35 + iQ.y, sin(t) * 1.6 + iQ.z);
      // Seen from the side the wings are short while it turns, and it leans into the way it goes.
      float way = -sin(t), beat = sin(uTime * 9.0 * iK.w + iK.z) * smoothstep(-0.1, 0.4, sin(uTime * 0.8 + iK.z)), u = abs(position.x), bend = 0.30 * sin(u * 2.4) * (0.75 + 0.75 * beat) - 0.34 * u * u * (0.7 - 0.6 * beat); vec2 p = position.z > 1.5 ? position.xy : vec2(position.x * (0.95 - 0.12 * abs(beat)), bend - position.z * 0.0 - (1.0 - position.z) * 0.115 * (1.0 - u) * (0.6 + 0.8 * sin(u * 3.0)));
      float a = 0.22 * way + 0.12 * sin(t * 3.0 + iK.z); p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; vec4 v = viewMatrix * vec4(c, 1.0); v.xy += p * uSize * (0.75 + 0.5 * iQ.w); gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `uniform float uGrey; void main(){ gl_FragColor = vec4(mix(vec3(0.125, 0.052, 0.19), vec3(0.07), uGrey), 1.0); ${OUT} }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
/** Light round every thing in the sky, in one draw. The places change with every picture, so they are written in by hand. */
export class Glows {
  readonly mesh: Mesh; private readonly at: BufferAttribute; private readonly c: BufferAttribute; private readonly q = new Color();
  constructor(air: Air, most: number, hard = 2.1) { this.mesh = halos(air, Array.from({ length: most }, () => ({ x: 0, y: -99, z: 0, size: 0.001, colour: "#ffffff" })), hard); const g = this.mesh.geometry; this.at = g.getAttribute("iAt") as BufferAttribute; this.c = g.getAttribute("iC") as BufferAttribute; this.mesh.renderOrder = -1; }
  put(i: number, x: number, y: number, z: number, size: number, colour: Color, much: number) { this.at.setXYZW(i, x, y, z, size); this.q.copy(colour).multiplyScalar(much); this.c.setXYZW(i, this.q.r, this.q.g, this.q.b, 0.05); }
  done() { this.at.needsUpdate = true; this.c.needsUpdate = true; }
}
/** Planks round the tree. They run towards you; every one is a little shorter, higher or older than the next. */
export function deck(s: Shape, x0: number, x1: number, y: number, back: number, front: number, seed = 3) {
  const r = seeded(seed), rough = s.rough; s.rough = 0.002; for (let x = x0, i = 0; x < x1 - 0.05; i++) { const w = Math.min(x1 - x, 0.17 + r() * 0.07), a = back - r() * 0.05, b = front + r() * 0.07, tone = ["#a5654a", "#9a5c48", "#b5714e", "#8d5346"][Math.floor(r() * 4)]!, grain = r() * 40;
    s.down(x + w / 2, y - 0.03 + r() * 0.008, (a + b) / 2, (r() - 0.5) * 0.008, 0, (r() - 0.5) * 0.02).box(w - 0.014, 0.06, b - a, ((p: Vector3, n: Vector3) => (n.y > 0.5 ? blend(tone, "#7a4640", ss(noise(p.x * 34 + grain, p.z * 1.7 + grain), 0.15, 0.4) * 0.55) : n.z > 0.5 ? "#7a4a42" : "#5d3440")) as unknown as string, 5).up(); for (const z of [a + 0.07, b - 0.08]) s.down(x + w / 2 - 0.045, y + 0.003, z).ball(0.0085, "#4a2a3c", 5, 3).up(); x += w; }
  s.rough = rough; return s;
}
/** Posts with round heads and two ropes between them, through these places. */
export function railing(s: Shape, at: Point[], high: number, o: { sag?: number; ropes?: number[]; wrap?: boolean } = {}) {
  const top: Point[] = []; for (const [i, [x, y, z]] of at.entries()) { s.down(x, y - 0.04, z, 0.012 * Math.sin(i * 3), 0, 0.02 * Math.sin(i * 5)).stick(0.036, 0.03, high + 0.05, "#80506a", 9, 2).down(0, high + 0.075, 0).ball(0.044, "#a5654a", 9, 7).up().up(); top.push([x, y + high, z]); if (o.wrap !== false) for (const q of o.ropes ?? [0.96, 0.5]) for (const e of [-0.012, 0.004, 0.02]) s.down(x, y + high * q + e, z).pot([[0.034, -0.008], [0.043, 0], [0.034, 0.008]], "#e0b98c", 9).up(); }
  for (let i = 1; i < at.length; i++) for (const q of o.ropes ?? [0.96, 0.5]) { const a = at[i - 1]!, b = at[i]!, sag = o.sag ?? 0.05; s.rope(Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [a[0] + (b[0] - a[0]) * t, a[1] + high * q + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as Point; }), 0.0135, ((p: Vector3) => (Math.sin(p.x * 190 + p.z * 190) > 0.2 ? "#e6c398" : "#b98a68")) as unknown as string, 6, 26); }
  return top;
}
