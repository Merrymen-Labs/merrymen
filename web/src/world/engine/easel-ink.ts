/**
 * THE INKS OF THE EASEL (`easel.ts`): how skin, cloth, hair, hats and wood are coloured where no graphics card does it.
 *
 * This follows the last halves of `ink.ts`, `worn-ink.ts` and `paper.ts` step by step, and reads every colour, light and
 * hat from the same materials those files make. So the two ways of drawing somebody cannot drift apart unnoticed: a
 * change of a number over there belongs here too.
 */
import { Color, type BufferGeometry, type Vector2, type Vector3, type Vector4 } from "three";
import type { Body } from "./body";
import type { Dyes } from "./ink";

/** A picture as plain numbers: red, green, blue, how solid; four to a point. */
export type Pix = { w: number; h: number; d: Uint8ClampedArray | Uint8Array };
type Uniforms = Record<string, { value: unknown }>;
/** One mesh with every point where it is in the world and on the page. */
export type Piece = {
  /** Which corners make each triangle. */
  ix: ArrayLike<number>;
  at: Float32Array; nor: Float32Array;
  /** On the page: across, down, how deep, and one over the distance; four to a point. */
  page: Float32Array;
  /** How far a point stands above the edge of a hat: above 0 it is cut away. */
  gone: Float32Array | null;
  /** 1 draws only what faces us, -1 only what faces away, 0 both. */
  side: 0 | 1 | -1;
  g: BufferGeometry; u: Uniforms; ink: Ink;
};
/** Colours one point of a triangle: writes red, green, blue (as light) and how solid it is into `OUT`. */
export type Ink = (p: Piece, t: number, x: number, y: number) => void;
export type Sunlit = (x: number, y: number, z: number) => number;
export const OUT = new Float64Array(4);

export const ORDER = ["hair", "tips", "skin", "cloth", "accent", "legs", "light"] as const;
export const ss = (a: number, b: number, x: number) => { const t = (x - a) / (b - a); return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); };
const fract = (x: number) => x - Math.floor(x), at01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** From the numbers of a picture to light, and back. */
const LIGHT = Float64Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const PAINT = Uint8Array.from({ length: 4097 }, (_, i) => { const c = i / 4096; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); });
export const seen = (x: number) => PAINT[x <= 0 ? 0 : x >= 1 ? 4096 : (x * 4096 + 0.5) | 0]!;
const v3 = (u: Uniforms, k: string) => u[k]!.value as Vector3, v4 = (u: Uniforms, k: string) => u[k]!.value as Vector4, col = (u: Uniforms, k: string) => u[k]!.value as Color, num = (u: Uniforms, k: string) => u[k]!.value as number;

// ── where in its triangle a point of the page lies ────────────────────────
let A = 0, B = 0, C = 0, U = 0, V = 0, W = 0, FRONT = true;
function place(p: Piece, t: number, x: number, y: number) {
  const q = p.page; A = p.ix[t]!; B = p.ix[t + 1]!; C = p.ix[t + 2]!; const a = A * 4, b = B * 4, c = C * 4, ax = q[a]!, ay = q[a + 1]!, bx = q[b]!, by = q[b + 1]!, cx = q[c]!, cy = q[c + 1]!, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  FRONT = area < 0; let u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area, v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area, w = 1 - u - v;
  // The middle of a point may lie beside a thin triangle that only touches it: then its nearest edge is meant, not a colour far away.
  if (u < 0) u = 0; if (v < 0) v = 0; if (w < 0) w = 0; u *= q[a + 3]!; v *= q[b + 3]!; w *= q[c + 3]!; const s = 1 / (u + v + w); U = u * s; V = v * s; W = w * s;
}
const mix3 = (d: ArrayLike<number>, n: number, k: number) => d[A * n + k]! * U + d[B * n + k]! * V + d[C * n + k]! * W;
/** How much something changes from one point of the page to the next. */
function slope(p: Piece, d: ArrayLike<number>, n: number, k: number) {
  const q = p.page, a = A * 4, b = B * 4, c = C * 4, abx = q[b]! - q[a]!, aby = q[b + 1]! - q[a + 1]!, acx = q[c]! - q[a]!, acy = q[c + 1]! - q[a + 1]!, area = abx * acy - aby * acx, db = d[B * n + k]! - d[A * n + k]!, dc = d[C * n + k]! - d[A * n + k]!;
  return area ? (Math.abs(db * acy - dc * aby) + Math.abs(dc * abx - db * acx)) / Math.abs(area) : 0;
}

// ── pictures ──────────────────────────────────────────────────────────────
const T = new Float64Array(4);
/** Reads a picture softly at a place from 0 to 1 into `T`, as plain numbers from 0 to 1. */
function read(p: Pix, u: number, v: number) {
  const { w, h, d } = p, x = Math.min(w - 1, Math.max(0, u * w - 0.5)), y = Math.min(h - 1, Math.max(0, v * h - 0.5)), x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, a = (y0 * w + x0) * 4, b = x0 + 1 < w ? a + 4 : a, down = y0 + 1 < h ? w * 4 : 0, k00 = (1 - fx) * (1 - fy) / 255, k10 = fx * (1 - fy) / 255, k01 = (1 - fx) * fy / 255, k11 = fx * fy / 255;
  for (let k = 0; k < 4; k++) T[k] = d[a + k]! * k00 + d[b + k]! * k10 + d[a + down + k]! * k01 + d[b + down + k]! * k11;
}
/** The same picture at half its size, and half of that, for whoever stands far away. */
export function halves(p: Pix, n: number): Pix[] {
  const all = [p]; for (let i = 1; i < n; i++) {
    const s = all[i - 1]!, w = s.w >> 1, h = s.h >> 1, d = new Uint8ClampedArray(w * h * 4); if (w < 8) break;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, q = (y * 2 * s.w + x * 2) * 4, r = q + s.w * 4; let al = 0, a = 0, b = 0, c = 0; for (const j of [q, q + 4, r, r + 4]) { const k = s.d[j + 3]!; al += k; a += s.d[j]! * k; b += s.d[j + 1]! * k; c += s.d[j + 2]! * k; } if (al) { d[o] = a / al; d[o + 1] = b / al; d[o + 2] = c / al; } d[o + 3] = al / 4; }
    all.push({ w, h, d });
  }
  return all;
}

// ── dye ───────────────────────────────────────────────────────────────────
/** What the clothes and the skin of one person are coloured like: `D` is the colour as light, then 0.5 for skin, 1 for hair. */
export type Mix = (u: number, v: number) => void;
export const D = new Float64Array(4);
export function mixer(body: Body, dyes: Dyes, paint: Pix, parts: Pix): Mix {
  const refs = body.ref.map((r, i) => { const c = new Color(), dark = r[0] < 0.06, want = i ? dyes[ORDER[i - 1]!] : undefined; if (want) c.set(want); return { y: Math.max(r[0], 0.004), pow: dark ? 0.6 : 0.9, up: dark ? 0.34 : 0.75, tr: Math.max(LIGHT[r[1]]!, 0.003), tg: Math.max(LIGHT[r[2]]!, 0.003), tb: Math.max(LIGHT[r[3]]!, 0.003), on: !!want, r: c.r, g: c.g, b: c.b }; });
  const { w, h, d } = paint, bend = (k: number, q: (typeof refs)[number]) => (k >= 1 ? 1 + (k - 1) * q.up : Math.pow(k < 0.02 ? 0.02 : k, q.pow));
  return (u, v) => {
    const x = Math.min(w - 1, Math.max(0, u * w - 0.5)), y = Math.min(h - 1, Math.max(0, v * h - 0.5)), x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, a = (y0 * w + x0) * 4, b = x0 + 1 < w ? a + 4 : a, e = y0 + 1 < h ? w * 4 : 0, k0 = (1 - fx) * (1 - fy), k1 = fx * (1 - fy), k2 = (1 - fx) * fy, k3 = fx * fy;
    const pr = LIGHT[d[a]!]! * k0 + LIGHT[d[b]!]! * k1 + LIGHT[d[a + e]!]! * k2 + LIGHT[d[b + e]!]! * k3, pg = LIGHT[d[a + 1]!]! * k0 + LIGHT[d[b + 1]!]! * k1 + LIGHT[d[a + e + 1]!]! * k2 + LIGHT[d[b + e + 1]!]! * k3, pb = LIGHT[d[a + 2]!]! * k0 + LIGHT[d[b + 2]!]! * k1 + LIGHT[d[a + e + 2]!]! * k2 + LIGHT[d[b + e + 2]!]! * k3;
    read(parts, u, v); const mr = T[0]!, mg = T[1]!, mb = T[2]!, nr = 1 - mr, ng = 1 - mg, nb = 1 - mb, lum = pr * 0.2126 + pg * 0.7152 + pb * 0.0722; let or = 0, og = 0, ob = 0, skin = 0, hair = 0;
    for (let i = 0; i < 8; i++) {
      const k = i === 0 ? nr * ng * nb : i === 1 ? mr * ng * nb : i === 2 ? mr * mg * nb : i === 3 ? nr * mg * nb : i === 4 ? nr * ng * mb : i === 5 ? nr * mg * mb : i === 6 ? mr * ng * mb : mr * mg * mb; if (k < 0.004) continue; const q = refs[i]!; if (i === 3) skin = k; else if (i === 1 || i === 2) hair += k;
      if (!q.on) { or += k * pr; og += k * pg; ob += k * pb; continue; }
      const l = (lum / q.y) * 0.4; let r = q.r * Math.min(bend(l + (pr / q.tr) * 0.6, q), 2.6), g = q.g * Math.min(bend(l + (pg / q.tg) * 0.6, q), 2.6), c = q.b * Math.min(bend(l + (pb / q.tb) * 0.6, q), 2.6); const over = Math.max(r, g, c); if (over > 1) { const t = Math.min(0.6, (over - 1) * 0.5); r = (r / over) * (1 - t) + t; g = (g / over) * (1 - t) + t; c = (c / over) * (1 - t) + t; }
      or += k * r; og += k * g; ob += k * c;
    }
    D[0] = at01(or); D[1] = at01(og); D[2] = at01(ob); D[3] = at01(skin * 0.5 + hair);
  };
}

// ── what all of them end with ─────────────────────────────────────────────
/** Bright colours lean over instead of burning out. */
function lean() { const r = OUT[0]!, g = OUT[1]!, b = OUT[2]!, top = Math.max(r, g, b); if (top <= 0.8) return; const to = 0.8 + 0.2 * (1 - Math.exp((0.8 - top) / 0.2)), x = (top - to) * 0.24; OUT[0] = (r * to) / top + x * (r <= b ? 0.15 : 0); OUT[1] = (g * to) / top + x * (r > b ? 0.9 : 0.6); OUT[2] = (b * to) / top + x * 0.3; }
const wash = (c: { r: number; g: number; b: number } | Vector4, k: number) => { if (k <= 0) return; const v = c as Vector4, q = c as Color, r = v.isVector4 ? v.x : q.r, g = v.isVector4 ? v.y : q.g, b = v.isVector4 ? v.z : q.b; OUT[0] = OUT[0]! * (1 - k) + r * k; OUT[1] = OUT[1]! * (1 - k) + g * k; OUT[2] = OUT[2]! * (1 - k) + b * k; };

// ── a person ──────────────────────────────────────────────────────────────
/** `unit` is how many points of the page one body height takes. */
export function skinInk(p: { u: Uniforms; g: BufferGeometry }, eye: Vector3, mixed: Mix, face: Pix[] | null, fringe: Pix | null, sunlit: Sunlit, unit: number): Ink {
  const u = p.u, uv = p.g.getAttribute("uv").array, on8 = p.g.getAttribute("aFace").array, bind = p.g.getAttribute("position").array, sun = v3(u, "uSun"), lit = col(u, "uLit"), shade = col(u, "uShade"), rimTo = v3(u, "uRimTo"), rimC = col(u, "uRim"), fs = v3(u, "uFaceSun"), fe = v3(u, "uFaceEye"), ball0 = v3(u, "uBall"), tips = col(u, "uTips"), box = v4(u, "uFace"), hat = v4(u, "uHatTail"), air = v4(u, "uAir"), flash = num(u, "uFlash"), flashC = col(u, "uFlashCol"), glow = num(u, "uGlow"), faceZ = num(u, "uFaceZ"), see = num(u, "uSee");
  const fr = shade.r + (1.02 - shade.r) * 0.62, fg = shade.g + (0.7 - shade.g) * 0.62, fb = shade.b + (0.66 - shade.b) * 0.62, K = 1 / 65535, slideX = Math.max(-0.0075, Math.min(0.0075, (fs.x / Math.max(fs.z, 0.3)) * 0.0062)) / box.z, slideY = Math.max(-0.0075, Math.min(0.0075, (-fs.y / Math.max(fs.z, 0.3)) * 0.0062)) / box.w;
  const level = face ? Math.max(0, Math.min(face.length - 1, Math.log2(face[0]!.h / Math.max(1, box.w * unit)))) : 0, l0 = Math.floor(level), l1 = Math.min(l0 + 1, (face?.length ?? 1) - 1), lk = level - l0;
  const toX = fs.x, toZ = fs.z;
  return (q, t, x, y) => {
    place(q, t, x, y); mixed(mix3(uv, 2, 0) * K, mix3(uv, 2, 1) * K);
    let cr = D[0]!, cg = D[1]!, cb = D[2]!; const a = D[3]!, skin = ss(0.3, 0.42, a) * (1 - ss(0.58, 0.7, a)), hair = ss(0.75, 0.9, a), gone = q.gone ? q.gone[A]! * U + q.gone[B]! * V + q.gone[C]! * W : -1;
    let nx = mix3(q.nor, 3, 0), ny = mix3(q.nor, 3, 1), nz = mix3(q.nor, 3, 2), l = 1 / (Math.hypot(nx, ny, nz) || 1); if (!FRONT) l = -l; nx *= l; ny *= l; nz *= l;
    const wx = mix3(q.at, 3, 0), wy = mix3(q.at, 3, 1), wz = mix3(q.at, 3, 2); let ex = eye.x - wx, ey = eye.y - wy, ez = eye.z - wz; l = 1 / Math.hypot(ex, ey, ez); ex *= l; ey *= l; ez *= l;
    { const y0 = cr * 0.2126 + cg * 0.7152 + cb * 0.0722, k = 1.12 - 0.12 * skin; cr = Math.max(0, y0 + (cr - y0) * k); cg = Math.max(0, y0 + (cg - y0) * k); cb = Math.max(0, y0 + (cb - y0) * k); }
    const on = on8[A]! * U + on8[B]! * V + on8[C]! * W > 127, bx = mix3(bind, 3, 0), by = mix3(bind, 3, 1), bz = mix3(bind, 3, 2); let qx = (bx - box.x) / box.z + 0.5, qy = (box.y - by) / box.w;
    let hx = bx - ball0.x, hy = by - ball0.y, hz = bz - ball0.z; const far = Math.hypot(hx, hy, hz), ball = hair * (1 - ss(0.1, 0.16, far)), fi = 1 / Math.max(far, 0.001); hx *= fi; hy *= fi; hz *= fi;
    const flat = nx * sun.x + ny * sun.y + nz * sun.z, li = flat + (hx * fs.x + hy * fs.y + hz * fs.z - flat) * ball * 0.6; let light = 0;
    if (on) { light = ss(0, 0.05, li - 0.2); if (light > 0 && fringe) { const ax = qx + slideX, ay = qy + slideY; if (ax > 0 && ax < 1 && ay > 0 && ay < 1) { read(fringe, ax, ay); light *= 1 - ss(0.35, 0.65, T[0]!); } } }
    else { light = ss(0.02, 0.075, li + skin * 0.06); if (light > 0 && ball < 1) { const s = 0.012 * (FRONT ? 1 : -1), k = sunlit(wx + nx * s, wy + ny * s, wz + nz * s); light *= k + (1 - k) * ball; } }
    if (hat.w > 0) light *= 1 - ss(-0.0011, 0.0011, gone + hat.w - 0.0035 * Math.sin(bx * 95 + 0.8) * (on ? 0.4 : 1));
    { const k = ball * 0.3 * ss(0.1, -0.45, hy) * 0.5; cr += (tips.r - cr) * k; cg += (tips.g - cg) * k; cb += (tips.b - cb) * k; }
    const under = 1 - ss(0.35, 0.95, -ny) * 0.35 * (on ? 0.4 : 1), sr = cr * under * (shade.r + (fr * 1.04 - shade.r) * skin), sg = cg * under * (shade.g + (fg * 1.04 - shade.g) * skin), sb = cb * under * (shade.b + (fb * 1.04 - shade.b) * skin);
    let r = sr + (cr * lit.r - sr) * light, g = sg + (cg * lit.g - sg) * light, b = sb + (cb * lit.b - sb) * light; { const k = skin * light * (1 - light) * 2.6; if (k > 0) { r += (cr * 1.4 - r) * k; g += (cg * 0.84 - g) * k; b += (cb * 0.68 - b) * k; } }
    if (hair > 0.5) {
      let hex = fe.x - bx, hey = fe.y - by, hez = fe.z - bz; l = 1 / Math.hypot(hex, hey, hez); hex *= l; hey *= l; hez *= l; let band = 0;
      if (ball > 0.4) {
        const w = Math.atan2(hx, hz + 0.25), z1 = Math.abs(fract(w * 3.1 + 0.13) - 0.5), z2 = Math.abs(fract(w * 8.3 + 0.4) - 0.5), h = hy - 0.34 - 0.3 * Math.max(-0.3, Math.min(0.6, hey)), low = 0.02 - 0.48 * z1 * z2 - 0.03 * z2, top = 0.07 + 0.03 * z1 - 0.05 * z2;
        const sl = 1 / (Math.hypot(toX + 1e-4, toZ + 1e-4) || 1); let tx = hex * 0.7 + (toX + 1e-4) * sl * 0.45, tz = hez * 0.7 + (toZ + 1e-4) * sl * 0.45; const tl = 1 / (Math.hypot(tx, tz) || 1); tx *= tl; tz *= tl; const pl = 1 / (Math.hypot(hx, hz) || 1), side = ss(0.35, 0.42, hx * pl * tx + hz * pl * tz - 0.12 * z2);
        band = ss(low, low + 0.012, h) * (1 - ss(top - 0.012, top, h)) * side; const s1 = Math.abs(fract(w * 5.3 + 0.27) - 0.5), s2 = Math.abs(fract(w * 11.9 + 0.7) - 0.5); band = Math.max(band, 0.34 * ss(0.455, 0.47, Math.max(s1, s2 * 0.985)) * ss(low - 0.34 * z2 - 0.1, low - 0.34 * z2, h) * (1 - ss(low - 0.01, low, h)) * side);
      } else { const my = ny + 0.12 * Math.sin(mix3(uv, 2, 0) * K * 190), ml = 1 / Math.hypot(nx, my, nz), gx = sun.x * 0.5 + ex * 0.35, gy = sun.y * 0.5 + ey * 0.35 + 0.75, gz = sun.z * 0.5 + ez * 0.35, up = ((nx * gx + my * gy + nz * gz) * ml) / Math.hypot(gx, gy, gz); band = ss(0.86, 0.87, up) * (1 - ss(0.9, 0.91, up)); }
      if (band > 0) { const white = ss(0.1, 0.5, cr * 0.2126 + cg * 0.7152 + cb * 0.0722), k = 0.62 * (1 - 0.8 * white), m = 0.5 + 0.35 * white, s = 0.35 + 0.65 * light, z = band * 0.9; r += (((cr * 1.75 + 0.02) * (1 - k) + tips.r * m * k) * s - r) * z; g += (((cg * 1.75 + 0.02) * (1 - k) + tips.g * m * k) * s - g) * z; b += (((cb * 1.75 + 0.02) * (1 - k) + tips.b * m * k) * s - b) * z; }
    }
    if (face) {
      let much = on ? 1 : 0; if (!on && hair > 0.5 && bz > faceZ - 0.012) { let rx = bx - fe.x, ry = by - fe.y, rz = bz - fe.z; l = 1 / Math.hypot(rx, ry, rz); rx *= l; ry *= l; rz *= l; if (rz < -0.35) { const k = (faceZ - bz) / rz; qx = (bx + rx * k - box.x) / box.z + 0.5; qy = (box.y - by - ry * k) / box.w; much = see; } }
      if (much > 0 && qx > 0 && qx < 1 && qy > 0 && qy < 1) {
        read(face[l0]!, qx, qy); let f0 = T[0]!, f1 = T[1]!, f2 = T[2]!, f3 = T[3]!; if (lk > 0.02 && l1 !== l0) { read(face[l1]!, qx, qy); f0 += (T[0]! - f0) * lk; f1 += (T[1]! - f1) * lk; f2 += (T[2]! - f2) * lk; f3 += (T[3]! - f3) * lk; }
        const k = f3 * much; if (k > 0) { const mr = (shade.r + 1) * 0.5, mg = (shade.g + 0.82) * 0.5, mb = (shade.b + 0.8) * 0.5; r += (f0 * f0 * (mr + (1.04 - mr) * light) - r) * k; g += (f1 * f1 * (mg + (1.02 - mg) * light) - g) * k; b += (f2 * f2 * (mb + (1 - mb) * light) - b) * k; }
      }
    }
    const edge = 1 - Math.max(nx * ex + ny * ey + nz * ez, 0), back = nx * rimTo.x + ny * rimTo.y + nz * rimTo.z; let rim = ss(0.43, 0.52, edge * (0.5 + 0.85 * Math.max(back, 0))) * ss(-0.05, 0.3, back);
    if (rim > 0) { if (on) rim *= 0.5; else { if (ball > 0) { let gx = fe.x - bx, gy = fe.y - by, gz = fe.z - bz; l = 1 / Math.hypot(gx, gy, gz); gx *= l; gy *= l; gz *= l; rim *= 1 - ball * (1 - ss(0.55, 0.8, 1 - (hx * gx + hy * gy + hz * gz))); } rim *= 0.85; } r += (r * 0.42 + rimC.r * (0.42 + 0.68 * Math.sqrt(cr)) - r) * rim; g += (g * 0.42 + rimC.g * (0.42 + 0.68 * Math.sqrt(cg)) - g) * rim; b += (b * 0.42 + rimC.b * (0.42 + 0.68 * Math.sqrt(cb)) - b) * rim; }
    OUT[0] = r; OUT[1] = g; OUT[2] = b; OUT[3] = 1; lean(); wash(air, air.w); wash(flashC, flash); if (glow) { OUT[0]! += cr * glow; OUT[1]! += cg * glow; OUT[2]! += cb * glow; }
  };
}
/** The ink round a person takes a little of the colour it goes round. */
export function lineInk(p: { u: Uniforms; g: BufferGeometry }, mixed: Mix): Ink {
  const uv = p.g.getAttribute("uv").array, ink = col(p.u, "uInk"), air = v4(p.u, "uAir"), K = 1 / 65535;
  return (q, t, x, y) => { place(q, t, x, y); mixed(uv[A * 2]! * K, uv[A * 2 + 1]! * K); OUT[0] = ink.r * 0.55 + D[0]! * 0.072; OUT[1] = ink.g * 0.55 + D[1]! * 0.072; OUT[2] = ink.b * 0.55 + D[2]! * 0.072; OUT[3] = 1; wash(air, air.w); };
}

// ── what they wear ────────────────────────────────────────────────────────
const hash = (x: number, y: number) => { let a = fract(x * 123.34), b = fract(y * 456.21); const k = a * (a + 45.32) + b * (b + 45.32); a += k; b += k; return fract(a * b); };
const edge = (at: number, x: number, f: number) => ss(at - f * 0.75 - 1e-5, at + f * 0.75 + 1e-5, x);
const ruled = (x: number, w: number, f: number) => (1 - ss(w, w + f * 1.4, Math.abs(fract(x - 0.5) - 0.5))) * (1 - ss(0.28, 0.6, f));
/** Marks one can see through: spectacles, steam, the light round a lamp. */
export const CLEAR = new Set([9, 14, 15, 18, 19]);
export function wornInk(p: { u: Uniforms; g: BufferGeometry }, eye: Vector3, sunlit: Sunlit): Ink {
  const u = p.u, tone = p.g.getAttribute("aTone").array, mark = p.g.getAttribute("aMark").array, tones = u.uTone!.value as Color[], sun = v3(u, "uSun"), lit = col(u, "uLit"), shade = col(u, "uShade"), rimTo = v3(u, "uRimTo"), rimC = col(u, "uRim"), ink = col(u, "uInk"), air = v4(u, "uAir"), flash = num(u, "uFlash"), flashC = col(u, "uFlashCol"), time = num(u, "uTime"), blink = num(u, "uBlink"), gaze = v3(u, "uGaze"), lamp = num(u, "uLamp"), seenK = num(u, "uSeen"), shadowed = num(u, "uShadowOn") > 0.5;
  return (q, t, x, y) => {
    place(q, t, x, y); const c0 = tones[(tone[A * 3]! + 0.5) | 0]!, d0 = tones[(tone[A * 3 + 2]! + 0.5) | 0]!, vl = mix3(tone, 3, 1), id = (mark[A * 4 + 2]! + 0.5) | 0; let r = c0.r, g = c0.g, b = c0.b;
    if (mark[A * 4 + 3]! > 0) { OUT[0] = ink.r * 0.55 + r * 0.072; OUT[1] = ink.g * 0.55 + g * 0.072; OUT[2] = ink.b * 0.55 + b * 0.072; OUT[3] = seenK; wash(air, air.w); return; }
    let nx = mix3(q.nor, 3, 0), ny = mix3(q.nor, 3, 1), nz = mix3(q.nor, 3, 2), l = 1 / (Math.hypot(nx, ny, nz) || 1); if (!FRONT) l = -l; nx *= l; ny *= l; nz *= l; const wx = mix3(q.at, 3, 0), wy = mix3(q.at, 3, 1), wz = mix3(q.at, 3, 2); let ex = eye.x - wx, ey = eye.y - wy, ez = eye.z - wz; l = 1 / Math.hypot(ex, ey, ez); ex *= l; ey *= l; ez *= l;
    const a = mix3(mark, 4, 0), h = mix3(mark, 4, 1), fa = id ? slope(q, mark, 4, 0) : 0, fh = id ? slope(q, mark, 4, 1) : 0, f = Math.max(fa, fh); let pen = 0, alpha = 1, bare = 0, metal = 0; const to = (k: number) => { r += (d0.r - r) * k; g += (d0.g - g) * k; b += (d0.b - b) * k; }, white = (k: number) => { r += (1 - r) * k; g += (1 - g) * k; b += (1 - b) * k; };
    switch (id) {
      case 1: pen = Math.max(ruled(a, 0.07, fa) * 0.55, ruled(h + Math.abs(fract(a) - 0.5) * 1.1, 0.06, fh + 1.1 * fa) * 0.26); break;
      case 16: pen = ruled(a, 0.1, fa) * 0.55; break;
      case 2: { const z = Math.abs(a - 0.5) * 2; to(edge(0.7 + 0.1 * Math.abs(fract(z * 2.5) - 0.5), h, fh)); pen = ruled(h * 9 - z * 1.6, 0.05, fh * 9 + fa * 3.2) * 0.3 * ss(0.08, 0.2, z); const k = (1 - edge(0.09, z, fa * 2)) * (1 - edge(0.8, h, fh)); r += (0.93 - r) * k; g += (0.86 - g) * k; b += (0.72 - b) * k; break; }
      case 3: { const w = 0.22 * Math.sin(h * 9 + 2 * Math.sin(a * 6.28318)); pen = 0.34 * Math.max(ruled(a * 3 + w, 0.035, fa * 3 + fh * 2), ruled(a * 5 - w * 0.7 + 0.35, 0.03, fa * 5 + fh * 1.4) * (hash(Math.floor(a * 5 - w * 0.7 + 0.85), Math.floor(h * 3)) >= 0.35 ? 1 : 0)); break; }
      case 4: { const z = Math.abs(a - 0.5) * 2, s = 1 - ss(0.016, 0.016 + fa * 2.2, Math.abs(z - 0.8)); to(0.85 * s * (fract(h) >= 0.42 ? 1 : 0) * (1 - ss(0.3, 0.7, fh))); break; }
      case 5: { const gx = Math.floor(a), gy = Math.floor(h), k = hash(gx + 3, gy + 3), px = a - gx - 0.5 + (hash(gx, gy) - 0.5) * 0.4, py = h - gy - 0.5 + (hash(gx + 7, gy + 7) - 0.5) * 0.4, w = 6.28318 / 5; let z = Math.atan2(px, py); z = Math.abs(z + w * 0.5 - Math.floor((z + w * 0.5) / w) * w - w * 0.5); const s = Math.hypot(px, py) * (Math.cos(z) + 1.15 * Math.sin(z)) - (0.15 + 0.12 * k); to(k >= 0.3 && Math.max(Math.abs(fract(a) - 0.5), Math.abs(fract(h) - 0.5)) <= 0.495 ? 1 - ss(-f * 0.75, f * 0.75 + 1e-6, s) : 0); break; }
      case 6: to(edge(0.62, Math.abs(a - 0.5) * 2, fa * 2)); break;
      case 20: to(edge(0, a, fa)); break;
      case 8: metal = 1; break;
      case 10: to(edge(0.5, h + 0.09 * (Math.abs(fract(a * 5) - 0.5) * 2 - 0.5) + 0.035 * (Math.abs(fract(a * 11 + 0.3) - 0.5) * 2 - 0.5), fh + fa * 1.5)); break;
      case 11: to(1 - edge(0.2, Math.hypot(fract(a + 0.5 * (Math.floor(h) & 1)) - 0.5, fract(h) - 0.5), f)); break;
      case 13: { const px = fract(a + 0.5 * (Math.floor(h) & 1)) - 0.5, py = fract(h), z = Math.abs(Math.hypot(px, Math.max(0, 0.55 - py)) - 0.42); pen = (1 - ss(0.03, 0.03 + f * 1.5, z)) * 0.42 * (1 - ss(0.35, 0.7, fh)); break; }
      case 17: { const px = a - 0.5, py = h - 0.5; if ((px <= 0 && py >= 0) || (px >= 0 && py <= 0)) to(1); pen = Math.max(1 - ss(0.012, 0.012 + fa * 1.4, Math.abs(px)), 1 - ss(0.012, 0.012 + fh * 1.4, Math.abs(py))) * 0.6; break; }
      case 7: {
        const cx = (a - 0.5) * 2, cy = (h - 0.5) * 2, px = cx - gaze.x * 0.22, py = cy - gaze.y * 0.22, owl = vl > 1.5, k = f * 2, rr = Math.hypot(px, py); if (owl) { const s = 0.62 + 0.5 * ss(0.5, -0.8, py); r *= s; g *= s; b *= s; }
        to(1 - edge(owl ? 0.34 : 0.5, Math.hypot(px * (owl ? 0.75 : 1), py), k)); to(edge(0.84, Math.hypot(cx, cy), k)); white(1 - edge(0.2, Math.hypot(px + 0.26, py - 0.3), k)); white(0.7 * (1 - edge(0.09, Math.hypot(px - 0.24, py + 0.28), k)));
        const lid = edge(1.05 - 2.15 * blink, cy + 0.16 * (1 - rr), k); r += (d0.r * 1.6 - r) * lid; g += (d0.g * 1.6 - g) * lid; b += (d0.b * 1.6 - b) * lid; bare = 1 - lid; break; }
      case 18: { const s = h - time * 0.55, z = (a - 0.5) * 2 + 0.55 * Math.sin(s * 6 + time * 0.8) * (0.25 + 0.75 * fract(h)), k = fract(h); alpha = (1 - edge(0.34 * (1 - k) + 0.05, Math.abs(z), fa * 2 + fh * 3)) * 0.62 * ss(0, 0.15, k) * (1 - k); bare = 1; r = g = b = 1; break; }
      case 19: { const s = (Math.hypot(a, h) / 11.5) * (1 + 0.05 * Math.sin(time * 9) + 0.04 * Math.sin(time * 14.3)); alpha = vl * lamp * (0.42 * (1 - ss(0.3, 0.42, s)) + 0.26 * (1 - ss(0.58, 0.72, s)) + 0.16 * (1 - ss(0.88, 1, s))); bare = 1; r *= 1.15; g *= 1.15; b *= 1.15; break; }
      case 12: { bare = 1; to(ss(0.2, 0.9, 1 - Math.abs(nx * ex + ny * ey + nz * ez))); r *= lamp; g *= lamp; b *= lamp; break; }
      case 9: case 14: case 15: { const z = a * 0.8 + h, k = fa * 0.8 + fh, shine = Math.max(edge(0.62, z, k) * (1 - edge(0.86, z, k)), edge(0.94, z, k) * (1 - edge(1, z, k))); bare = 1; if (id === 9) { r = g = b = 1; alpha = 0.1 + 0.5 * shine; } else if (id === 14) { to(ss(0.95, 0, h) * 0.55); r += shine * 0.42; g += shine * 0.42; b += shine * 0.42; alpha = 0.97; } else { r = r * 1.25 + 0.05; g = g * 1.25 + 0.05; b = b * 1.25 + 0.05; white(0.7 * shine); alpha = 0.46 + 0.3 * shine; } break; }
    }
    if (id !== 7 && id !== 15 && id !== 19) { r *= vl; g *= vl; b *= vl; }
    { const y0 = r * 0.2126 + g * 0.7152 + b * 0.0722, k = 1 - pen; r = Math.max(0, y0 + (r - y0) * 1.12) * k; g = Math.max(0, y0 + (g - y0) * 1.12) * k; b = Math.max(0, y0 + (b - y0) * 1.12) * k; }
    if (bare >= 1) { OUT[0] = r; OUT[1] = g; OUT[2] = b; }
    else {
      let light = ss(0.02, 0.075, nx * sun.x + ny * sun.y + nz * sun.z); if (light > 0 && shadowed) { const s = 0.01 * (FRONT ? 1 : -1); light *= sunlit(wx + nx * s, wy + ny * s, wz + nz * s); } const under = 1 - ss(0.35, 0.95, -ny) * 0.35, sr = r * shade.r * under, sg = g * shade.g * under, sb = b * shade.b * under; let or = sr + (r * lit.r - sr) * light, og = sg + (g * lit.g - sg) * light, ob = sb + (b * lit.b - sb) * light;
      if (metal) { const cl = 1 / (Math.hypot(ez, ex) || 1), s = nx * ez * cl - nz * ex * cl, k = edge(0.38, s, 0.02), z = 0.9 * ss(-0.55, -0.3, ny) * Math.max(edge(-0.56, s, 0.02) * (1 - edge(-0.36, s, 0.02)), edge(-0.28, s, 0.02) * (1 - edge(-0.22, s, 0.02))), m = 0.4 + 0.6 * light; or *= 1 - 0.38 * k; og *= 1 - 0.38 * k; ob *= 1 - 0.22 * k; or += (m - or) * z; og += (0.98 * m - og) * z; ob += (0.94 * m - ob) * z; }
      const back = nx * rimTo.x + ny * rimTo.y + nz * rimTo.z, rim = ss(0.43, 0.52, (1 - Math.max(nx * ex + ny * ey + nz * ez, 0)) * (0.5 + 0.85 * Math.max(back, 0))) * ss(-0.05, 0.3, back) * 0.85; if (rim > 0) { or += (or * 0.42 + rimC.r * (0.42 + 0.68 * Math.sqrt(r)) - or) * rim; og += (og * 0.42 + rimC.g * (0.42 + 0.68 * Math.sqrt(g)) - og) * rim; ob += (ob * 0.42 + rimC.b * (0.42 + 0.68 * Math.sqrt(b)) - ob) * rim; }
      OUT[0] = or + (r - or) * bare; OUT[1] = og + (g - og) * bare; OUT[2] = ob + (b - ob) * bare; if (bare < 0.5) lean();
    }
    wash(air, air.w * (id === 12 ? 1 - 0.75 * bare : 1)); wash(flashC, flash); OUT[3] = alpha * seenK;
  };
}

// ── things of wood and paper ──────────────────────────────────────────────
export function paperInk(p: { u: Uniforms; g: BufferGeometry }, eye: Vector3, sunlit: Sunlit | null): Ink {
  const u = p.u, c = p.g.getAttribute("color").array, sun = v3(u, "uSun"), lit = col(u, "uLit"), shade = col(u, "uShade"), backTo = v3(u, "uBack"), backC = col(u, "uBackCol"), lamp = v4(u, "uLamp"), lampC = col(u, "uLampCol"), glow = num(u, "uGlow"), grey = u.uGrey ? num(u, "uGrey") : 0;
  return (q, t, x, y) => {
    place(q, t, x, y); const r = mix3(c, 3, 0), g = mix3(c, 3, 1), b = mix3(c, 3, 2); let nx = mix3(q.nor, 3, 0), ny = mix3(q.nor, 3, 1), nz = mix3(q.nor, 3, 2), l = 1 / (Math.hypot(nx, ny, nz) || 1); if (!FRONT) l = -l; nx *= l; ny *= l; nz *= l;
    const wx = mix3(q.at, 3, 0), wy = mix3(q.at, 3, 1), wz = mix3(q.at, 3, 2); let ex = eye.x - wx, ey = eye.y - wy, ez = eye.z - wz; l = 1 / Math.hypot(ex, ey, ez); ex *= l; ey *= l; ez *= l;
    const s = sunlit ? 0.25 + 0.75 * sunlit(wx, wy, wz) : 1, d = nx * sun.x + ny * sun.y + nz * sun.z, k = ss(-0.06, 0.12, d) * s, m = 0.35 + 0.65 * ss(0.42, 0.52, d) * s, bk = nx * backTo.x + ny * backTo.y + nz * backTo.z, thro = ss(0.15, 0.85, Math.max(bk, 0)) * 0.55, rim = Math.pow(1 - Math.abs(nx * ex + ny * ey + nz * ez), 2.2) * ss(-0.1, 0.45, bk) * 0.16;
    const tx = lamp.x - wx, ty = lamp.y - wy, tz = lamp.z - wz, far = Math.hypot(tx, ty, tz); let z = at01(1 - far / lamp.w); if (z > 0) { z *= z * (0.4 + 0.6 * Math.max((nx * tx + ny * ty + nz * tz) / Math.max(far, 0.001), 0)); z = z * 0.5 + (Math.floor(z * 6 + 0.5) / 6) * 0.5; }
    const one = (v: number, L: number, S: number, H: number, P: number) => v * S + (v * (0.98 + (L - 0.98) * m) - v * S) * k + v * H * thro + H * rim + v * P * z + v * glow;
    OUT[0] = one(r, lit.r, shade.r, backC.r, lampC.r); OUT[1] = one(g, lit.g, shade.g, backC.g, lampC.g); OUT[2] = one(b, lit.b, shade.b, backC.b, lampC.b); OUT[3] = 1;
    // Where the land has lost its colour, what stands on it has too (`aired` in `paper.ts`).
    if (grey) { const v = OUT[0]! * 0.2126 + OUT[1]! * 0.7152 + OUT[2]! * 0.0722; OUT[0] = OUT[0]! + (v * 0.92 - OUT[0]!) * grey; OUT[1] = OUT[1]! + (v * 0.94 - OUT[1]!) * grey; OUT[2] = OUT[2]! + (v - OUT[2]!) * grey; }
  };
}
/** A coin (`coin.ts`): `face` is the drawing on it, `kind` says of every point whether it is the front, the edge or the back. */
export function coinInk(p: { u: Uniforms; g: BufferGeometry }, eye: Vector3, face: Pix): Ink {
  const u = p.u, kind = p.g.getAttribute("aKind").array, bind = p.g.getAttribute("position").array, sun = v3(u, "uSun"), lit = col(u, "uLit"), shade = col(u, "uShade"), rimTo = v3(u, "uRimTo"), rimC = col(u, "uRim"), rand = col(u, "uEdge"), metal = num(u, "uMetal"), flash = num(u, "uFlash");
  return (q, t, x, y) => {
    place(q, t, x, y); const k = mix3(kind, 1, 0), side = k > 0.5 && k < 1.5, bx = mix3(bind, 3, 0) / 1.62; let r = rand.r, g = rand.g, b = rand.b; const px = (k > 1.5 ? -bx : bx) + 0.5, py = mix3(bind, 3, 1) / 1.62 + 0.5; if (!side) { read(face, px, 1 - py); r = LIGHT[(T[0]! * 255) | 0]!; g = LIGHT[(T[1]! * 255) | 0]!; b = LIGHT[(T[2]! * 255) | 0]!; }
    let nx = mix3(q.nor, 3, 0), ny = mix3(q.nor, 3, 1), nz = mix3(q.nor, 3, 2), l = 1 / (Math.hypot(nx, ny, nz) || 1); const wx = mix3(q.at, 3, 0), wy = mix3(q.at, 3, 1), wz = mix3(q.at, 3, 2); let ex = eye.x - wx, ey = eye.y - wy, ez = eye.z - wz; const m = 1 / Math.hypot(ex, ey, ez); ex *= m; ey *= m; ez *= m; if (nx * ex + ny * ey + nz * ez < 0) l = -l; nx *= l; ny *= l; nz *= l;
    const d = nx * sun.x + ny * sun.y + nz * sun.z, li = ss(-0.02, 0.06, d), hx = sun.x + ex, hy = sun.y + ey, hz = sun.z + ez, s = Math.pow(Math.max((nx * hx + ny * hy + nz * hz) / Math.hypot(hx, hy, hz), 0), 26), rim = side ? 1 : 0, z = metal * (0.12 + 0.88 * rim) * (ss(0.42, 0.5, s) * 0.5 + 0.2 * ss(0.1, 0.14, s));
    const f = fract((px + py * 0.55) * 0.5 + nx * 1.7 + ny * 0.7), glint = metal * (ss(0.03, 0.05, f) - ss(0.13, 0.15, f) + 0.7 * (ss(0.18, 0.19, f) - ss(0.21, 0.22, f))) * (0.22 + 0.12 * rim) * ss(0.02, 0.2, Math.hypot(nx, ny)), e = Math.pow(1 - Math.max(nx * ex + ny * ey + nz * ez, 0), 3) * ss(0, 0.5, nx * rimTo.x + ny * rimTo.y + nz * rimTo.z) * 0.6;
    OUT[0] = r * (shade.r + (lit.r - shade.r) * li) + z + glint + rimC.r * e; OUT[1] = g * (shade.g + (lit.g - shade.g) * li) + z * 0.93 + glint * 0.95 + rimC.g * e; OUT[2] = b * (shade.b + (lit.b - shade.b) * li) + z * 0.72 + glint * 0.8 + rimC.b * e; OUT[3] = 1; if (flash) { OUT[0]! += (1 - OUT[0]!) * flash; OUT[1]! += (1 - OUT[1]!) * flash; OUT[2]! += (1 - OUT[2]!) * flash; }
  };
}
export function plainInk(p: { u: Uniforms }): Ink { const c = col(p.u, "uInk"); return () => { OUT[0] = c.r; OUT[1] = c.g; OUT[2] = c.b; OUT[3] = 1; }; }
export type { Uniforms, Vector2 };
