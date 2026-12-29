/**
 * IN THE AIR ABOUT THEM. Fireflies that wander, leaves that never quite reach the ground, embers that rise. One draw
 * each; the graphics card works out where every one of them is, so they cost nothing to move.
 */
import { BufferAttribute, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from "three";
import type { Dyes, Light } from "./ink";
import { seeded } from "./shape";

export type AirWord = "fireflies" | "leaves" | "embers";
const LEAF = { at: [0, -1, 0, 0.42, -0.42, 0.12, 0.5, 0.12, 0.16, 0.3, 0.58, 0.1, 0, 1.05, 0, -0.3, 0.58, 0.1, -0.5, 0.12, 0.16, -0.42, -0.42, 0.12, 0, -0.4, -0.06, 0, 0.12, -0.08, 0, 0.58, -0.05], ix: [0, 1, 8, 1, 2, 9, 1, 9, 8, 2, 3, 10, 2, 10, 9, 3, 4, 10, 4, 5, 10, 5, 6, 9, 5, 9, 10, 6, 7, 8, 6, 8, 9, 7, 0, 8] };
const QUAD = { at: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], ix: [0, 1, 2, 0, 2, 3] };
const FEW = { fireflies: 11, leaves: 11, embers: 18 };

export function about(word: AirWord, light: Light, own: { uFlash: { value: unknown }; uFlashCol: { value: unknown } }) {
  const n = FEW[word], r = seeded(word.length * 31), k = new Float32Array(n * 4), q = new Float32Array(n * 4), of = word === "leaves" ? LEAF : QUAD, g = new InstancedBufferGeometry();
  // Spread evenly round them, not by luck: nobody wants all their fireflies behind one ear.
  for (let i = 0; i < n; i++) { k.set([(i + 0.2 + 0.6 * r()) / n, ((i * 0.618) % 1) * 0.9 + 0.1 * r(), r(), r()], i * 4); q.set([r(), r(), r(), 0.75 + 0.5 * r()], i * 4); }
  g.setAttribute("position", new BufferAttribute(new Float32Array(of.at), 3)); g.setIndex(of.ix); g.setAttribute("iK", new InstancedBufferAttribute(k, 4)); g.setAttribute("iQ", new InstancedBufferAttribute(q, 4)); g.instanceCount = n;
  const kind = word === "leaves" ? 1 : word === "embers" ? 2 : 0;
  const m = new ShaderMaterial({
    uniforms: { ...light.u, uFlash: own.uFlash, uFlashCol: own.uFlashCol, uTime: { value: 0 }, uLag: { value: new Vector3() }, uWind: { value: new Vector3() }, uA: { value: new Color() }, uB: { value: new Color() }, uC: { value: new Color() }, uSeen: { value: 1 } },
    side: DoubleSide, transparent: kind !== 1, depthWrite: kind === 1,
    vertexShader: /* glsl */ `
      uniform float uTime, uSeen; uniform vec3 uLag, uWind, uA, uB, uC; attribute vec4 iK, iQ; varying vec3 vC; varying float vA, vN; varying vec2 vU;
      mat3 about(vec3 a, float t){ float c = cos(t), s = sin(t); vec3 k = a * (1.0 - c); return mat3(k.x * a.x + c, k.x * a.y + s * a.z, k.x * a.z - s * a.y, k.y * a.x - s * a.z, k.y * a.y + c, k.y * a.z + s * a.x, k.z * a.x + s * a.y, k.z * a.y - s * a.x, k.z * a.z + c); }
      void main(){
        float t = uTime + iQ.y * 60.0, a = iK.x * 6.28318, S = length(modelMatrix[0].xyz); vec3 p; vU = position.xy; vA = 1.0; vN = 1.0;
        ${kind === 0 ? /* glsl */ `
        // Each has a place it likes and strays from it.
        a += t * 0.10 * (iQ.x > 0.5 ? 1.0 : -1.0); float out_ = 0.25 + 0.13 * iK.z; p = vec3(cos(a) * out_, -0.36 + 0.86 * iK.y, sin(a) * out_ * 0.8 + 0.04) + vec3(sin(t * 0.7 + iQ.z * 9.0), 0.7 * sin(t * 0.9 + iK.w * 9.0), cos(t * 0.6)) * 0.055;
        float b = sin(t * (1.1 + 0.8 * iK.w)); vA = smoothstep(-0.35, 0.55, b); vC = mix(uA, uB, step(0.72, iK.w)); float size = (0.036 + 0.014 * iQ.w) * (0.75 + 0.25 * vA);` : kind === 1 ? /* glsl */ `
        float l = fract(iK.y + uTime * (0.050 + 0.022 * iK.w)); a += l * 5.2 + 0.4 * sin(t * 0.8); float out_ = 0.24 + 0.12 * iK.z + 0.05 * sin(t); p = vec3(cos(a) * out_, 0.56 - 1.02 * l + 0.03 * sin(t * 2.3), sin(a) * out_ * 0.85); vA = smoothstep(0.0, 0.07, l) * smoothstep(1.0, 0.9, l);
        vC = iK.w < 0.4 ? uA : iK.w < 0.72 ? uB : uC; float size = 0.034 * iQ.w * vA;` : /* glsl */ `
        float l = fract(iK.y + uTime * (0.13 + 0.10 * iK.w)); a += 0.9 * sin(t * 0.7); float out_ = (0.16 + 0.17 * iK.z) * (1.0 - 0.35 * l); p = vec3(cos(a) * out_, -0.47 + 1.12 * l, sin(a) * out_ * 0.8) + vec3(sin(t * 3.1), 0.0, cos(t * 2.6)) * 0.022 * (0.4 + l) + uWind * l * l * 0.22; vA = smoothstep(0.0, 0.06, l) * (1.0 - l * l); vC = mix(uA, uB, l); float size = 0.018 * iQ.w * (1.0 - 0.55 * l) * smoothstep(0.0, 0.06, l) * (0.8 + 0.2 * sin(t * 17.0));`}
        p -= uLag * (0.35 + 0.65 * iK.z); vec4 w = modelMatrix * vec4(p, 1.0); size *= uSeen;
        ${kind === 1 ? /* glsl */ `mat3 R = about(normalize(vec3(iQ.x - 0.5, 0.75, iQ.z - 0.5)), t * 1.9) * about(vec3(1.0, 0.0, 0.0), 0.5 + sin(t * 1.4)); vec3 n = R * vec3(0.0, 0.0, 1.0); w.xyz += R * position * size * S; vN = 0.5 + 0.5 * abs(n.y * 0.6 + n.z * 0.7); gl_Position = projectionMatrix * viewMatrix * w;` : /* glsl */ `vec4 v = viewMatrix * w; float s = ${kind === 2 ? "sin(t * 2.0) * 1.2" : "0.0"}; v.xy += mat2(cos(s), sin(s), -sin(s), cos(s)) * position.xy * size * S; gl_Position = projectionMatrix * v;`}
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uShade, uLit, uFlashCol; uniform vec4 uAir; uniform float uFlash; varying vec3 vC; varying float vA, vN; varying vec2 vU;
      void main(){
        ${kind === 0 ? /* glsl */ `float r = length(vU); float core = 1.0 - smoothstep(0.17, 0.22, r), ring = 0.34 * (1.0 - smoothstep(0.42, 0.5, r)) + 0.17 * (1.0 - smoothstep(0.86, 1.0, r)); float a = max(core, ring) * vA; if (a < 0.01) discard; vec3 o = mix(vC, vec3(1.0, 0.99, 0.9), core * 0.8);` : kind === 1 ? /* glsl */ `if (vA < 0.02) discard; float a = 1.0, line = 1.0 - smoothstep(0.02, 0.07, abs(vU.x)); vec3 o = vC * (1.0 - 0.32 * line); o = mix(o * uShade, o * uLit, smoothstep(0.62, 0.68, vN)); o = mix(o, uAir.rgb, uAir.a);` : /* glsl */ `float r = abs(vU.x) + abs(vU.y); float a = (1.0 - smoothstep(0.86, 1.0, r)) * vA; if (a < 0.01) discard; vec3 o = mix(vec3(1.0, 0.93, 0.62), vC, smoothstep(0.2, 0.62, r));`}
        gl_FragColor = vec4(mix(o, uFlashCol, uFlash), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.userData.noShade = true; mesh.renderOrder = kind === 1 ? 0 : 2;
  return { mesh, dye: (d: Dyes) => { const u = m.uniforms as Record<string, { value: Color }>, c = d as Record<string, string | undefined>; if (word === "leaves") { u.uA!.value.set(c.accent ?? "#e0702e"); u.uB!.value.set("#e2a63a"); u.uC!.value.set(c.cloth ?? "#7fae5a"); } else if (word === "embers") { u.uA!.value.set("#ffb648"); u.uB!.value.set("#ff6b2c"); } else { u.uA!.value.set("#ffd45e"); u.uB!.value.set(c.tips ?? "#9be37a").lerp(new Color("#fff2b0"), 0.35); } }, u: m.uniforms, dispose: () => { g.dispose(); m.dispose(); } };
}
