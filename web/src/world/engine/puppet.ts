/**
 * WHERE HE IS WHILE SOMEBODY PLAYS WITH HIM. The movements move his bones; this moves the whole of him, with weight: he
 * leans about his feet, swings about his hood, turns over in the air, is pressed flat when he lands and springs back.
 *
 * He is always held by one point (feet, hood or middle). Changing the point never moves him, so one toy can begin in the
 * middle of another. Heights and lengths are his own: he is one unit tall, his root is his middle.
 */
import { Vector3, type Object3D } from "three";
import { clamp, Spring } from "./turn";

export type By = "feet" | "hood" | "mid";
/** How fast things fall. A little faster than life for his size, as in the acts. */
export const G = 9.5;
const V = new Vector3(), HERE = new Vector3(), TURN = Math.PI * 2, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Puppet {
  mode: "stand" | "held" | "air" | "go" | "slide" = "stand";
  /** The point he is held by, where it is, and how fast it goes. */
  by: By = "feet"; readonly p = new Vector3(); readonly v = new Vector3();
  /** Forwards and to your left, about that point. */
  readonly tx = new Spring(0, 0, 13, 0.5); readonly tz = new Spring(0, 0, 13, 0.5);
  /** Pressed flat (above zero) or drawn long (below). */
  readonly flat = new Spring(0, 0, 25, 0.34);
  yaw = 0; yawTo = 0; turnBy = 9;
  /** What pulls at his hood. */
  readonly pull = new Vector3(); private readonly px = new Spring(0, 0, 27, 0.8); private readonly py = new Spring(0, 0, 27, 0.8);
  /** What is left of a difference that nobody should see as a jump; it dies away. */
  readonly off = new Vector3(); quick = 16;
  /** Called when his feet meet the ground, with how fast. */
  landed: ((speed: number) => void) | null = null;
  private readonly to = new Vector3(); private pace = 0; private gone = 0; private spin = 0; private readonly was = new Vector3(); private readonly speedNow = new Vector3();
  private readonly pins: Record<By, Vector3>;
  constructor(readonly root: Object3D, private readonly ground: (x: number, z: number) => number, hood = new Vector3(0, 0.3, -0.05)) { this.pins = { feet: new Vector3(0, -0.5, 0), hood, mid: new Vector3() }; }

  /** From here on he is moved from here. */
  take() { const r = this.root; this.mode = "stand"; this.yaw = this.yawTo = r.rotation.y; for (const s of [this.tx, this.tz, this.flat]) s.jump(0); this.off.set(0, 0, 0); this.pin("feet"); this.was.copy(r.position); this.v.set(0, 0, 0); this.speedNow.set(0, 0, 0); }
  /** And here he is his own again, upright; if he stands, exactly where his feet are. */
  give() { const r = this.root; if (this.mode === "stand" && this.by === "feet") { this.off.set(0, 0, 0); r.position.set(this.p.x, this.p.y + 0.5, this.p.z); } r.rotation.set(0, wrap(this.yaw), 0, "XYZ"); r.scale.setScalar(1); }
  /** A hair beside his place: he is put right without anybody seeing it. */
  ease(x: number, z: number) { this.off.x += this.p.x - x; this.off.z += this.p.z - z; this.p.x = x; this.p.z = z; }
  get still() { return this.mode === "stand" && this.tx.to === 0 && this.tz.to === 0 && this.flat.to === 0 && Math.abs(this.tx.x) + Math.abs(this.tz.x) + Math.abs(this.flat.x) < 0.012 && this.off.lengthSq() < 1e-5 && Math.abs(wrap(this.yawTo - this.yaw)) < 0.03; }
  /** A point of him, in the world. */
  spot(by: By, out: Vector3) { const r = this.root; return out.copy(this.pins[by]).multiply(r.scale).applyQuaternion(r.quaternion).add(r.position); }
  /** Held by another point from now on, without moving. */
  private pin(by: By) { this.spot(by, this.p); this.off.set(0, 0, 0); this.by = by; }
  get floor() { return this.ground(this.p.x, this.p.z); }

  stand() { if (this.by !== "feet") this.pin("feet"); this.mode = "stand"; this.v.set(0, 0, 0); this.settle(); }
  /** Something has him by the hood. `pull` is where it wants the hood to be. */
  hang() { if (this.mode === "held") return; this.pin("hood"); this.mode = "held"; this.pull.copy(this.p); this.px.jump(this.p.x); this.py.jump(this.p.y); this.px.v = clamp(this.speedNow.x, -3, 3); this.py.v = clamp(this.speedNow.y, -3, 3); this.tx.to = this.tz.to = 0; this.unwind(); }
  /** Off the ground, or let go: from now on only his weight counts. `spin`: whole turns about the middle until he lands. */
  fly(x: number, y: number, z: number, spin = 0) {
    const fresh = this.mode === "stand" || this.mode === "go" || this.mode === "slide"; if (!fresh || spin) this.pin("mid"); this.mode = "air"; this.v.set(x, y, z); this.unwind(); for (const s of [this.tx, this.tz]) { s.to = 0; s.w = 7; s.z = 0.6; } this.flat.to = 0; this.spin = 0;
    if (spin) { const h = Math.max(0, this.p.y - 0.42 - this.floor), secs = (y + Math.sqrt(y * y + 2 * G * h)) / G; this.spin = (spin * TURN - this.tz.x) / Math.max(0.2, secs); this.tz.v = this.spin; }
  }
  get flying() { return this.speedNow; }
  /** Along the ground, slower and slower: a roll that runs out. */
  slide(x: number, secs: number) { if (this.by !== "feet") this.pin("feet"); this.mode = "slide"; this.v.set((x * 2.2) / secs, 0, 0); this.pace = 2.2 / secs; this.gone = secs; this.settle(); }
  /** On his own feet to a place. `pace` in body heights a second. */
  go(x: number, z: number, pace: number) { if (this.by !== "feet") this.pin("feet"); this.mode = "go"; this.to.set(x, 0, z); this.pace = pace; this.gone = 0; this.settle(); }
  /** At once, because something real has happened: what is left of the way is gone in a quarter of a second. */
  home(at: Vector3, yaw: number) { const r = this.root; HERE.copy(r.position); this.p.set(at.x, at.y - 0.5, at.z); this.unwind(); this.by = "feet"; this.mode = "stand"; this.yawTo = yaw; this.turnBy = 22; for (const s of [this.tx, this.tz, this.flat]) { s.to = 0; s.v = 0; s.w = 28; s.z = 1; } this.off.set(0, 0, 0); this.place(); this.off.copy(HERE).sub(r.position); this.quick = 25; this.place(); }
  private settle() { this.unwind(); for (const s of [this.tx, this.tz]) { s.to = 0; s.w = 13; s.z = 0.5; } this.flat.w = 25; this.flat.z = 0.34; this.flat.to = 0; this.quick = 16; this.turnBy = 9; this.spin = 0; }
  private unwind() { this.tz.x -= Math.round(this.tz.x / TURN) * TURN; this.tx.x -= Math.round(this.tx.x / TURN) * TURN; }

  step(dt: number) {
    if (dt <= 0) return; const { p, v, tx, tz } = this;
    if (this.mode === "held") this.swing(dt);
    else if (this.mode === "air") {
      v.y -= G * dt; p.addScaledVector(v, dt); if (this.spin) tz.x += this.spin * dt; else { tz.step(dt); tx.step(dt); }
      const low = this.by === "feet" ? p.y : p.y - 0.5 * (this.spin ? 0.84 : Math.max(0.3, Math.cos(tz.x) * Math.cos(tx.x))); if (low <= this.floor && v.y < 0) this.land();
    } else {
      if (this.mode === "slide") { p.x += v.x * dt; v.x *= Math.exp(-this.pace * dt); if ((this.gone -= dt) <= 0) this.stand(); }
      if (this.mode === "go") { const dx = this.to.x - p.x, dz = this.to.z - p.z, l = Math.hypot(dx, dz); this.gone += dt; if (l < 0.012 || this.gone > 6) { p.x = this.to.x; p.z = this.to.z; this.mode = "stand"; } else { const s = Math.min(l, this.pace * Math.min(1, l / 0.16 + 0.3) * Math.min(1, 0.4 + this.gone * 4) * dt); p.x += (dx / l) * s; p.z += (dz / l) * s; } }
      tx.step(dt); tz.step(dt); p.y = this.floor;
    }
    this.flat.step(dt); this.off.multiplyScalar(Math.exp(-dt * this.quick)); this.yaw += wrap(this.yawTo - this.yaw) * (1 - Math.exp(-dt * this.turnBy)); this.place();
    const r = this.root.position, k = 1 - Math.exp(-dt * 26); this.speedNow.lerp(V.copy(r).sub(this.was).multiplyScalar(1 / dt), k); this.was.copy(r);
  }
  private land() {
    const { p, v, tz } = this, fast = -v.y, y = this.root.position.y, turning = this.spin ? 0 : clamp(tz.v, -3, 3), x = p.x; this.unwind(); if (this.by !== "feet") { this.spot("feet", p); this.by = "feet"; if (this.spin) p.x = x; } this.off.set(0, 0, 0);
    p.y = this.floor; this.mode = "stand"; v.set(0, 0, 0); this.settle(); tz.v = turning; this.place(); this.off.y = clamp(y - this.root.position.y, -0.3, 0.3); this.flat.v = clamp(fast * 2.1, 0, 8.5); this.place(); this.landed?.(fast);
  }
  /** He hangs like a bell from a string: what carries him runs ahead, he follows, and his weight brings him back. */
  private swing(dt: number) {
    const { p, tx, tz, px, py } = this, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, L = 0.36; px.to = this.pull.x; py.to = Math.max(this.pull.y, this.floor + 0.5 + this.pins.hood.y + 0.015); let ay = 0;
    for (let i = 0; i < n; i++) {
      const vx = px.v, vy = py.v; px.step(h); py.step(h); const ax = clamp((px.v - vx) / h, -34, 34); ay = clamp((py.v - vy) / h, -40, 60); const g = Math.max(2, G + ay * 0.5), bend = (s: Spring, a: number, soft: number) => {
        // The further he is out, the harder it gets: his clothes hold him, he is no wheel. Caught upside down in the air he is let round, never set upright.
        const most = Math.max(1.3, Math.abs(s.x)), far = Math.min(0.9, Math.max(0, Math.abs(s.x) - 0.62)), stiff = far * far * 260 * Math.sign(s.x); s.v += (-(g / L) * Math.sin(s.x) - ((a * 0.78) / L) * Math.cos(s.x) - (soft + far * 9) * s.v - stiff) * h; s.x = clamp(s.x + s.v * h, -most, most);
      };
      bend(tz, ax, 1.9); bend(tx, 0, 1.9);
    }
    p.x = px.x; p.y = py.x; p.z += (this.pull.z - p.z) * Math.min(1, dt * 9); this.flat.to = clamp(-0.03 - ay * 0.0016, -0.09, 0.05);
  }
  private place() {
    const r = this.root, s = this.flat.x; r.scale.set(1 + s * 0.42, 1 - s, 1 + s * 0.42); r.rotation.set(this.tx.x, this.yaw, this.tz.x, "ZXY");
    r.position.copy(this.p).sub(V.copy(this.pins[this.by]).multiply(r.scale).applyQuaternion(r.quaternion)).add(this.off);
  }
}
