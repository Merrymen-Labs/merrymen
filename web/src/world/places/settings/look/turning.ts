/**
 * HOW HE IS TURNED by a finger: he goes along with it, keeps some of the swing when it lets go, stands a while so that one
 * can look at him, and turns back to the mirror. The picture finds the short way back by itself.
 */
import { clamp } from "../../../kit/hand";

/** After this many seconds of rest he turns back. */
const RESTS = 2.4, WHOLE = Math.PI * 2;
/** One pull across this many pixels turns him once round. */
export const ROUND_PX = 340;
const both = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);

export class Turning {
  /** Radians, any number of rounds. */
  x = 0; v = 0; calm = false;
  private held = false; private from = 0; private last = { x: 0, t: 0 }; private rest = 0; private way: { from: number; to: number; t: number; secs: number } | null = null;
  constructor(private readonly show: (x: number) => void) {}
  get still() { return !this.held && !this.way && !this.v && !this.x; }
  grab(t = 0) { this.held = true; this.way = null; this.v = 0; this.from = this.x; this.last = { x: this.x, t }; }
  drag(px: number, t: number) {
    if (!this.held) return; const x = this.from + (px / ROUND_PX) * WHOLE, dt = (t - this.last.t) / 1000;
    if (dt > 0.004) { this.v = clamp((x - this.last.x) / dt, -16, 16) * 0.6 + this.v * 0.4; this.last = { x, t }; } this.x = x; this.show(x);
  }
  drop(t = this.last.t) { if (!this.held) return; this.held = false; this.rest = 0; if (this.calm || t - this.last.t > 90) this.v = 0; }
  /** A small turn from a key. */
  nudge(by: number) { this.go(this.x + by, 0.32); }
  /** Turns by itself, over so many seconds. */
  go(to: number, secs: number) { this.held = false; this.v = 0; this.rest = 0; if (this.calm) { this.x = to; this.show(to); return; } this.way = { from: this.x, to, t: 0, secs }; }
  /** Back to the mirror; or somebody else stands there now, and nobody has turned them yet. */
  zero() { this.held = false; this.way = null; this.x = this.v = this.rest = 0; this.show(0); }
  /** Moves on by one step; false when there is nothing more to move. */
  step(dt: number): boolean {
    if (this.held) return true;
    const w = this.way; if (w) { w.t += dt; const k = clamp(w.t / w.secs); this.x = w.from + (w.to - w.from) * both(k); if (k >= 1) this.way = null; this.show(this.x); if (this.way || this.x) return true; return false; }
    if (this.v) { this.x += this.v * dt; this.v *= Math.exp(-2.6 * dt); if (Math.abs(this.v) < 0.25) this.v = 0; this.show(this.x); return true; }
    if (!this.x) return false; this.rest += dt; if (this.rest < RESTS) return true; this.zero(); return false;
  }
}
