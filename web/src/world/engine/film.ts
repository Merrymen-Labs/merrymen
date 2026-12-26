/**
 * THE CLOCKWORK OF AN ACT. A script says what happens and then how long to wait; the clock is the picture's own, so an
 * act can be held, slowed down, or run to any moment in one go when somebody drags the line under it.
 */
export type Script = Generator<number | (() => boolean), void, void>;
type Tween = { from: number; secs: number; f: (k: number) => void; over: boolean };
export const ease = { out: (k: number) => 1 - (1 - k) ** 3, in: (k: number) => k * k * k, both: (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2), back: (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, line: (k: number) => k };

export class Film {
  t = 0; over = false;
  private wake = 0; private until: (() => boolean) | null = null; private readonly tweens: Tween[] = []; private readonly after: (() => void)[] = [];
  /** `most`: however badly a script is written, it ends by then. */
  constructor(private readonly script: Script, private readonly most = 12) { this.run(); }
  step(dt: number) {
    if (this.over) return; this.t += dt; if (this.t > this.most) { this.end(); return; } this.run(); if (this.over) return;
    for (const w of [...this.tweens]) { if (w.over) continue; const k = Math.min(1, Math.max(0, (this.t - w.from) / w.secs)); w.f(k); if (k >= 1) { w.over = true; this.tweens.splice(this.tweens.indexOf(w), 1); } }
  }
  private run() {
    for (let guard = 0; guard < 200 && !this.over; guard++) {
      if (this.until ? !this.until() : this.t + 1e-6 < this.wake) return;
      if (this.until) { this.until = null; this.wake = this.t; }
      const r = this.script.next(); if (r.done) { this.finish(); return; } if (typeof r.value === "function") this.until = r.value; else this.wake += r.value;
    }
  }
  /** Something that moves from now on for so many seconds: `f` hears 0 to 1. */
  tween(secs: number, f: (k: number) => void, curve: (k: number) => number = ease.out) { this.tweens.push({ from: this.t, secs: Math.max(secs, 1e-3), f: (k) => f(curve(k)), over: false }); f(curve(0)); }
  /** Runs when the act is over, however it ended: at once when it was over before anybody asked. The last asked is the first done. */
  later(f: () => void) { if (this.over) f(); else this.after.push(f); }
  /** Cuts it short: what moves arrives at once, and whatever was borrowed is put back. */
  end() { if (this.over) return; for (const w of this.tweens.splice(0)) if (!w.over) w.f(1); try { this.script.return(); } finally { this.finish(); } }
  private finish() { if (this.over) return; this.over = true; for (const w of this.tweens.splice(0)) if (!w.over) w.f(1); for (const f of this.after.reverse()) f(); this.after.length = 0; }
}
