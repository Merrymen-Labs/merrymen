/**
 * HIS FACE IS DRAWN, not modelled: a small sheet of ink laid over the front of his head and redrawn only when
 * something on it changes. That is how the faces in cartoons work, and why they can say so much with a line.
 *
 * Everything is in units of the face: 1 is half the distance from the middle of one eye to the outer edge of
 * the sheet, whatever the size of the picture.
 */
import { LinearFilter, SRGBColorSpace, Texture, Vector4 } from "three";
import { clamp, dice, Spring } from "./turn";
import type { Body } from "./body";

export type Mood = "calm" | "glad" | "bright" | "proud" | "sly" | "wonder" | "shock" | "think" | "sad" | "worry" | "cross" | "sleepy" | "sleep" | "laugh" | "hurt" | "wink" | "star" | "firm";
/** Where every line of the face stands. All of them move on springs, so no mood ever snaps on. */
type Lines = { open: number; openL: number; under: number; brow: number; tilt: number; pinch: number; smile: number; wide: number; gape: number; round: number; blush: number; iris: number; happy: number; teeth: number; sweat: number; tear: number; star: number };
const CALM: Lines = { open: 0.88, openL: 0, under: 0, brow: 0, tilt: 0, pinch: 0, smile: 0.25, wide: 0, gape: 0, round: 0, blush: 0, iris: 1, happy: 0, teeth: 0, sweat: 0, tear: 0, star: 0 };
const MOODS: Record<Mood, Partial<Lines>> = {
  calm: {},
  glad: { smile: 0.95, wide: 0.35, under: 0.35, brow: 0.25, blush: 0.35 },
  bright: { smile: 1, wide: 0.5, gape: 0.62, brow: 0.5, open: 1.08, blush: 0.4, teeth: 1 },
  proud: { smile: 0.85, wide: 0.45, open: 0.78, brow: 0.3, tilt: 0.12, under: 0.3 },
  sly: { smile: 0.8, wide: 0.25, open: 0.7, tilt: 0.35, brow: -0.05, under: 0.25, openL: -0.1 },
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
  private readonly k: number; private readonly eye: { l: [number, number]; r: [number, number]; m: [number, number] };
  constructor(body: Body, public look: FaceLook, private readonly px = PX, seed = 1) {
    this.n = seed;
    this.canvas = document.createElement("canvas"); this.canvas.width = this.canvas.height = px;
    this.g = this.canvas.getContext("2d")!;
    this.texture = new Texture(this.canvas); this.texture.flipY = false; this.texture.colorSpace = SRGBColorSpace; this.texture.generateMipmaps = false; this.texture.minFilter = LinearFilter; this.texture.magFilter = LinearFilter; this.texture.premultiplyAlpha = true;
    const f = body.face, top = f.chin + SPAN - 0.004;
    this.box = new Vector4(f.cx, top, SPAN, SPAN);
    this.k = px / SPAN;
    const X = (x: number) => (x - f.cx) * this.k + px / 2, Y = (y: number) => (top - y) * this.k;
    // His left eye is on the right of the picture.
    this.eye = { l: [X(f.eL[0]), Y((f.eL[1] + f.eR[1]) / 2)], r: [X(f.eR[0]), Y((f.eL[1] + f.eR[1]) / 2)], m: [X(f.m[0]), Y(f.m[1])] };
    for (const key of Object.keys(CALM) as (keyof Lines)[]) this.s[key] = new Spring(CALM[key], CALM[key], key.startsWith("open") ? 17 : 11, 0.85);
  }
  feel(m: Mood) { this.mood = m; const want = { ...CALM, ...MOODS[m] }; for (const key of Object.keys(CALM) as (keyof Lines)[]) this.s[key].to = want[key]; }
  /** At once, for a still picture. */
  settle() { for (const k of Object.keys(this.s) as (keyof Lines)[]) this.s[k].jump(); this.gx.jump(); this.gy.jump(); this.say.jump(); this.blink = 1; this.next = 1.5; this.was = ""; this.step(0, true); }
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
  redraw() { this.was = ""; }

  // ── the drawing ───────────────────────────────────────────────────────
  private draw() {
    const g = this.g, px = this.px, L = this.look, v = Object.fromEntries(Object.entries(this.s).map(([k, s]) => [k, s.x])) as Lines, u = px / 512;
    g.clearRect(0, 0, px, px); g.lineCap = "round"; g.lineJoin = "round";
    this.marks(g, u, L);
    if (v.blush > 0.03) for (const [e, s] of [[this.eye.l, 1], [this.eye.r, -1]] as const) {
      g.save(); g.translate(e[0] + s * 26 * u, e[1] + 66 * u); const b = g.createRadialGradient(0, 0, 0, 0, 0, 44 * u); b.addColorStop(0, `rgba(226,70,72,${0.6 * v.blush})`); b.addColorStop(1, "rgba(226,70,72,0)"); g.fillStyle = b; g.scale(1.25, 0.72); g.fillRect(-60 * u, -60 * u, 120 * u, 120 * u); g.restore();
      g.strokeStyle = `rgba(190,52,56,${0.5 * clamp(v.blush * 1.6 - 0.4)})`; g.lineWidth = 3.2 * u; g.beginPath(); for (let i = -1; i < 2; i++) { g.moveTo(e[0] + s * 26 * u + i * 13 * u + 4 * u, e[1] + 58 * u); g.lineTo(e[0] + s * 26 * u + i * 13 * u - 4 * u, e[1] + 72 * u); } g.stroke();
    }
    this.nose(g, u);
    this.mouth(g, u, v);
    this.oneEye(g, u, v, 1); this.oneEye(g, u, v, -1);
    if (v.sweat > 0.05) { const x = this.eye.l[0] + 78 * u, y = this.eye.l[1] - 62 * u + 12 * u * v.sweat, a = clamp(v.sweat); g.globalAlpha = a; g.fillStyle = "#bfe9ff"; g.strokeStyle = L.line; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(x, y - 24 * u); g.quadraticCurveTo(x + 17 * u, y + 2 * u, x + 10 * u, y + 13 * u); g.quadraticCurveTo(x, y + 23 * u, x - 10 * u, y + 13 * u); g.quadraticCurveTo(x - 17 * u, y + 2 * u, x, y - 24 * u); g.fill(); g.stroke(); g.globalAlpha = 1; }
  }
  private nose(g: CanvasRenderingContext2D, u: number) {
    const x = this.eye.m[0] + 3 * u, y = (this.eye.l[1] + this.eye.m[1]) / 2 + 18 * u;
    g.strokeStyle = "rgba(92,38,32,0.55)"; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(x + 2 * u, y - 9 * u); g.quadraticCurveTo(x + 8 * u, y + 1 * u, x + 1 * u, y + 3 * u); g.stroke();
  }
  private oneEye(g: CanvasRenderingContext2D, u: number, v: Lines, s: 1 | -1) {
    const L = this.look, [cx, cy] = s > 0 ? this.eye.l : this.eye.r, w = 60 * u * L.size, h = 56 * u * L.size;
    const o = clamp((v.open + (s > 0 ? v.openL : 0)) * this.blink, 0, 1.3), slant = L.slant * 10 * u;
    g.save(); g.translate(cx, cy); g.scale(s, 1); // from here on the outer corner is always to the right
    // the brow, above everything
    const lift = v.brow * 20 * u, inner = 12 * v.tilt * u + v.brow * 2 * u, bx = -w * 0.86 + v.pinch * 7 * u * -1, by = -h * 1.5 - lift;
    g.fillStyle = L.brow; g.beginPath(); g.moveTo(bx, by + inner + 5 * u); g.bezierCurveTo(-w * 0.3, by - 8 * u - lift * 0.15, w * 0.55, by - 13 * u - inner * 0.6, w * 1.12, by + 9 * u - inner * 0.75);
    g.bezierCurveTo(w * 0.6, by - 2 * u - inner * 0.5, -w * 0.1, by + 5 * u * L.thick, bx + 3 * u, by + inner + 5 * u + 13 * u * L.thick); g.closePath(); g.fill();

    const inX = -w * 0.9, inY = h * 0.2 - slant * 0.4, outX = w * 0.98, outY = -h * 0.02 - slant;
    if (o < 0.13 || (Math.abs(v.happy) > 0.6 && (s > 0 && v.openL < -0.5 ? true : v.open < 0.3))) {
      // shut: a laugh bows up, sleep bows down, a hurt eye is an arrow
      g.strokeStyle = L.line; g.lineWidth = 11 * u; g.beginPath();
      if (v.happy < -0.6) { g.moveTo(w * 0.62, -h * 0.42); g.lineTo(-w * 0.6, h * 0.08); g.lineTo(w * 0.62, h * 0.52); }
      else { const a = v.happy > 0.6 ? -1 : 0.62, y = h * (v.happy > 0.6 ? 0.3 : 0.24); g.moveTo(inX * 0.92, y); g.bezierCurveTo(-w * 0.45, y + a * h * 0.62, w * 0.45, y + a * h * 0.62, outX, y - slant * 0.5); }
      g.stroke();
      if (v.happy <= 0.6 && v.happy > -0.6) { g.lineWidth = 6 * u; g.beginPath(); g.moveTo(w * 0.78, h * 0.42); g.lineTo(w * 1.08, h * 0.5); g.moveTo(w * 0.5, h * 0.55); g.lineTo(w * 0.68, h * 0.74); g.stroke(); }
      g.restore(); return;
    }
    const cut = L.cut, top = -h * (0.98 * o + 0.0) + h * 0.3 * (1 - o), sag = v.tilt < 0 ? -v.tilt * h * 0.22 : 0, press = v.tilt > 0 ? v.tilt * h * 0.2 : 0, bottom = h * (0.92 - v.under * 0.42);
    const upper = () => { g.moveTo(inX, inY + press); g.bezierCurveTo(-w * (0.72 - cut * 0.12), top + press * 1.7 + h * 0.06, -w * 0.05, top - h * 0.1 + press * 0.7, w * (0.42 + cut * 0.14), top + h * (0.08 + cut * 0.05) + sag * 0.6); g.quadraticCurveTo(w * 0.88, top + h * (0.36 + cut * 0.1) + sag, outX, outY + sag * 0.8); };
    const lower = () => { g.bezierCurveTo(w * 0.86, bottom * 0.72, w * 0.42, bottom, -w * 0.02, bottom); g.bezierCurveTo(-w * 0.5, bottom, -w * 0.8, bottom * 0.66, inX, inY + press); };
    g.save(); g.beginPath(); upper(); lower(); g.closePath(); g.fillStyle = "#fffaf4"; g.fill(); g.clip();
    // the iris is lit from below and shadowed by the lid
    const gx = clamp(this.gx.x * s, -1, 1) * w * 0.25, gy = clamp(-this.gy.x, -1, 1) * h * 0.24, rx = w * 0.66 * v.iris, ry = h * 0.97 * v.iris, ix = gx - w * 0.03, iy = h * 0.03 + gy;
    const G = g.createLinearGradient(0, iy - ry, 0, iy + ry); G.addColorStop(0, shade(L.iris, 0.3)); G.addColorStop(0.42, shade(L.iris, 0.78)); G.addColorStop(0.72, L.iris); G.addColorStop(1, shade(L.iris, 1.55));
    g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, 7); g.fillStyle = G; g.fill(); g.lineWidth = 6.5 * u; g.strokeStyle = shade(L.iris, 0.2); g.stroke();
    if (v.star > 0.5) { star(g, ix, iy + 2 * u, rx * 0.78 * (1 + 0.06 * Math.sin(this.t * 9)), "#fff3b0"); }
    else {
      g.beginPath(); g.ellipse(ix, iy - ry * 0.02, rx * 0.4, ry * 0.45, 0, 0, 7); g.fillStyle = shade(L.iris, 0.1); g.fill();
      g.globalAlpha = 0.55; g.beginPath(); g.ellipse(ix, iy + ry * 0.62, rx * 0.52, ry * 0.2, 0, 0, 7); g.fillStyle = shade(L.iris, 2.2); g.fill(); g.globalAlpha = 1;
    }
    // the lid throws a shade over the white
    g.beginPath(); g.moveTo(-w * 1.2, -h * 2); g.lineTo(w * 1.2, -h * 2); g.lineTo(w * 1.2, outY + h * 0.2); g.quadraticCurveTo(w * 0.5, top + h * 0.42 + press, -w * 0.05, top + h * 0.3 + press); g.quadraticCurveTo(-w * 0.8, top + h * 0.42 + press, -w * 1.2, inY + h * 0.2); g.closePath(); g.fillStyle = "rgba(74,38,92,0.30)"; g.fill();
    // two lights in it, both on the same side in both eyes
    const hx = ix - rx * 0.36 * s, hy = Math.max(iy - ry * 0.42, top + h * 0.34 + press); g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(hx, hy, rx * 0.27, ry * 0.21, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(ix + rx * 0.38 * s, iy + ry * 0.42, rx * 0.13, ry * 0.1, 0, 0, 7); g.fill();
    if (v.tear > 0.08) { g.globalAlpha = clamp(v.tear * 1.6); g.fillStyle = "#dff4ff"; g.beginPath(); g.ellipse(w * 0.05, bottom - h * 0.03, w * 0.7, h * 0.16, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    g.restore();
    // the upper lash: one thick stroke that swells in the middle and flicks out
    g.fillStyle = L.line; g.beginPath(); upper(); const wing = 17 * u * (0.6 + 0.6 * L.lashes);
    g.lineTo(outX + wing, outY + sag * 0.8 - wing * 0.55 - slant * 0.3); g.quadraticCurveTo(w * 1.04, top + h * (0.14 + cut * 0.1) + sag, w * (0.52 + cut * 0.1), top - h * 0.17 + sag * 0.6); g.bezierCurveTo(-w * 0.02, top - h * 0.38 + press * 0.7, -w * 0.82, top - h * 0.16 + press * 1.7, inX - 5 * u, inY + press + 3 * u); g.closePath(); g.fill();
    if (L.lashes > 0.6) { g.strokeStyle = L.line; g.lineWidth = 5 * u; g.beginPath(); g.moveTo(w * 0.86, outY - h * 0.3 + sag); g.lineTo(w * 1.24, outY - h * 0.56 + sag); g.moveTo(w * 0.66, top + h * 0.12 + sag); g.lineTo(w * 0.96, top - h * 0.16 + sag); g.stroke(); }
    // the crease above, the lower lash
    g.strokeStyle = "rgba(92,38,32,0.5)"; g.lineWidth = 3.2 * u; g.beginPath(); g.moveTo(-w * 0.5, top - h * 0.42 + press); g.quadraticCurveTo(w * 0.15, top - h * 0.58 + press * 0.6, w * 0.78, top - h * 0.22 + sag); g.stroke();
    g.strokeStyle = L.line; g.lineWidth = 5 * u; g.beginPath(); g.moveTo(w * 0.9, outY + h * 0.2); g.bezierCurveTo(w * 0.8, bottom * 0.74, w * 0.5, bottom * 0.98, w * 0.06, bottom); g.stroke();
    g.restore();
  }
  private mouth(g: CanvasRenderingContext2D, u: number, v: Lines) {
    const L = this.look, [cx, cy] = this.eye.m, talk = clamp(this.say.x), gape = clamp(Math.max(v.gape, talk * 0.72)), w = (27 + 13 * v.wide - 9 * v.round + 3 * talk) * u, up = v.smile * 11 * u;
    // A little larger than life: most of the time he is a hand's breadth tall on a phone.
    g.save(); g.translate(cx, cy - 4 * u); g.scale(1.3, 1.3);
    if (gape < 0.07) {
      g.strokeStyle = L.line; g.lineWidth = 5.6 * u; g.beginPath(); g.moveTo(-w, -up * 0.75); g.bezierCurveTo(-w * 0.45, up * 0.75, w * 0.45, up * 0.75, w, -up * 0.75); g.stroke();
      if (v.smile > 0.5) { g.lineWidth = 4 * u; g.beginPath(); g.moveTo(-w - 4 * u, -up * 0.75 - 4 * u); g.lineTo(-w + 2 * u, -up * 0.75 + 3 * u); g.moveTo(w + 4 * u, -up * 0.75 - 4 * u); g.lineTo(w - 2 * u, -up * 0.75 + 3 * u); g.stroke(); }
      g.strokeStyle = "rgba(110,44,38,0.42)"; g.lineWidth = 3.4 * u; g.beginPath(); g.moveTo(-8 * u, up * 0.5 + 15 * u); g.quadraticCurveTo(0, up * 0.5 + 18 * u, 8 * u, up * 0.5 + 15 * u); g.stroke();
    } else {
      const h = gape * 44 * u, r = clamp(v.round), t = -up * 0.6 * (1 - r) - h * 0.24 * r - 2 * u, path = () => { g.beginPath(); g.moveTo(-w, t); if (r > 0.5) g.ellipse(0, t + h * 0.55, w * 0.72, h * 0.62, 0, Math.PI, 3 * Math.PI); else { g.bezierCurveTo(-w * 0.5, t + up * 0.7 - 1 * u, w * 0.5, t + up * 0.7 - 1 * u, w, t); g.bezierCurveTo(w * 0.86, t + h * 0.82 + 5 * u, w * 0.44, t + h + 5 * u, 0, t + h + 5 * u); g.bezierCurveTo(-w * 0.44, t + h + 5 * u, -w * 0.86, t + h * 0.82 + 5 * u, -w, t); } g.closePath(); };
      path(); g.fillStyle = "#6d1622"; g.fill(); g.save(); path(); g.clip(); g.fillStyle = "#ee6f74"; g.beginPath(); g.ellipse(0, t + h + 7 * u, w * 0.62, h * 0.5, 0, 0, 7); g.fill();
      if (r < 0.5 && (v.teeth > 0.4 || talk > 0.25)) { g.fillStyle = "#fffaf4"; g.beginPath(); g.moveTo(-w, t - 6 * u); g.lineTo(w, t - 6 * u); g.lineTo(w * 0.9, t + 7 * u); g.quadraticCurveTo(0, t + up * 0.5 + 12 * u, -w * 0.9, t + 7 * u); g.closePath(); g.fill(); }
      g.restore(); path(); g.strokeStyle = L.line; g.lineWidth = 5.4 * u; g.stroke();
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
