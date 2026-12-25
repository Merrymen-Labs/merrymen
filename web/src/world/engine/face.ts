/**
 * HIS FACE IS DRAWN, not modelled: a small sheet of ink laid over the front of his head and redrawn only when
 * something on it changes. That is how the faces in cartoons work, and why they can say so much with a line.
 *
 * Everything is in units of the face: 1 is half the distance from the middle of one eye to the outer edge of
 * the sheet, whatever the size of the picture.
 */
import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, Texture, Vector4 } from "three";
import { clamp, dice, Spring } from "./turn";
import type { Body } from "./body";

export type Mood = "calm" | "glad" | "bright" | "proud" | "sly" | "wonder" | "shock" | "think" | "sad" | "worry" | "cross" | "sleepy" | "sleep" | "laugh" | "hurt" | "wink" | "star" | "firm";
/** Where every line of the face stands. All of them move on springs, so no mood ever snaps on. */
type P = [number, number];
type Lines = { open: number; openL: number; under: number; brow: number; tilt: number; pinch: number; smile: number; wide: number; gape: number; round: number; blush: number; iris: number; happy: number; teeth: number; sweat: number; tear: number; star: number; lop: number };
const CALM: Lines = { open: 0.86, openL: 0, under: 0, brow: 0, tilt: 0.03, pinch: 0, smile: 0.42, wide: 0, gape: 0, round: 0, blush: 0, iris: 1, happy: 0, teeth: 0, sweat: 0, tear: 0, star: 0, lop: 0.35 };
const MOODS: Record<Mood, Partial<Lines>> = {
  calm: {},
  glad: { smile: 0.95, wide: 0.35, under: 0.35, brow: 0.25, blush: 0.35 },
  bright: { smile: 1, wide: 0.5, gape: 0.62, brow: 0.5, open: 1.08, blush: 0.4, teeth: 1 },
  proud: { lop: 0.8, smile: 0.85, wide: 0.45, open: 0.78, brow: 0.3, tilt: 0.12, under: 0.3 },
  sly: { lop: 1.4, smile: 0.8, wide: 0.25, open: 0.7, tilt: 0.35, brow: -0.05, under: 0.25, openL: -0.1 },
  wonder: { smile: 0.3, gape: 0.28, round: 0.7, brow: 0.8, open: 1.16, iris: 0.94 },
  shock: { smile: -0.1, gape: 0.7, round: 1, brow: 1, open: 1.28, iris: 0.66, sweat: 1 },
  think: { smile: -0.05, wide: -0.35, open: 0.82, brow: 0.12, tilt: 0.22, pinch: 0.4 },
  sad: { smile: -0.7, wide: -0.1, open: 0.72, brow: 0.2, tilt: -0.75, pinch: 0.5, iris: 1.06, tear: 0.25 },
  worry: { smile: -0.4, wide: 0.05, open: 0.98, brow: 0.45, tilt: -0.6, pinch: 0.5, sweat: 0.9 },
  cross: { smile: -0.65, wide: 0.1, open: 0.78, brow: -0.3, tilt: 1, pinch: 0.8, teeth: 0 },
  sleepy: { smile: 0.1, wide: -0.2, open: 0.36, brow: 0.25, tilt: -0.2 },
  sleep: { smile: 0.2, wide: -0.3, open: 0, brow: 0.1, tilt: -0.15, blush: 0.3 },
  laugh: { smile: 1, wide: 0.7, gape: 0.95, open: 0, happy: 1, brow: 0.6, blush: 0.7, teeth: 1 },
  hurt: { smile: -0.7, wide: 0.3, gape: 0.25, open: 0, happy: -1, brow: -0.1, tilt: -0.5, pinch: 0.9, teeth: 1, tear: 0.6 },
  wink: { smile: 1, wide: 0.45, gape: 0.35, openL: -1, brow: 0.35, happy: 1, blush: 0.35, teeth: 1 },
  star: { smile: 1, wide: 0.55, gape: 0.7, open: 1.14, brow: 0.7, star: 1, blush: 0.6, teeth: 1 },
  firm: { smile: 0.05, wide: 0.05, open: 0.86, brow: -0.12, tilt: 0.55, pinch: 0.3 },
};
/** What is drawn on a face for good: chosen once, with the rest of the look. */
export type FaceLook = {
  iris: string; brow: string; line: string;
  /** How the eyes are cut: 0 soft and round, 1 sharp. */
  cut: number;
  /** Outer corners: up is positive. */
  slant: number;
  size: number; thick: number;
  lashes: number;
  mark?: "freckles" | "scar" | "plaster" | "stripes" | "beauty" | "leaf" | "dots" | "";
  paint?: string;
  /** The colour of a short beard along the jaw. */
  beard?: string;
};

const PX = 512;
/** The sheet covers this much of him, in body heights. */
const SPAN = 0.104;

export class Face {
  readonly canvas: HTMLCanvasElement;
  readonly texture: Texture;
  /** For the shader: middle, top edge, width, height. */
  readonly box: Vector4;
  mood: Mood = "calm";
  /** Looked at: -1 to 1 each way, his own left positive. */
  readonly gx = new Spring(0, 0, 22); readonly gy = new Spring(0, 0, 22);
  /** 0 shut to 1 wide: driven by his voice. */
  readonly say = new Spring(0, 0, 40);
  private readonly s = {} as Record<keyof Lines, Spring>;
  private blink = 1; private next = 1.4; private twice = false; private sinceDraw = 1; private was = ""; private t = 0; private n: number;
  private readonly g: CanvasRenderingContext2D;
  private readonly k: number; private readonly eye: { l: P; r: P; m: P }; private readonly nose: number;
  constructor(body: Body, public look: FaceLook, private readonly px = PX, seed = 1, /** Where there is no page to give a sheet. */ sheet: () => HTMLCanvasElement = () => document.createElement("canvas")) {
    this.n = seed;
    this.canvas = sheet(); this.canvas.width = this.canvas.height = px;
    this.g = this.canvas.getContext("2d")!;
    this.texture = new Texture(this.canvas); this.texture.flipY = false; this.texture.colorSpace = NoColorSpace; this.texture.generateMipmaps = true; this.texture.minFilter = LinearMipmapLinearFilter; this.texture.anisotropy = 8; this.texture.magFilter = LinearFilter; this.texture.premultiplyAlpha = true;
    const f = body.face, top = f.chin + SPAN - 0.004;
    this.box = new Vector4(f.cx, top, SPAN, SPAN);
    this.k = px / SPAN;
    this.jaw = { x: (f.cx - this.box.x + SPAN / 2) * this.k, y: (top - f.chin) * this.k, a: f.a * this.k, h: (f.eye - f.chin) * this.k };
    const X = (x: number) => (x - f.cx) * this.k + px / 2, Y = (y: number) => (top - y) * this.k;
    // His left eye is on the right of the picture.
    this.eye = { l: [X(f.eL[0]), Y((f.eL[1] + f.eR[1]) / 2)], r: [X(f.eR[0]), Y((f.eL[1] + f.eR[1]) / 2)], m: [X(f.cx), Y(f.m[1])] }; this.nose = Y(f.nose);
    for (const key of Object.keys(CALM) as (keyof Lines)[]) this.s[key] = new Spring(CALM[key], CALM[key], key.startsWith("open") ? 17 : 11, 0.85);
  }
  feel(m: Mood) { this.mood = m; const want = { ...CALM, ...MOODS[m] }; for (const key of Object.keys(CALM) as (keyof Lines)[]) this.s[key].to = want[key]; }
  /** At once, for a still picture. `shut` is the same face in the middle of a blink. */
  settle(shut = false) { for (const k of Object.keys(this.s) as (keyof Lines)[]) this.s[k].jump(); this.gx.jump(); this.gy.jump(); this.say.jump(); this.blink = shut ? 0 : 1; this.next = 1.5; this.was = ""; this.step(0, true); }
  close() { this.next = 0; }
  step(dt: number, now = false) {
    this.t += dt; this.sinceDraw += dt;
    for (const k of Object.keys(this.s) as (keyof Lines)[]) this.s[k].step(dt);
    this.gx.step(dt); this.gy.step(dt); this.say.step(dt);
    // A blink is quick to shut and slower to open; now and then there are two.
    this.next -= dt;
    if (this.next <= 0) { const p = -this.next; this.blink = p < 0.06 ? 1 - p / 0.06 : p < 0.1 ? 0 : Math.min(1, (p - 0.1) / 0.13); if (p > 0.24) { this.blink = 1; this.twice = !this.twice && dice(this.n, 3) < 0.18; this.next = this.twice ? 0.05 : 1.6 + dice(this.n++, 5) * 4.2; } }
    const q = (x: number, by: number) => Math.round(x * by), key = Object.values(this.s).map((x) => q(x.x, 40)).join() + "|" + [q(this.blink, 14), q(this.gx.x, 46), q(this.gy.x, 46), q(this.say.x, 16)].join() + (this.s.star.x > 0.1 ? q(this.t, 8) : "");
    if (key === this.was || (!now && this.sinceDraw < 0.022)) return;
    this.was = key; this.sinceDraw = 0; this.draw(); this.texture.needsUpdate = true;
  }
  private readonly jaw: { x: number; y: number; a: number; h: number };
  redraw() { this.was = ""; }
  /** Heavier lines for when he stands far off: 1 close by, up to about 1.8 when he is a thumbnail. */
  weight = 1;

  // ── the drawing ───────────────────────────────────────────────────────
  private draw() {
    const g = this.g, px = this.px, L = this.look, v = Object.fromEntries(Object.entries(this.s).map(([k, s]) => [k, s.x])) as Lines, u = px / 512, [m0, m1] = this.eye.m;
    g.clearRect(0, 0, px, px); g.lineCap = "round"; g.lineJoin = "round";
    // warmth over the cheeks and the bridge of the nose, always; hatching only when he really colours
    const soft = (x: number, y: number, rx: number, ry: number, c: string, a: number) => { if (a < 0.01) return; g.save(); g.translate(x, y); g.scale(rx, ry); const b = g.createRadialGradient(0, 0, 0, 0, 0, 1); b.addColorStop(0, `rgba(${c},${a})`); b.addColorStop(0.45, `rgba(${c},${a * 0.62})`); b.addColorStop(1, `rgba(${c},0)`); g.fillStyle = b; g.fillRect(-1, -1, 2, 2); g.restore(); };
    const red = 0.2 + 0.5 * clamp(v.blush);
    for (const [e, s] of [[this.eye.l, 1], [this.eye.r, -1]] as const) {
      soft(e[0] + s * 22 * u, e[1] + 72 * u, 74 * u, 40 * u, "255,98,84", red);
      soft(e[0] - s * 4 * u, e[1] - 62 * u, 84 * u, 40 * u, "176,74,66", 0.2);
      if (v.blush > 0.3) { g.strokeStyle = `rgba(196,48,52,${0.62 * clamp(v.blush * 1.5 - 0.4)})`; g.lineWidth = 4 * u; g.beginPath(); for (let i = -1; i < 2; i++) { g.moveTo(e[0] + s * 24 * u + i * 15 * u + 5 * u, e[1] + 62 * u); g.lineTo(e[0] + s * 24 * u + i * 15 * u - 5 * u, e[1] + 80 * u); } g.stroke(); }
    }
    soft(m0, this.nose + 4 * u, 46 * u, 20 * u, "255,98,84", 0.12 + 0.2 * clamp(v.blush));
    if (L.beard) this.beard(g, u, L.beard);
    this.marks(g, u, L);
    this.tip(g, u);
    this.mouth(g, u, v);
    this.oneEye(g, u, v, 1); this.oneEye(g, u, v, -1);
    this.eyebrow(g, u, v, 1); this.eyebrow(g, u, v, -1);
    if (v.sweat > 0.05) { const x = this.eye.l[0] + 92 * u, y = this.eye.l[1] - 58 * u + 14 * u * v.sweat; g.globalAlpha = clamp(v.sweat); g.fillStyle = "#c9edff"; g.strokeStyle = L.line; g.lineWidth = 4.5 * u; g.beginPath(); g.moveTo(x, y - 28 * u); g.quadraticCurveTo(x + 20 * u, y + 2 * u, x + 12 * u, y + 15 * u); g.quadraticCurveTo(x, y + 26 * u, x - 12 * u, y + 15 * u); g.quadraticCurveTo(x - 20 * u, y + 2 * u, x, y - 28 * u); g.fill(); g.stroke(); g.globalAlpha = 1; }
    void m1;
  }
  /** Short and close: down from the ear, along the jaw, and a tuft under the lip. Its upper edge is a row of small tufts. */
  private beard(g: CanvasRenderingContext2D, u: number, colour: string) {
    const J = this.jaw, edge: P[] = [[0.99, 1.12], [0.93, 0.86], [0.845, 0.6], [0.72, 0.4], [0.55, 0.265], [0.38, 0.19], [0.22, 0.165], [0.13, 0.2], [0.06, 0.262], [0, 0.275]], at = (x: number, t: number): P => [J.x + x * J.a, J.y - t * J.h];
    const inner: P[] = []; for (const s of [1, -1]) { const row = s > 0 ? edge : [...edge].reverse().slice(1); for (const [x, t] of row) inner.push([x * s, t]); }
    // the edge as one line with a length, and tufts laid along it that lean towards the chin
    const line = inner.map(([x, t]) => at(x, t)), run = [0]; for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const whole = run[run.length - 1], on = (s: number): P => { let i = 1; while (i < run.length - 1 && run[i] < s) i++; const f = (s - run[i - 1]) / (run[i] - run[i - 1]); return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * f, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * f]; };
    const wide = [1.1, 0.75, 1.25, 0.85, 1.05, 0.7, 1.15, 0.9, 0.8], sum = wide.reduce((a, b) => a + b, 0) * 2, cuts = [0]; for (const w of [...wide, ...[...wide].reverse()]) cuts.push(cuts[cuts.length - 1] + (w / sum) * whole);
    const path = (lift: number) => {
      g.beginPath(); g.moveTo(...at(1.2, 1.12)); g.lineTo(line[0][0], line[0][1] - lift);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const [a, b] = [on(cuts[i]), on(cuts[i + 1])], left = i < wide.length, k = left ? 0.86 : 0.14, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, high = (5 + 7 * wide[left ? i : cuts.length - 2 - i]) * u, n: P = [dy / l, -dx / l].map((v) => v * (dx > 0 ? 1 : -1)) as P, tip: P = [a[0] + dx * k + n[0] * high, a[1] + dy * k + n[1] * high - lift], low: P = [a[0] + dx * 0.5 - n[0] * high * 0.12, a[1] + dy * 0.5 - n[1] * high * 0.12 - lift];
        if (left) { g.quadraticCurveTo(...low, ...tip); g.lineTo(b[0], b[1] - lift); } else { g.lineTo(...tip); g.quadraticCurveTo(...low, b[0], b[1] - lift); }
      }
      g.lineTo(...at(-1.2, 1.12)); g.lineTo(...at(-1.2, -0.3)); g.lineTo(...at(1.2, -0.3)); g.closePath();
    };
    g.fillStyle = shade(colour, 0.36); path(3.2 * u); g.fill(); g.fillStyle = colour; path(0); g.fill();
    g.strokeStyle = shade(colour, 0.3); g.globalAlpha = 0.5; g.lineWidth = 2.4 * u; g.beginPath(); for (const [x, t, dx, dt] of [[0.3, 0.1, -0.03, 0.09], [-0.3, 0.1, 0.03, 0.09], [0.1, 0.05, -0.01, 0.11], [-0.12, 0.06, 0.01, 0.1], [0.58, 0.2, 0.03, 0.1], [-0.6, 0.22, -0.03, 0.1], [0.83, 0.5, 0.02, 0.13], [-0.83, 0.5, -0.02, 0.13]] as const) { g.moveTo(...at(x, t)); g.lineTo(...at(x + dx, t + dt)); } g.stroke(); g.globalAlpha = 1;
  }
  /** The nose is a touch of shade under its tip and one light on it. Any more and he looks old. */
  private tip(g: CanvasRenderingContext2D, u: number) {
    const x = this.eye.m[0], y = this.nose;
    g.fillStyle = "rgba(158,66,54,0.55)"; g.beginPath(); g.moveTo(x + 2 * u, y - 20 * u); g.quadraticCurveTo(x + 11 * u, y - 4 * u, x + 12 * u, y + 3 * u); g.quadraticCurveTo(x + 5 * u, y + 9 * u, x - 5 * u, y + 6 * u); g.quadraticCurveTo(x + 4 * u, y + 2 * u, x + 2 * u, y - 20 * u); g.fill();
    g.fillStyle = "rgba(255,246,232,0.6)"; g.beginPath(); g.ellipse(x - 3.5 * u, y - 7 * u, 3.4 * u, 5 * u, 0.2, 0, 7); g.fill();
  }
  private eyebrow(g: CanvasRenderingContext2D, u: number, v: Lines, s: 1 | -1) {
    const L = this.look, [cx, cy] = s > 0 ? this.eye.l : this.eye.r, w = 72 * u * L.size, h = 56 * u * L.size, T = L.thick * (0.6 + 0.4 * this.weight), up = v.brow * 20 * u;
    const inY = -h - 36 * u - up + 22 * u * v.tilt, midY = -h - 45 * u - up * 1.15 - 4 * u * v.tilt, outY = -h - 21 * u - up * 0.8 - 12 * u * v.tilt - L.slant * 5 * u, inX = -w * 0.86 - v.pinch * 13 * u, outX = w * 1.2;
    g.save(); g.translate(cx, cy); g.scale(s, 1);
    // thick where it begins, a turn two thirds along, a point where it ends
    g.fillStyle = L.brow; g.beginPath(); g.moveTo(inX, inY - 1 * u); g.bezierCurveTo(-w * 0.35, inY - 8 * u * T, w * 0.15, midY - 4 * u * T, w * (0.5 + 0.12 * L.cut), midY - 3 * u * T);
    g.quadraticCurveTo(w * 0.95, midY + (outY - midY) * 0.36, outX, outY); g.quadraticCurveTo(w * 0.85, midY + (outY - midY) * 0.5 + 7 * u * T, w * 0.46, midY + 9 * u * T);
    g.bezierCurveTo(w * 0.05, midY + 10 * u * T, -w * 0.42, inY + 9 * u * T, inX + 5 * u, inY + 14 * u * T); g.quadraticCurveTo(inX - 5 * u, inY + 7 * u * T, inX, inY - 1 * u); g.fill();
    g.restore();
  }
  private oneEye(g: CanvasRenderingContext2D, u: number, v: Lines, s: 1 | -1) {
    const L = this.look, [cx, cy] = s > 0 ? this.eye.l : this.eye.r, w = 72 * u * L.size, h = 56 * u * L.size, K = L.cut;
    const o = clamp((v.open + (s > 0 ? v.openL : 0)) * this.blink, 0, 1.3), sl = L.slant * 11 * u, sad = v.tilt < 0 ? -v.tilt : 0, hard = v.tilt > 0 ? v.tilt : 0;
    g.save(); g.translate(cx, cy); g.scale(s, 1); // from here on the outer corner is always to the right
    const I: P = [-w * 0.96, h * (0.24 - 0.02 * K) + sl * 0.3 + hard * h * 0.08], O: P = [w * 1.02, h * 0.02 - sl + sad * h * 0.3], low = h * (0.86 - v.under * 0.4 - hard * 0.08), B: P = [w * 0.12, low];
    const shutTo = (p: P, y: number): P => [p[0], y + (p[1] - y) * Math.min(o, 1.06) - Math.max(0, o - 1.06) * h * 0.5];
    // the upper lid from corner to corner, and where it lies when the eye is shut
    const t1 = shutTo([-w * 0.84, -h * (0.62 - 0.16 * K) + hard * h * 0.3], h * 0.52), t2 = shutTo([-w * (0.42 - 0.04 * K), -h * (1.04 - 0.06 * K) + hard * h * 0.26], h * 0.66), T: P = shutTo([w * (0.08 + 0.18 * K), -h * 1.0 + hard * h * 0.1 + sad * h * 0.04], h * 0.66), t3 = shutTo([w * (0.52 + 0.14 * K), -h * (0.97 - 0.03 * K) + sad * h * 0.12], h * 0.62), t4 = shutTo([w * (0.9 + 0.06 * K), -h * (0.56 - 0.02 * K) + sad * h * 0.26], h * 0.36);
    const upper = () => { g.moveTo(I[0], I[1]); g.bezierCurveTo(t1[0], t1[1], t2[0], t2[1], T[0], T[1]); g.bezierCurveTo(t3[0], t3[1], t4[0], t4[1], O[0], O[1]); };
    const lower = () => { g.bezierCurveTo(w * 0.95, low * 0.6, w * 0.6, low, B[0], B[1]); g.bezierCurveTo(-w * 0.5, low * 1.02, -w * 0.9, low * 0.76, I[0], I[1]); };

    if (o < 0.14 || (Math.abs(v.happy) > 0.6 && (s > 0 && v.openL < -0.5 ? true : v.open < 0.3))) {
      // shut: a laugh bows up, sleep bows down, a hurt eye is an arrow
      g.strokeStyle = g.fillStyle = L.line;
      if (v.happy < -0.6) { g.lineWidth = 13 * u; g.beginPath(); g.moveTo(w * 0.72, -h * 0.42); g.lineTo(-w * 0.62, h * 0.12); g.lineTo(w * 0.72, h * 0.6); g.stroke(); }
      else {
        const a = v.happy > 0.6 ? -1 : 0.6, y = h * (v.happy > 0.6 ? 0.42 : 0.26), d = a * h * 0.82, t = 15 * u;
        g.beginPath(); g.moveTo(-w * 0.95, y + 1 * u); g.bezierCurveTo(-w * 0.55, y + d, w * 0.5, y + d, w * 1.08, y - sl * 0.4); g.bezierCurveTo(w * 0.55, y + d + t * 1.25, -w * 0.5, y + d + t, -w * 0.95, y + 1 * u); g.fill(); g.lineWidth = 3 * u; g.stroke();
        if (a > 0) { g.lineWidth = 6 * u; g.beginPath(); g.moveTo(w * 0.86, y + d * 0.42); g.lineTo(w * 1.16, y + d * 0.62); g.moveTo(w * 0.56, y + d * 0.74); g.lineTo(w * 0.76, y + d * 1.12); g.stroke(); }
      }
      g.restore(); return;
    }
    g.save(); g.beginPath(); upper(); lower(); g.closePath(); g.fillStyle = "#fdf7f3"; g.fill(); g.clip();
    // the iris: dark above where the lid shades it, bright below where the light gathers
    const gx = clamp(this.gx.x * s, -1, 1) * w * 0.24, gy = clamp(-this.gy.x, -1, 1) * h * 0.2, ry = h * 0.99 * (0.5 + 0.5 * v.iris), rx = w * 0.625 * v.iris, ix = gx + w * 0.03, iy = -h * 0.06 + gy;
    const G = g.createLinearGradient(0, iy - ry, 0, iy + ry); G.addColorStop(0, shade(L.iris, 0.22)); G.addColorStop(0.36, shade(L.iris, 0.5)); G.addColorStop(0.66, L.iris); G.addColorStop(1, shade(L.iris, 1.75));
    g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, 7); g.fillStyle = G; g.fill();
    g.save(); g.clip();
    const glow = g.createRadialGradient(ix, iy + ry * 0.72, 0, ix, iy + ry * 0.72, rx * 1.05); glow.addColorStop(0, shade(L.iris, 3.4)); glow.addColorStop(1, "rgba(255,255,255,0)"); g.globalAlpha = 0.72; g.fillStyle = glow; g.fillRect(ix - rx, iy - ry * 0.2, rx * 2, ry * 1.3); g.globalAlpha = 1;
    if (v.star <= 0.5) {
      g.strokeStyle = shade(L.iris, 0.42); g.lineWidth = 2.2 * u; g.globalAlpha = 0.5; g.beginPath(); for (let i = 0; i < 9; i++) { const a = Math.PI * (0.12 + (0.76 * i) / 8); g.moveTo(ix + Math.cos(a) * rx * 0.5, iy + Math.sin(a) * ry * 0.5); g.lineTo(ix + Math.cos(a) * rx * 0.84, iy + Math.sin(a) * ry * 0.84); } g.stroke(); g.globalAlpha = 1;
      g.beginPath(); g.ellipse(ix, iy - ry * 0.02, rx * 0.42, ry * 0.45, 0, 0, 7); g.fillStyle = shade(L.iris, 0.07); g.fill();
    }
    g.restore();
    g.beginPath(); g.ellipse(ix, iy, rx - 1.5 * u, ry - 1.5 * u, 0, 0, 7); g.lineWidth = 6.5 * u * this.weight; g.strokeStyle = shade(L.iris, 0.14); g.stroke();
    if (v.star > 0.5) star(g, ix, iy + 2 * u, rx * 0.86 * (1 + 0.06 * Math.sin(this.t * 9)), "#fff3b0");
    // the lid throws its shade over all of it
    const dn = h * 0.27; g.beginPath(); g.moveTo(-w * 1.3, -h * 2.2); g.lineTo(w * 1.3, -h * 2.2); g.lineTo(w * 1.3, O[1] + dn); g.lineTo(O[0], O[1] + dn * 0.9); g.bezierCurveTo(t4[0], t4[1] + dn, t3[0], t3[1] + dn, T[0], T[1] + dn); g.bezierCurveTo(t2[0], t2[1] + dn, t1[0], t1[1] + dn, I[0], I[1] + dn * 0.6); g.lineTo(-w * 1.3, I[1]); g.closePath(); g.fillStyle = "rgba(58,24,74,0.42)"; g.fill();
    // the lights in it: one big one towards the sun, one small one across from it, the same in both eyes
    if (v.star <= 0.5) { const hy = Math.max(iy - ry * 0.4, T[1] + h * 0.36); g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(ix - rx * 0.4 * s, hy, rx * 0.33, ry * 0.235, -0.25 * s, 0, 7); g.fill(); g.beginPath(); g.ellipse(ix + rx * 0.42 * s, iy + ry * 0.46, rx * 0.15, ry * 0.11, 0, 0, 7); g.fill(); }
    if (v.tear > 0.08) { g.globalAlpha = clamp(v.tear * 1.6); g.fillStyle = "#dff4ff"; g.beginPath(); g.ellipse(w * 0.05, low - h * 0.02, w * 0.74, h * 0.18, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    g.restore();
    // the lash line: thin at the nose, heavy over the eye, a wing at the outer corner
    const th = 18 * u * this.weight, wing = 15 * u * (0.75 + 0.6 * L.lashes), W: P = [O[0] + wing, O[1] - wing * (0.12 + 0.62 * L.lashes) + sad * 6 * u];
    g.fillStyle = L.line; g.beginPath(); upper(); g.quadraticCurveTo(O[0] + wing * 0.4, O[1] + 1.5 * u, W[0], W[1]); g.quadraticCurveTo(w * 1.02, O[1] - h * 0.34, t4[0] - 2 * u, t4[1] - th * 0.72); g.bezierCurveTo(t3[0] + 2 * u, t3[1] - th * 0.98, t3[0] - w * 0.12, T[1] - th * 1.1, T[0], T[1] - th * 0.92); g.bezierCurveTo(t2[0], t2[1] - th * 0.72, t1[0] - 4 * u, t1[1] - th * 0.42, I[0] - 4 * u, I[1] + 2 * u); g.closePath(); g.fill();
    if (L.lashes > 0.5) for (const [x, y, dx, dy, k] of [[w * 0.98, O[1] - h * 0.3, 20, -15, 7], [w * 0.8, t4[1] - th * 0.2 - h * 0.12, 15, -20, 6.5]] as const) { g.beginPath(); g.moveTo(x - k * u, y + 2 * u); g.quadraticCurveTo(x + dx * 0.55 * u, y + dy * 0.35 * u, x + dx * u, y + dy * u); g.quadraticCurveTo(x + dx * 0.2 * u, y + dy * 0.75 * u, x - k * u * 1.2, y - k * u); g.closePath(); g.fill(); }
    // the fold above it, and the lower lash, drawn only where it is thick
    g.strokeStyle = "rgba(120,44,40,0.62)"; g.lineWidth = 3.6 * u; g.beginPath(); g.moveTo(-w * 0.62, t2[1] * 0.86 - th * 1.05); g.bezierCurveTo(-w * 0.2, T[1] - th * 2.0, w * 0.5, T[1] - th * 1.95, w * 1.0, t4[1] - th * 1.3); g.stroke();
    g.fillStyle = L.line; g.beginPath(); g.moveTo(O[0] - 3 * u, O[1] + h * 0.16); g.bezierCurveTo(w * 0.94, low * 0.66, w * 0.62, low + 1 * u, w * 0.02, low + 1 * u); g.bezierCurveTo(w * 0.62, low + 8 * u, w * 1.02, low * 0.78, O[0] - 3 * u, O[1] + h * 0.16); g.fill();
    g.strokeStyle = "rgba(120,44,40,0.5)"; g.lineWidth = 2.6 * u; g.beginPath(); g.moveTo(w * 0.02, low + 1 * u); g.bezierCurveTo(-w * 0.45, low * 1.02, -w * 0.8, low * 0.8, I[0] + 5 * u, I[1] + 6 * u); g.stroke();
    g.restore();
  }
  private mouth(g: CanvasRenderingContext2D, u: number, v: Lines) {
    const L = this.look, [cx, cy] = this.eye.m, talk = clamp(this.say.x), gape = clamp(Math.max(v.gape, talk * 0.7)), w = (36 + 17 * v.wide - 12 * v.round + 4 * talk) * u, up = v.smile * 13 * u, lop = v.lop * 7 * u;
    g.save(); g.translate(cx, cy);
    if (gape < 0.07) {
      // shut: a line that thins to nothing at both ends, one corner a little higher than the other
      const y0 = -up * 0.72 + lop * 0.4, y1 = -up * 0.72 - lop, d = up * 0.72; g.fillStyle = L.line;
      g.beginPath(); g.moveTo(-w, y0); g.bezierCurveTo(-w * 0.45, d - 1 * u, w * 0.4, d - 1 * u, w, y1); g.bezierCurveTo(w * 0.42, d + 7 * u * this.weight, -w * 0.45, d + 7 * u * this.weight, -w, y0); g.fill(); g.strokeStyle = L.line; g.lineWidth = 2.6 * u * this.weight; g.stroke();
      if (v.smile > 0.4) { g.lineWidth = 4.4 * u; g.beginPath(); g.moveTo(w - 3 * u, y1 + 5 * u); g.quadraticCurveTo(w + 4 * u, y1, w + 4 * u, y1 - 6 * u); g.moveTo(-w + 3 * u, y0 + 5 * u); g.quadraticCurveTo(-w - 3 * u, y0, -w - 3 * u, y0 - 5 * u); g.stroke(); }
      g.fillStyle = "rgba(170,66,58,0.42)"; g.beginPath(); g.moveTo(-13 * u, d + 20 * u); g.quadraticCurveTo(0, d + 25 * u, 13 * u, d + 20 * u); g.quadraticCurveTo(0, d + 32 * u, -13 * u, d + 20 * u); g.fill();
    } else {
      const h = gape * 62 * u, r = clamp(v.round), t = -up * 0.55 * (1 - r) - h * 0.24 * r - 3 * u;
      const path = () => { g.beginPath(); if (r > 0.5) g.ellipse(0, t + h * 0.55, w * 0.7, h * 0.6, 0, 0, 7); else { g.moveTo(-w, t + lop * 0.3); g.bezierCurveTo(-w * 0.45, t + up * 0.62, w * 0.45, t + up * 0.62, w, t - lop); g.bezierCurveTo(w * 0.94, t + h * 0.66, w * 0.5, t + h + 6 * u, 0, t + h + 6 * u); g.bezierCurveTo(-w * 0.5, t + h + 6 * u, -w * 0.94, t + h * 0.66, -w, t + lop * 0.3); } g.closePath(); };
      path(); g.fillStyle = "#7a1626"; g.fill(); g.save(); path(); g.clip();
      g.fillStyle = "#f07a7c"; g.beginPath(); g.ellipse(0, t + h + 12 * u, w * 0.68, h * 0.52, 0, 0, 7); g.fill();
      if (r < 0.5 && (v.teeth > 0.4 || talk > 0.22)) { g.fillStyle = "#fffaf4"; g.beginPath(); g.moveTo(-w * 1.05, t - 12 * u); g.lineTo(w * 1.05, t - 12 * u); g.lineTo(w * 0.94, t + 8 * u - lop * 0.6); g.quadraticCurveTo(0, t + up * 0.5 + 17 * u, -w * 0.94, t + 8 * u); g.closePath(); g.fill(); }
      g.restore(); path(); g.strokeStyle = L.line; g.lineWidth = 5.6 * u; g.stroke();
      g.fillStyle = "rgba(170,66,58,0.4)"; g.beginPath(); g.ellipse(0, t + h + 21 * u, 13 * u, 4 * u, 0, 0, 7); g.fill();
    }
    g.restore();
  }
  private marks(g: CanvasRenderingContext2D, u: number, L: FaceLook) {
    const c = L.paint ?? "#c5303a", [lx, ly] = this.eye.l, [rx] = this.eye.r, mx = this.eye.m[0];
    if (L.mark === "freckles") { g.fillStyle = "rgba(132,62,38,0.55)"; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = (s > 0 ? lx : rx) + s * (dice(i, 1) * 52 - 22) * u, y = ly + (58 + dice(i, 2) * 24) * u; g.beginPath(); g.arc(x, y, (2.6 + dice(i, 4) * 1.8) * u, 0, 7); g.fill(); } }
    if (L.mark === "scar") { g.strokeStyle = "rgba(196,92,84,0.95)"; g.lineWidth = 7 * u; g.beginPath(); g.moveTo(lx + 2 * u, ly - 96 * u); g.quadraticCurveTo(lx + 16 * u, ly, lx + 4 * u, ly + 92 * u); g.stroke(); }
    if (L.mark === "stripes") { g.fillStyle = c; for (const [x, s] of [[lx, 1], [rx, -1]] as const) for (let i = 0; i < 2; i++) { g.save(); g.translate(x + s * 16 * u, ly + (70 + i * 22) * u); g.rotate(s * -0.12); g.beginPath(); g.moveTo(-34 * u, 0); g.lineTo(38 * u, -5 * u); g.lineTo(34 * u, 7 * u); g.lineTo(-30 * u, 8 * u); g.closePath(); g.fill(); g.restore(); } }
    if (L.mark === "dots") { g.fillStyle = c; for (const [x, s] of [[lx, 1], [rx, -1]] as const) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + s * (-20 + i * 24) * u, ly + (72 - i * 3) * u, 5.5 * u, 0, 7); g.fill(); } }
    if (L.mark === "beauty") { g.fillStyle = L.line; g.beginPath(); g.arc(rx - 8 * u, ly + 76 * u, 4.6 * u, 0, 7); g.fill(); }
    if (L.mark === "leaf") { g.fillStyle = c; g.save(); g.translate(lx + 26 * u, ly + 78 * u); g.rotate(-0.5); g.beginPath(); g.moveTo(-24 * u, 0); g.quadraticCurveTo(0, -17 * u, 25 * u, 0); g.quadraticCurveTo(0, 17 * u, -24 * u, 0); g.fill(); g.restore(); }
    if (L.mark === "plaster") { g.save(); g.translate(mx + 1 * u, (ly + this.eye.m[1]) / 2 - 6 * u); g.rotate(-0.1); g.fillStyle = "#f3d3a4"; g.strokeStyle = L.line; g.lineWidth = 4 * u; g.beginPath(); g.roundRect(-44 * u, -13 * u, 88 * u, 26 * u, 12 * u); g.fill(); g.stroke(); g.fillStyle = "#e2b27a"; g.fillRect(-14 * u, -11 * u, 28 * u, 22 * u); g.restore(); }
  }
}

/** The same colour, darker below 1 and lighter above. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => (k <= 1 ? x * k : 255 - (255 - x) / k));
  return `rgb(${c.map((x) => Math.round(clamp(x, 0, 255))).join(",")})`;
}
function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  g.fillStyle = fill; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.46 : r; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill();
}
