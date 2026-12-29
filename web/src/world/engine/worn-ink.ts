/**
 * HOW WORN THINGS ARE DRAWN: exactly as the person who wears them is, or a hat would look borrowed from another film.
 * Two flat tones with one clean edge, the light down the far side, ink of the same weight. Fill and ink come out of one
 * draw: the geometry holds every face twice, and the second copy only shows its inside, a hair larger.
 *
 * What is drawn inside the outline (ribs, barbs, grain) is worked out here and not painted, so it stays a clean line
 * at every size and costs no picture.
 */
import { Color, DoubleSide, ShaderMaterial, Vector3, Vector4 } from "three";
import { SHADOW, type Dyes, type Light } from "./ink";
import { FIXED, TONES } from "./worn-cut";

export const JOINTS = 8;
type Own = Record<"uFlash" | "uFlashCol", { value: unknown }>;

export function wornInk(light: Light, own: Own, o: { glass?: boolean } = {}) {
  return new ShaderMaterial({
    uniforms: {
      ...light.u, uFlash: own.uFlash, uFlashCol: own.uFlashCol, uWide: { value: 1 }, uTime: { value: 0 }, uBlink: { value: 0 }, uGaze: { value: new Vector3() }, uLamp: { value: 1 }, uSeen: { value: 1 },
      uTone: { value: TONES.map(() => new Color()) },
      /** For each part that moves by itself: its turn, the point it turns about (and how big it is), how far it is moved. */
      uJq: { value: Array.from({ length: JOINTS }, () => new Vector4(0, 0, 0, 1)) }, uJp: { value: Array.from({ length: JOINTS }, () => new Vector4(0, 0, 0, 1)) }, uJm: { value: Array.from({ length: JOINTS }, () => new Vector3()) },
    },
    side: DoubleSide, transparent: !!o.glass,
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec2 aJoint; attribute vec3 aTone; attribute vec4 aMark;
      uniform mat4 uShadowM; uniform vec4 uJq[${JOINTS}], uJp[${JOINTS}]; uniform vec3 uJm[${JOINTS}], uTone[${TONES.length}]; uniform vec2 uPx; uniform float uWide;
      varying vec3 vN, vE, vC, vD, vO; varying vec4 vS, vM; varying float vL;
      vec3 turned(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
      void main(){
        vec3 transformed = position, objectNormal = normal; vO = position; vM = aMark; vL = aTone.y; vC = uTone[int(aTone.x + 0.5)]; vD = uTone[int(aTone.z + 0.5)];
        int j = int(aJoint.x + 0.5) - 1;
        if (j >= 0) { vec4 q = normalize(mix(vec4(0.0, 0.0, 0.0, 1.0), uJq[j], aJoint.y)), p = uJp[j]; transformed = p.xyz + turned(q, (transformed - p.xyz) * p.w) + uJm[j] * min(1.0, aJoint.y * 2.5); objectNormal = turned(q, objectNormal); }
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 w = modelMatrix * vec4(transformed, 1.0); int id = int(aMark.z + 0.5); vN = mat3(modelMatrix) * objectNormal; vE = cameraPosition - w.xyz; vS = uShadowM * vec4(w.xyz + normalize(vN) * 0.01, 1.0);
        vec4 view = viewMatrix * w; if (id == 19) view.xy += aMark.xy * 0.01 * length(modelMatrix[0].xyz); vec4 p = projectionMatrix * view;
        if (aMark.w > 0.0) { vec3 n = mat3(projectionMatrix) * (mat3(viewMatrix) * normalize(vN)); p.xy += normalize(n.xy + 1e-5) * uWide * aMark.w / uPx * 2.0 * p.w; p.z += 0.0005 * p.w; }
        gl_Position = p;
      }`,
    fragmentShader: /* glsl */ `
      ${SHADOW}
      uniform vec3 uSun, uLit, uShade, uRimTo, uRim, uFlashCol, uInk, uGaze; uniform vec4 uAir; uniform float uFlash, uTime, uBlink, uLamp, uSeen;
      varying vec3 vN, vE, vC, vD, vO; varying vec4 vS, vM; varying float vL;
      float edge(float at, float x) { float f = fwidth(x) * 0.75 + 1e-5; return smoothstep(at - f, at + f, x); }
      /** A drawn line where x is a whole number, w wide; it thins out before it would turn to noise. */
      float ruled(float x, float w) { float f = fwidth(x), d = abs(fract(x - 0.5) - 0.5); return (1.0 - smoothstep(w, w + f * 1.4, d)) * (1.0 - smoothstep(0.28, 0.6, f)); }
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float star(vec2 p, float r) { float a = atan(p.x, p.y), k = 6.28318 / 5.0; a = abs(mod(a + k * 0.5, k) - k * 0.5); return length(p) * (cos(a) + 1.15 * sin(a)) - r; }
      void main(){
        if (uSeen < 0.004) discard;
        if (vM.w > 0.0) { if (gl_FrontFacing) discard; vec3 o = mix(uInk, vC * 0.16, 0.45); o = mix(o, uAir.rgb, uAir.a); gl_FragColor = vec4(mix(o, uFlashCol * 0.4, uFlash * 0.6), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return; }
        vec3 n = normalize(vN), e = normalize(vE), c = vC; if (!gl_FrontFacing) n = -n;
        vec2 u = vM.xy; int id = int(vM.z + 0.5); float pen = 0.0, alpha = 1.0, bare = 0.0, metal = 0.0, soft = 0.0;
        if (id == 1) { float r = ruled(u.x, 0.07), v = ruled(u.y + abs(fract(u.x) - 0.5) * 1.1, 0.06); pen = max(r * 0.55, v * 0.26); c = mix(c, vD, 0.0); }
        else if (id == 16) pen = ruled(u.x, 0.1) * 0.55;
        else if (id == 2) { float x = abs(u.x - 0.5) * 2.0; c = mix(vC, vD, edge(0.7 + 0.1 * abs(fract(x * 2.5) - 0.5), u.y)); pen = ruled(u.y * 9.0 - x * 1.6, 0.05) * 0.3 * smoothstep(0.08, 0.2, x); c = mix(c, vec3(0.93, 0.86, 0.72), (1.0 - edge(0.09, x)) * (1.0 - edge(0.8, u.y))); }
        else if (id == 3) { float w = 0.22 * sin(u.y * 9.0 + 2.0 * sin(u.x * 6.28318)); pen = 0.34 * max(ruled(u.x * 3.0 + w, 0.035), ruled(u.x * 5.0 - w * 0.7 + 0.35, 0.03) * step(0.35, hash(floor(vec2(u.x * 5.0 - w * 0.7 + 0.85, u.y * 3.0))))); }
        else if (id == 4) { float x = abs(u.x - 0.5) * 2.0, s = 1.0 - smoothstep(0.016, 0.016 + fwidth(x) * 1.1, abs(x - 0.8)); c = mix(c, vD, 0.85 * s * step(0.42, fract(u.y)) * (1.0 - smoothstep(0.3, 0.7, fwidth(u.y)))); }
        else if (id == 5) { vec2 g = u, f = fract(g) - 0.5; float h = hash(floor(g) + 3.0); f += (vec2(hash(floor(g)), hash(floor(g) + 7.0)) - 0.5) * 0.4; float s = star(f, 0.15 + 0.12 * h), f2 = max(fwidth(u.x), fwidth(u.y)) * 0.75; c = mix(c, vD, (1.0 - smoothstep(-f2, f2, s)) * step(0.3, h) * step(max(abs(fract(g.x) - 0.5), abs(fract(g.y) - 0.5)), 0.495)); }
        else if (id == 6) c = mix(vC, vD, edge(0.62, abs(u.x - 0.5) * 2.0));
        else if (id == 20) c = mix(vC, vD, edge(0.0, u.x));
        else if (id == 8) metal = 1.0;
        else if (id == 10) { float z = u.y + 0.09 * (abs(fract(u.x * 5.0) - 0.5) * 2.0 - 0.5) + 0.035 * (abs(fract(u.x * 11.0 + 0.3) - 0.5) * 2.0 - 0.5); c = mix(vC, vD, edge(0.5, z)); }
        else if (id == 11) { vec2 g = u, f = fract(g + vec2(0.5 * mod(floor(g.y), 2.0), 0.0)) - 0.5; c = mix(c, vD, 1.0 - edge(0.2, length(f))); }
        else if (id == 13) { vec2 g = u, q = vec2(fract(g.x + 0.5 * mod(floor(g.y), 2.0)) - 0.5, fract(g.y)); float d = length(vec2(q.x, max(0.0, 0.55 - q.y))) - 0.42; pen = (1.0 - smoothstep(0.03, 0.03 + fwidth(d) * 1.5, abs(d))) * 0.42 * (1.0 - smoothstep(0.35, 0.7, fwidth(g.y))); }
        else if (id == 17) { vec2 q = u - 0.5; float s = step(q.x, 0.0) * step(0.0, q.y) + step(0.0, q.x) * step(q.y, 0.0); c = mix(vC, vD, s); pen = max(1.0 - smoothstep(0.012, 0.012 + fwidth(q.x) * 1.4, abs(q.x)), 1.0 - smoothstep(0.012, 0.012 + fwidth(q.y) * 1.4, abs(q.y))) * 0.6; }
        else if (id == 7) {
          // An eye: a disc with the iris, its black, one light, and a lid that comes down over it.
          vec2 q = (u - 0.5) * 2.0 - uGaze.xy * 0.22; float r = length(q), black = 1.0 - edge(vL > 1.5 ? 0.34 : 0.5, length(q * vec2(vL > 1.5 ? 0.75 : 1.0, 1.0))); c = mix(vC * (vL > 1.5 ? 0.62 + 0.5 * smoothstep(0.5, -0.8, q.y) : 1.0), vD, black); c = mix(c, vD, edge(0.84, length((u - 0.5) * 2.0))); c = mix(c, vec3(1.0), 1.0 - edge(0.2, length(q - vec2(-0.26, 0.3)))); c = mix(c, vec3(1.0), 0.7 * (1.0 - edge(0.09, length(q - vec2(0.24, -0.28)))));
          float lid = edge(1.05 - 2.15 * uBlink, (u.y - 0.5) * 2.0 + 0.16 * (1.0 - r)); c = mix(c, vD * 1.6, lid); bare = 1.0 - lid; }
        else if (id == 18) { float t = u.y - uTime * 0.55, x = (u.x - 0.5) * 2.0 + 0.55 * sin(t * 6.0 + uTime * 0.8) * (0.25 + 0.75 * fract(u.y)), h = fract(u.y); alpha = (1.0 - edge(0.34 * (1.0 - h) + 0.05, abs(x))) * 0.62 * smoothstep(0.0, 0.15, h) * (1.0 - h) ; bare = 1.0; c = vec3(1.0); }
        else if (id == 19) { float r = length(u) / 11.5, f = 1.0 + 0.05 * sin(uTime * 9.0) + 0.04 * sin(uTime * 14.3); alpha = vL * uLamp * (0.42 * (1.0 - smoothstep(0.30, 0.42, r * f)) + 0.26 * (1.0 - smoothstep(0.58, 0.72, r * f)) + 0.16 * (1.0 - smoothstep(0.88, 1.0, r * f))); bare = 1.0; vec3 q = c * 1.15; c = q; if (alpha < 0.01) discard; }
        else if (id == 12) { bare = 1.0; c = mix(vC, vD, smoothstep(0.2, 0.9, 1.0 - abs(dot(n, e)))) * uLamp; }
        else if (id == 9 || id == 14 || id == 15) {
          float g = u.x * 0.8 + u.y, a = edge(0.62, g) * (1.0 - edge(0.86, g)), b = edge(0.94, g) * (1.0 - edge(1.0, g)), shine = max(a, b); bare = 1.0;
          if (id == 9) { c = vec3(1.0); alpha = 0.1 + 0.5 * shine; }
          else if (id == 14) { c = mix(vC, vD, smoothstep(0.95, 0.0, u.y) * 0.55) + shine * 0.42; alpha = 0.97; }
          else { c = vC * 1.25 + 0.05; c = mix(c, vec3(1.0), 0.7 * shine); alpha = 0.46 + 0.3 * shine; }
        }
        if (id != 7 && id != 15 && id != 19) c *= vL;
        c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.12), 0.0); c *= 1.0 - pen;
        float lit = smoothstep(0.02, 0.075, dot(n, uSun)) * sunlit(vS), under = smoothstep(0.35, 0.95, -n.y) * 0.35;
        vec3 o = mix(c * uShade * (1.0 - under), c * uLit, lit);
        if (metal > 0.5) {
          // Steel is a bright streak down the side the light comes from, a thin one beside it, and a dark side.
          float x = dot(n, normalize(cross(vec3(0.0, 1.0, 0.0), e))), y = smoothstep(-0.55, -0.3, n.y); o = mix(o, o * vec3(0.62, 0.62, 0.78), edge(0.38, x)); o = mix(o, vec3(1.0, 0.98, 0.94) * (0.4 + 0.6 * lit), 0.9 * y * max(edge(-0.56, x) * (1.0 - edge(-0.36, x)), edge(-0.28, x) * (1.0 - edge(-0.22, x)))); }
        float far = 1.0 - max(dot(n, e), 0.0), rim = smoothstep(0.43, 0.52, far * (0.5 + 0.85 * max(dot(n, uRimTo), 0.0))) * smoothstep(-0.05, 0.3, dot(n, uRimTo));
        o = mix(o, o * 0.42 + uRim * (0.42 + 0.68 * sqrt(max(c, 0.0))), rim * 0.85);
        o = mix(o, c, bare);
        float top = max(max(o.r, o.g), o.b); if (top > 0.8 && bare < 0.5) { float to = 0.8 + 0.2 * (1.0 - exp((0.8 - top) / 0.2)); float x = (top - to) * 0.24; o = o * to / top + x * vec3(0.15 * step(o.r, o.b), o.r > o.b ? 0.9 : 0.6, 0.3); }
        o = mix(o, uAir.rgb, uAir.a * (1.0 - 0.75 * bare * step(11.5, float(id)) * step(float(id), 12.5)));
        gl_FragColor = vec4(mix(o, uFlashCol, uFlash), alpha * uSeen);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Gives every name its colour. */
export function dyeWorn(m: ShaderMaterial, dyes: Dyes) {
  const t = m.uniforms.uTone!.value as Color[];
  TONES.forEach((name, i) => { t[i]!.set(FIXED[name] ?? (dyes as Record<string, string | undefined>)[name] ?? "#c9b8a4"); });
}
