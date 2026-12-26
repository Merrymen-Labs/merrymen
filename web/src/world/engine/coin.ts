/**
 * COINS. Nobody has the right to invent a logo for somebody's token, so a coin shows its letters, on a colour and a cut
 * pattern grown from its address: the same coin looks the same everywhere, and two coins with one name do not. Dollars
 * are gold, and whatever is only practice is made of wood.
 */
import { BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, LinearMipmapLinearFilter, Mesh, ShaderMaterial, SRGBColorSpace } from "three";
import type { Light } from "./ink";
import { inkLine, type Air } from "./paper";
import { seeded } from "./shape";

export type CoinLook = { tag: string; seed: string; kind?: "coin" | "usd"; wood?: boolean };
/** Face, rim, and the darker tone the pattern is cut in. None of them is the red of Stop. */
const COLOURS: [string, string, string][] = [
  ["#2f9e73", "#ffd76a", "#1f7a5a"], ["#4a63d8", "#ffe08a", "#354abb"], ["#8a55cf", "#ffd76a", "#6c3db0"], ["#e07a3a", "#ffe9b0", "#c05f26"], ["#2c93b8", "#ffe08a", "#1d7597"], ["#d8609a", "#ffe9b0", "#b84780"],
  ["#5f8f34", "#ffe08a", "#477220"], ["#c99326", "#fff0c4", "#a97612"], ["#3d4a7c", "#ffcf6a", "#2c3763"], ["#b06a4a", "#ffe0a0", "#8d4f33"], ["#38a39a", "#fff0c4", "#25827a"], ["#7a4a6e", "#ffc98a", "#5f3555"],
];
export const hashOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };
export const coinColours = (seed: string) => COLOURS[hashOf(seed) % COLOURS.length]!;
/** The page's own display letters, whatever the bundler has called them. */
const letters = () => { const f = typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue("--font-rakkas").trim(); return `${f ? f + ", " : ""}"Rakkas", "Arial Black", sans-serif`; };

/** One side of a coin, `px` wide. */
export function drawCoin(g: CanvasRenderingContext2D, px: number, c: CoinLook) {
  const h = hashOf(c.seed || c.tag), r = seeded(h % 9973), usd = c.kind === "usd", [face, , cut] = usd ? ["#ffc53a", "#ffe9a0", "#eda51f"] : coinColours(c.seed || c.tag), base = c.wood ? "#c89161" : face, dark = c.wood ? "#a87247" : cut, R = px / 2;
  g.save(); g.fillStyle = base; g.fillRect(0, 0, px, px); g.translate(R, R); g.fillStyle = dark; g.strokeStyle = dark;
  if (c.wood) { g.lineWidth = px * 0.012; for (let i = 1; i < 9; i++) { g.beginPath(); g.ellipse(px * 0.05, -px * 0.03, i * px * 0.066, i * px * 0.06, 0.4, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(px * 0.05, -px * 0.03); g.lineTo(px * 0.46, px * 0.2); g.stroke(); }
  else {
    // Six patterns, turned and counted by the address.
    const k = h % 6, n = 5 + ((h >>> 5) % 5), turn = r() * 6.283; g.rotate(turn);
    if (k === 0) for (let i = 0; i < n * 2; i += 2) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 1.1, (i / (n * 2)) * 6.2832, ((i + 1) / (n * 2)) * 6.2832); g.fill(); }
    else if (k === 1) for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * 6.2832); g.beginPath(); g.ellipse(R * 0.56, 0, R * 0.34, R * 0.15, 0, 0, 7); g.fill(); g.restore(); }
    else if (k === 2) { g.lineWidth = px * 0.05; for (let i = -4; i < 5; i++) { g.beginPath(); for (let x = -R; x <= R; x += px / 24) g.lineTo(x, i * px * 0.13 + Math.sin(x / (px * 0.06)) * px * 0.022); g.stroke(); } }
    else if (k === 3) for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) { g.beginPath(); g.arc((x + (y % 2 ? 0.5 : 0)) * px * 0.13, y * px * 0.115, px * 0.028, 0, 7); g.fill(); }
    else if (k === 4) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.2832, q = i % 2 ? R * 0.5 : R * 0.86; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); }
    else { g.lineWidth = px * 0.035; for (let i = 1; i < 5; i++) { g.beginPath(); g.arc(0, 0, i * px * 0.095, 0, 7); g.stroke(); } }
    g.rotate(-turn);
  }
  const t = usd ? "$" : (c.tag.replace(/^\$/, "").trim() || "?").slice(0, 7), big = usd ? 0.86 : [0, 0.66, 0.6, 0.48, 0.4, 0.34, 0.3, 0.27][t.length]!; let size = big * px;
  g.font = `400 ${size}px ${letters()}`; const w = g.measureText(t).width, room = px * 0.8; if (w > room) { size *= room / w; g.font = `400 ${size}px ${letters()}`; }
  g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round"; const m = g.measureText(t), y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  g.lineWidth = px * 0.055; g.strokeStyle = c.wood ? "#5f3a22" : "#120f12"; if (!c.wood) g.strokeText(t, 0, y); g.fillStyle = c.wood ? "#5f3a22" : usd ? "#fff6d8" : "#fff6e6"; g.fillText(t, 0, y); g.restore();
}

const pics = new Map<string, { tex: CanvasTexture; n: number }>();
function picture(c: CoinLook, px: number) {
  const key = [c.kind, c.wood ? 1 : 0, c.tag, c.seed, px].join("|"), old = pics.get(key); if (old) { old.n++; return { key, tex: old.tex }; }
  const e = document.createElement("canvas"); e.width = e.height = px; const g = e.getContext("2d")!, tex = new CanvasTexture(e); tex.colorSpace = SRGBColorSpace; tex.minFilter = LinearMipmapLinearFilter; tex.anisotropy = 8;
  drawCoin(g, px, c); pics.set(key, { tex, n: 1 });
  // The letters may still be on their way: draw once more when they are here.
  void document.fonts?.load(`400 60px ${letters()}`, c.tag || "$").then((f) => { if (!f.length || !pics.has(key)) return; g.clearRect(0, 0, px, px); drawCoin(g, px, c); tex.needsUpdate = true; }).catch(() => undefined);
  return { key, tex };
}

/** One wheel for every coin: a flat face on each side in a raised rim. Radius 1. */
let wheel: BufferGeometry | null = null;
function geometry() {
  if (wheel) return wheel; const N = 44, T = 0.105, line: [number, number, number, number, number][] = [[0, T, 0, 1, 0], [0.8, T, 0, 1, 0], [0.8, T, -0.8, 0.6, 1], [0.86, T + 0.05, -0.5, 0.86, 1], [0.95, T + 0.05, 0.3, 0.95, 1], [1, T, 0.85, 0.52, 1], [1, 0, 1, 0, 1], [1, -T, 0.85, -0.52, 1], [0.95, -T - 0.05, 0.3, -0.95, 1], [0.86, -T - 0.05, -0.5, -0.86, 1], [0.8, -T, -0.8, -0.6, 1], [0.8, -T, 0, -1, 2], [0, -T, 0, -1, 2]];
  const p: number[] = [], n: number[] = [], s: number[] = [], k: number[] = [], ix: number[] = [], L = line.length;
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); for (const [r, z, nr, nz, kind] of line) { p.push(c * r, d * r, z); n.push(c * nr, d * nr, nz); const q = Math.max(0, (r - 0.84) / 0.16), l = Math.hypot(q, 1 - q * 0.6); s.push((c * q) / l, (d * q) / l, (Math.sign(z) * (1 - q * 0.6)) / l); k.push(kind); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < L - 1; j++) { const a = i * L + j, b = a + 1, c = a + L, d = c + 1; if (j === 1 || j === 10) continue; ix.push(a, b, c, b, d, c); }
  const g = (wheel = new BufferGeometry()); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3)); g.setAttribute("aSoft", new BufferAttribute(new Float32Array(s), 3)); g.setAttribute("aSway", new BufferAttribute(new Float32Array(p.length / 3), 1)); g.setAttribute("aKind", new BufferAttribute(new Float32Array(k), 1)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}

export class Coin {
  /** Its faces look along z. Scale it for its size: 1 is a radius of one body height. */
  readonly root = new Group();
  private readonly fill: ShaderMaterial; private readonly line: ShaderMaterial; private key: string;
  constructor(light: Light, air: Air, public look: CoinLook, size = 0.09, px = 256, ink = 1.6) {
    const pic = picture(look, px), rim = look.wood ? "#8f5b38" : look.kind === "usd" ? "#ffc53a" : coinColours(look.seed || look.tag)[1]; this.key = pic.key;
    this.fill = new ShaderMaterial({
      uniforms: { ...light.u, uGrey: air.u.uGrey, tFace: { value: pic.tex }, uEdge: { value: new Color(rim) }, uMetal: { value: look.wood ? 0 : 1 }, uFlash: { value: 0 }, uFade: { value: 1 } }, transparent: false,
      vertexShader: /* glsl */ `attribute float aKind; varying vec2 vU; varying float vK; varying vec3 vN, vE; void main(){ vK = aKind; vU = position.xy / 1.62 * vec2(aKind > 1.5 ? -1.0 : 1.0, 1.0) + 0.5; vec4 w = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform sampler2D tFace; uniform vec3 uEdge, uSun, uLit, uShade, uRimTo, uRim; uniform float uMetal, uFlash, uGrey, uFade; varying vec2 vU; varying float vK; varying vec3 vN, vE;
        void main(){ vec3 n = normalize(vN), e = normalize(vE); if (dot(n, e) < 0.0) n = -n; vec3 c = vK > 0.5 && vK < 1.5 ? uEdge : texture2D(tFace, vU).rgb; float l = dot(n, uSun);
          vec3 o = mix(c * uShade, c * uLit, smoothstep(-0.02, 0.06, l));
          float face = vK > 0.5 && vK < 1.5 ? 1.0 : 0.0; vec3 h = normalize(uSun + e); float s = pow(max(dot(n, h), 0.0), 26.0); o += uMetal * (0.12 + 0.88 * face) * vec3(1.0, 0.93, 0.72) * (smoothstep(0.42, 0.5, s) * 0.5 + 0.2 * smoothstep(0.1, 0.14, s));
          float g = fract((vU.x + vU.y * 0.55) * 0.5 + n.x * 1.7 + n.y * 0.7); o += uMetal * vec3(1.0, 0.95, 0.8) * (smoothstep(0.03, 0.05, g) - smoothstep(0.13, 0.15, g) + 0.7 * (smoothstep(0.18, 0.19, g) - smoothstep(0.21, 0.22, g))) * mix(0.22, 0.34, face) * smoothstep(0.02, 0.2, length(n.xy));
          o += uRim * pow(1.0 - max(dot(n, e), 0.0), 3.0) * smoothstep(0.0, 0.5, dot(n, uRimTo)) * 0.6; float y = dot(o, vec3(0.2126, 0.7152, 0.0722)); o = mix(o, vec3(y), uGrey); o = mix(o, vec3(1.0), uFlash); gl_FragColor = vec4(o * uFade, uFade);
          #include <colorspace_fragment>
        }`,
    });
    this.line = inkLine(light, air, ink); this.line.side = BackSide; const g = geometry(), a = new Mesh(g, this.fill), b = new Mesh(g, this.line); a.frustumCulled = b.frustumCulled = false; this.root.add(a, b); this.root.scale.setScalar(size);
  }
  flash(k: number) { this.fill.uniforms.uFlash!.value = k; }
  dispose() { this.fill.dispose(); this.line.dispose(); this.root.removeFromParent(); const p = pics.get(this.key); if (p && --p.n <= 0) { p.tex.dispose(); pics.delete(this.key); } }
}
