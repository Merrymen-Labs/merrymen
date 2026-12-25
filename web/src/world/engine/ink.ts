/**
 * HOW HE IS DRAWN: flat colour, one clean edge of shade, a line of light down one side, and ink round him.
 *
 * The paint is mixed once. A look says which colour each region of the clothes should be; `Dye` bakes the
 * painted folds and those colours into one picture on the graphics card, so drawing him costs one look-up
 * however strange the outfit. Its fourth channel says what the paint is on: skin, hair, or anything else.
 */
import {
  AlwaysDepth, BackSide, Color, DepthTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4,
  WebGLRenderTarget, type Object3D, type Texture, type WebGLRenderer,
} from "three";
import type { Body } from "./body";

/** Colours for the seven regions that can be dyed. A missing one keeps the painted colour. */
export type Dyes = { hair?: string; tips?: string; skin?: string; cloth?: string; accent?: string; legs?: string; light?: string };
const ORDER = ["hair", "tips", "skin", "cloth", "accent", "legs", "light"] as const;

const ONE = new PlaneGeometry(2, 2);
const FLAT = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

export class Dye {
  readonly target: WebGLRenderTarget;
  private readonly m: ShaderMaterial;
  private readonly scene = new Scene();
  constructor(size: number) {
    this.target = new WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 4 });
    this.m = new ShaderMaterial({
      uniforms: { tPaint: { value: null }, tParts: { value: null }, uRef: { value: Array.from({ length: 8 }, () => new Vector4()) }, uCol: { value: Array.from({ length: 8 }, () => new Vector4()) } },
      depthTest: false, depthWrite: false, depthFunc: AlwaysDepth, blending: NoBlending,
      vertexShader: /* glsl */ `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tPaint, tParts; uniform vec4 uRef[8], uCol[8]; varying vec2 vU;
        const vec3 L = vec3(0.2126, 0.7152, 0.0722);
        void main(){
          vec3 p = texture2D(tPaint, vU).rgb, m = texture2D(tParts, vU).rgb, o = vec3(0.0); float y = dot(p, L);
          float w[8];
          w[0] = (1.0-m.r)*(1.0-m.g)*(1.0-m.b); w[1] = m.r*(1.0-m.g)*(1.0-m.b); w[2] = m.r*m.g*(1.0-m.b); w[3] = (1.0-m.r)*m.g*(1.0-m.b);
          w[4] = (1.0-m.r)*(1.0-m.g)*m.b; w[5] = (1.0-m.r)*m.g*m.b; w[6] = m.r*(1.0-m.g)*m.b; w[7] = m.r*m.g*m.b;
          for (int i = 0; i < 8; i++) {
            // The folds are how much lighter or darker the paint is than its own middle; the new colour takes them over, a little softer.
            float k = y / uRef[i].x; k = k < 1.0 ? pow(max(k, 0.02), uRef[i].y) : 1.0 + (k - 1.0) * uRef[i].z;
            vec3 c = uCol[i].rgb * min(k, 2.4); float over = max(max(c.r, c.g), c.b); if (over > 1.0) c = mix(c / over, vec3(1.0), min(0.6, (over - 1.0) * 0.5));
            o += w[i] * mix(p, c, uCol[i].a);
          }
          gl_FragColor = vec4(sqrt(clamp(o, 0.0, 1.0)), clamp(w[3] * 0.5 + (w[1] + w[2]) * 1.0, 0.0, 1.0));
        }`,
    });
    const q = new Mesh(ONE, this.m);
    q.frustumCulled = false;
    this.scene.add(q);
  }
  mix(gl: WebGLRenderer, body: Body, dyes: Dyes) {
    const u = this.m.uniforms, ref = u.uRef!.value as Vector4[], col = u.uCol!.value as Vector4[], c = new Color();
    u.tPaint!.value = body.paint; u.tParts!.value = body.parts;
    for (let i = 0; i < 8; i++) {
      const want = i ? dyes[ORDER[i - 1]!] : undefined, r = body.ref[i]!;
      // Dark paint has little room for folds and its ratios run wild, so it is trusted less.
      ref[i]!.set(Math.max(r[0], 0.004), r[0] < 0.06 ? 0.45 : 0.72, r[0] < 0.06 ? 0.18 : 0.55, 0);
      if (want) { c.set(want); col[i]!.set(c.r, c.g, c.b, 1); } else col[i]!.set(0, 0, 0, 0);
    }
    const was = gl.getRenderTarget(), auto = gl.autoClear;
    gl.autoClear = true; gl.setRenderTarget(this.target); gl.render(this.scene, FLAT); gl.setRenderTarget(was); gl.autoClear = auto;
  }
  dispose() { this.target.dispose(); this.m.dispose(); }
}

/** The light everything in the world stands in. One object, shared by every material, changed in one place. */
export class Light {
  readonly u = {
    /** Towards the sun, in the world. */
    uSun: { value: new Vector3(-0.45, 0.62, 0.64).normalize() },
    uLit: { value: new Color(1.24, 1.17, 1.08) },
    /** What shade does to a colour: multiplied, so black stays black. */
    uShade: { value: new Color("#a897d6") },
    /** The line of light on the far side. */
    uRimTo: { value: new Vector3(0.7, 0.35, -0.62).normalize() },
    uRim: { value: new Color("#ffb27a") },
    uInk: { value: new Color("#1a1020") },
    /** Everything is washed a little towards this: evening, night, a lamp. */
    uAir: { value: new Vector4(1, 0.5, 0.35, 0) },
    tShadow: { value: null as Texture | null },
    uShadowM: { value: new Matrix4() },
    uShadowOn: { value: 0 },
    uPx: { value: new Vector2(1, 1) },
  };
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

export function skinInk(body: Body, dye: Dye, face: Texture | null, light: Light, box: Vector4) {
  const own = { tDye: { value: dye.target.texture }, tFace: { value: face }, uFace: { value: box }, uFaceOn: { value: face ? 1 : 0 }, uFlash: { value: 0 }, uFlashCol: { value: new Color("#fff6e6") }, uGlow: { value: 0 }, uFade: { value: 1 } };
  const fill = new ShaderMaterial({
    uniforms: { ...light.u, ...own }, side: DoubleSide,
    vertexShader: /* glsl */ `${HEAD}
      uniform mat4 uShadowM; varying vec2 vU; varying vec3 vN, vB, vE, vW; varying float vF; varying vec4 vS;
      void main(){
        vU = uv; vB = position; vF = normal.z;
        ${SKIN}
        vec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * objectNormal; vE = cameraPosition - w.xyz;
        vS = uShadowM * vec4(w.xyz + normalize(vN) * 0.012, 1.0);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${SHADOW}
      uniform sampler2D tDye, tFace; uniform vec3 uSun, uLit, uShade, uRimTo, uRim, uFlashCol; uniform vec4 uFace, uAir; uniform float uFaceOn, uFlash, uGlow;
      varying vec2 vU; varying vec3 vN, vB, vE, vW; varying float vF; varying vec4 vS;
      void main(){
        vec4 d = texture2D(tDye, vU); vec3 c = d.rgb * d.rgb; vec3 n = normalize(vN), e = normalize(vE); if (!gl_FrontFacing) n = -n;
        // Paint made for a grey room is a little dull out here.
        c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.14), 0.0);
        float skin = smoothstep(0.3, 0.42, d.a) * (1.0 - smoothstep(0.58, 0.7, d.a)), hair = smoothstep(0.75, 0.9, d.a);
        float l = dot(n, uSun), lit = smoothstep(0.02, 0.075, l + skin * 0.1), sun = sunlit(vS);
        // The face keeps its light: a cast shadow falls on it only from hair and hat, not from its own nose.
        lit *= sun;
        vec3 deep = uShade * mix(vec3(1.0), vec3(1.16, 0.98, 0.93), skin);
        float under = smoothstep(0.35, 0.95, -n.y) * 0.35;
        vec3 shade = c * deep * (1.0 - under);
        // Skin never goes as dark as cloth: light gets into it.
        shade = mix(shade, c * uLit * vec3(0.98, 0.86, 0.84), skin * 0.34);
        vec3 o = mix(shade, c * uLit, lit);
        // Hair catches the sky in one bent band.
        float up = dot(normalize(n + vec3(0.0, 0.12 * sin(vU.x * 190.0) , 0.0)), normalize(uSun * 0.5 + e * 0.35 + vec3(0.0, 0.75, 0.0)));
        o += hair * smoothstep(0.80, 0.83, up) * (1.0 - smoothstep(0.885, 0.915, up)) * (0.012 + 0.9 * c) * (0.25 + 0.75 * lit);
        // The drawn face, projected from the front onto skin that looks forward.
        if (uFaceOn > 0.5) {
          vec2 q = vec2((vB.x - uFace.x) / uFace.z + 0.5, (uFace.y - vB.y) / uFace.w);
          if (vF > 0.12 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && skin > 0.05) {
            vec4 f = texture2D(tFace, q); vec3 fc = f.rgb / max(f.a, 0.001);
            o = mix(o, fc * fc * mix(uShade * 1.25 + 0.12, vec3(1.0), max(lit, 0.35)), f.a * skin);
          }
        }
        float edge = 1.0 - max(dot(n, e), 0.0), rim = smoothstep(0.52, 0.62, edge * (0.55 + 0.75 * max(dot(n, uRimTo), 0.0))) * smoothstep(-0.05, 0.3, dot(n, uRimTo));
        o = mix(o, o * 0.45 + uRim * (0.35 + 0.65 * sqrt(max(c, 0.0))), rim * 0.75);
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
      uniform vec2 uPx; uniform float uWide; uniform sampler2D tDye; varying vec3 vC;
      void main(){
        ${SKIN}
        vec4 d = texture2D(tDye, uv); vC = d.rgb * d.rgb; float skin = smoothstep(0.3, 0.42, d.a) * (1.0 - smoothstep(0.58, 0.7, d.a));
        vec4 p = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); vec3 n = mat3(projectionMatrix) * normalize(normalMatrix * objectNormal);
        float px = uWide * mix(1.0, 0.72, skin); vec2 k = normalize(n.xy + 1e-5) * px / uPx * 2.0;
        p.xy += k * p.w; p.z += 0.0006 * p.w; gl_Position = p;
      }`,
    fragmentShader: /* glsl */ `uniform vec3 uInk; uniform vec4 uAir; uniform vec3 uFlashCol; uniform float uFlash; varying vec3 vC;
      void main(){ vec3 o = mix(uInk, vC * 0.16, 0.45); o = mix(o, uAir.rgb, uAir.a); o = mix(o, uFlashCol * 0.4, uFlash * 0.6); gl_FragColor = vec4(o, 1.0);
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
