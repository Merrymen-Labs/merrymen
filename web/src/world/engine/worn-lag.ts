/**
 * WHAT TRAILS BEHIND. A feather, the end of a band or the point of a hat hangs on one spring, felt out in the world, so
 * that a step, a turn or a gust moves it by itself. The same law as his hair, for things that are not part of him.
 */
import { Matrix4, Vector3, Vector4 } from "three";
import { between } from "./turn";
import { cm, type Joint } from "./worn-cut";

const W = new Matrix4(), O = new Vector3(), D = new Vector3(), V = new Vector3(), Q = new Float32Array(4);

export class Lag {
  private readonly p = new Vector3(); private readonly d = new Vector3(); private readonly len: number; private readonly x = new Vector3(); private readonly was = new Vector3(); private fresh = true; private last = 1 / 60;
  constructor(readonly j: Joint, private readonly odd = 0) { this.p.set(...j.at).multiplyScalar(cm); this.d.set(...j.to).multiplyScalar(cm).sub(this.p); this.len = this.d.length(); this.d.normalize(); }
  loose() { this.fresh = true; }
  /** Moves on by `dt`. `at` takes a point of the body at rest to the world. The turn is written to `out`, as the body at rest sees it. */
  step(dt: number, at: Matrix4, wind: Vector3, clock: number, out: Vector4) {
    const j = this.j, x = this.x, was = this.was; W.copy(at); O.copy(this.p).applyMatrix4(W); D.copy(this.p).addScaledVector(this.d, this.len).applyMatrix4(W).sub(O); const L = D.length() || 1e-6; D.multiplyScalar(1 / L);
    if (this.fresh || dt <= 0 || x.distanceToSquared(O) > 1) { x.copy(O).addScaledVector(D, L); was.copy(x); this.fresh = false; }
    // Its numbers are written in centimetres and hang on a person a metre and a half tall, like everything about him.
    const n = Math.min(4, Math.max(1, Math.ceil(dt / 0.017))), h = dt / n, w = j.wind ?? 1, least = Math.cos(j.most ?? 1.2);
    for (let i = 0; i < n && h > 0; i++) {
      const keep = Math.pow(1 - j.d, h * 60) * Math.min(1.6, h / this.last), gust = 0.55 + 0.45 * Math.sin(clock * 2.1 + this.odd) + 0.3 * Math.sin(clock * 5.7 + this.odd * 2.3), a = h * h;
      // Pulled to where it rests, down by its weight, along by the wind.
      V.copy(O).addScaledVector(D, L).sub(x).multiplyScalar(j.k * 6 * a); V.y -= j.g * 0.1 * a; V.addScaledVector(wind, w * gust * 1.6 * a).addScaledVector(x, 1 + keep).addScaledVector(was, -keep); was.copy(x); x.copy(V);
      V.copy(x).sub(O).normalize(); const c = V.dot(D); if (c < least) { V.addScaledVector(D, -c).normalize().multiplyScalar(Math.sin(j.most ?? 1.2)).addScaledVector(D, least); } x.copy(O).addScaledVector(V, L); this.last = h;
    }
    V.copy(x).sub(O).normalize(); const e = W.elements, s = 1 / (Math.hypot(e[0]!, e[1]!, e[2]!) || 1), rx = (e[0]! * V.x + e[1]! * V.y + e[2]! * V.z) * s, ry = (e[4]! * V.x + e[5]! * V.y + e[6]! * V.z) * s, rz = (e[8]! * V.x + e[9]! * V.y + e[10]! * V.z) * s;
    between(Q, 0, this.d.x, this.d.y, this.d.z, rx, ry, rz); out.set(Q[0]!, Q[1]!, Q[2]!, Q[3]!);
  }
}
