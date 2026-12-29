/**
 * WHAT FLIES THROUGH THE AIR FOR A MOMENT: dust under landing boots, smoke, the streak behind a thrown thing, a pile of
 * dollars that grows. Paper again: flat blobs with an edge, not mist. Each effect owns a few triangles for as long as
 * its act lasts.
 */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type Object3D } from "three";
import type { Light } from "./ink";
import type { Air } from "./paper";
import { Coin, type CoinLook } from "./coin";
import { seeded } from "./shape";

const QUAD = () => { const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** Blobs of paper dust: every `puff` throws some out from a point; they grow, slow down and are gone. */
export class Puffs {
  readonly mesh: Mesh; private readonly at: Float32Array; private readonly v: Float32Array; private readonly k: Float32Array; private readonly c: Float32Array; private next = 0; private t = 0; private readonly r = seeded(5);
  constructor(air: Air, private readonly n = 40) {
    const g = QUAD(); this.at = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.k = new Float32Array(n * 4).fill(-99); this.c = new Float32Array(n * 3);
    g.setAttribute("iAt", new InstancedBufferAttribute(this.at, 3)); g.setAttribute("iV", new InstancedBufferAttribute(this.v, 3)); g.setAttribute("iK", new InstancedBufferAttribute(this.k, 4)); g.setAttribute("iC", new InstancedBufferAttribute(this.c, 3)); g.instanceCount = n;
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { uNow: { value: 0 }, uGrey: air.u.uGrey }, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `uniform float uNow; attribute vec3 iAt, iV, iC; attribute vec4 iK; varying vec2 vP; varying vec3 vC; varying float vA, vS;
        void main(){ float t = uNow - iK.x, l = clamp(t / max(iK.y, 0.001), 0.0, 1.0); float on = t >= 0.0 && l < 1.0 ? 1.0 : 0.0, e = 1.0 - pow(1.0 - l, 3.0); vec3 p = iAt + iV * e + vec3(0.0, iK.w * l * l, 0.0); float s = iK.z * (0.35 + 0.65 * sqrt(l)) * (1.0 - smoothstep(0.55, 1.0, l)) * on;
          vP = position.xy; vC = iC; vA = l; vS = iK.x * 7.0; vec4 v = viewMatrix * modelMatrix * vec4(p, 1.0); v.xy += position.xy * s; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */ `uniform float uGrey; varying vec2 vP; varying vec3 vC; varying float vA, vS; void main(){ float a = atan(vP.y, vP.x), r = length(vP) * (1.0 + 0.1 * sin(a * 5.0 + vS) + 0.06 * sin(a * 9.0 - vS)); if (r > 0.94) discard; vec3 c = r > 0.8 ? vC * 0.62 : vP.y > 0.12 * sin(a * 3.0) - 0.1 ? vC : vC * 0.86; float g = dot(c, vec3(0.3, 0.6, 0.1)); gl_FragColor = vec4(mix(c, vec3(g), uGrey), 1.0);
          #include <colorspace_fragment>
        }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  puff(at: Vector3, o: { n?: number; out?: number; up?: number; size?: number; secs?: number; colours?: string[]; flat?: boolean; rise?: number } = {}) {
    const c = new Color(), { n = 10, out = 0.4, up = 0.1, size = 0.09, secs = 0.6, colours = ["#f6d9b6", "#e8bda6", "#cf9aa2"], rise = 0.06 } = o;
    for (let i = 0; i < n; i++) {
      const j = this.next; this.next = (this.next + 1) % this.n; const a = (i / n) * 6.2832 + this.r() * 0.5, q = out * (0.55 + this.r() * 0.6); this.at.set([at.x, at.y, at.z], j * 3); this.v.set([Math.cos(a) * q, up * (0.3 + this.r()) + (o.flat ? 0 : Math.abs(Math.sin(a * 2)) * up), Math.sin(a) * q * (o.flat ? 0.6 : 0.8)], j * 3);
      this.k.set([this.t + this.r() * 0.05, secs * (0.7 + this.r() * 0.5), size * (0.6 + this.r() * 0.7), rise], j * 4); c.set(colours[Math.floor(this.r() * colours.length)]!).toArray(this.c, j * 3);
    }
    for (const key of ["iAt", "iV", "iK", "iC"]) (this.mesh.geometry.getAttribute(key) as BufferAttribute).needsUpdate = true;
  }
  step(dt: number) { this.t += dt; (this.mesh.material as ShaderMaterial).uniforms.uNow!.value = this.t; }
}

/** The streak behind something quick: it remembers where the thing was. */
export class Trail {
  readonly mesh: Mesh; private readonly way: Vector3[] = []; private readonly p: Float32Array; private readonly k: Float32Array; private readonly N: number;
  constructor(colour: string, private readonly wide = 0.06, private readonly long = 16) {
    const N = (this.N = long), g = new BufferGeometry(), ix: number[] = []; this.p = new Float32Array(N * 6); this.k = new Float32Array(N * 2); for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute("position", new BufferAttribute(this.p, 3)); g.setAttribute("aK", new BufferAttribute(this.k, 1)); g.setIndex(ix); for (let i = 0; i < N; i++) this.k[i * 2] = this.k[i * 2 + 1] = 1 - i / (N - 1);
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { uCol: { value: new Color(colour) }, uMuch: { value: 1 } }, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: `attribute float aK; varying float vK; void main(){ vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uMuch; varying float vK; void main(){ float a = (vK > 0.62 ? 0.95 : vK > 0.34 ? 0.6 : 0.28) * uMuch; gl_FragColor = vec4(sqrt(uCol) * a, a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  /** Called on every picture with where the thing is; `null` lets the streak run out. */
  step(at: Vector3 | null, eye: Vector3) {
    if (at) this.way.unshift(at.clone()); if (this.way.length > this.long || (!at && this.way.length)) this.way.pop(); const n = this.way.length; this.mesh.visible = n > 2; if (n < 3) return;
    for (let i = 0; i < this.N; i++) { const a = this.way[Math.min(i, n - 1)]!, b = this.way[Math.min(i + 1, n - 1)]!, q = this.way[Math.max(0, Math.min(i, n - 1) - 1)]!; D.subVectors(q, b); E.subVectors(eye, a); D.cross(E).normalize().multiplyScalar(i >= n - 1 ? 0 : this.wide * (1 - i / this.N)); this.p.set([a.x + D.x, a.y + D.y, a.z + D.z, a.x - D.x, a.y - D.y, a.z - D.z], i * 6); }
    (this.mesh.geometry.getAttribute("position") as BufferAttribute).needsUpdate = true;
  }
}
const D = new Vector3(), E = new Vector3();

/** Dollars, one on the other. Its height is an amount, so two piles beside each other can be compared. */
export class Stack {
  readonly root = new Group(); private readonly all: Coin[] = []; private readonly r = seeded(9);
  constructor(light: Light, air: Air, private readonly n: number, look: CoinLook, private readonly size = 0.052) { for (let i = 0; i < n; i++) { const c = new Coin(light, air, look, size, 128, 1.1); c.root.rotation.x = -Math.PI / 2; c.root.visible = false; this.all.push(c); this.root.add(c.root); } }
  /** `k` 0 to 1: how much of it has landed. Whoever is on the way falls from a little above. */
  grow(k: number) { const on = k * this.n; this.all.forEach((c, i) => { const q = Math.max(0, Math.min(1, on - i)); c.root.visible = q > 0; c.root.position.set(((i * 37) % 7 - 3) * 0.0016, (i + 0.5) * this.size * 0.25 + (1 - q) ** 2 * 0.34, ((i * 53) % 7 - 3) * 0.0016); c.root.rotation.z = i * 1.3; }); }
  get tall() { return this.n * this.size * 0.25; }
  dispose() { for (const c of this.all) c.dispose(); this.root.removeFromParent(); void this.r; }
}

/** Puts a thing under another and takes care that it is given back. */
export function lend(thing: Object3D, to: Object3D, at?: [number, number, number], turn?: [number, number, number]) { to.add(thing); if (at) thing.position.set(...at); if (turn) thing.rotation.set(...turn); return () => { thing.removeFromParent(); }; }
