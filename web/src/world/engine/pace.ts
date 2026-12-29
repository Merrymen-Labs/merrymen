/**
 * HOW OFTEN AND HOW FINE. A picture that comes every time and is a little softer feels quicker than a sharp one that comes
 * when it can. So this counts the pictures that came late, and when it is more than one in four for a second or two,
 * something is given up: first the pace that only a very quick screen asks for, then a bit of the sharpness, three times at
 * most. Is all well again for a while, a bit of it comes back. And where even the softest comes no sooner, as on a phone
 * that saves its battery, softness was not the cure: then it is sharp again and stays so.
 */
const LATE = 1.6, ENOUGH = 26, WELL = 900;

export class Pace {
  /** 0 is the finest, 3 the coarsest. */
  level = 0;
  /** How long this screen takes from one of its own pictures to the next, in milliseconds. Many phones do not take sixteen, but eight. */
  every = 16.7;
  /** Every second one is enough. On a phone with a quick screen that is so from the start: twice the work would only make it warm. */
  half = false;
  private slow = 0; private well = 0; private back = 0; private called = 0; private drawn = 0; private mean = 16; private before = 0; private vain = false;

  /** Asked at every call of the browser: is this one drawn? */
  due(now: number, wide: boolean): boolean {
    const gone = now - this.called; this.called = now; if (gone > 3 && gone < 60) this.every = Math.min(16.7, this.every + (gone - this.every) * (gone < this.every ? 0.15 : 0.004));
    if (this.every < 10.5 && (this.half || !wide) && now - this.drawn < this.every * 1.5) return false; this.drawn = now; return true;
  }
  /** How long one drawn picture has here. */
  get room() { return this.every > 10.5 || !this.half ? this.every : this.every * 2; }
  /** After every drawn one: how long the last one was seen. Answers whether something has changed, or that even the coarsest is too much. */
  took(gone: number, wide: boolean): "same" | "changed" | "lost" {
    const quick = this.every <= 10.5; if (!wide) this.half = quick; const late = gone > LATE * (quick && this.half ? this.every * 2 : this.every);
    if (gone > 250) return "same"; /* the page was away, or somebody else held it up */
    this.mean += (gone - this.mean) * 0.08; if (late) { this.slow++; this.well = 0; } else { this.slow = Math.max(-10, this.slow - 0.34); this.well++; }
    if (this.slow > ENOUGH) {
      this.slow = 0; if (quick && !this.half) { this.half = true; return "changed"; } if (this.mean > 60 && (this.level > 2 || this.vain)) return "lost"; if (this.vain) return "same";
      if (this.level === 0) this.before = this.mean; if (this.level < 3) { this.level++; return "changed"; } if (this.mean < this.before * 0.88) return "same"; this.level = 0; this.vain = true; return "changed";
    }
    if (this.well > WELL && this.level > 0 && this.back < 2) { this.well = 0; this.back++; this.level--; return "changed"; }
    return "same";
  }
  /** Whoever comes back from another window is not measured by the first pictures. */
  rest() { this.slow = -10; this.well = 0; }
}
