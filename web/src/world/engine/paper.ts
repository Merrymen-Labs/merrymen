/**
 * WHAT THE COUNTRY IS PAINTED WITH. The people are drawn like cels: flat colour and ink. The land behind them is
 * painted, softer, with the low sun coming through it from the back, as the background painters of animation do it;
 * things they can touch get ink again.
 *
 * All of it shares the people's light, so a lamp or an evening changes everything at once.
 */
import {
  BackSide, Box3, BufferAttribute, CanvasTexture, Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, Points, BufferGeometry, ShaderMaterial, SRGBColorSpace, Vector3, Vector4, ZeroFactor,
  type Side,
} from "three";
import { SHADOW, type Light } from "./ink";
import { roomy } from "./reach";
import { seeded, tint } from "./shape";

/** Weather and hour, shared by everything painted. */
export class Air {
  readonly u = {
    uTime: { value: 0 },
    /** Where the wind goes and how hard: about 0 to 1.5. */
    uWind: { value: new Vector3(0.35, 0, 0.1) },
    uHaze: { value: new Color("#c9688a") },
    /** Where the haze begins, where it has swallowed everything, and how much it may swallow. */
    uFog: { value: new Vector3(9, 60, 0.9) },
    /** Towards the low sun, behind the hills. */
    uBack: { value: new Vector3(0.55, 0.3, -0.78).normalize() },
    uBackCol: { value: new Color("#ff9a5e") },
    /** One lamp or fire: where, how far it reaches; its colour already holds its strength. */
    uLamp: { value: new Vector4(0, 0.4, 0, 0.001) },
    uLampCol: { value: new Color("#ff9a40") },
    /** Feet that push the grass aside: where, how wide. */
    uFeet: { value: [new Vector4(0, 0, 0, 0), new Vector4(0, 0, 0, 0), new Vector4(0, 0, 0, 0)] },
    /** All colour gone: the land of somebody who has stopped. */
    uGrey: { value: 0 },
  };
}

const TONE = /* glsl */ `
  uniform vec3 uSun, uLit, uShade, uBack, uBackCol, uHaze, uFog, uLampCol; uniform vec4 uLamp; uniform float uGrey;
  vec3 toned(vec3 c, vec3 n, vec3 e, vec3 w, float sun, float through) {
    float l = dot(n, uSun), a = smoothstep(-0.06, 0.12, l) * sun, b = smoothstep(0.42, 0.52, l) * sun;
    vec3 o = mix(c * uShade, c * mix(vec3(0.98), uLit, 0.35 + 0.65 * b), a);
    float back = max(dot(n, uBack), 0.0), rim = pow(1.0 - abs(dot(n, e)), 2.2) * smoothstep(-0.1, 0.45, dot(n, uBack));
    o += c * uBackCol * (smoothstep(0.15, 0.85, back) * 0.55 + through) + uBackCol * rim * 0.16;
    vec3 to = uLamp.xyz - w; float d = length(to), k = clamp(1.0 - d / uLamp.w, 0.0, 1.0); k *= k * (0.4 + 0.6 * max(dot(n, to / max(d, 0.001)), 0.0)); k = mix(k, floor(k * 6.0 + 0.5) / 6.0, 0.5);
    return o + c * uLampCol * k;
  }
  vec3 aired(vec3 o, float far, float most) { o = mix(o, uHaze, smoothstep(uFog.x, uFog.y, far) * uFog.z * most); float g = dot(o, vec3(0.2126, 0.7152, 0.0722)); return mix(o, vec3(g) * vec3(0.92, 0.94, 1.0), uGrey); }
`;
const SWAY = /* glsl */ `
  uniform float uTime; uniform vec3 uWind;
  vec3 swayed(vec3 w, float much, float phase) { float t = uTime * 1.7 + phase + w.x * 0.7 + w.z * 0.5; float g = 0.55 + 0.45 * sin(uTime * 0.43 + w.x * 0.16 - w.z * 0.1); return w + (uWind * g * (0.7 + 0.3 * sin(t)) + vec3(sin(t * 1.9), cos(t * 1.3) * 0.4, sin(t * 1.4)) * 0.05 * length(uWind)) * much; }
`;
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** The same light, wind and last step for materials that a corner of the country writes for itself. */
export { LIGHTS, OUT, SWAY, TONE };

/** For anything built with `Shape`. */
export function paint(light: Light, air: Air, o: { side?: Side; fog?: number; glow?: number; shadow?: boolean } = {}) {
  return new ShaderMaterial({
    uniforms: { ...light.u, ...air.u, uFogMost: { value: o.fog ?? 1 }, uGlow: { value: o.glow ?? 0 }, uFade: { value: 1 } }, side: o.side ?? DoubleSide, vertexColors: true, defines: o.shadow ? { SHADOWED: 1 } : {},
    vertexShader: /* glsl */ `${SWAY}
      attribute float aSway; uniform mat4 uShadowM; varying vec3 vN, vW, vE, vC; varying float vFar; varying vec4 vS;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); if (aSway > 0.0) w.xyz = swayed(w.xyz, aSway, 0.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; vC = color; vec4 v = viewMatrix * w; vFar = -v.z; vS = uShadowM * w; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${TONE}
      #ifdef SHADOWED
        ${SHADOW}
      #endif
      uniform float uFogMost, uGlow, uFade; varying vec3 vN, vW, vE, vC; varying float vFar; varying vec4 vS;
      void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float sun = 1.0;
        #ifdef SHADOWED
          sun = mix(0.25, 1.0, sunlit(vS));
        #endif
        vec3 o = toned(vC, n, normalize(vE), vW, sun, 0.0) + vC * uGlow; gl_FragColor = vec4(aired(o, vFar, uFogMost), 1.0) * uFade; ${OUT} }`,
  });
}
/** Soft bumps on the graphics card, for paint with crisp edges. */
export const BUMPS = /* glsl */ `
  float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float bumps(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + 1.0), f.x), f.y); }
`;
/** The meadow's floor: flat patches of gouache with clean edges, and the path trodden through it. */
export function field(light: Light, air: Air, o: { path: string; patches: [string, string, string]; dust: [string, string] }) {
  return new ShaderMaterial({
    uniforms: { ...light.u, ...air.u, uA: { value: new Color(o.patches[0]) }, uB: { value: new Color(o.patches[1]) }, uC: { value: new Color(o.patches[2]) }, uD: { value: new Color(o.dust[0]) }, uE: { value: new Color(o.dust[1]) } }, side: DoubleSide,
    vertexShader: /* glsl */ `uniform mat4 uShadowM; varying vec3 vN, vW, vE; varying float vFar; varying vec4 vS; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; vec4 v = viewMatrix * w; vFar = -v.z; vS = uShadowM * w; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${TONE} ${SHADOW} ${BUMPS}
      uniform vec3 uA, uB, uC, uD, uE; varying vec3 vN, vW, vE; varying float vFar; varying vec4 vS;
      ${o.path}
      void main(){ vec2 p = vW.xz; float far = smoothstep(2.0, 11.0, -p.y), soft = 0.012 + vFar * 0.0035;
        float k = bumps(p * vec2(0.55, 0.95) + 3.0) * 0.72 + bumps(p * vec2(1.9, 3.1) + 9.0) * 0.28, grain = bumps(p * vec2(7.0, 26.0));
        vec3 c = mix(uA, uB, smoothstep(0.42 - soft, 0.42 + soft, k + (grain - 0.5) * 0.05)); c = mix(c, uC, smoothstep(0.62 - soft, 0.62 + soft, k + (grain - 0.5) * 0.07)); c = mix(c, mix(uB, uC, 0.55), far * 0.7);
        float d = trod(p) + (bumps(p * vec2(6.0, 7.0)) - 0.5) * 0.26 + (bumps(p * vec2(17.0, 19.0)) - 0.5) * 0.10, q = 1.0 - smoothstep(0.98 - soft, 1.0 + soft, d), rim = smoothstep(0.86, 0.98, d) * q;
        float s = bumps(p * vec2(2.2, 15.0) + 4.0); vec3 dust = mix(uD, uE, smoothstep(0.38, 0.44, s) * 0.55 + smoothstep(0.60, 0.65, s) * 0.45); dust = mix(dust, uD * 0.86, rim * 0.8);
        c = mix(c * (1.0 - 0.22 * (smoothstep(1.22, 1.0, d) - q) ), dust, q);
        vec3 o = toned(c, normalize(vN), normalize(vE), vW, mix(0.22, 1.0, sunlit(vS)), 0.0); gl_FragColor = vec4(aired(o, vFar, 1.0), 1.0); ${OUT} }`,
  });
}
/** The ink round it: the same geometry, turned inside out and a hair larger. */
export function inkLine(light: Light, air: Air, px = 1.5) {
  return new ShaderMaterial({
    uniforms: { ...light.u, ...air.u, uWide: { value: px } }, side: BackSide,
    vertexShader: /* glsl */ `${SWAY}
      attribute vec3 aSoft; attribute float aSway; uniform vec2 uPx; uniform float uWide; varying float vFar;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); if (aSway > 0.0) w.xyz = swayed(w.xyz, aSway, 0.0); vec4 v = viewMatrix * w; vFar = -v.z; vec4 p = projectionMatrix * v; vec3 n = mat3(projectionMatrix) * (mat3(viewMatrix) * mat3(modelMatrix) * aSoft);
        p.xy += normalize(n.xy + 1e-5) * uWide / uPx * 2.0 * p.w; p.z += 0.0004 * p.w; gl_Position = p; }`,
    fragmentShader: /* glsl */ `${TONE} uniform vec3 uInk; varying float vFar; void main(){ gl_FragColor = vec4(aired(uInk, vFar, 1.0), 1.0); ${OUT} }`,
  });
}

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, mips = true) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = mips; t.anisotropy = 4; return t;
};
export { canvas };

let leaves: CanvasTexture | null = null;
/** A spray of leaves, drawn once. Red holds how light each leaf is. */
export function leafSpray() {
  return (leaves ??= canvas(256, 256, (g) => {
    const r = seeded(7); g.translate(128, 128);
    const all = Array.from({ length: 34 }, (_, i) => ({ a: r() * 6.283, d: 14 + (i / 34) ** 0.7 * 78 * (0.75 + r() * 0.4), s: 26 + r() * 20, t: r() })).sort((a, b) => b.d - a.d);
    for (const l of all) {
      g.save(); g.rotate(l.a); g.translate(l.d, 0); g.rotate((l.t - 0.5) * 1.5); const v = Math.round(120 + l.t * 135); g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.moveTo(-l.s * 0.5, 0); g.quadraticCurveTo(-l.s * 0.05, -l.s * 0.44, l.s * 0.62, 0); g.quadraticCurveTo(-l.s * 0.05, l.s * 0.44, -l.s * 0.5, 0); g.fill(); g.restore();
    }
  }));
}

export type Tuft = { x: number; y: number; z: number; r: number; tone?: string };
/** Foliage: many small sprays that always face you, lit as if each cloud of them were one round thing. */
export function foliage(light: Light, air: Air, tufts: Tuft[], o: { seed?: number; per?: number; size?: number; dark: string; mid: string; light: string; sway?: number; fog?: number; through?: number }) {
  const r = seeded(o.seed ?? 1), per = o.per ?? 26, n = tufts.length * per, at = new Float32Array(n * 3), nor = new Float32Array(n * 3), k = new Float32Array(n * 4), tone = new Float32Array(n * 3), c = new Color(), mid = new Vector3();
  for (const t of tufts) mid.add(new Vector3(t.x, t.y, t.z)); mid.multiplyScalar(1 / Math.max(1, tufts.length));
  let i = 0; const d = new Vector3(), q = new Vector3();
  for (const t of tufts) for (let j = 0; j < per; j++, i++) {
    const y = 1 - ((j + 0.5) / per) * 1.75, a = j * 2.39996 + r(), s = Math.sqrt(Math.max(0, 1 - y * y)), R = t.r * (0.74 + r() * 0.34); d.set(Math.cos(a) * s, y, Math.sin(a) * s);
    q.set(t.x + d.x * R, t.y + d.y * R * 0.82, t.z + d.z * R); q.toArray(at, i * 3); q.sub(mid).normalize().multiplyScalar(0.55).add(d).normalize().toArray(nor, i * 3);
    k[i * 4] = t.r * (o.size ?? 0.62) * (0.75 + r() * 0.5); k[i * 4 + 1] = r() * 6.283; k[i * 4 + 2] = r() * 6; k[i * 4 + 3] = 0.6 + r() * 0.4; c.set(t.tone ?? "#ffffff").toArray(tone, i * 3);
  }
  const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("iAt", new InstancedBufferAttribute(at, 3)); g.setAttribute("iN", new InstancedBufferAttribute(nor, 3)); g.setAttribute("iK", new InstancedBufferAttribute(k, 4)); g.setAttribute("iTone", new InstancedBufferAttribute(tone, 3)); g.instanceCount = n;
  const m = new ShaderMaterial({
    uniforms: { ...light.u, ...air.u, tLeaf: { value: leafSpray() }, uDark: { value: new Color(o.dark) }, uMid: { value: new Color(o.mid) }, uLightC: { value: new Color(o.light) }, uSway: { value: o.sway ?? 0.05 }, uFogMost: { value: o.fog ?? 1 }, uThrough: { value: o.through ?? 0.35 } }, side: DoubleSide,
    vertexShader: /* glsl */ `${SWAY}
      attribute vec3 iAt, iN, iTone; attribute vec4 iK; uniform float uSway; varying vec2 vU; varying vec3 vN, vW, vE, vT; varying float vFar, vK;
      void main(){ vec4 w = modelMatrix * vec4(iAt, 1.0); w.xyz = swayed(w.xyz, uSway, iK.z); vW = w.xyz; vN = normalize(mat3(modelMatrix) * iN); vE = cameraPosition - w.xyz; vT = iTone; vK = iK.w;
        float a = iK.y + sin(uTime * 1.6 + iK.z) * 0.10 * length(uWind); vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; vU = position.xy * 0.5 + 0.5; float s = iK.x * length(modelMatrix[0].xyz);
        vec4 v = viewMatrix * w; v.xy += p * s; v.z += s * 0.15; vFar = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${TONE} uniform sampler2D tLeaf; uniform vec3 uDark, uMid, uLightC; uniform float uFogMost, uThrough; varying vec2 vU; varying vec3 vN, vW, vE, vT; varying float vFar, vK;
      void main(){ vec4 t = texture2D(tLeaf, vU); if (t.a < 0.5) discard; vec3 n = normalize(vN), e = normalize(vE); float up = dot(n, normalize(uSun * 0.55 + vec3(0.0, 0.5, 0.0) + uBack * 0.45)) + (t.r - 0.55) * 0.55;
        vec3 c = mix(uDark, uMid, smoothstep(-0.28, -0.12, up)); c = mix(c, uLightC, smoothstep(0.42, 0.56, up)) * vT;
        float b = pow(max(dot(-e, uBack), 0.0), 3.0) * uThrough; vec3 to = uLamp.xyz - vW; float d = length(to), k = clamp(1.0 - d / uLamp.w, 0.0, 1.0); k *= k;
        vec3 o = c * (0.86 + 0.14 * uLit) + uBackCol * (smoothstep(0.35, 0.8, dot(n, uBack) + (t.r - 0.5) * 0.5) * 0.30 + b) * (0.35 + 0.65 * c) + c * uLampCol * k * (0.5 + 0.5 * max(dot(n, to / max(d, 0.001)), 0.0));
        gl_FragColor = vec4(aired(o, vFar, uFogMost), 1.0); ${OUT} }`,
  });
  const room = new Box3(), out = 1.1 + (o.size ?? 0.62) * 1.8; for (const t of tufts) room.expandByPoint(d.set(t.x, t.y, t.z).addScalar(t.r * out)).expandByPoint(d.addScalar(t.r * out * -2)); room.expandByScalar(0.15);
  return roomy(new Mesh(g, m), room);
}

/** Blades of grass: they lean with the wind, step out of the way of feet, and carry the last light on their tips. */
export type Blade = { x: number; y: number; z: number; h: number; w: number; root: string | Color; tip: string | Color; /** Which way it leans, and how much of the way: 0 to 1. */ turn?: number; lean?: number };
export function meadow(light: Light, air: Air, blades: Blade[], o: { fog?: number; bend?: number } = {}) {
  const r = seeded(11), n = blades.length, at = new Float32Array(n * 3), k = new Float32Array(n * 4), a = new Float32Array(n * 3), b = new Float32Array(n * 3), c = new Color(), room = new Box3(), at0 = new Vector3(); let high = 0;
  blades.forEach((q, i) => { at.set([q.x, q.y, q.z], i * 3); k.set([q.h, q.w, q.turn ?? r() * 6.283, q.lean ?? r()], i * 4); tint(q.root, c).toArray(a, i * 3); tint(q.tip, c).toArray(b, i * 3); room.expandByPoint(at0.set(q.x, q.y, q.z)); high = Math.max(high, q.h); }); room.expandByScalar(high * 1.6);
  const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-0.34, 0, 0, 0.34, 0, 0, -0.5, 0.36, 0, 0.5, 0.36, 0, -0.3, 0.74, 0, 0.3, 0.74, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  g.setAttribute("iAt", new InstancedBufferAttribute(at, 3)); g.setAttribute("iK", new InstancedBufferAttribute(k, 4)); g.setAttribute("iRoot", new InstancedBufferAttribute(a, 3)); g.setAttribute("iTip", new InstancedBufferAttribute(b, 3)); g.instanceCount = n;
  const m = new ShaderMaterial({
    uniforms: { ...light.u, ...air.u, uFogMost: { value: o.fog ?? 1 }, uBend: { value: o.bend ?? 1 } }, side: DoubleSide,
    vertexShader: /* glsl */ `${SWAY} uniform vec4 uFeet[3]; uniform float uBend; uniform mat4 uShadowM; attribute vec3 iAt, iRoot, iTip; attribute vec4 iK; varying vec3 vA, vB, vW; varying float vT, vFar, vG; varying vec4 vS;
      void main(){ vec3 w = (modelMatrix * vec4(iAt, 1.0)).xyz; float t = position.y, a = iK.z; vec3 lean = vec3(cos(a), 0.0, sin(a)) * (0.06 + 0.62 * iK.w) * iK.x; float h = iK.x;
        for (int i = 0; i < 3; i++) { vec3 d = w - uFeet[i].xyz; float r = uFeet[i].w, k = r > 0.0 ? 1.0 - smoothstep(r * 0.35, r, length(d.xz)) : 0.0; k *= 1.0 - smoothstep(0.1, 0.5, abs(d.y)); lean += normalize(vec3(d.x, 0.0, d.z) + 1e-4) * k * h * 1.1; h *= 1.0 - 0.55 * k; }
        float g = 0.5 + 0.5 * sin(uTime * 1.25 - w.x * 0.9 - w.z * 0.6 + sin(w.z * 1.7) * 0.6); vG = g; lean += (uWind * (0.35 + 0.65 * g) + vec3(sin(uTime * 3.1 + iK.z * 3.0), 0.0, cos(uTime * 2.7 + iK.z)) * 0.10 * length(uWind)) * h * 0.85 * uBend;
        vec3 p = w + lean * t * t + vec3(0.0, h * t * (1.0 - 0.25 * dot(lean, lean) / max(h * h, 1e-4) * t), 0.0); vec3 side = normalize(cross(cameraPosition - w, vec3(0.0, 1.0, 0.0))); p += side * position.x * iK.y;
        vA = iRoot; vB = iTip; vT = t; vW = p; vec4 v = viewMatrix * vec4(p, 1.0); vFar = -v.z; vS = uShadowM * vec4(w + vec3(0.0, 0.02, 0.0), 1.0); gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${TONE} ${SHADOW} uniform float uFogMost; varying vec3 vA, vB, vW; varying float vT, vFar, vG; varying vec4 vS;
      void main(){ float s = mix(0.42, 1.0, sunlit(vS)); vec3 c = mix(vA, vB, smoothstep(0.05, 0.85, vT)); vec3 to = uLamp.xyz - vW; float k = clamp(1.0 - length(to) / uLamp.w, 0.0, 1.0); k *= k;
        vec3 o = c * mix(uShade, vec3(1.0), s) + uBackCol * vT * vT * (0.10 + 0.22 * vG) * s + c * uLampCol * k * (0.35 + 0.65 * vT); gl_FragColor = vec4(aired(o, vFar, uFogMost), 1.0); ${OUT} }`,
  });
  return roomy(new Mesh(g, m), room);
}

const LIGHTS = { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, depthWrite: false, transparent: true } as const;
export type Spark = { x: number; y: number; z: number; size: number; colour: string; kind?: "fly" | "ember" | "dust" | "still" };
/** Fireflies, embers, dust in a beam: soft points of light that wander by themselves. */
export function sparks(air: Air, all: Spark[]) {
  const r = seeded(3), g = new BufferGeometry(), n = all.length, at = new Float32Array(n * 3), k = new Float32Array(n * 4), col = new Float32Array(n * 3), c = new Color();
  all.forEach((s, i) => { at.set([s.x, s.y, s.z], i * 3); k.set([s.size, r() * 100, { still: 0, fly: 1, ember: 2, dust: 3 }[s.kind ?? "fly"], r()], i * 4); c.set(s.colour).toArray(col, i * 3); });
  g.setAttribute("position", new BufferAttribute(at, 3)); g.setAttribute("aK", new BufferAttribute(k, 4)); g.setAttribute("aCol", new BufferAttribute(col, 3));
  const m = new ShaderMaterial({
    uniforms: { ...air.u, uScale: { value: 900 }, uMuch: { value: 1 } }, ...LIGHTS,
    vertexShader: /* glsl */ `uniform float uTime, uScale; uniform vec3 uWind; attribute vec4 aK; attribute vec3 aCol; varying vec3 vC; varying float vA;
      void main(){ vec3 p = position; float t = uTime + aK.y; vA = 1.0;
        if (aK.z > 0.5 && aK.z < 1.5) { p += vec3(sin(t * 0.5 + aK.w * 9.0), sin(t * 0.7) * 0.5, cos(t * 0.4 + aK.w * 5.0)) * 0.5; float b = sin(t * (0.9 + aK.w)); vA = smoothstep(0.1, 0.9, b); }
        else if (aK.z > 1.5 && aK.z < 2.5) { float l = fract(t * (0.16 + aK.w * 0.2)); p += vec3(sin(t * 2.0 + aK.w * 20.0) * 0.13 * l, l * (1.1 + aK.w), cos(t * 1.7) * 0.13 * l) + uWind * l * l * 0.9; vA = (1.0 - l) * smoothstep(0.0, 0.06, l); }
        else if (aK.z > 2.5) { p += vec3(sin(t * 0.21) * 0.6, fract(t * 0.013) * 1.2 - 0.6, cos(t * 0.17) * 0.5); vA = 0.35 + 0.3 * sin(t * 0.8); }
        vC = aCol; vec4 v = modelViewMatrix * vec4(p, 1.0); gl_PointSize = min(64.0, aK.x * uScale / -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `uniform float uMuch; varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 2.4) + smoothstep(0.34, 0.2, d); gl_FragColor = vec4(sqrt(vC) * a * vA * uMuch, 0.0); }`,
  });
  const pts = new Points(g, m); pts.frustumCulled = false; return pts;
}

/** Petals the wind has taken from somewhere: they cross the picture, turning over and over, and come round again. */
export function petals(light: Light, air: Air, o: { n?: number; box: [number, number, number]; at: [number, number, number]; size?: number; colours: string[] }) {
  const r = seeded(17), n = o.n ?? 30, k = new Float32Array(n * 4), q = new Float32Array(n * 4), col = new Float32Array(n * 3), c = new Color();
  for (let i = 0; i < n; i++) { k.set([r(), r(), r(), r()], i * 4); q.set([r(), r(), r(), 0.6 + r() * 0.8], i * 4); c.set(o.colours[Math.floor(r() * o.colours.length)]!).toArray(col, i * 3); }
  const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([0, -1, 0, 0.5, -0.35, 0.2, 0.52, 0.35, 0.22, 0.2, 1, 0.05, 0, 0.8, 0, -0.2, 1, 0.05, -0.52, 0.35, 0.22, -0.5, -0.35, 0.2]), 3)); g.setIndex([0, 1, 7, 1, 2, 7, 2, 6, 7, 2, 3, 4, 2, 4, 6, 4, 5, 6]);
  g.setAttribute("iK", new InstancedBufferAttribute(k, 4)); g.setAttribute("iQ", new InstancedBufferAttribute(q, 4)); g.setAttribute("iCol", new InstancedBufferAttribute(col, 3)); g.instanceCount = n;
  const m = new ShaderMaterial({ uniforms: { ...light.u, ...air.u, uBox: { value: new Vector3(...o.box) }, uAt: { value: new Vector3(...o.at) }, uSize: { value: o.size ?? 0.02 } }, side: DoubleSide,
    vertexShader: /* glsl */ `uniform float uTime, uSize; uniform vec3 uBox, uAt, uWind; attribute vec4 iK, iQ; attribute vec3 iCol; varying vec3 vC; varying float vL, vFar;
      mat3 about(vec3 a, float t){ float c = cos(t), s = sin(t); vec3 k = a * (1.0 - c); return mat3(k.x * a.x + c, k.x * a.y + s * a.z, k.x * a.z - s * a.y, k.y * a.x - s * a.z, k.y * a.y + c, k.y * a.z + s * a.x, k.z * a.x + s * a.y, k.z * a.y - s * a.x, k.z * a.z + c); }
      void main(){ float t = uTime * (0.7 + 0.6 * iK.w) + iQ.y * 40.0; vec3 u = iK.xyz; u.x = fract(u.x + uTime * (0.035 + 0.03 * iK.w) * (0.4 + 1.6 * length(uWind))); u.y = fract(u.y - uTime * (0.012 + 0.014 * iQ.x));
        vec3 p = uAt + (u - vec3(0.5, 0.0, 0.5)) * uBox + vec3(sin(t * 0.9), sin(t * 1.7) * 0.45, cos(t * 1.1)) * 0.16; vec3 ax = normalize(vec3(iQ.x - 0.5, 0.7, iQ.z - 0.5));
        float edge = smoothstep(0.0, 0.06, u.x) * smoothstep(1.0, 0.94, u.x) * smoothstep(0.0, 0.05, u.y) * smoothstep(1.0, 0.9, u.y); mat3 R = about(ax, t * 2.3) * about(vec3(1.0, 0.0, 0.0), t * 1.7); vec3 n = R * vec3(0.0, 0.0, 1.0);
        vL = 0.5 + 0.5 * abs(n.z); vC = iCol; vec4 v = viewMatrix * vec4(p + R * position * uSize * iQ.w * edge, 1.0); vFar = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `${TONE} varying vec3 vC; varying float vL, vFar; void main(){ vec3 o = vC * mix(uShade * 0.9, vec3(1.08), smoothstep(0.62, 0.7, vL)); gl_FragColor = vec4(aired(o, vFar, 0.5), 1.0); ${OUT} }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

/** A round glow that always faces you. */
export function glow(air: Air, colour: string, size: number, o: { flicker?: number; hard?: number } = {}) {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new ShaderMaterial({ uniforms: { ...air.u, uCol: { value: new Color(colour) }, uSize: { value: size }, uMuch: { value: 1 }, uFlick: { value: o.flicker ?? 0 }, uHard: { value: o.hard ?? 2 } }, ...LIGHTS, side: DoubleSide,
    vertexShader: `uniform float uSize, uFlick, uTime; varying vec2 vP; varying float vF; void main(){ vP = position.xy; vF = 1.0 - uFlick * (0.5 + 0.5 * sin(uTime * 11.0) * sin(uTime * 7.3 + 1.0)); vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * uSize * (0.97 + 0.03 * vF); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uMuch, uHard; varying vec2 vP; varying float vF; void main(){ float a = pow(max(1.0 - length(vP), 0.0), uHard); gl_FragColor = vec4(uCol * a * uMuch * vF, 0.0); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

/** Fire, as it is drawn by hand: tongues with hard edges, four flat colours, never twice the same. */
export function flame(air: Air, size: number, o: { cards?: number } = {}) {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new ShaderMaterial({ uniforms: { ...air.u, uSize: { value: size }, uMuch: { value: 1 }, uSeed: { value: Math.random() * 20 } }, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `uniform float uSize, uMuch; varying vec2 vP; void main(){ vP = vec2(position.x * 2.0, position.y); vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += vec2(position.x * 1.15, position.y * (0.55 + 0.45 * uMuch) * 1.35) * uSize; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `uniform float uTime, uSeed, uMuch, uGrey; uniform vec3 uWind; varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
      float tongue(vec2 p, float w, float t){ float y = clamp(p.y, 0.0, 1.1); p.x += uWind.x * 0.22 * y * y; float slow = n(vec2(p.x * 1.3 + 3.0, y * 1.7 - t * 1.9)) - 0.5, quick = n(vec2(p.x * 3.6, y * 4.2 - t * 4.1)) - 0.5; p.x += (slow * 0.95 + quick * 0.30) * y * (0.35 + y);
        float body = pow(max(1.0 - y, 0.0), 0.85) * (0.62 + 1.05 * smoothstep(-0.05, 0.22, y)) * smoothstep(-0.05, 0.05, p.y), crown = 0.16 * smoothstep(0.25, 0.7, y) * (n(vec2(p.x * 4.4 + 9.0, y * 1.2 - t * 1.6)) - 0.42); return w * body * 0.66 + crown * (1.0 - y) - abs(p.x); }
      void main(){ float t = uTime + uSeed; vec2 p = vP; float a = tongue(p, 0.86, t); if (a < 0.0) discard;
        vec3 c = vec3(0.85, 0.16, 0.12); c = mix(c, vec3(1.0, 0.42, 0.10), step(0.05, a)); c = mix(c, vec3(1.0, 0.76, 0.22), step(0.0, tongue(p * vec2(1.35, 1.28), 0.80, t * 1.07 + 3.0))); c = mix(c, vec3(1.0, 0.97, 0.80), step(0.0, tongue(p * vec2(1.9, 1.8), 0.74, t * 1.15 + 7.0)));
        float g = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, vec3(g), uGrey); gl_FragColor = vec4(c, 1.0); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; void o; return mesh;
}

/** Flat pictures standing in the air: clouds, far trees, signs. Unlit; they carry their own light in the paint. */
export function card(air: Air, tex: CanvasTexture, w: number, h: number, o: { fog?: number; alpha?: number; face?: boolean } = {}) {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0]), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new ShaderMaterial({ uniforms: { ...air.u, tPic: { value: tex }, uFade: { value: o.alpha ?? 1 }, uFogMost: { value: o.fog ?? 0 } }, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: o.face ? `varying vec2 vU; varying float vFar; void main(){ vU = uv; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); vFar = -v.z; gl_Position = projectionMatrix * v; }` : `varying vec2 vU; varying float vFar; void main(){ vU = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vFar = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D tPic; uniform float uFade, uFogMost, uGrey; uniform vec3 uHaze, uFog; varying vec2 vU; varying float vFar; void main(){ vec4 t = texture2D(tPic, vU); float a = t.a * uFade; if (a < 0.004) discard; vec3 c = t.rgb; c = mix(c, uHaze, smoothstep(uFog.x, uFog.y, vFar) * uFog.z * uFogMost); float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(g), uGrey); gl_FragColor = vec4(c, 1.0); ${OUT} gl_FragColor = vec4(gl_FragColor.rgb * a, a); }` });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
