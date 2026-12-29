/**
 * WHAT A FINGER MEANS. Points go in, measured in body heights from the middle of him; out comes which toy that is.
 * Nothing in here knows him or the picture, so every gesture can be played through in a test.
 *
 * He has to answer within a picture or two, so nothing waits until it is sure: the first touch is already something
 * ("press": he gives way), and what it turns into is said the moment it is clear. What it has become, it stays, until
 * the finger does something else.
 */
export type Zone = "head" | "body" | "near" | "far" | "sky" | "oak";
export type Means = "press" | "poke" | "leave" | "stroke" | "tickle" | "lift" | "drop" | "throw" | "circle" | "leaf" | "tap" | "clap" | "walk" | "race" | "acorn";
type Dot = { t: number; x: number; y: number };

const HELD = 0.3, STILL = 0.055, AGAIN = 0.45, SWING = 0.03;
/** From this sideways speed on (body heights a second) letting go is throwing. */
export const THROWN = 1.7;
const him = (z: Zone) => z === "head" || z === "body", far = (a: Dot, b: Dot) => Math.hypot(a.x - b.x, a.y - b.y);

export class Reader {
  /** What the finger that is down has become; null while that is open. */
  now: "stroke" | "tickle" | "lift" | "leaf" | null = null;
  down = false;
  /** He has caught it and holds it himself: resting is no lifting then, only pulling away is. */
  kept = false;
  private from: (Dot & { zone: Zone }) | null = null; private zone: Zone = "far"; private most = 0; private on = 0;
  private readonly dots: Dot[] = []; private turns: number[] = []; private peak: Dot = { t: 0, x: 0, y: 0 }; private way: { x: number; y: number } | null = null;
  private tapped: (Dot & { zone: Zone }) | null = null; private wound = 0; private angle: number | null = null; private woundAt = 0;

  press(t: number, x: number, y: number, zone: Zone): Means {
    this.down = true; this.kept = false; this.now = null; this.zone = zone; this.from = { t, x, y, zone }; this.most = this.on = 0; this.dots.length = this.turns.length = 0; this.dots.push({ t, x, y }); this.peak = { t, x, y }; this.way = null; return him(zone) ? "press" : "tap";
  }
  move(t: number, x: number, y: number, zone: Zone): Means | null {
    const d: Dot = { t, x, y }, last = this.dots.at(-1); this.zone = zone; this.dots.push(d); while (this.dots.length > 2 && t - this.dots[0]!.t > 0.5) this.dots.shift(); this.swing(d);
    const round = this.now === "lift" ? null : this.round(d); if (round) return round; const a = this.from; if (!this.down || !a) return null;
    this.most = Math.max(this.most, far(a, d)); if (zone === "head" && last) this.on += far(last, d);
    if (this.now === "lift" || this.now === "leaf") return null;
    // Quick and to and fro is a tickle wherever it is; on the hair it has to be quicker, or nobody could stroke it twice.
    const quick = this.rate(t); if (him(zone) && this.now !== "tickle" && this.turns.length >= 3 && quick > (zone === "head" ? 1.9 : 0.8)) return (this.now = "tickle");
    if (this.now) { if (this.now === "stroke" && !him(zone) && y > 0.2 + a.y) return this.takes(); return null; }
    // Whoever goes round his head comes over his hair now and then; that is still going round.
    if (zone === "head" && a.zone !== "body" && this.on > 0.06 && quick < 2.6 && (him(a.zone) || Math.abs(this.wound) < 1.2)) return (this.now = "stroke");
    if (him(a.zone) && (this.most > 0.3 || (!him(zone) && this.most > 0.12)) && this.turns.length < 2) return this.takes(); return this.tick(t);
  }
  /** Time goes by while the finger rests. */
  tick(t: number): Means | null {
    while (this.turns.length && t - this.turns[0]! > 0.9) this.turns.shift(); const a = this.from; if (!this.down || !a) return null;
    if (this.now === "tickle" && t - this.dots.at(-1)!.t > 0.5) { this.again(t); return "leave"; } if (this.now || t - a.t < HELD) return null;
    if (him(a.zone) && this.most < STILL && !this.kept) return this.takes(); if (a.zone === "sky" && this.most < STILL && t - a.t > 0.7) return (this.now = "leaf"); return null;
  }
  release(t: number): Means | null {
    const a = this.from, was = this.now; if (!this.down || !a) return null; this.down = false; this.now = null; this.from = null;
    if (was === "lift") return Math.abs(this.speed(t).x) > THROWN ? "throw" : "drop"; if (was) return "leave";
    if (t - a.t > 0.4 || this.most > 0.09) return him(a.zone) ? "leave" : null; if (him(a.zone)) return "poke"; if (a.zone === "oak") return "acorn"; if (a.zone === "sky") return "tap";
    const b = this.tapped, twice = b !== null && t - b.t < AGAIN && far(a, b) < 0.4; this.tapped = twice ? null : { ...a, t }; return a.zone === "far" ? (twice ? "race" : "walk") : twice ? "clap" : "tap";
  }
  /** The finger was taken away by something else: a call, a scroll, an act. */
  off(): Means | null { const was = this.now, on = this.down && !!this.from && him(this.from.zone); this.down = false; this.now = null; this.from = null; return was === "lift" ? "drop" : was || on ? "leave" : null; }
  /** How fast it went just now: a finger that came to rest before it let go throws nothing. */
  speed(t: number): { x: number; y: number } {
    const late = this.dots.filter((d) => t - d.t < 0.1), a = late[0], b = late.at(-1); if (!a || !b || late.length < 2) return { x: 0, y: 0 }; const s = Math.max(0.03, t - a.t); return { x: (b.x - a.x) / s, y: (b.y - a.y) / s };
  }

  private takes(): Means { this.now = "lift"; return "lift"; }
  private again(t: number) { const d = this.dots.at(-1)!; this.now = null; this.from = { ...d, t, zone: this.zone }; this.most = this.on = 0; this.turns.length = 0; }
  private rate(t: number) { let l = 0, a = t; for (let i = this.dots.length - 1; i > 0; i--) { const d = this.dots[i]!, e = this.dots[i - 1]!; if (t - e.t > 0.42) break; l += far(d, e); a = e.t; } return l / Math.max(0.1, t - a); }
  /** Counts how often it turned back. A circle never does. */
  private swing(d: Dot) {
    const p = this.peak, x = d.x - p.x, y = d.y - p.y, l = Math.hypot(x, y), w = this.way; if (!w) { if (l > SWING) { this.way = { x: x / l, y: y / l }; this.peak = d; } return; }
    if (x * w.x + y * w.y > 0) { if (l > 0.004) { const nx = w.x + x / l, ny = w.y + y / l, n = Math.hypot(nx, ny) || 1; this.way = { x: nx / n, y: ny / n }; } this.peak = d; } else if (l > SWING) { this.turns.push(d.t); this.way = { x: x / l, y: y / l }; this.peak = d; }
  }
  /** Rounds about his head, with the finger down or with a mouse that only passes. */
  private round(d: Dot): Means | null {
    const x = d.x, y = d.y - 0.36, r = Math.hypot(x, y); if (r < 0.16 || r > 1.5) { this.angle = null; return null; } const a = Math.atan2(y, x), b = this.angle; this.angle = a; if (b === null || d.t - this.woundAt > 0.6) { this.wound = 0; this.woundAt = d.t; return null; }
    const by = Math.atan2(Math.sin(a - b), Math.cos(a - b)); this.woundAt = d.t; if (Math.sign(by) !== Math.sign(this.wound) && Math.abs(this.wound) > 0.2) this.wound *= 0.4; this.wound += by; if (Math.abs(this.wound) < 14.2) return null; this.wound = 0; return "circle";
  }
}

/** One toy for twenty seconds is enough: then it rests for a minute, and he says so. */
export const ENOUGH = 20, REST = 60;
export class Patience {
  private readonly spent = new Map<string, { secs: number; at: number }>(); private readonly rests = new Map<string, number>();
  /** So long he has just been busy with it. True when that was enough. */
  spend(toy: string, secs: number, t: number): boolean {
    const s = this.spent.get(toy), old = s && t - s.at < 25 ? s.secs : 0, now = old + secs; for (const k of [...this.spent.keys()]) if (k !== toy) this.spent.delete(k); this.spent.set(toy, { secs: now, at: t }); if (now < ENOUGH) return false; this.spent.delete(toy); this.rests.set(toy, t + REST); return true;
  }
  tired(toy: string, t: number) { return (this.rests.get(toy) ?? -1) > t; }
}
