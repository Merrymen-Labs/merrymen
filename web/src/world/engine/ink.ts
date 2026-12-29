/**
 * HOW HE IS DRAWN: flat colour, one clean edge of shade, a line of light down one side, and ink round him.
 *
 * The paint is mixed once. A look says which colour each region of the clothes should be; `Dye` bakes the
 * painted folds and those colours into one picture on the graphics card, so drawing him costs one look-up
 * however strange the outfit. Its fourth channel says what the paint is on: skin, hair, or anything else.
 */
import {
  AlwaysDepth, BackSide, Color, DepthTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, Vector4,
  WebGLRenderTarget, type Object3D, type Texture, type WebGLRenderer,
  type Camera, type Material,
} from "three";
import type { Body } from "./body";

/** Colours for the seven regions that can be dyed. A missing one keeps the painted colour. */
export type Dyes = { hair?: string; tips?: string; skin?: string; cloth?: string; accent?: string; legs?: string; light?: string };
const ORDER = ["hair", "tips", "skin", "cloth", "accent", "legs", "light"] as const;

const ONE = new PlaneGeometry(2, 2);
const FLAT = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

/** The recipe is the same for everybody, so the card learns it once: learning it stops the page, on a phone for longer than a picture may take. */
const MIX = new ShaderMaterial({
  uniforms: { tPaint: { value: null }, tParts: { value: null }, uRef: { value: Array.from({ length: 8 }, () => new Vector4()) }, uCol: { value: Array.from({ length: 8 }, () => new Vector4()) }, uTone: { value: Array.from({ length: 8 }, () => new Color()) } },
  depthTest: false, depthWrite: false, depthFunc: AlwaysDepth, blending: NoBlending,
  vertexShader: /* glsl */ `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tPaint, tParts; uniform vec4 uRef[8], uCol[8]; uniform vec3 uTone[8]; varying vec2 vU;
    const vec3 L = vec3(0.2126, 0.7152, 0.0722);
    void main(){
      vec3 p = texture2D(tPaint, vU).rgb, m = texture2D(tParts, vU).rgb, o = vec3(0.0); float y = dot(p, L);
      float w[8];
      w[0] = (1.0-m.r)*(1.0-m.g)*(1.0-m.b); w[1] = m.r*(1.0-m.g)*(1.0-m.b); w[2] = m.r*m.g*(1.0-m.b); w[3] = (1.0-m.r)*m.g*(1.0-m.b);
      w[4] = (1.0-m.r)*(1.0-m.g)*m.b; w[5] = (1.0-m.r)*m.g*m.b; w[6] = m.r*(1.0-m.g)*m.b; w[7] = m.r*m.g*m.b;
      for (int i = 0; i < 8; i++) {
        // The folds are how much lighter or darker the paint is than its own middle, and its streaks are how its colour leaves it; the new colour takes both over.
        vec3 k = mix(vec3(y / uRef[i].x), p / max(uTone[i], vec3(0.003)), 0.6);
        k = mix(pow(clamp(k, 0.02, 1.0), vec3(uRef[i].y)), 1.0 + (max(k, 1.0) - 1.0) * uRef[i].z, step(1.0, k));
        vec3 c = uCol[i].rgb * min(k, 2.6); float over = max(max(c.r, c.g), c.b); if (over > 1.0) c = mix(c / over, vec3(1.0), min(0.6, (over - 1.0) * 0.5));
        o += w[i] * mix(p, c, uCol[i].a);
      }
      gl_FragColor = vec4(sqrt(clamp(o, 0.0, 1.0)), clamp(w[3] * 0.5 + (w[1] + w[2]) * 1.0, 0.0, 1.0));
    }`,
});
const SQUARE = new Mesh(ONE, MIX), ALONE = new Scene(); SQUARE.frustumCulled = false; ALONE.add(SQUARE);

export class Dye {
  readonly target: WebGLRenderTarget;
  constructor(size: number) {
    this.target = new WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 4 });
  }
  mix(gl: WebGLRenderer, body: Body, dyes: Dyes) {
    const u = MIX.uniforms, ref = u.uRef!.value as Vector4[], col = u.uCol!.value as Vector4[], c = new Color();
    u.tPaint!.value = body.paint; u.tParts!.value = body.parts;
    for (let i = 0; i < 8; i++) {
      const want = i ? dyes[ORDER[i - 1]!] : undefined, r = body.ref[i]!;
      // Dark paint has little room for folds and its ratios run wild, so it is trusted less.
      ref[i]!.set(Math.max(r[0], 0.004), r[0] < 0.06 ? 0.6 : 0.9, r[0] < 0.06 ? 0.34 : 0.75, 0);
      (u.uTone!.value as Color[])[i]!.setRGB(r[1] / 255, r[2] / 255, r[3] / 255, SRGBColorSpace);
      if (want) { c.set(want); col[i]!.set(c.r, c.g, c.b, 1); } else col[i]!.set(0, 0, 0, 0);
    }
    const was = gl.getRenderTarget(), auto = gl.autoClear;
    gl.autoClear = true; gl.setRenderTarget(this.target); SQUARE.material = MIX; gl.render(ALONE, FLAT); gl.setRenderTarget(was); gl.autoClear = auto;
  }
  /** The one square goes too: it belongs to everybody, and whoever needs it next sends it to the card again. */
  dispose() { this.target.dispose(); ONE.dispose(); }
}

/** The light everything in the world stands in. One object, shared by every material, changed in one place. */
export class Light {
  readonly u = {
    /** Towards the sun, in the world. */
    uSun: { value: new Vector3(-0.45, 0.62, 0.64).normalize() },
    uLit: { value: new Color(1.1, 1.04, 0.97) },
    /** What shade does to a colour: multiplied, so black stays black. */
    uShade: { value: new Color("#a897d6") },
    /** The line of light on the far side. */
    uRimTo: { value: new Vector3(0.7, 0.35, -0.62).normalize() },
    uRim: { value: new Color("#ffb070") },
    uInk: { value: new Color("#1a1020") },
    /** Everything is washed a little towards this: evening, night, a lamp. */
    uAir: { value: new Vector4(1, 0.5, 0.35, 0) },
    tShadow: { value: null as Texture | null },
    uShadowM: { value: new Matrix4() },
    uShadowOn: { value: 0 },
    uPx: { value: new Vector2(1, 1) },
  };
}

const FRONT = new ShaderMaterial({
  side: DoubleSide, uniforms: { uBox: { value: new Vector4() }, uZ: { value: 0 }, uY: { value: 0 }, tDye: { value: null as Texture | null } },
  vertexShader: /* glsl */ `attribute float aFace; uniform vec4 uBox; varying vec2 vU; varying float vK, vZ, vY;
    void main(){ vU = uv; vK = aFace; vZ = position.z; vY = position.y; gl_Position = vec4((position.x - uBox.x) / uBox.z * 2.0, (position.y - uBox.y + uBox.w * 0.5) / uBox.w * 2.0, -position.z, 1.0); }`,
  fragmentShader: /* glsl */ `uniform sampler2D tDye; uniform float uZ, uY; varying vec2 vU; varying float vK, vZ, vY;
    void main(){ float a = texture2D(tDye, vU).a; if (vK > 0.5 || vZ < uZ || vY < uY || (a > 0.3 && a < 0.7)) discard; gl_FragColor = vec4(1.0); }`,
});
/** Has both recipes learned beside the page, before anybody is dressed. Hands back what has to be ready. */
export function learnInk(gl: WebGLRenderer): Material[] { const rt = gl.getRenderTarget(), t = new WebGLRenderTarget(1, 1), q = new Mesh(ONE, MIX); gl.setRenderTarget(t); gl.compile(q, FLAT, NOWHERE); q.material = FRONT; gl.compile(q, FLAT, NOWHERE); gl.setRenderTarget(rt); t.dispose(); return [MIX, FRONT]; }
/** The renderer is gone, and what it knew goes with it. */
export function forgetInk() { MIX.dispose(); FRONT.dispose(); ONE.dispose(); }
const NOWHERE = new Scene();

/**
 * What stands before a face when it is looked at from the front: fringe, hood, side locks. The shade they throw is
 * this picture slid along the light, which keeps its edge as clean as if it had been drawn there.
 */
export function fringe(gl: WebGLRenderer, body: Body, dye: Dye, box: Vector4, size = 256): WebGLRenderTarget {
  const t = new WebGLRenderTarget(size, size, { minFilter: LinearFilter, magFilter: LinearFilter });
  const u = FRONT.uniforms; u.uBox!.value = box; u.uZ!.value = body.face.z - 0.036; u.uY!.value = body.face.eye; u.tDye!.value = dye.target.texture;
  const q = new Mesh(body.full, FRONT), sc = new Scene(), was = gl.getRenderTarget(), bg = gl.getClearColor(new Color()), al = gl.getClearAlpha(), auto = gl.autoClear;
  q.frustumCulled = false; sc.add(q); gl.autoClear = true; gl.setClearColor(0, 0); gl.setRenderTarget(t); gl.render(sc, FLAT); gl.setRenderTarget(was); gl.setClearColor(bg, al); gl.autoClear = auto; u.tDye!.value = null;
  return t;
}

const HEAD = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
`;
const SKIN = /* glsl */ `
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
`;
/**
 * What a hat does to what is under it. Hair and hood are pressed to the width of the brim where it sits, spring out
 * again below it, and are gone above it, so nothing ever pokes through and nobody goes bald at the edge.
 */
const HAT = /* glsl */ `
  uniform vec4 uHatAt, uHatUp, uHatR, uHatTail; uniform vec2 uHatBones; varying float vH;
  vec3 pressed(vec3 p, float face) {
    vH = -1.0; if (uHatAt.w < 0.5) return p; if (face > 0.5) { vH = min(dot(p - uHatAt.xyz, uHatUp.xyz) - uHatUp.w, -1e-4); return p; }
    vec4 b = step(uHatBones.x - 0.5, skinIndex) * step(skinIndex, vec4(uHatBones.y + 0.5)); float tail = dot(b, skinWeight); p += uHatTail.xyz * tail;
    vec3 v = p - uHatAt.xyz, back = vec3(0.0, -uHatUp.z, uHatUp.y); float h = dot(v, uHatUp.xyz), s = dot(v, back); vec2 q = vec2(v.x, s) / uHatR.xy;
    float l = length(q), most = 1.0 + max(abs(h) - uHatR.w, 0.0) * uHatR.z + (uHatAt.w > 1.5 ? 0.0 : tail * 9.0), at = (uHatAt.w > 1.5 ? 0.78 : 0.94) * most; vH = uHatAt.w > 1.5 ? h - uHatUp.w : h > 0.0 ? -h * 12.0 : h - 1e-4;
    if (l > at) { q *= (at + (most - at) * (1.0 - exp((at - l) / (most - at)))) / l; p = uHatAt.xyz + uHatUp.xyz * h + vec3(q.x * uHatR.x, 0.0, 0.0) + back * q.y * uHatR.y; }
    return p;
  }
`;
const WORN = SKIN.replace("#include <begin_vertex>", "vec3 transformed = pressed(position, aFace);");
/** Four taps of the sun's own view of him, softened only enough to be a clean line. */
export const SHADOW = /* glsl */ `
  uniform highp sampler2D tShadow; uniform float uShadowOn;
  float sunlit(vec4 s) {
    if (uShadowOn < 0.5) return 1.0;
    vec3 p = s.xyz / s.w * 0.5 + 0.5; if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
    vec2 t = 1.0 / vec2(textureSize(tShadow, 0)), f = fract(p.xy / t - 0.5), b = (floor(p.xy / t - 0.5) + 0.5) * t; float z = p.z - 0.0016;
    vec4 d = vec4(step(z, texture2D(tShadow, b).r), step(z, texture2D(tShadow, b + vec2(t.x, 0.0)).r), step(z, texture2D(tShadow, b + vec2(0.0, t.y)).r), step(z, texture2D(tShadow, b + t).r));
    return smoothstep(0.25, 0.75, mix(mix(d.x, d.y, f.x), mix(d.z, d.w, f.x), f.y));
  }
`;

export function skinInk(body: Body, dye: Dye, face: Texture | null, light: Light, box: Vector4, front: Texture | null = null) {
  const f = body.face, own = { tFringe: { value: front }, uFringe: { value: front ? 1 : 0 },
    /** The sun and the eye of whoever looks, as his own head sees them. */
    uFaceSun: { value: new Vector3(0, 0.5, 0.8) }, uFaceEye: { value: new Vector3(0, f.eye, 3) }, uFaceZ: { value: f.z - 0.002 }, uSee: { value: 0.5 }, uBall: { value: new Vector3(f.cx, f.eye + 0.03, f.z0 + 0.022) },
    uTips: { value: new Color("#8fe3c4") }, tDye: { value: dye.target.texture }, tFace: { value: face }, uFace: { value: box }, uFaceOn: { value: face ? 1 : 0 }, uFlash: { value: 0 }, uFlashCol: { value: new Color("#fff6e6") }, uGlow: { value: 0 }, uFade: { value: 1 },
    /** A hat: where it sits (and 1 if it presses, 2 if it also hides), its up and how far above it hair is gone, its half widths, how fast hair springs out below, how wide a band presses; how far a ponytail is let down (and how deep the shade under the brim is), and which bones it has. */
    // (A fresh Vector4 ends in 1, and that is a hat that presses: whoever wears nothing starts with noughts.)
    uHatAt: { value: new Vector4(0, 0, 0, 0) }, uHatUp: { value: new Vector4(0, 1, 0, 0) }, uHatR: { value: new Vector4(1, 1, 0, 0) }, uHatTail: { value: new Vector4(0, 0, 0, 0) }, uHatBones: { value: new Vector2(-2, -2) } };
  const fill = new ShaderMaterial({
    uniforms: { ...light.u, ...own }, side: DoubleSide,
    vertexShader: /* glsl */ `${HEAD}
      attribute float aFace; uniform mat4 uShadowM; varying vec2 vU; varying vec3 vN, vB, vE, vW; varying float vK; varying vec4 vS;
      ${HAT}
      void main(){
        vU = uv; vB = position; vK = aFace;
        ${WORN}
        vec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * objectNormal; vE = cameraPosition - w.xyz;
        vS = uShadowM * vec4(w.xyz + normalize(vN) * 0.012, 1.0);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${SHADOW}
      uniform sampler2D tDye, tFace, tFringe; uniform vec3 uSun, uLit, uShade, uRimTo, uRim, uFlashCol, uFaceSun, uFaceEye, uBall, uTips; uniform vec4 uFace, uAir; uniform float uFaceOn, uFlash, uGlow, uFringe, uFaceZ, uSee; uniform vec4 uHatTail;
      varying vec2 vU; varying vec3 vN, vB, vE, vW; varying float vK, vH; varying vec4 vS;
      bool inside(vec2 q) { return q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0; }
      void main(){
        if (vH > 0.0) discard;
        vec4 d = texture2D(tDye, vU); vec3 c = d.rgb * d.rgb; vec3 n = normalize(vN), e = normalize(vE); if (!gl_FrontFacing) n = -n;
        // Paint made for a grey room is a little dull out here.
        float skin = smoothstep(0.3, 0.42, d.a) * (1.0 - smoothstep(0.58, 0.7, d.a)), hair = smoothstep(0.75, 0.9, d.a);
        c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.12 - 0.12 * skin), 0.0);
        bool on = vK > 0.5; vec2 q = vec2((vB.x - uFace.x) / uFace.z + 0.5, (uFace.y - vB.y) / uFace.w);
        // Hair is lit as the round thing it covers, so the light falls on it in a few big shapes and not on every strand.
        vec3 from = vB - uBall; float far = length(from), ball = hair * (1.0 - smoothstep(0.1, 0.16, far)); from /= max(far, 0.001);
        float l = mix(dot(n, uSun), dot(from, uFaceSun), ball * 0.6), sun = mix(sunlit(vS), 1.0, ball), lit = smoothstep(0.02, 0.075, l + skin * 0.06);
        // A face is never shaded by its own small shapes. Only its turn from the light counts, and the hair that hangs before it.
        if (on) {
          lit = smoothstep(0.0, 0.05, l - 0.2); sun = 1.0;
          if (uFringe > 0.5) { vec2 by = clamp(vec2(uFaceSun.x, -uFaceSun.y) / max(uFaceSun.z, 0.3) * 0.0062, vec2(-0.0075), vec2(0.0075)) / uFace.zw, h = q + by; if (inside(h)) sun = 1.0 - smoothstep(0.35, 0.65, texture2D(tFringe, vec2(h.x, 1.0 - h.y)).r); }
        }
        // The brim of a hat keeps the sun off the hair and the brow right under it.
        if (uHatTail.w > 0.0) sun *= 1.0 - smoothstep(-0.0011, 0.0011, vH + uHatTail.w - 0.0035 * sin(vB.x * 95.0 + 0.8) * (on ? 0.4 : 1.0));
        lit *= sun * (1.0 - step(vK, -0.5));
        c = mix(c, c * 0.5 + uTips * 0.5, ball * 0.3 * smoothstep(0.1, -0.45, from.y));
        float under = smoothstep(0.35, 0.95, -n.y) * 0.35 * (on ? 0.4 : 1.0);
        vec3 shade = c * uShade * (1.0 - under);
        // Skin never goes as dark as cloth: light gets into it, and reddens where the shade begins.
        vec3 flesh = c * mix(uShade, vec3(1.02, 0.70, 0.66), 0.62) * 1.04 * (1.0 - under);
        shade = mix(shade, flesh, skin);
        vec3 o = mix(shade, c * uLit, lit);
        o = mix(o, c * vec3(1.4, 0.84, 0.68), skin * lit * (1.0 - lit) * 2.6);
        // Hair catches the sky in one bent band, broken where the strands part.
        if (hair > 0.5) {
          vec3 eh = normalize(uFaceEye - vB); float w = atan(from.x, from.z + 0.25), band;
          if (ball > 0.4) {
            float z1 = abs(fract(w * 3.1 + 0.13) - 0.5), z2 = abs(fract(w * 8.3 + 0.4) - 0.5), y = from.y - 0.34 - 0.3 * clamp(eh.y, -0.3, 0.6), low = 0.02 - 0.12 * z1 * z2 * 4.0 - 0.03 * z2, top = 0.07 + 0.03 * z1 - 0.05 * z2;
            vec2 to = normalize(eh.xz * 0.7 + normalize(uFaceSun.xz + 1e-4) * 0.45); float side = smoothstep(0.35, 0.42, dot(normalize(from.xz), to) - 0.12 * z2);
            band = smoothstep(low, low + 0.012, y) * (1.0 - smoothstep(top - 0.012, top, y)) * side;
            float s1 = abs(fract(w * 5.3 + 0.27) - 0.5), s2 = abs(fract(w * 11.9 + 0.7) - 0.5); band = max(band, 0.34 * smoothstep(0.455, 0.47, max(s1, s2 * 0.985)) * smoothstep(low - 0.34 * z2 - 0.1, low - 0.34 * z2, y) * (1.0 - smoothstep(low - 0.01, low, y)) * side);
          } else { float up = dot(normalize(n + vec3(0.0, 0.12 * sin(vU.x * 190.0), 0.0)), normalize(uSun * 0.5 + e * 0.35 + vec3(0.0, 0.75, 0.0))); band = smoothstep(0.86, 0.87, up) * (1.0 - smoothstep(0.9, 0.91, up)); }
          float white = smoothstep(0.1, 0.5, dot(c, vec3(0.2126, 0.7152, 0.0722))); vec3 shine = mix(c * 1.75 + 0.02, uTips * (0.5 + 0.35 * white), 0.62 * (1.0 - 0.8 * white));
          o = mix(o, shine * (0.35 + 0.65 * lit), band * 0.9 * (1.0 - step(vK, -0.5)));
        }
        // The drawn face lies on the front of his head, and shows a little through hair that hangs before it.
        if (uFaceOn > 0.5) {
          float much = on ? 1.0 : 0.0;
          if (!on && hair > 0.5 && vB.z > uFaceZ - 0.012) { vec3 r = normalize(vB - uFaceEye); if (r.z < -0.35) { vec3 p = vB + r * ((uFaceZ - vB.z) / r.z); q = vec2((p.x - uFace.x) / uFace.z + 0.5, (uFace.y - p.y) / uFace.w); much = uSee; } }
          if (much > 0.0 && inside(q)) { vec4 f = texture2D(tFace, q); vec3 fc = f.rgb / max(f.a, 0.004); o = mix(o, fc * fc * mix(mix(uShade, vec3(1.0, 0.82, 0.8), 0.5), vec3(1.04, 1.02, 1.0), lit), f.a * much); }
        }
        float edge = 1.0 - max(dot(n, e), 0.0), rim = smoothstep(0.43, 0.52, edge * (0.5 + 0.85 * max(dot(n, uRimTo), 0.0))) * smoothstep(-0.05, 0.3, dot(n, uRimTo));
        o = mix(o, o * 0.42 + uRim * (0.42 + 0.68 * sqrt(max(c, 0.0))), rim * (on ? 0.5 : 0.85 * (1.0 - ball * (1.0 - smoothstep(0.55, 0.8, 1.0 - dot(from, normalize(uFaceEye - vB)))))));
        // Bright colours lean over instead of burning out.
        float top = max(max(o.r, o.g), o.b); if (top > 0.8) { float to = 0.8 + 0.2 * (1.0 - exp((0.8 - top) / 0.2)); float x = (top - to) * 0.24; o = o * to / top + x * vec3(0.15 * step(o.r, o.b), o.r > o.b ? 0.9 : 0.6, 0.3); }
        o = mix(o, uAir.rgb, uAir.a);
        o = mix(o, uFlashCol, uFlash) + c * uGlow;
        gl_FragColor = vec4(o, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const line = new ShaderMaterial({
    uniforms: { ...light.u, ...own, uWide: { value: 1 } }, side: BackSide,
    vertexShader: /* glsl */ `${HEAD}
      attribute float aFace; uniform vec2 uPx; uniform float uWide; uniform sampler2D tDye; varying vec3 vC;
      ${HAT}
      void main(){
        ${WORN}
        vec4 d = texture2D(tDye, uv); vC = d.rgb * d.rgb; float skin = smoothstep(0.3, 0.42, d.a) * (1.0 - smoothstep(0.58, 0.7, d.a));
        vec4 p = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); vec3 n = mat3(projectionMatrix) * normalize(normalMatrix * objectNormal);
        float px = uWide * mix(1.0, 0.72, skin); vec2 k = normalize(n.xy + 1e-5) * px / uPx * 2.0;
        p.xy += k * p.w; p.z += 0.0006 * p.w; gl_Position = p;
      }`,
    fragmentShader: /* glsl */ `uniform vec3 uInk; uniform vec4 uAir; uniform vec3 uFlashCol; uniform float uFlash; varying vec3 vC; varying float vH;
      void main(){ if (vH > 0.0) discard; vec3 o = mix(uInk, vC * 0.16, 0.45); o = mix(o, uAir.rgb, uAir.a); o = mix(o, uFlashCol * 0.4, uFlash * 0.6); gl_FragColor = vec4(o, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return { fill, line, own };
}

/** The sun's own view of whoever stands in the middle: one small picture of depths a frame. */
export class Shadow {
  readonly target: WebGLRenderTarget;
  private readonly cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  readonly material = new ShaderMaterial({ side: DoubleSide, colorWrite: false, vertexShader: `${HEAD} void main(){ ${SKIN} gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); }`, fragmentShader: `void main(){ gl_FragColor = vec4(1.0); }` });
  constructor(size = 1024) {
    const d = new DepthTexture(size, size);
    this.target = new WebGLRenderTarget(size, size, { minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: d });
  }
  /** Has the paint for the shadow mixed before it is needed. */
  mix(gl: WebGLRenderer, m: Mesh, cam: Camera): Material { const was = m.material, rt = gl.getRenderTarget(); m.material = this.material; gl.setRenderTarget(this.target); gl.compile(m, cam); gl.setRenderTarget(rt); m.material = was; return this.material; }
  /** Draws only what stands on the given layer. */
  render(gl: WebGLRenderer, scene: Object3D, light: Light, at: Vector3, size: number, layer: number) {
    const c = this.cam, s = light.u.uSun.value;
    c.left = c.bottom = -size; c.right = c.top = size; c.near = 0.1; c.far = size * 8; c.updateProjectionMatrix();
    c.position.copy(at).addScaledVector(s, size * 4); c.lookAt(at); c.updateMatrixWorld(true); c.layers.set(layer);
    light.u.uShadowM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const sc = scene as Scene, was = sc.overrideMaterial, rt = gl.getRenderTarget(), bg = sc.background;
    sc.overrideMaterial = this.material; sc.background = null; light.u.uShadowOn.value = 0;
    gl.setRenderTarget(this.target); gl.clear(true, true, false); gl.render(sc, c); gl.setRenderTarget(rt);
    sc.overrideMaterial = was; sc.background = bg; light.u.tShadow.value = this.target.depthTexture; light.u.uShadowOn.value = 1;
  }
}
