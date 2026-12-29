/**
 * SMALL THINGS HE HAS IN HIS HANDS WHEN NOTHING HAPPENS, or that somebody plays with. Drawn like everything else in
 * `props.ts`: one unit is as tall as a person, so all of these are only a few hundredths.
 */
import { BufferAttribute, Color, CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Vector3 } from "three";
import { inkLine, paint, type Air } from "./paper";
import { Shape } from "./shape";
import type { Stage } from "./stage";

type Point = [number, number, number];

/** A watering can. It hangs from the point where it is held, and pours along +z. */
export function can(s: Shape) {
  const tin = "#e08a4f", dark = "#a9573c", iron = "#6b3a35", r = s.rough; s.rough = 0;
  s.pot([[0, -0.205], [0.058, -0.205], [0.064, -0.198], [0.06, -0.16], [0.056, -0.115], [0.05, -0.104], [0.034, -0.1], [0, -0.1]], (p) => (p.y < -0.186 || (p.y > -0.128 && p.y < -0.112) ? dark : tin), 14);
  s.rope([[0, -0.102, -0.044], [0, -0.03, -0.054], [0, 0, -0.018], [0, 0, 0.018], [0, -0.034, 0.046], [0, -0.102, 0.04]], 0.0072, iron, 6, 20);
  s.rope([[0, -0.182, 0.05], [0, -0.166, 0.088], [0, -0.118, 0.13], [0, -0.076, 0.16]], (t) => 0.0135 - 0.0045 * t, tin, 8, 12); s.down(0, -0.082, 0.155, 0.95, 0, 0).stick(0.01, 0.027, 0.026, dark, 10).up();
  s.rough = r; return s;
}
/** What he waters: two seed leaves, a small plant, a bud, a flower. It stands on the ground at the middle. Its leaves are big for its size, or from far away it is only a few dark legs. */
export function plant(s: Shape, grown: number) {
  const r = s.rough, stem = "#5f9a4c", tall = [0.05, 0.1, 0.155, 0.185][grown] ?? 0.185; s.rough = 0; const bend = (t: number): Point => [0.016 * Math.sin(t * 2.6), tall * t, 0.006 * t], sway = (p: { y: number }) => p.y * 0.3;
  s.down(0, 0.002, 0, 0, 0, 0, 1, 0.4, 0.8).ball(0.04, "#8a5550", 10, 6).up(); s.sway = tall * 0.12; s.rope([bend(0), bend(0.34), bend(0.7), bend(1)], (t) => 0.0068 - 0.0022 * t, stem, 6, 8); s.sway = 0;
  // One leaf is a boat, round and full: narrow where it begins, its edges up.
  const one = (t: number, turn: number, long: number, up = 0.62) => { const [x, y, z] = bend(t); s.down(x, y, z, 0, turn, 0).sheet(5, 7, (u, v) => { const w = Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.07)) ** 0.7 * long * 0.4; return [(u - 0.5) * 2 * w, long * (up * Math.sin(v * 1.8) - 0.16 * v * v) + Math.abs(u - 0.5) * w * 0.45, long * 0.92 * v]; }, (p) => (Math.abs(p.x) < long * 0.05 ? "#b9e07e" : p.x > 0 ? "#86c65a" : "#74b84f"), { sway }).up(); };
  // The first two stand out to both sides, as you see them.
  if (!grown) { one(0.95, 1.35, 0.062, 0.8); one(0.95, -1.75, 0.055, 0.72); } else for (let i = 0; i < grown + 2; i++) one(0.16 + (i / (grown + 2)) * 0.62, 1.3 + i * 2.75, 0.072 - i * 0.006);
  const [x, y, z] = bend(1); if (grown === 1) { one(0.98, 1.1, 0.036, 0.9); one(0.98, -1.9, 0.034, 0.9); } if (grown === 2) s.down(x, y + 0.013, z, 0.12, 0, 0, 0.82, 1.3, 0.82).ball(0.0205, (p) => (p.y > -0.002 ? "#ff9db8" : stem), 9, 8).up();
  if (grown > 2) { s.down(x, y, z, 0.98, -0.2, 0); for (let i = 0; i < 6; i++) s.down(0, 0, 0, 0, i * 1.0472, 0).sheet(5, 5, (u, v) => { const w = 0.03 * Math.sin(Math.PI * (0.16 + v * 0.7)); return [(u - 0.5) * 2 * w, 0.013 * v * v + 0.002, 0.007 + v * 0.052]; }, (p) => (p.z < 0.02 ? "#ffd9a8" : i % 2 ? "#ff8fae" : "#ffa8bf"), { sway: tall * 0.3 }).up(); s.down(0, 0.006, 0, 0, 0, 0, 1, 0.6, 1).bud(0.0158, "#ffc93c", tall * 0.3).up(); s.up(); }
  s.rough = r; return s;
}
/** A firefly from near: something dark with two wings, and the light at its end. */
export function fly(s: Shape) {
  const r = s.rough; s.rough = 0; s.down(0, 0.0045, 0.0035, 0.5, 0, 0, 0.8, 0.8, 1.2).ball(0.0068, "#4a2b52", 8, 6).up(); s.down(0, -0.003, -0.0035, 0.9, 0, 0, 0.9, 0.85, 1.2).ball(0.0074, "#fbffb0", 8, 6).up(); for (const x of [1, -1]) s.down(x * 0.004, 0.0085, 0, -0.5, x * 0.9, x * 0.5).sheet(3, 4, (u, v) => [(u - 0.5) * 0.012 * Math.sin(Math.PI * (0.2 + v * 0.7)), 0.002 * v, 0.017 * v], "#f3eefc").up(); s.rough = r; return s;
}
/** A piece of a branch, held at one end; the other has lost its bark. */
export function branch(s: Shape) { const r = s.rough; s.rough = 0.0012; s.rope([[0, -0.034, 0], [0.002, 0.02, 0.001], [-0.002, 0.07, 0], [0.001, 0.112, 0]], (t) => 0.0125 - 0.0015 * t, "#8a4f3c", 8, 12); s.rope([[0.001, 0.11, 0], [0.001, 0.142, 0]], (t) => 0.0112 - 0.004 * t, "#f0c890", 8, 4); s.down(-0.011, 0.052, 0.002, 0, 0, 0.9).stick(0.0055, 0.004, 0.018, "#8a4f3c", 6).up(); s.rough = r; return s; }
/** A pocket knife. Its edge looks along +z. */
export function knife(s: Shape) { const r = s.rough; s.rough = 0; s.down(0, -0.03, 0).stick(0.0095, 0.0085, 0.056, "#5a2f4a", 8).up(); s.down(0, 0.027, 0).box(0.0045, 0.006, 0.014, "#c9a24b").up(); s.down(-0.0014, 0.03, -0.007, 0, 0, 0).plate((o) => { o.moveTo(0, 0); o.lineTo(0.013, 0); o.lineTo(0.0125, 0.03); o.lineTo(0.002, 0.05); o.lineTo(0, 0.03); o.closePath(); }, 0.003, "#e6e2f2").up(); s.rough = r; return s; }
/** What came out of the branch: a bird that sits on the palm. */
export function bird(s: Shape) {
  const wood = "#f3cd97", cut = "#d99e63", r = s.rough; s.rough = 0; s.down(0, 0.026, 0, -0.32, 0, 0, 0.82, 0.86, 1.25).ball(0.026, (p) => (p.y < -0.012 ? cut : wood), 12, 9).up(); s.down(0, 0.054, 0.02).ball(0.0168, wood, 11, 8).up(); s.down(0, 0.053, 0.034, 1.45, 0, 0).stick(0.0062, 0.0008, 0.0155, "#c9713f", 6).up();
  s.sheet(4, 5, (u, v) => [(u - 0.5) * (0.018 + v * 0.026), 0.032 + v * 0.022, -0.022 - v * 0.034], cut); for (const x of [1, -1]) { s.down(x * 0.0215, 0.03, -0.002, -0.5, x * 0.18, x * -0.1, 0.32, 0.8, 1.25).ball(0.0165, cut, 9, 7).up(); s.down(x * 0.0112, 0.0585, 0.0305).ball(0.0029, "#3b1f33", 6, 5).up(); } s.rough = r; return s;
}
/** A note of music, or two that hold hands. */
export function note(s: Shape, two: boolean, colour: string) {
  const r = s.rough; s.rough = 0; const head = (x: number, y: number) => { s.down(x, y, 0, 0, 0, 0.42, 1.28, 0.94, 0.42).ball(0.0128, colour, 11, 8).up(); s.down(x + 0.0132, y + 0.002, 0).stick(0.0026, 0.0026, 0.056, colour, 6).up(); };
  if (two) { head(-0.022, -0.003); head(0.02, 0.005); s.down(0.0112, 0.0545, 0, 0, 0, 0.19).box(0.0475, 0.0115, 0.0062, colour).up(); } else { head(0, 0); s.sheet(5, 2, (u, v) => [0.0136 + 0.023 * Math.sin(u * 1.6), 0.0585 - u * 0.032 - v * 0.013 * (1 - u * 0.75), 0.002 * v], colour); } s.rough = r; return s;
}

/** An acorn: the nut, its rough cap, and the little stalk it hung from. */
export function acorn(s: Shape) {
  const r = s.rough; s.rough = 0; s.down(0, -0.006, 0, 0, 0, 0, 1, 1.28, 1).ball(0.0188, (p) => (p.x > 0.004 && p.y > -0.004 ? "#f0b064" : p.y < -0.017 ? "#b06a34" : "#dd9348"), 13, 10).up(); s.down(0, -0.0315, 0).stick(0.0012, 0.0036, 0.005, "#8a4f30", 6).up();
  s.down(0, 0.0078, 0, 0, 0, 0, 1, 0.66, 1).ball(0.0222, (p) => ((Math.round(p.y * 260) + Math.round(Math.atan2(p.z, p.x) * 3.2)) % 2 ? "#7d4a33" : "#95603f"), 14, 9).up(); s.down(0.0015, 0.0255, 0, 0, 0, -0.18).stick(0.0034, 0.0026, 0.013, "#6d3f2d", 6).up(); s.rough = r; return s;
}
/** A star with five points, as they fly round somebody's head. */
export function star(s: Shape, colour: string) { const r = s.rough; s.rough = 0; s.down(0, 0, -0.004).plate((o) => { for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, l = i % 2 ? 0.0135 : 0.029; if (i) o.lineTo(l * Math.cos(a), l * Math.sin(a)); else o.moveTo(l * Math.cos(a), l * Math.sin(a)); } o.closePath(); }, 0.008, colour).up(); s.rough = r; return s; }
/** What one sees when something hits the glass: a ring of strokes, and two that say that it is glass. It looks at whoever looks. */
export function bang(s: Shape) {
  const r = s.rough; s.rough = 0; const stroke = (x: number, y: number, a: number, long: number, wide: number, colour: string) => { s.down(x, y, 0, 0, 0, a).plate((o) => { o.moveTo(0, -wide); o.lineTo(long, 0); o.lineTo(0, wide); o.closePath(); }, 0.001, colour).up(); };
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.2, near = 0.034 + (i % 3) * 0.003; stroke(near * Math.cos(a), near * Math.sin(a), a, 0.024 + (i % 2) * 0.017, 0.0036, i % 2 ? "#fff6dc" : "#ffffff"); } s.rough = r; return s;
}

/** Such a thing with its colour, its line, and how to give it back. Nothing small is ever cut away at the edge of the picture. A sign (a note, a star, a stroke) is not a thing: no cloud ever makes it grey. */
export function solid(stage: Stage, s: Shape, ink = 1.2, sign = false) {
  const g = s.geometry(), a = new Mesh(g, paint(stage.light, stage.air, sign ? { glow: 0.3 } : { shadow: true })), b = new Mesh(g, inkLine(stage.light, stage.air, ink)), root = new Group(); root.add(a, b); a.frustumCulled = b.frustumCulled = false;
  return { root, gone: () => { root.removeFromParent(); g.dispose(); a.material.dispose(); b.material.dispose(); } };
}
export type Solid = ReturnType<typeof solid>;
export const thing = (stage: Stage, draw: (s: Shape) => Shape, ink?: number) => solid(stage, draw(new Shape(0.001)), ink);
export const sign = (stage: Stage, draw: (s: Shape) => Shape, ink?: number) => solid(stage, draw(new Shape(0.001)), ink, true);

const G = 9.5;
/** Water on its way to the ground. Every drop knows from the beginning where and when it comes down, and what is left of it jumps once more; so nobody has to follow it. */
export class Drops {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>; private readonly a: Float32Array; private readonly v: Float32Array; private readonly k: Float32Array; private next = 0; private t = 0;
  constructor(air: Air, private readonly n = 96) {
    const g = new InstancedBufferGeometry(); this.a = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.k = new Float32Array(n * 3).fill(-99); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    g.setAttribute("iA", new InstancedBufferAttribute(this.a, 3)); g.setAttribute("iV", new InstancedBufferAttribute(this.v, 3)); g.setAttribute("iK", new InstancedBufferAttribute(this.k, 3));
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { uNow: { value: 0 }, uGrey: air.u.uGrey, uIn: { value: new Color("#e9f8ff") }, uRim: { value: new Color("#5aa6e0") } }, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `uniform float uNow; attribute vec3 iA, iV, iK; varying vec2 vP; void main(){ float t = uNow - iK.x, on = t >= 0.0 && t < iK.y ? 1.0 : 0.0; vec3 p = iA + iV * t - vec3(0.0, ${(G / 2).toFixed(2)} * t * t, 0.0), d = iV - vec3(0.0, ${G.toFixed(1)} * t, 0.0); vec4 v = viewMatrix * vec4(p, 1.0); vec2 w = normalize((viewMatrix * vec4(d, 0.0)).xy + 1e-5); vP = position.xy; v.xy += (vec2(w.y, -w.x) * position.x + w * position.y * (1.2 + 1.3 * length(d))) * iK.z * on; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */ `uniform vec3 uIn, uRim; uniform float uGrey; varying vec2 vP; void main(){ float r = length(vP); if (r > 1.0) discard; vec3 c = r > 0.74 ? uRim : uIn; gl_FragColor = vec4(mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))), uGrey), 1.0);
          #include <colorspace_fragment>
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  private one(p: Vector3, x: number, y: number, z: number, born: number, secs: number, size: number) { const j = this.next; this.next = (j + 1) % this.n; this.a.set([p.x, p.y, p.z], j * 3); this.v.set([x, y, z], j * 3); this.k.set([born, secs, size], j * 3); }
  /** One drop from here to there, as fast as things fall. */
  fall(from: Vector3, to: Vector3, size = 0.0052) {
    const T = Math.sqrt((2 * Math.max(0.01, from.y - to.y)) / G), r = Math.random; this.one(from, (to.x - from.x) / T, 0, (to.z - from.z) / T, this.t, T, size * (0.75 + 0.5 * r())); if (r() < 0.6) { const up = 0.42 + 0.42 * r(); this.one(to, 0.7 * (r() - 0.5), up, 0.4 * (r() - 0.5), this.t + T, (2 * up) / G, size * 0.72); }
    for (const key of ["iA", "iV", "iK"]) (this.mesh.geometry.getAttribute(key) as BufferAttribute).needsUpdate = true;
  }
  step(dt: number) { this.t += dt; this.mesh.material.uniforms.uNow!.value = this.t; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
