/**
 * THE EASEL: the people and things of the drawn world, painted by the processor alone, for where there is no graphics
 * card to ask or where it is too slow. One picture that then stands still, of the same person: their body, their dyes,
 * their face, their hat, whatever they hold.
 *
 * It works as a card does. Every point is carried to its place by the bones, every triangle is laid on a sheet twice as
 * fine as the picture, what lies on top is remembered, and only that is inked, once for each point of the picture. The
 * work is cut into short turns, so the page never stops to wait for it.
 */
import { BackSide, Matrix4, Vector3, type BufferGeometry, type Mesh, type Object3D, type PerspectiveCamera, type ShaderMaterial, type SkinnedMesh, type Vector2, type Vector4 } from "three";
import type { Actor } from "./actor";
import type { Body } from "./body";
import { CLEAR, coinInk, D, halves, lineInk, mixer, OUT, paperInk, plainInk, seen, skinInk, wornInk, type Ink, type Mix, type Piece, type Pix, type Sunlit, type Uniforms } from "./easel-ink";
import type { Dyes, Light } from "./ink";

/** Gives a body's paint, or a drawn sheet, as plain numbers, so many points to a side. */
export type Reader = (picture: unknown, side: number) => Pix;
export type Order = {
  /** Who is in it, what else, and from where it is seen. */
  who: Actor | null; dyes?: Dyes; things?: readonly Object3D[]; cam: PerspectiveCamera; light: Light;
  /** The whole view, in points of the page, how many real points one of them has, and the piece of it that anybody sees. */
  page: { w: number; h: number; ratio: number }; /** How many real points one point of a pen is wide, if not as many as the view has. */ pen?: number; within?: { x: number; y: number; w: number; h: number };
  read: Reader; /** Side of the paint to work from. */ paint?: number; /** How high the ground is that their shade falls on. */ floor?: number; /** Turns even shorter than on a page: after so many rows of points, and after so many triangles. */ short?: { rows: number; triangles: number };
};
/** A picture and where on the view it belongs, in real points. */
export type Painting = { x: number; y: number; w: number; h: number; d: Uint8ClampedArray<ArrayBuffer>; /** The shade on the ground: multiplied with what is there, first. One of its points is `k` real ones wide. */ under?: Painting & { k: number } };

const FINE = 2, I = new Matrix4(), M = new Matrix4(), F = new Vector3(), R = new Vector3(), S = new Vector3();
/** Between two turns nothing may take much longer than this many triangles or rows. */
const ROWS = 24;

// ── what never changes about a shape ──────────────────────────────────────
type Sorted = { all: ArrayLike<number>; solid: Uint32Array; hull: Uint32Array; clear: Uint32Array };
const sorted = new WeakMap<BufferGeometry, Sorted>(), skins = new WeakMap<BufferGeometry, Uint8Array>(), fringes = new WeakMap<BufferGeometry, Pix>();
/** Worn things hold their faces twice: once as they are, once turned inside out for the ink. Some can be seen through. */
function sort(g: BufferGeometry): Sorted {
  let s = sorted.get(g); if (s) return s; const all = g.index!.array, mark = g.getAttribute("aMark")?.array, solid: number[] = [], hull: number[] = [], clear: number[] = [];
  if (mark) for (let i = 0; i < all.length; i += 3) (mark[all[i]! * 4 + 3]! > 0 ? hull : CLEAR.has(Math.round(mark[all[i]! * 4 + 2]!)) ? clear : solid).push(all[i]!, all[i + 1]!, all[i + 2]!);
  sorted.set(g, (s = { all, solid: Uint32Array.from(solid), hull: Uint32Array.from(hull), clear: Uint32Array.from(clear) })); return s;
}
/** Which points lie on skin: ink is thinner there. */
function onSkin(g: BufferGeometry, parts: Pix): Uint8Array {
  let s = skins.get(g); if (s) return s; const uv = g.getAttribute("uv").array, n = uv.length / 2; s = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const o = (Math.min(parts.h - 1, (uv[i * 2 + 1]! / 65535 * parts.h) | 0) * parts.w + Math.min(parts.w - 1, (uv[i * 2]! / 65535 * parts.w) | 0)) * 4; s[i] = parts.d[o]! < 128 && parts.d[o + 1]! > 127 && parts.d[o + 2]! < 128 ? 1 : 0; }
  skins.set(g, s); return s;
}
/** What hangs before a face, seen from the front: its shade falls on it (see `fringe` in `ink.ts`). */
function before(g: BufferGeometry, body: Body, box: Vector4, skin: Uint8Array): Pix {
  let f = fringes.get(g); if (f) return f; const n = 192, d = new Uint8ClampedArray(n * n * 4), p = g.getAttribute("position").array, on = g.getAttribute("aFace").array, ix = g.index!.array, z0 = body.face.z - 0.036, y0 = body.face.eye;
  const X = (i: number) => ((p[i * 3]! - box.x) / box.z + 0.5) * n, Y = (i: number) => ((box.y - p[i * 3 + 1]!) / box.w) * n;
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t]!, b = ix[t + 1]!, c = ix[t + 2]!; if (on[a]! > 127 || skin[a]! + skin[b]! + skin[c]! > 1 || Math.max(p[a * 3 + 2]!, p[b * 3 + 2]!, p[c * 3 + 2]!) < z0 || Math.max(p[a * 3 + 1]!, p[b * 3 + 1]!, p[c * 3 + 1]!) < y0) continue;
    const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cy = Y(c), q = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!q) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)); y <= Math.min(n - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)); x <= Math.min(n - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)); x++) {
      const px = x + 0.5, py = y + 0.5, u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / q, v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / q, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
      if (p[a * 3 + 2]! * u + p[b * 3 + 2]! * v + p[c * 3 + 2]! * w >= z0 && p[a * 3 + 1]! * u + p[b * 3 + 1]! * v + p[c * 3 + 1]! * w >= y0) d[(y * n + x) * 4] = 255;
    }
  }
  fringes.set(g, (f = { w: n, h: n, d })); return f;
}
/** Hair and hood under a hat (see `pressed` in `ink.ts`): writes the moved point into `P`, answers how far above the edge it stands. */
const P = new Float64Array(3);
function pressed(u: Uniforms, x: number, y: number, z: number, face: boolean, ji: ArrayLike<number>, jw: ArrayLike<number>, o: number): number {
  const at = u.uHatAt!.value as Vector4, up = u.uHatUp!.value as Vector4, r = u.uHatR!.value as Vector4, t = u.uHatTail!.value as Vector4, bones = u.uHatBones!.value as Vector2; P[0] = x; P[1] = y; P[2] = z;
  if (face) return Math.min((x - at.x) * up.x + (y - at.y) * up.y + (z - at.z) * up.z - up.w, -1e-4);
  let tail = 0; for (let k = 0; k < 4; k++) if (ji[o + k]! >= bones.x - 0.5 && ji[o + k]! <= bones.y + 0.5) tail += jw[o + k]! / 255;
  x += t.x * tail; y += t.y * tail; z += t.z * tail; const vx = x - at.x, vy = y - at.y, vz = z - at.z, h = vx * up.x + vy * up.y + vz * up.z, s = -vy * up.z + vz * up.y; let qx = vx / r.x, qy = s / r.y; const hides = at.w > 1.5, l = Math.hypot(qx, qy), most = 1 + Math.max(Math.abs(h) - r.w, 0) * r.z + (hides ? 0 : tail * 9), a = (hides ? 0.78 : 0.94) * most;
  if (l > a) { const k = (a + (most - a) * (1 - Math.exp((a - l) / (most - a)))) / l; qx *= k; qy *= k; P[0] = at.x + up.x * h + qx * r.x; P[1] = at.y + up.y * h - up.z * qy * r.y; P[2] = at.z + up.z * h + up.y * qy * r.y; } else { P[0] = x; P[1] = y; P[2] = z; }
  return hides ? h - up.w : h > 0 ? -h * 12 : h - 1e-4;
}

// ── every point to its place ──────────────────────────────────────────────
type Placed = { at: Float32Array; nor: Float32Array; gone: Float32Array | null };
/** Carries a mesh into the world, by its bones or by its own place. */
function carry(m: Mesh | SkinnedMesh, u: Uniforms): Placed {
  const g = m.geometry, p = g.getAttribute("position").array, na = g.getAttribute("normal"), nr = na.array, ns = na.itemSize, n = p.length / 3, at = new Float32Array(n * 3), nor = new Float32Array(n * 3), skel = (m as SkinnedMesh).isSkinnedMesh ? (m as SkinnedMesh).skeleton : null, joint = g.getAttribute("aJoint")?.array, hat = !joint && u.uHatAt ? (u.uHatAt.value as Vector4).w >= 0.5 : false, on = hat ? g.getAttribute("aFace").array : null, gone = hat ? new Float32Array(n) : null;
  const W = m.matrixWorld, e = W.elements; let B: Float32Array | null = null, ji: ArrayLike<number> = [], jw: ArrayLike<number> = [];
  if (skel) { const b = skel.boneMatrices!, k = b.length / 16; B = new Float32Array(k * 12); for (let j = 0; j < k; j++) { M.fromArray(b, j * 16).premultiply(W); const q = M.elements, o = j * 12; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) B[o + c * 3 + r] = q[c * 4 + r]!; } ji = g.getAttribute("skinIndex").array; jw = g.getAttribute("skinWeight").array; }
  const jq = joint ? (u.uJq!.value as Vector4[]) : [], jp = joint ? (u.uJp!.value as Vector4[]) : [], jm = joint ? (u.uJm!.value as Vector3[]) : [];
  for (let i = 0; i < n; i++) {
    const i3 = i * 3; let x = p[i3]!, y = p[i3 + 1]!, z = p[i3 + 2]!, a = nr[i * ns]!, b = nr[i * ns + 1]!, c = nr[i * ns + 2]!;
    if (joint) {
      const j = Math.round(joint[i * 2]!) - 1; if (j >= 0) {
        // The same half-turn as in `worn-ink.ts`: a part follows its joint as far as it belongs to it.
        const k = joint[i * 2 + 1]!, q = jq[j]!, o = jp[j]!, t = jm[j]!, far = Math.min(1, k * 2.5); let qx = q.x * k, qy = q.y * k, qz = q.z * k, qw = 1 - k + q.w * k; const l = 1 / Math.hypot(qx, qy, qz, qw); qx *= l; qy *= l; qz *= l; qw *= l;
        const vx = (x - o.x) * o.w, vy = (y - o.y) * o.w, vz = (z - o.z) * o.w; let cx = qy * vz - qz * vy + qw * vx, cy = qz * vx - qx * vz + qw * vy, cz = qx * vy - qy * vx + qw * vz; x = o.x + vx + 2 * (qy * cz - qz * cy) + t.x * far; y = o.y + vy + 2 * (qz * cx - qx * cz) + t.y * far; z = o.z + vz + 2 * (qx * cy - qy * cx) + t.z * far;
        cx = qy * c - qz * b + qw * a; cy = qz * a - qx * c + qw * b; cz = qx * b - qy * a + qw * c; const na0 = a + 2 * (qy * cz - qz * cy), nb0 = b + 2 * (qz * cx - qx * cz); c += 2 * (qx * cy - qy * cx); a = na0; b = nb0;
      }
    }
    if (gone) { gone[i] = pressed(u, x, y, z, on![i]! > 127, ji, jw, i * 4); x = P[0]!; y = P[1]!; z = P[2]!; }
    if (B) { let wx = 0, wy = 0, wz = 0, na1 = 0, nb1 = 0, nc1 = 0; for (let k = 0; k < 4; k++) { const w = jw[i * 4 + k]! / 255; if (!w) continue; const o = ji[i * 4 + k]! * 12; wx += w * (B[o]! * x + B[o + 3]! * y + B[o + 6]! * z + B[o + 9]!); wy += w * (B[o + 1]! * x + B[o + 4]! * y + B[o + 7]! * z + B[o + 10]!); wz += w * (B[o + 2]! * x + B[o + 5]! * y + B[o + 8]! * z + B[o + 11]!); na1 += w * (B[o]! * a + B[o + 3]! * b + B[o + 6]! * c); nb1 += w * (B[o + 1]! * a + B[o + 4]! * b + B[o + 7]! * c); nc1 += w * (B[o + 2]! * a + B[o + 5]! * b + B[o + 8]! * c); } at[i3] = wx; at[i3 + 1] = wy; at[i3 + 2] = wz; nor[i3] = na1; nor[i3 + 1] = nb1; nor[i3 + 2] = nc1; }
    else { at[i3] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!; at[i3 + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!; at[i3 + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!; nor[i3] = e[0]! * a + e[4]! * b + e[8]! * c; nor[i3 + 1] = e[1]! * a + e[5]! * b + e[9]! * c; nor[i3 + 2] = e[2]! * a + e[6]! * b + e[10]! * c; }
  }
  return { at, nor, gone };
}
/** On the page, in real points. `wide` moves a point outwards for ink, that many points; `deep` puts it a little behind. */
function onPage(o: Order, pv: Matrix4, at: Float32Array, nor: Float32Array | null, wide: ((i: number) => number) | null, deep: number, bulge?: { mark: ArrayLike<number>; size: number }): Float32Array {
  const n = at.length / 3, out = new Float32Array(n * 4), e = pv.elements, V = o.cam.matrixWorldInverse.elements, Q = o.cam.projectionMatrix.elements, W = (o.page.w * o.page.ratio) / 2, H = (o.page.h * o.page.ratio) / 2;
  for (let i = 0; i < n; i++) {
    const x = at[i * 3]!, y = at[i * 3 + 1]!, z = at[i * 3 + 2]!; let cx = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, cy = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!; const cz = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!, cw = e[3]! * x + e[7]! * y + e[11]! * z + e[15]!;
    // The light round a lamp is a disc that always faces whoever looks.
    if (bulge && Math.round(bulge.mark[i * 4 + 2]!) === 19) { cx += Q[0]! * bulge.mark[i * 4]! * 0.01 * bulge.size; cy += Q[5]! * bulge.mark[i * 4 + 1]! * 0.01 * bulge.size; }
    if (cw < o.cam.near * 0.5) { out[i * 4 + 3] = 0; continue; } const iw = 1 / cw; let px = (cx * iw + 1) * W, py = (1 - cy * iw) * H, pz = cz * iw;
    const w = wide ? wide(i) : 0; if (w && nor) { const a = nor[i * 3]!, b = nor[i * 3 + 1]!, c = nor[i * 3 + 2]!, vx = V[0]! * a + V[4]! * b + V[8]! * c, vy = V[1]! * a + V[5]! * b + V[9]! * c, vz = V[2]! * a + V[6]! * b + V[10]! * c, sx = Q[0]! * vx + Q[8]! * vz, sy = Q[5]! * vy + Q[9]! * vz, l = w / (Math.hypot(sx, sy) || 1); px += sx * l; py -= sy * l; pz += deep; }
    out[i * 4] = px; out[i * 4 + 1] = py; out[i * 4 + 2] = pz; out[i * 4 + 3] = iw;
  }
  return out;
}

// ── the sheet ─────────────────────────────────────────────────────────────
/** Lays every triangle of a piece on the sheet and remembers which lies on top. `k` is how much finer the sheet is. Neighbours overlap by a hair, so nothing shines through where they meet. */
function lay(z: Float32Array, on: Int32Array, W: number, H: number, p: { ix: ArrayLike<number>; page: Float32Array; gone: Float32Array | null; side: number }, code: number, k: number, ox: number, oy: number, from = 0, to = p.ix.length) {
  const { ix, page, gone, side } = p;
  for (let t = from; t < to; t += 3) {
    const ia = ix[t]!, ib = ix[t + 1]!, ic = ix[t + 2]!, a = ia * 4, b = ib * 4, c = ic * 4; if (!page[a + 3] || !page[b + 3] || !page[c + 3]) continue;
    const ax = (page[a]! - ox) * k, ay = (page[a + 1]! - oy) * k, bx = (page[b]! - ox) * k, by = (page[b + 1]! - oy) * k, cx = (page[c]! - ox) * k, cy = (page[c + 1]! - oy) * k, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!area || (side > 0 && area > 0) || (side < 0 && area < 0)) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); if (x0 > x1 || y0 > y1) continue;
    const ga = gone ? gone[ia]! : -1, gb = gone ? gone[ib]! : -1, gc = gone ? gone[ic]! : -1; if (ga > 0 && gb > 0 && gc > 0) continue; const cut = ga > 0 || gb > 0 || gc > 0;
    const q = 1 / area, ux = (by - cy) * q, uy = (cx - bx) * q, vx = (cy - ay) * q, vy = (ax - cx) * q, sx = x0 + 0.5, sy = y0 + 0.5, az = page[a + 2]!, bz = page[b + 2]!, cz = page[c + 2]!, dz = ux * az + vx * bz - (ux + vx) * cz, eu = -0.03 * (Math.abs(ux) + Math.abs(uy)), ev = -0.03 * (Math.abs(vx) + Math.abs(vy)), one = 1 - eu - ev; let u0 = ((bx - sx) * (cy - sy) - (by - sy) * (cx - sx)) * q, v0 = ((cx - sx) * (ay - sy) - (cy - sy) * (ax - sx)) * q;
    for (let y = y0; y <= y1; y++, u0 += uy, v0 += vy) {
      let u = u0, v = v0, i = y * W + x0, d = u * az + v * bz + (1 - u - v) * cz;
      for (let x = x0; x <= x1; x++, i++, u += ux, v += vx, d += dz) { if (u < eu || v < ev || u + v > one || d > z[i]!) continue; if (cut && u * ga + v * gb + (1 - u - v) * gc > 0) continue; z[i] = d; on[i] = code | (t / 3); }
    }
  }
}
/** The sun's own view of them: answers how much of it reaches a point (see `sunlit` in `ink.ts`). */
function* sunView(pieces: { ix: ArrayLike<number>; at: Float32Array }[], sun: Vector3, at: Vector3, size: number, n: number, part: number): Generator<void, Sunlit> {
  F.copy(sun).normalize(); R.set(0, 1, 0).cross(F).normalize(); S.copy(F).cross(R); const far = size * 8, k = n / (2 * size), z = new Float32Array(n * n).fill(1), on = new Int32Array(n * n), ox = R.dot(at), oy = S.dot(at), oz = F.dot(at) + size * 4;
  const X = (x: number, y: number, w: number) => (R.x * x + R.y * y + R.z * w - ox) * k + n / 2, Y = (x: number, y: number, w: number) => n / 2 - (S.x * x + S.y * y + S.z * w - oy) * k, Z = (x: number, y: number, w: number) => (oz - (F.x * x + F.y * y + F.z * w) - 0.1) / (far - 0.1);
  for (const p of pieces) { const m = p.at.length / 3, page = new Float32Array(m * 4); for (let i = 0; i < m; i++) { const x = p.at[i * 3]!, y = p.at[i * 3 + 1]!, w = p.at[i * 3 + 2]!; page[i * 4] = X(x, y, w); page[i * 4 + 1] = Y(x, y, w); page[i * 4 + 2] = Z(x, y, w); page[i * 4 + 3] = 1; } for (let t = 0; t < p.ix.length; t += part) { if (part < Infinity) yield; lay(z, on, n, n, { ix: p.ix, page, gone: null, side: 0 }, 0, 1, 0, 0, t, Math.min(p.ix.length, t + part)); } }
  return (x, y, w) => {
    const px = X(x, y, w) - 0.5, py = Y(x, y, w) - 0.5, d = Z(x, y, w) - 0.0016, x0 = Math.floor(px), y0 = Math.floor(py); if (x0 < 0 || y0 < 0 || x0 + 1 >= n || y0 + 1 >= n) return 1; const i = y0 * n + x0, a = z[i]! >= d ? 1 : 0, b = z[i + 1]! >= d ? 1 : 0, c = z[i + n]! >= d ? 1 : 0, e = z[i + n + 1]! >= d ? 1 : 0; if (a + b + c + e === 4) return 1; if (a + b + c + e === 0) return 0;
    const fx = px - x0, fy = py - y0, s = Math.min(1, Math.max(0, ((a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy - 0.25) * 2)); return s * s * (3 - 2 * s);
  };
}

/** What they keep the sun from on the ground, as one soft piece of colour. */
function shadeOn(o: Order, pieces: { ix: ArrayLike<number>; at: Float32Array }[], at: Vector3, unit: number, pv: Matrix4): (Painting & { k: number }) | null {
  const k = 2, sun = F.copy(o.light.u.uSun.value).normalize(), y0 = o.floor!, e = pv.elements, W = (o.page.w * o.page.ratio) / 2, H = (o.page.h * o.page.ratio) / 2, frame = o.within ?? { x: 0, y: 0, w: o.page.w, h: o.page.h }, r = o.page.ratio, near = unit * 1.7; if (sun.y < 0.12) return null; S.copy(at).project(o.cam); const mx = (S.x + 1) * W, my = (1 - S.y) * H; let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
  const laid = pieces.map((p) => {
    const n = p.at.length / 3, page = new Float32Array(n * 4); for (let i = 0; i < n; i++) {
      const t = Math.max(0, p.at[i * 3 + 1]! - y0) / sun.y, x = p.at[i * 3]! - sun.x * t, z = p.at[i * 3 + 2]! - sun.z * t, w = e[3]! * x + e[7]! * y0 + e[11]! * z + e[15]!; if (w < 0.05) continue; const px = ((e[0]! * x + e[4]! * y0 + e[8]! * z + e[12]!) / w + 1) * W, py = (1 - (e[1]! * x + e[5]! * y0 + e[9]! * z + e[13]!) / w) * H;
      page[i * 4] = px; page[i * 4 + 1] = py; page[i * 4 + 3] = 1; if (px < a0) a0 = px; if (px > a1) a1 = px; if (py < b0) b0 = py; if (py > b1) b1 = py;
    } return { ix: p.ix, page };
  });
  a0 = Math.floor(Math.max(a0, frame.x * r, mx - near) - 4); b0 = Math.floor(Math.max(b0, frame.y * r, my - near) - 4); a1 = Math.min(a1, (frame.x + frame.w) * r, mx + near) + 4; b1 = Math.min(b1, (frame.y + frame.h) * r, my + near) + 4; const w = Math.ceil((a1 - a0) / k), h = Math.ceil((b1 - b0) / k); if (!(w > 0 && h > 0)) return null;
  const z = new Float32Array(w * h).fill(1), on = new Int32Array(w * h).fill(-1); for (const p of laid) lay(z, on, w, h, { ...p, gone: null, side: 0 }, 0, 1 / k, a0, b0);
  // What shade is there in the drawn world: a quarter of the sun still reaches it.
  const L = o.light.u.uLit.value, D0 = o.light.u.uShade.value, c = [[D0.r, L.r], [D0.g, L.g], [D0.b, L.b]].map(([s, l]) => seen((s! + (l! - s!) * 0.25) / l!)), d = new Uint8ClampedArray(w * h * 4), soft = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (on[(y + j) * w + x + i]! >= 0) s++; soft[y * w + x] = s / 9; }
  for (let i = 0; i < w * h; i++) if (soft[i]) { d[i * 4] = c[0]!; d[i * 4 + 1] = c[1]!; d[i * 4 + 2] = c[2]!; d[i * 4 + 3] = soft[i]! * 255; }
  return { x: a0, y: b0, w, h, d, k };
}

/** Reads pictures on a page: the art once, a drawn sheet every time, because it changes. */
export function pageReader(): Reader {
  const kept = new WeakMap<object, Map<number, Pix>>(), c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true })!;
  return (picture, side) => {
    const im = picture as HTMLImageElement, art = (typeof HTMLImageElement !== "undefined" && im instanceof HTMLImageElement) || (typeof ImageBitmap !== "undefined" && picture instanceof ImageBitmap), had = art ? kept.get(im)?.get(side) : undefined; if (had) return had;
    c.width = c.height = side; g.clearRect(0, 0, side, side); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, side, side); const p: Pix = { w: side, h: side, d: g.getImageData(0, 0, side, side).data }; if (art) { let k = kept.get(im); if (!k) kept.set(im, (k = new Map())); k.set(side, p); } return p;
  };
}

type Draft = Omit<Piece, "ink"> & { make: () => Ink };
const matter = (m: Mesh) => m.material as ShaderMaterial;
/** Paints one person and what belongs to them. Yields between turns; ends with the picture, or nothing if nobody would see any of it. */
export function* easel(o: Order): Generator<void, Painting | null> {
  const { who, cam, light, page } = o, ratio = page.ratio, eye = new Vector3(); cam.updateMatrixWorld(); const pv = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); eye.setFromMatrixPosition(cam.matrixWorld);
  const met: Mesh[] = [], up = (q: Object3D) => { if (!q.visible) return; const m = q as Mesh; if (m.isMesh && (m.geometry.hasAttribute("aFace") || m.geometry.hasAttribute("aMark") || m.geometry.hasAttribute("aSoft"))) met.push(m); for (const c of q.children) up(c); };
  if (who) { who.root.updateMatrixWorld(true); who.mesh.onBeforeRender(null as never, null as never, cam, null as never, null as never, null as never); up(who.root); } for (const t of o.things ?? []) { t.updateMatrixWorld(true); up(t); }
  const at = who ? who.root.getWorldPosition(new Vector3()) : new Vector3().setFromMatrixPosition(o.things?.[0]?.matrixWorld ?? I), unit = ratio * unitAt(o, at), parts = who ? o.read(who.body.parts.image, 512) : null;
  // Everything where it belongs in the world, and on the page. The inks are only mixed once it is known what lies on top.
  const whole: Draft[] = [], clear: Draft[] = [], casts: { ix: ArrayLike<number>; at: Float32Array }[] = [], once = new Map<BufferGeometry, Placed>(); let sunlit: Sunlit = () => 1, mixed: Mix = () => { D.fill(0); }, faces: Pix[] | null = null, fringe: Pix | null = null;
  for (const m of met) {
    const g = m.geometry, k = matter(m), u = k.uniforms as Uniforms, s = sort(g), back = k.side === BackSide, face = g.hasAttribute("aFace"), mark = g.getAttribute("aMark")?.array, px = ((u.uWide?.value as number | undefined) ?? 1) * (o.pen ?? ratio), e = m.matrixWorld.elements; let w = face ? once.get(g) : undefined; if (!w) { w = carry(m, u); if (face) once.set(g, w); if (o.short) yield; }
    const { at: spot, nor, gone } = w, add = (to: Draft[], ix: ArrayLike<number>, points: Float32Array, side: 0 | 1 | -1, make: () => Ink) => { if (ix.length) to.push({ ix, at: spot, nor, page: points, gone, side, g, u, make }); };
    if (face && !back) { add(whole, s.all, onPage(o, pv, spot, null, null, 0), 0, () => skinInk({ u, g }, eye, mixed, faces, fringe, sunlit, unit)); casts.push({ ix: s.all, at: spot }); }
    else if (face) { const skin = onSkin(g, parts!); add(whole, s.all, onPage(o, pv, spot, nor, (i) => (skin[i] ? px * 0.72 : px), 0.0006), -1, () => lineInk({ u, g }, mixed)); }
    else if (mark) { const points = onPage(o, pv, spot, nor, (i) => mark[i * 4 + 3]! * px, 0.0005, { mark, size: Math.hypot(e[0]!, e[1]!, e[2]!) }), make = () => wornInk({ u, g }, eye, sunlit); add(whole, s.solid, points, 0, make); add(whole, s.hull, points, -1, make); add(clear, s.clear, points, 0, make); if (!m.userData.noShade) casts.push({ ix: s.solid, at: spot }); }
    else if (g.hasAttribute("aKind") && !back) { const face = (u.tFace!.value as { image: { width: number } }).image; add(whole, s.all, onPage(o, pv, spot, null, null, 0), 0, () => coinInk({ u, g }, eye, o.read(face, Math.min(256, face.width)))); casts.push({ ix: s.all, at: spot }); }
    else if (back) { const soft = g.getAttribute("aSoft").array, n = soft.length / 3, to = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = soft[i * 3]!, b = soft[i * 3 + 1]!, c = soft[i * 3 + 2]!; to[i * 3] = e[0]! * a + e[4]! * b + e[8]! * c; to[i * 3 + 1] = e[1]! * a + e[5]! * b + e[9]! * c; to[i * 3 + 2] = e[2]! * a + e[6]! * b + e[10]! * c; } add(whole, s.all, onPage(o, pv, spot, to, () => px, 0.0004), -1, () => plainInk({ u })); }
    else { const shaded = !!k.defines?.SHADOWED; add(whole, s.all, onPage(o, pv, spot, null, null, 0), 0, () => paperInk({ u, g }, eye, shaded ? sunlit : null)); casts.push({ ix: s.all, at: spot }); }
    yield;
  }
  // How much of the page that is.
  const frame = o.within ?? { x: 0, y: 0, w: page.w, h: page.h }; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of [...whole, ...clear]) for (let i = 0; i < p.ix.length; i++) { const q = p.ix[i]! * 4; if (!p.page[q + 3]) continue; const x = p.page[q]!, y = p.page[q + 1]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 = Math.max(Math.floor(frame.x * ratio), Math.floor(x0)); y0 = Math.max(Math.floor(frame.y * ratio), Math.floor(y0)); x1 = Math.min(Math.ceil((frame.x + frame.w) * ratio), Math.ceil(x1) + 1); y1 = Math.min(Math.ceil((frame.y + frame.h) * ratio), Math.ceil(y1) + 1); const w = x1 - x0, h = y1 - y0; if (!(w > 0 && h > 0)) return null;
  // What lies on top.
  const part = o.short ? o.short.triangles * 3 : Infinity, rows = o.short?.rows ?? ROWS; if (o.short) yield;
  const W = w * FINE, H = h * FINE, z = new Float32Array(W * H).fill(1); if (o.short) yield; const on = new Int32Array(W * H).fill(-1); if (o.short) yield; for (let i = 0; i < whole.length; i++) for (let t = 0, all = whole[i]!.ix.length; t < all; t += part) { lay(z, on, W, H, whole[i]!, i << 22, FINE, x0, y0, t, Math.min(all, t + part)); yield; }
  const under = o.floor === undefined ? null : shadeOn(o, casts, at, unit, pv); yield;
  sunlit = yield* sunView(casts, light.u.uSun.value, at, 0.85, unit > 260 ? 768 : 384, part); yield;
  if (who) { mixed = mixer(who.body, o.dyes ?? {}, o.read(who.body.paint.image, o.paint ?? (unit > 420 ? 1024 : 512)), parts!); if (o.short) yield; const sheet = who.face.texture.image as { width: number }; faces = halves(o.read(sheet, sheet.width), 4); if (o.short) yield; fringe = before(who.mesh.geometry, who.body, who.face.box, onSkin(who.mesh.geometry, parts!)); yield; }
  const ready = [...whole, ...clear].map((p): Piece => ({ ...p, ink: p.make() })), d = new Uint8ClampedArray(w * h * 4), four = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * 2 * W + x * 2, a = on[i]!, b = on[i + 1]!, c = on[i + W]!, e = on[i + W + 1]!; if ((a & b & c & e) === -1) continue; const o4 = (y * w + x) * 4;
      if (a >= 0 && a >> 22 === b >> 22 && a >> 22 === c >> 22 && a >> 22 === e >> 22) { const p = ready[a >> 22]!; p.ink(p, (a & 0x3fffff) * 3, x0 + x + 0.5, y0 + y + 0.5); d[o4] = seen(OUT[0]!); d[o4 + 1] = seen(OUT[1]!); d[o4 + 2] = seen(OUT[2]!); d[o4 + 3] = 255; continue; }
      four[0] = a; four[1] = b; four[2] = c; four[3] = e; let r = 0, g = 0, l = 0, n = 0;
      for (let k = 0; k < 4; k++) { const q = four[k]!; if (q < 0) continue; let many = 1; for (let m = k + 1; m < 4; m++) if (four[m]! >= 0 && four[m]! >> 22 === q >> 22) { many++; four[m] = -1; } const p = ready[q >> 22]!; p.ink(p, (q & 0x3fffff) * 3, x0 + x + 0.25 + (k & 1) * 0.5, y0 + y + 0.25 + (k >> 1) * 0.5); r += seen(OUT[0]!) * many; g += seen(OUT[1]!) * many; l += seen(OUT[2]!) * many; n += many; }
      d[o4] = r / n; d[o4 + 1] = g / n; d[o4 + 2] = l / n; d[o4 + 3] = n * 63.75;
    }
    if (y % rows === rows - 1) yield;
  }
  // What can be seen through lies over all of it.
  for (let j = whole.length; j < ready.length; j++) {
    const p = ready[j]!; on.fill(-1); if (o.short) yield; for (let t = 0, all = p.ix.length; t < all; t += part) { lay(z, on, W, H, p, 0, FINE, x0, y0, t, Math.min(all, t + part)); if (o.short) yield; } yield;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (o.short && !x && y % 64 === 63) yield;
      const i = y * 2 * W + x * 2, a = on[i]!, b = on[i + 1]!, c = on[i + W]!, e = on[i + W + 1]!, n = (a >= 0 ? 1 : 0) + (b >= 0 ? 1 : 0) + (c >= 0 ? 1 : 0) + (e >= 0 ? 1 : 0); if (!n) continue; const q = a >= 0 ? a : b >= 0 ? b : c >= 0 ? c : e, o4 = (y * w + x) * 4;
      p.ink(p, q * 3, x0 + x + 0.5, y0 + y + 0.5); const k = (Math.max(0, Math.min(1, OUT[3]!)) * n) / 4, was = d[o4 + 3]! / 255, all = k + was * (1 - k); if (k < 0.004) continue; for (let m = 0; m < 3; m++) d[o4 + m] = (seen(OUT[m]!) * k + d[o4 + m]! * was * (1 - k)) / all; d[o4 + 3] = all * 255;
    }
  }
  return { x: x0, y: y0, w, h, d, ...(under ? { under } : {}) };
}
/** How many points of the page one body height takes at a place. */
export function unitAt(o: { cam: PerspectiveCamera; page: { h: number } }, at: Vector3): number { return ((o.page.h / 2) * o.cam.projectionMatrix.elements[5]!) / Math.max(0.1, F.setFromMatrixPosition(o.cam.matrixWorld).distanceTo(at)); }

/** Works through something in short turns, so that the page stays quick meanwhile. `go` answers false when nobody waits for it any more. */
export async function inTurns<T>(work: Generator<void, T>, go: () => boolean = () => true, ms = 9): Promise<T | null> {
  for (;;) { const from = performance.now(); do { const r = work.next(); if (r.done) return r.value; } while (performance.now() - from < ms); await new Promise<void>((ok) => { setTimeout(ok, 0); }); if (!go()) return null; }
}
