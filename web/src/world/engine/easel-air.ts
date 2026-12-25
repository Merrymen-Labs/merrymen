/**
 * WHAT HANGS IN THE AIR OF A PAINTED PICTURE: fireflies, leaves and embers about somebody, and the light round a lamp or a
 * star. On the graphics card these are tiny things that work out their own place (`worn-air.ts`, `glow` in `paper.ts`);
 * here the same sums are done once and a pen draws them, some behind whoever stands there and some before them.
 */
import { Color, Matrix4, Vector3, type InstancedBufferGeometry, type Mesh, type Object3D, type PerspectiveCamera, type ShaderMaterial, type Vector4 } from "three";
import { ss } from "./easel-ink";

type U = Record<string, { value: unknown }>;
/** Where it is on the view, in points of the page; how far from whoever looks; and how the pen draws it. */
export type Speck = { x: number; y: number; far: number; draw(g: CanvasRenderingContext2D): void };
type View = { cam: PerspectiveCamera; page: { w: number; h: number } };

const P = new Vector3(), Q = new Vector3(), V = new Vector3(), A = new Matrix4(), B = new Matrix4(), fract = (x: number) => x - Math.floor(x);
const ink = (c: Color, a = 1) => { const s = c.clone().convertLinearToSRGB(), n = (x: number) => Math.round(255 * Math.min(1, Math.max(0, x))); return `rgba(${n(s.r)},${n(s.g)},${n(s.b)},${Math.min(1, Math.max(0, a)).toFixed(3)})`; };
const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, Math.max(0.2, r), 0, 7); g.fill(); };
/** A point of the world on the view, with how many points one body height takes there. */
function seenAt(o: View, w: Vector3) { const far = V.copy(w).applyMatrix4(o.cam.matrixWorldInverse).z * -1; Q.copy(w).project(o.cam); return { x: ((Q.x + 1) / 2) * o.page.w, y: ((1 - Q.y) / 2) * o.page.h, far, unit: ((o.page.h / 2) * o.cam.projectionMatrix.elements[5]!) / Math.max(0.05, far) }; }

function about(m: Mesh, o: View): Speck[] {
  const u = (m.material as ShaderMaterial).uniforms as U, g = m.geometry as InstancedBufferGeometry, K = g.getAttribute("iK").array, W = g.getAttribute("iQ").array, all: Speck[] = [], time = u.uTime!.value as number, lag = u.uLag!.value as Vector3, wind = u.uWind!.value as Vector3, [a0, b0, c0] = [u.uA!.value as Color, u.uB!.value as Color, u.uC!.value as Color], shown = u.uSeen!.value as number, e = m.matrixWorld.elements, S = Math.hypot(e[0]!, e[1]!, e[2]!);
  const kind = g.getAttribute("position").count > 4 ? "leaves" : (m.material as ShaderMaterial).vertexShader.includes("uWind * l * l") ? "embers" : "fireflies";
  for (let i = 0; i < g.instanceCount; i++) {
    const kx = K[i * 4]!, ky = K[i * 4 + 1]!, kz = K[i * 4 + 2]!, kw = K[i * 4 + 3]!, qx = W[i * 4]!, qy = W[i * 4 + 1]!, qz = W[i * 4 + 2]!, qw = W[i * 4 + 3]!, t = time + qy * 60; let a = kx * 6.28318, size = 0, much = 1; const c = new Color();
    if (kind === "fireflies") { a += t * 0.1 * (qx > 0.5 ? 1 : -1); const r = 0.25 + 0.13 * kz; P.set(Math.cos(a) * r + Math.sin(t * 0.7 + qz * 9) * 0.055, -0.36 + 0.86 * ky + 0.0385 * Math.sin(t * 0.9 + kw * 9), Math.sin(a) * r * 0.8 + 0.04 + Math.cos(t * 0.6) * 0.055); much = ss(-0.35, 0.55, Math.sin(t * (1.1 + 0.8 * kw))); c.copy(kw >= 0.72 ? b0 : a0); size = (0.036 + 0.014 * qw) * (0.75 + 0.25 * much); }
    else if (kind === "leaves") { const l = fract(ky + time * (0.05 + 0.022 * kw)); a += l * 5.2 + 0.4 * Math.sin(t * 0.8); const r = 0.24 + 0.12 * kz + 0.05 * Math.sin(t); P.set(Math.cos(a) * r, 0.56 - 1.02 * l + 0.03 * Math.sin(t * 2.3), Math.sin(a) * r * 0.85); much = ss(0, 0.07, l) * (1 - ss(0.9, 1, l)); c.copy(kw < 0.4 ? a0 : kw < 0.72 ? b0 : c0); size = 0.034 * qw * much; }
    else { const l = fract(ky + time * (0.13 + 0.1 * kw)); a += 0.9 * Math.sin(t * 0.7); const r = (0.16 + 0.17 * kz) * (1 - 0.35 * l), s = 0.022 * (0.4 + l), up = l * l * 0.22; P.set(Math.cos(a) * r + Math.sin(t * 3.1) * s + wind.x * up, -0.47 + 1.12 * l + wind.y * up, Math.sin(a) * r * 0.8 + Math.cos(t * 2.6) * s + wind.z * up); much = ss(0, 0.06, l) * (1 - l * l); c.copy(a0).lerp(b0, l); size = 0.018 * qw * (1 - 0.55 * l) * ss(0, 0.06, l) * (0.8 + 0.2 * Math.sin(t * 17)); }
    P.addScaledVector(lag, -(0.35 + 0.65 * kz)).applyMatrix4(m.matrixWorld); const at = seenAt(o, P), r = size * shown * S * at.unit; if (much < 0.02 || r < 0.3) continue; const { x, y } = at;
    if (kind === "fireflies") { const heart = c.clone().lerp(new Color(1, 0.99, 0.9), 0.8); all.push({ ...at, draw: (p) => { disc(p, x, y, r * 0.93, ink(c, 0.17 * much)); disc(p, x, y, r * 0.46, ink(c, 0.34 * much)); disc(p, x, y, r * 0.2, ink(heart, much)); } }); }
    else if (kind === "embers") { const turn = Math.sin(t * 2) * 1.2, heart = new Color(1, 0.93, 0.62), kite = (p: CanvasRenderingContext2D, s: number, fill: string) => { p.fillStyle = fill; p.beginPath(); for (let j = 0; j < 4; j++) p.lineTo(x + Math.cos(turn + (j * Math.PI) / 2) * s, y - Math.sin(turn + (j * Math.PI) / 2) * s); p.closePath(); p.fill(); }; all.push({ ...at, draw: (p) => { kite(p, r * 0.93, ink(c, much)); kite(p, r * 0.42, ink(heart, much)); } }); }
    else {
      // A leaf turns over as it falls: its outline is turned the same way, and its vein with it.
      A.makeRotationAxis(V.set(qx - 0.5, 0.75, qz - 0.5).normalize(), t * 1.9).multiply(B.makeRotationX(0.5 + Math.sin(t * 1.4))); const of = g.getAttribute("position").array, pts: [number, number][] = [], put = (j: number): [number, number] => { V.set(of[j * 3]!, of[j * 3 + 1]!, of[j * 3 + 2]!).applyMatrix4(A); return [x + V.x * r, y - V.y * r]; }; for (let j = 0; j < 8; j++) pts.push(put(j)); const vein = [0, 8, 9, 10, 4].map(put), n = V.set(0, 0, 1).applyMatrix4(A), lit = 0.5 + 0.5 * Math.abs(n.y * 0.6 + n.z * 0.7) > 0.65, by = (lit ? u.uLit : u.uShade)!.value as Color, air = u.uAir!.value as Vector4, fill = c.clone().multiply(by); fill.lerp(new Color(air.x, air.y, air.z), air.w); const dark = fill.clone().multiplyScalar(0.68);
      all.push({ ...at, draw: (p) => { const line = (l: [number, number][]) => { p.beginPath(); for (const [px, py] of l) p.lineTo(px, py); }; p.fillStyle = ink(fill); line(pts); p.closePath(); p.fill(); p.strokeStyle = ink(dark); p.lineWidth = Math.max(0.4, r * 0.09); line(vein); p.stroke(); } });
    }
  }
  return all;
}
/** A round light that fades outwards. It is added to what is there, as light is; where nothing was painted it lies thin over the evening behind the picture, and never as a black disc. */
function glowing(m: Mesh, o: View): Speck | null {
  const u = (m.material as ShaderMaterial).uniforms as U, c = u.uCol!.value as Color, hard = u.uHard!.value as number, much = (u.uMuch!.value as number) * (1 - 0.5 * ((u.uFlick?.value as number | undefined) ?? 0)), at = seenAt(o, P.setFromMatrixPosition(m.matrixWorld)), e = m.matrixWorld.elements, r = (u.uSize!.value as number) * at.unit * 0.985 * Math.min(1, Math.hypot(e[0]!, e[1]!, e[2]!)), { x, y } = at; if (much < 0.004 || r < 0.5) return null;
  return { ...at, draw: (g) => { const f = g.createRadialGradient(x, y, 0, x, y, r); for (const k of [0, 0.1, 0.22, 0.36, 0.52, 0.72, 1]) { const a = (1 - k) ** hard * much; f.addColorStop(k, `rgba(${[c.r, c.g, c.b].map((v) => Math.round(Math.min(1, v) * 255)).join(",")},${Math.min(1, a).toFixed(3)})`); } g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); } };
}
/** Everything of the kind that hangs on these, the farthest first. */
export function specks(o: View, on: readonly Object3D[]): Speck[] {
  const all: Speck[] = [], up = (q: Object3D) => { if (!q.visible) return; const m = q as Mesh; if (m.isMesh) { const u = (m.material as ShaderMaterial).uniforms as U | undefined; if (m.geometry.hasAttribute("iK") && u?.uLag) all.push(...about(m, o)); else if (u?.uHard && u.uCol) { const g = glowing(m, o); if (g) all.push(g); } } for (const c of q.children) up(c); };
  o.cam.updateMatrixWorld(); for (const q of on) { q.updateMatrixWorld(true); up(q); } return all.sort((a, b) => b.far - a.far);
}
