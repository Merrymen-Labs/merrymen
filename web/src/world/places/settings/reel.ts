/**
 * ONE NUMBER THAT EVERYTHING ON THE STAGE HANGS ON: which thing stands in front, with everything between two of them. The
 * finger holds it, it runs on when it is let go, and it comes to rest on a thing. The things stand in a ring, so there
 * is always one on either side. The tools on the rope, the words in the sky and the place he walks to follow it.
 */
import { Bounce, clamp, move, rest } from "../../kit/hand";

const RUN = 0.2;
export class Reel {
  /** Where it is, in things, not yet brought back into the ring. `v` is how fast, in things a second. */
  x: number; v = 0;
  private held: { x: number; at: { t: number; x: number }[] } | null = null; private readonly spring: Bounce; private readonly ears = new Set<(x: number, v: number) => void>();
  /** Told which thing it is going to stop at, as soon as that is decided. */
  onStop: (i: number) => void = () => {}; calm = false;
  constructor(readonly n: number, at: number) { this.x = at; this.spring = new Bounce(at, at, 11.5, 0.8); }
  /** The number of a thing, wherever in the ring one counts from. */
  round(x: number): number { const i = Math.round(x) % this.n; return i < 0 ? i + this.n : i; }
  /** How far thing `i` stands from the front, the shorter way round. */
  off(i: number, x = this.x): number { const d = (((i - x) % this.n) + this.n) % this.n; return d > this.n / 2 ? d - this.n : d; }
  hear(f: (x: number, v: number) => void): () => void { this.ears.add(f); f(this.x, 0); return () => { this.ears.delete(f); }; }
  private paint() { for (const f of this.ears) f(this.x, this.v); }
  get isHeld() { return this.held !== null; } get to() { return this.round(this.spring.to); }

  grab() { rest(this.tick); this.held = { x: this.x, at: [] }; this.v = 0; }
  /** How far it was pulled since it was taken, in things. */
  drag(by: number, t: number) {
    const h = this.held; if (!h) return; const x = h.x - by; h.at.push({ t, x }); while (h.at.length > 2 && t - h.at[0]!.t > 90) h.at.shift(); const a = h.at[0]!, d = (t - a.t) / 1000; this.v = d > 0.008 ? clamp((x - a.x) / d, -40, 40) : this.v; this.x = x; this.paint();
  }
  /** Let go. `most` is how many things one pull may pass: one on the picture, as many as it likes on the rope. */
  drop(most = Infinity) { const h = this.held; if (!h) return; this.held = null; const from = Math.round(h.x); this.run(clamp(Math.round(this.x + this.v * RUN), from - most, from + most)); }
  /** To that thing, the shorter way round. */
  go(i: number) { if (!this.held) this.run(Math.round(this.spring.to) + Math.round(this.off(i, Math.round(this.spring.to)))); }
  step(by: number) { if (!this.held) this.run(Math.round(this.spring.to) + by); }
  private run(to: number) {
    this.spring.x = this.x; this.spring.v = clamp(this.v, -16, 16); this.spring.to = to; this.onStop(this.round(to)); if (this.calm) { this.stop(); this.paint(); return; } move(this.tick);
  }
  /** At rest it is counted from the start of the ring again. */
  private stop() { this.x = this.round(this.spring.to); this.v = 0; this.spring.jump(this.x); }
  private readonly tick = (dt: number): boolean => { if (this.held) return false; this.x = this.spring.step(dt); this.v = this.spring.v; const on = !(Math.abs(this.v) < 0.004 && Math.abs(this.spring.to - this.x) < 0.0008); if (!on) this.stop(); this.paint(); return on; };
  end() { rest(this.tick); this.ears.clear(); }
}
