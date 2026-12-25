/**
 * TURNS AND SPRINGS, on plain numbers. Everything here works on flat arrays [x, y, z, w] at an offset, so a
 * whole body can be posed sixty times a second without making a single object.
 */
export type Nums = Float32Array | Float64Array;

/** out = a * b */
export function mul(out: Nums, o: number, a: Nums, i: number, b: Nums, j: number) {
  const ax = a[i]!, ay = a[i + 1]!, az = a[i + 2]!, aw = a[i + 3]!, bx = b[j]!, by = b[j + 1]!, bz = b[j + 2]!, bw = b[j + 3]!;
  out[o] = aw * bx + ax * bw + ay * bz - az * by;
  out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** out = inverse(a) * b */
export function invMul(out: Nums, o: number, a: Nums, i: number, b: Nums, j: number) {
  const ax = -a[i]!, ay = -a[i + 1]!, az = -a[i + 2]!, aw = a[i + 3]!, bx = b[j]!, by = b[j + 1]!, bz = b[j + 2]!, bw = b[j + 3]!;
  out[o] = aw * bx + ax * bw + ay * bz - az * by;
  out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** out = a * inverse(b) */
export function mulInv(out: Nums, o: number, a: Nums, i: number, b: Nums, j: number) {
  const ax = a[i]!, ay = a[i + 1]!, az = a[i + 2]!, aw = a[i + 3]!, bx = -b[j]!, by = -b[j + 1]!, bz = -b[j + 2]!, bw = b[j + 3]!;
  out[o] = aw * bx + ax * bw + ay * bz - az * by;
  out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function unit(q: Nums, i: number) {
  const l = Math.hypot(q[i]!, q[i + 1]!, q[i + 2]!, q[i + 3]!) || 1;
  q[i]! /= l; q[i + 1]! /= l; q[i + 2]! /= l; q[i + 3]! /= l;
}
/** out = the turn t of the way from a to b, the short way round. Straight-line, which is exact enough between frames a thirtieth apart. */
export function mix(out: Nums, o: number, a: Nums, i: number, b: Nums, j: number, t: number) {
  const s = a[i]! * b[j]! + a[i + 1]! * b[j + 1]! + a[i + 2]! * b[j + 2]! + a[i + 3]! * b[j + 3]! < 0 ? -t : t, u = 1 - t;
  out[o] = a[i]! * u + b[j]! * s; out[o + 1] = a[i + 1]! * u + b[j + 1]! * s; out[o + 2] = a[i + 2]! * u + b[j + 2]! * s; out[o + 3] = a[i + 3]! * u + b[j + 3]! * s;
  unit(out, o);
}
/** The turn at i as an axis times an angle, written to three numbers, always the short way round. */
export function toArc(out: Nums, o: number, q: Nums, i: number) {
  const f = q[i + 3]! < 0 ? -1 : 1, x = q[i]! * f, y = q[i + 1]! * f, z = q[i + 2]! * f, w = q[i + 3]! * f, s = Math.hypot(x, y, z);
  const k = s < 1e-7 ? 2 : (2 * Math.atan2(s, w)) / s;
  out[o] = x * k; out[o + 1] = y * k; out[o + 2] = z * k;
}
export function fromArc(out: Nums, o: number, a: Nums, i: number) {
  const x = a[i]!, y = a[i + 1]!, z = a[i + 2]!, n = Math.hypot(x, y, z), k = n < 1e-7 ? 0.5 : Math.sin(n / 2) / n;
  out[o] = x * k; out[o + 1] = y * k; out[o + 2] = z * k; out[o + 3] = Math.cos(n / 2);
}
/** v turned by q, written over v. */
export function turn(v: Nums, o: number, q: Nums, i: number) {
  const x = v[o]!, y = v[o + 1]!, z = v[o + 2]!, qx = q[i]!, qy = q[i + 1]!, qz = q[i + 2]!, qw = q[i + 3]!;
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  v[o] = x + qw * tx + qy * tz - qz * ty; v[o + 1] = y + qw * ty + qz * tx - qx * tz; v[o + 2] = z + qw * tz + qx * ty - qy * tx;
}
/** The shortest turn that takes direction a onto direction b. */
export function between(out: Nums, o: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const la = Math.hypot(ax, ay, az) || 1, lb = Math.hypot(bx, by, bz) || 1;
  ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
  const d = ax * bx + ay * by + az * bz;
  if (d < -0.99999) { const px = Math.abs(ax) < 0.8 ? 1 : 0, py = px ? 0 : 1; let cx = ay * 0 - az * py, cy = az * px - ax * 0, cz = ax * py - ay * px; const l = Math.hypot(cx, cy, cz) || 1; cx /= l; cy /= l; cz /= l; out[o] = cx; out[o + 1] = cy; out[o + 2] = cz; out[o + 3] = 0; return; }
  out[o] = ay * bz - az * by; out[o + 1] = az * bx - ax * bz; out[o + 2] = ax * by - ay * bx; out[o + 3] = 1 + d;
  unit(out, o);
}

/** A number on a spring. `w` is how eager it is, `z` how much it is damped (1 = no overshoot). */
export class Spring {
  v = 0;
  constructor(public x: number, public to = x, public w = 6, public z = 1) {}
  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.to - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  jump(to = this.to) { this.x = this.to = to; this.v = 0; }
  get still() { return Math.abs(this.to - this.x) < 1e-4 && Math.abs(this.v) < 1e-3; }
}
/** The same dice every time: a number from 0 to 1 for a seed. */
export const dice = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
