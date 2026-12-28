/**
 * THINGS THAT HANG AND STAND IN THE FRAME, each moving the way that object moves and no other does: the horn swells, the
 * quill lifts its feather, the lantern swings, the rope is a real rope, the grass bends away from a finger. They are
 * drawings only: the button around each one, its words and what it does belong to React.
 */
export const INK = "#120f12";
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const f1 = (n: number) => n.toFixed(1);
export const mixHex = (a: string, b: string, t: number) => { const h = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16); return "#" + [0, 1, 2].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16).padStart(2, "0")).join(""); };

/** A spring: `w` is how quick, `z` how little it swings. */
export class Bounce {
  v = 0;
  constructor(public x = 0, public to = x, public w = 14, public z = 0.45) {}
  step(dt: number): number { const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.to - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; }
  get still() { return Math.abs(this.v) < 0.01 && Math.abs(this.to - this.x) < 0.002; }
  jump(x = this.to) { this.x = this.to = x; this.v = 0; }
}

/** Writes a line into the drawing, unless it stands there already: a phone lays a drawing out anew for every word that is written into it. */
class Pen { private was: string | null = null; constructor(private readonly el: Element, private readonly name: string) {} set(v: string) { if (v === this.was) return; this.was = v; this.el.setAttribute(this.name, v); } }

// ── one clock for all of them ─────────────────────────────────────────────
const beating = new Set<(dt: number) => void>(); let raf = 0, last = 0;
function beat(now: number) { raf = 0; const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; for (const f of [...beating]) f(dt); if (beating.size && !document.hidden) raf = requestAnimationFrame(beat); }
const wake = () => { if (!raf && beating.size && typeof document !== "undefined" && !document.hidden) { last = 0; raf = requestAnimationFrame(beat); } };
/** Calls `f` before every picture while the page can be seen. Returns how to stop. */
export function onBeat(f: (dt: number) => void): () => void {
  if (!beating.size) document.addEventListener("visibilitychange", wake); beating.add(f); wake();
  return () => { beating.delete(f); if (!beating.size) { cancelAnimationFrame(raf); raf = 0; document.removeEventListener("visibilitychange", wake); } };
}

// ── the horn you talk to ──────────────────────────────────────────────────
export type HornState = "idle" | "asking" | "open" | "thinking" | "off";
export const HORN_BOX = "0 -14 160 134", HORN = `<g><path fill="none" stroke="${INK}" stroke-width="8.5" stroke-linecap="round"/><path fill="none" stroke="#e8394a" stroke-width="4" stroke-linecap="round"/><path fill="#fff1d6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path fill="none" stroke="#e2c08e" stroke-width="5" stroke-linecap="round"/>${`<path fill="#ffc93c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`.repeat(3)}<ellipse fill="#ffc93c" stroke="${INK}" stroke-width="4"/><ellipse fill="#5a2b16"/>${`<path fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/>`.repeat(3)}</g>`;
export class Horn {
  state: HornState = "idle"; /** 0 to 1: how much voice goes in right now. */ level = 0; /** 0 to 1: how far the finger has slid away. */ away = 0; down = false; look = 0;
  private readonly flare = new Bounce(0, 0, 26, 0.4); private readonly lift = new Bounce(0, 0, 15, 0.42); private readonly tilt = new Bounce(0, 0, 13, 0.4); readonly dx = new Bounce(0, 0, 22, 0.6); readonly dy = new Bounce(0, 0, 22, 0.6);
  private readonly p: SVGPathElement[]; private readonly bell: SVGEllipseElement[]; private readonly g: Pen; private t = 0; private drawn = "";
  constructor(svg: SVGSVGElement) { this.g = new Pen(svg.querySelector("g")!, "transform"); this.p = [...svg.querySelectorAll("path")]; this.bell = [...svg.querySelectorAll("ellipse")]; this.draw(0); }
  toot() { this.flare.v += 14; this.lift.v -= 90; }
  private draw(f: number) {
    const key = `${f1(f * 40)} ${f1(this.lift.x * 2)} ${this.state} ${f1(this.level * 30)}`; if (key === this.drawn && this.state !== "open") return; this.drawn = key;
    // A horn is a line that gets wider. This is the line.
    const P = [[24, 30], [26, 104], [100, 114], [130 + f * 3, 30 - f * 5]] as const, n = 22, L: string[] = [], Q: string[] = [], at = (t: number) => {
      const u = 1 - t, b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], x = P.reduce((s, p, i) => s + p[0] * b[i]!, 0), y = P.reduce((s, p, i) => s + p[1] * b[i]!, 0);
      const dx = 3 * u * u * (P[1][0] - P[0][0]) + 6 * u * t * (P[2][0] - P[1][0]) + 3 * t * t * (P[3][0] - P[2][0]), dy = 3 * u * u * (P[1][1] - P[0][1]) + 6 * u * t * (P[2][1] - P[1][1]) + 3 * t * t * (P[3][1] - P[2][1]), l = Math.hypot(dx, dy) || 1;
      return { x, y, nx: -dy / l, ny: dx / l, w: 5 + 14 * t ** 1.35 + ((4 + f * 10) * Math.max(0, t - 0.72) ** 2) / 0.0784 };
    };
    for (let i = 0; i <= n; i++) { const a = at(i / n); L.push(`${f1(a.x + a.nx * a.w)} ${f1(a.y + a.ny * a.w)}`); Q.unshift(`${f1(a.x - a.nx * a.w)} ${f1(a.y - a.ny * a.w)}`); }
    this.p[2]!.setAttribute("d", `M${L.join("L")}L${Q.join("L")}Z`);
    const li: string[] = []; for (let i = 3; i <= 15; i++) { const a = at(i / n); li.push(`${f1(a.x + a.nx * a.w * 0.42)} ${f1(a.y + a.ny * a.w * 0.42)}`); } this.p[3]!.setAttribute("d", "M" + li.join("L"));
    [0.13, 0.46, 0.8].forEach((t, i) => { const a = at(t), b = at(t + 0.055), k = 1.09; this.p[4 + i]!.setAttribute("d", `M${f1(a.x + a.nx * a.w * k)} ${f1(a.y + a.ny * a.w * k)}L${f1(b.x + b.nx * b.w * k)} ${f1(b.y + b.ny * b.w * k)}L${f1(b.x - b.nx * b.w * k)} ${f1(b.y - b.ny * b.w * k)}L${f1(a.x - a.nx * a.w * k)} ${f1(a.y - a.ny * a.w * k)}Z`); });
    const e = at(1), ang = (Math.atan2(e.ny, e.nx) * 180) / Math.PI;
    [1.06, 0.74].forEach((k, i) => { const el = this.bell[i]!; el.setAttribute("cx", f1(e.x)); el.setAttribute("cy", f1(e.y)); el.setAttribute("rx", f1(e.w * k)); el.setAttribute("ry", f1(e.w * k * (0.34 + f * 0.1))); el.setAttribute("transform", `rotate(${f1(ang)} ${f1(e.x)} ${f1(e.y)})`); });
    const a = at(0.16), b = at(0.82), sag = this.lift.x * 0.5, d = `M${f1(a.x)} ${f1(a.y - 4)}C${f1(a.x + 4)} ${f1(-6 - sag)} ${f1(b.x - 26)} ${f1(-16 - sag)} ${f1(b.x - 4)} ${f1(b.y - 6)}`; this.p[0]!.setAttribute("d", d); this.p[1]!.setAttribute("d", d);
    // What it hears comes out of it as three short strokes, never the same length.
    const base = Math.atan2(-e.nx, e.ny);
    for (let i = 0; i < 3; i++) { const r = this.p[7 + i]!, live = this.state === "open" ? clamp(this.level * 1.6 - i * 0.24, i === 0 ? 0.12 : 0) : 0, rad = 26 + i * 14 + this.level * 9, sp = 0.36 + this.level * 0.2 + Math.sin(this.t * 9 + i * 2) * 0.05, x = (q: number) => f1(e.x + Math.cos(base + q) * rad), y = (q: number) => f1(e.y + Math.sin(base + q) * rad); r.setAttribute("d", `M${x(-sp)} ${y(-sp)}A${f1(rad)} ${f1(rad)} 0 0 1 ${x(sp)} ${y(sp)}`); r.style.opacity = f1(live); }
  }
  tick(dt: number, calm: boolean) {
    this.t += dt; const open = this.state === "open" || this.state === "asking";
    this.flare.to = open ? 0.35 + this.level : 0; this.lift.to = this.down || open ? 11 : 0;
    this.tilt.to = this.away > 0 ? 38 * this.away : open ? -13 + Math.sin(this.t * 3) * 1.5 - this.level * 7 : this.state === "thinking" ? Math.sin(this.t * 4.2) * 12 : this.look * 7 + Math.sin(this.t * 0.9) * 1.6;
    const l = this.lift.step(dt); this.flare.step(dt); const r = this.tilt.step(dt), x = this.dx.step(dt), y = this.dy.step(dt);
    this.draw(clamp(this.flare.x, -0.2, 1.7)); if (!calm) this.g.set(`translate(${f1(x)} ${f1(y - l)}) rotate(${f1(r)} 78 40)`);
    this.level *= Math.exp(-dt * 3.4);
  }
}

// ── the quill ─────────────────────────────────────────────────────────────
const VANE = "M46 62C34 44 36 24 48 8L56 11L53 1C62 -13 75 -23 90 -29C96 -4 92 16 82 32L74 29L77 38C71 47 64 53 55 58L58 47L48 56Z";
export const QUILL_BOX = "0 -34 100 146", QUILL = `<path d="M20 80C13 96 20 107 31 107H61C72 107 79 96 72 80Z" fill="#3157b8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M26 90q3 9 9 11" fill="none" stroke="#9fc0ff" stroke-width="4" stroke-linecap="round"/><path d="M31 70H61V81H31Z" fill="#ffc93c" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><g><path d="M42 82C46 58 54 26 74 -14" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="${VANE}" fill="#fff6e6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M50 56C56 28 66 2 90 -29C96 -4 92 16 82 32L74 29L77 38C71 47 64 53 55 58L58 47Z" fill="#ff7a59"/><path d="${VANE}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M42 82C46 58 54 26 78 -14" fill="none" stroke="#d9b48a" stroke-width="3" stroke-linecap="round"/></g>`;
export class Feather {
  over = false; private readonly g: Pen; private readonly a = new Bounce(0, 0, 16, 0.32); private readonly y = new Bounce(0, 0, 18, 0.5); private t = 0;
  constructor(svg: SVGSVGElement) { this.g = new Pen(svg.querySelector("g")!, "transform"); }
  dip() { this.y.v += 160; } flick() { this.a.v -= 60; }
  tick(dt: number) { this.t += dt; this.a.to = this.over ? -9 : 0; this.y.to = this.over ? 6 : 0; const a = this.a.step(dt) + Math.sin(this.t * 1.1) * 1.2, y = this.y.step(dt); this.g.set(`translate(0 ${f1(-y)}) rotate(${f1(a)} 46 78)`); }
}

// ── the lantern that burns as long as the permission does ─────────────────
export const LANTERN_BOX = "0 0 92 110", LANTERN = `<g><path d="M46 -200V24" stroke="${INK}" stroke-width="7"/><path d="M46 -200V24" stroke="#d9b48a" stroke-width="2.6" stroke-dasharray="7 4"/><path fill="none" stroke="#ffc93c" stroke-width="4.5" stroke-linecap="round" opacity="0"/><path d="M33 34C33 20 59 20 59 34" fill="none" stroke="${INK}" stroke-width="5"/><path d="M27 46L36 32H56L65 46Z" fill="#3a3d42" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M29 47H63L67 94H25Z" fill="#7a3b17" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path fill="#ff8a3c"/><path fill="#fff1c2"/><path d="M46 47V94M27.5 70H64.5" stroke="${INK}" stroke-width="2.4"/><path d="M31 53L29.5 66" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/><path d="M21 94H71V103H21Z" fill="#3a3d42" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g>`;
export class Lamp {
  /** 1 is a new permission, 0 its last hour. `out`: there is none, and no flame. */
  life = 1; out = false; wind = 0; private th = 0.05; private om = 0; private t = 0; private readonly swing: Pen; private readonly big: Pen; private readonly small: Pen; private readonly rays: Pen; private readonly lit: Pen; private readonly glass: Pen; private odd = false;
  constructor(svg: SVGSVGElement) { const p = [...svg.querySelectorAll("path")]; this.swing = new Pen(svg.querySelector("g")!, "transform"); this.rays = new Pen(p[2]!, "d"); this.lit = new Pen(p[2]!, "opacity"); this.glass = new Pen(p[5]!, "fill"); this.big = new Pen(p[6]!, "d"); this.small = new Pen(p[7]!, "d"); this.tick(0, true); }
  push(k = 3.4) { this.om += k; }
  tick(dt: number, calm: boolean) {
    this.t += dt; this.om += (-this.th * 34 - this.om * 0.9 + this.wind * 2.4 + (calm ? 0 : Math.sin(this.t * 0.8) * 0.35)) * dt; this.th += this.om * dt; if (calm) this.th = this.om = 0; this.swing.set(`rotate(${f1((this.th * 180) / Math.PI)} 46 -90)`);
    // Like the grass, a flame is drawn thirty times a second. The lantern itself swings with every picture.
    if (!calm && dt > 0 && dt < 0.03 && (this.odd = !this.odd)) return;
    // In the last days it gutters: small, and now and then nearly gone.
    const low = this.life < 0.12, gut = low && !calm ? 0.55 + 0.45 * Math.abs(Math.sin(this.t * 2.1) * Math.sin(this.t * 5.3)) : 1, l = (0.42 + 0.58 * clamp(this.life)) * gut, k = calm ? 1 : 1 + Math.sin(this.t * 13) * 0.06 + Math.sin(this.t * 7.3) * 0.05, H = 38 * l * k, lean = clamp(-this.om * 2.2 + (calm ? 0 : Math.sin(this.t * 5) * 1.2), -11, 11);
    const fl = (s: number) => this.out ? "" : `M${f1(46 - 10 * s * l)} 91C${f1(46 - 15 * s * l)} ${f1(91 - H * 0.4 * s)} ${f1(46 + lean - 4 * s)} ${f1(91 - H * 0.6 * s)} ${f1(46 + lean)} ${f1(91 - H * s)}C${f1(46 + lean + 5 * s)} ${f1(91 - H * 0.6 * s)} ${f1(46 + 15 * s * l)} ${f1(91 - H * 0.4 * s)} ${f1(46 + 10 * s * l)} 91Z`;
    this.big.set(fl(1)); this.small.set(fl(0.52)); this.glass.set(this.out ? "#4a4058" : "#7a3b17"); this.lit.set(this.out ? "0" : ".8");
    this.rays.set(this.out ? "" : [-2.5, -1.75, -0.6, 0, 0.6, 1.75, 2.5].map((a, i) => { const r0 = 41 + (i % 2) * 4, r1 = r0 + (7 + ((i * 5) % 3) * 3) * l * k; return `M${f1(46 + Math.cos(a) * r0)} ${f1(74 + Math.sin(a) * r0)}L${f1(46 + Math.cos(a) * r1)} ${f1(74 + Math.sin(a) * r1)}`; }).join(""));
  }
}

// ── the rope that stops everything ────────────────────────────────────────
type Bead = { x: number; y: number; px: number; py: number };
export const ROPE_BOX = "0 0 120 300";
const RED = "#e8394a";
export const ROPE = (paint: string) => `<path fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path fill="none" stroke="#e6c48f" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path fill="none" stroke="#a8703c" stroke-width="6.5" stroke-dasharray="2.2 6.5" stroke-linejoin="round"/><g><path class="fcord-ring" d="M-47 1H47C55 1 55 49 47 49H-47C-55 49 -55 1 -47 1Z" fill="none" stroke="${INK}" stroke-width="10"/><path class="fcord-ring" d="M-47 1H47C55 1 55 49 47 49H-47C-55 49 -55 1 -47 1Z" fill="none" stroke="#fff6e6" stroke-width="4.5"/><path class="fcord-sign" d="M-40 8H40C46 8 46 42 40 42H-40C-46 42 -46 8 -40 8Z" fill="${paint}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-34 14.5C-20 13 4 13 20 13.6" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="3" stroke-linecap="round"/><circle cy="4" r="8" fill="#e6c48f" stroke="${INK}" stroke-width="4"/><text y="32.5" text-anchor="middle"></text></g>`;
/** Nine beads on a string. It rings as soon as it is touched, and it never swings out of reach. */
export class Cord {
  private readonly b: Bead[]; private readonly hang = new Bounce(-190, 0, 7.5, 0.4); pull: { x: number; y: number } | null = null; private yank = 0; private readonly paths: Pen[]; private readonly handle: Pen;
  constructor(svg: SVGSVGElement, private readonly len = 7.6, now = false) { this.b = Array.from({ length: 9 }, (_, i) => ({ x: 62, y: i * len, px: 62, py: i * len })); this.paths = [...svg.querySelectorAll(":scope > path")].map((p) => new Pen(p, "d")); this.handle = new Pen(svg.querySelector("g")!, "transform"); if (now) this.hang.jump(0); this.tick(0.016, true); }
  ring() { this.yank = 0.22; }
  tick(dt: number, calm: boolean) {
    if (calm) this.hang.jump(0); const top = this.hang.step(dt), b = this.b, n = b.length - 1, k = dt * dt * 1500; b[0]!.x = 62; b[0]!.y = top - 6; if (this.pull || this.yank > 0 || !this.hang.still) b[4]!.x += (Math.random() - 0.5) * 0.02; /* beads in a perfect line never bend */ this.yank = Math.max(0, this.yank - dt);
    for (let i = 1; i <= n; i++) { const p = b[i]!, vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985; p.px = p.x; p.py = p.y; p.x += vx; p.y += (this.pull || this.yank > 0 ? vy : clamp(vy * 0.93, -3.2, 9)) + k; }
    const rest = top - 6 + this.len * n, end = b[n]!;
    for (let it = 0; it < 14; it++) {
      if (this.pull) { end.x += (62 + this.pull.x - end.x) * 0.5; end.y += (rest + this.pull.y - end.y) * 0.5; } else if (this.yank > 0) end.y += (rest + 52 - end.y) * 0.3;
      for (let i = 1; i <= n; i++) { const a = b[i - 1]!, c = b[i]!, dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1; if (d < this.len) continue; const give = this.pull || this.yank > 0 ? 0.35 : 1, off = ((d - this.len) / d) * 0.5 * give; if (i > 1) { a.x += dx * off; a.y += dy * off; c.x -= dx * off; c.y -= dy * off; } else { c.x -= dx * off * 2; c.y -= dy * off * 2; } }
    }
    if (!this.pull && this.yank <= 0 && end.y < rest - 20) { end.y = rest - 20; end.py = end.y; }
    if (calm) b.forEach((p, i) => { p.x = p.px = 62; p.y = p.py = top - 6 + i * this.len; });
    let d = `M${f1(b[0]!.x)} ${f1(b[0]!.y - 90)}V${f1(b[0]!.y)}`; /* up past the clock of a phone, whose bar is above this box */ for (let i = 1; i < n; i++) { const p = b[i]!, q = b[i + 1]!; d += `Q${f1(p.x)} ${f1(p.y)} ${f1((p.x + q.x) / 2)} ${f1((p.y + q.y) / 2)}`; } d += `L${f1(end.x)} ${f1(end.y)}`; for (const p of this.paths) p.set(d);
    const a = clamp(Math.atan2(end.x - b[n - 2]!.x, end.y - b[n - 2]!.y), -0.6, 0.6); this.handle.set(`translate(${f1(end.x)} ${f1(end.y)}) rotate(${f1((-a * 180) / Math.PI)})`);
  }
}

// ── the edge of the hill ──────────────────────────────────────────────────
type Blade = { x: number; h: number; w: number; a: number; v: number; p: number; row: number };
/** The line the turf follows, measured from the top of a strip `H` high. */
export const turfLine = (x: number, H = 74) => H - 26 + Math.sin(x * 0.0112 + 0.6) * 9 + Math.sin(x * 0.031 + 2) * 3.4;
const some = (i: number, k: number) => { const s = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return s - Math.floor(s); };
const TONES = (hill: string, blade: string) => [mixHex(hill, blade, 0.42), mixHex(hill, blade, 0.24), mixHex(hill, blade, 0.1)];
/** The same strip as lines for a page that is sent before anything can be drawn: the hill, its torn paper, the ink, and three rows of grass standing still. Right from the left edge on, so it serves every window up to `w`. */
export function turfStill(w: number, H = 74): { hill: string; paper: string; ink: string; rows: { d: string; tone: string }[] } {
  const n = (v: number) => String(Math.round(v)), f = (v: number) => String(Math.round(v * 10) / 10); let ink = "", back = ""; for (let x = 0; x <= w + 12; x += 12) ink += `${x ? "L" : "M"}${x} ${f(turfLine(x, H))}`;
  for (let x = w + 12; x >= 0; x -= 18) back += `L${x} ${f(turfLine(x, H) + 5 + Math.abs(Math.sin(x * 0.043) + Math.sin(x * 0.117) * 0.6) * 5)}`;
  const rows = TONES("#3a2450", "#c4568a").map((tone) => ({ d: "", tone })), many = Math.round(w / 3.4); for (let i = 0; i < many; i++) { const row = i % 3, x = ((i + some(i, 1)) / many) * w, y = turfLine(x, H) + 3, h = [34, 27, 19][row]! * (0.6 + some(i, 2) * 0.6), b = 2.6 + some(i, 3) * 2.6; rows[row]!.d += `M${f(x - b / 2)} ${n(y)}l${f(b / 2 + h * 0.1)}-${n(h)} ${f(b / 2 - h * 0.1)} ${n(h)}z`; }
  return { hill: `${ink}V${H}H0Z`, paper: `${ink}${back}Z`, ink, rows };
}
/** A strip of grass that leans away from a finger and into whatever wind there is. When you talk, that wind is you. */
export class Grass {
  wind = 0.12; private now = 0.12; private puff = 0; px = -999; py = -999;
  private readonly g: CanvasRenderingContext2D; private b: Blade[] = []; private W = 0; private r = 1; private t = 0; private rest = 0; private hill = "#3a2450"; private tone = ["", "", ""];
  constructor(private readonly el: HTMLCanvasElement, readonly H = 74) { this.g = el.getContext("2d")!; this.paint("#3a2450", "#c4568a"); }
  paint(hill: string, blade: string) { this.hill = hill; this.tone = TONES(hill, blade); this.rest = 0; }
  gust(k = 1) { this.puff = Math.min(1.5, Math.max(this.puff, k)); this.rest = 0; }
  size(w: number) {
    w = Math.round(w); if (w === this.W || w < 1) return; this.W = w; this.r = Math.min(2, window.devicePixelRatio || 1); this.el.width = Math.round(w * this.r); this.el.height = Math.round(this.H * this.r); this.rest = 0;
    const n = Math.round(w / 3.4), R = some;
    this.b = Array.from({ length: n }, (_, i) => { const row = i % 3; return { x: ((i + R(i, 1)) / n) * w, h: [34, 27, 19][row]! * (0.6 + R(i, 2) * 0.6), w: 2.6 + R(i, 3) * 2.6, a: 0, v: 0, p: R(i, 4) * 6.3, row }; }).sort((a, b) => a.row - b.row); this.draw(0, false);
  }
  /** Thirty pictures a second are enough for grass that nobody touches. */
  tick(dt: number, calm: boolean) { this.rest += dt; if (this.puff < 0.02 && this.px < -900 && (calm ? this.rest > 0.5 && this.t > 1 : (this.skip = !this.skip))) { this.owed += dt; return; } const d = dt + this.owed; this.owed = 0; this.draw(Math.min(0.06, d), calm); }
  private skip = false; private owed = 0;
  private draw(dt: number, calm: boolean) {
    const { g, H, W } = this; if (!W) return; this.t += dt; this.now += (this.wind + this.puff - this.now) * Math.min(1, dt * 7); this.puff *= Math.exp(-dt * 2.6);
    g.setTransform(this.r, 0, 0, this.r, 0, 0); g.clearRect(0, 0, W, H); const edge = () => { for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, turfLine(x, H)); };
    g.fillStyle = this.hill; g.beginPath(); g.moveTo(0, H); edge(); g.lineTo(W + 12, H); g.fill();
    // The page was torn here: a strip of its paper shows between the grass and the hill.
    g.fillStyle = "#fff6e6"; g.beginPath(); g.moveTo(0, turfLine(0, H)); edge(); for (let x = W + 12; x >= 0; x -= 9) g.lineTo(x, turfLine(x, H) + 5 + Math.abs(Math.sin(x * 0.043) + Math.sin(x * 0.117) * 0.6) * 5); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); edge(); g.stroke();
    let tone = -1; const steps = Math.max(1, Math.ceil(dt / 0.012)), hdt = dt / steps;
    for (const b of this.b) {
      const roll = Math.sin(this.t * 1.5 - b.x * 0.012 + b.p * 0.25), to = calm ? 0.05 : this.now * (0.62 + 0.38 * roll) + Math.sin(this.t * (7 + this.now * 5) + b.p) * 0.05 * this.now, dx = b.x - this.px, dy = this.py - (turfLine(b.x, H) - b.h * 0.5), near = Math.abs(dx) < 46 && Math.abs(dy) < 40 ? (1 - Math.abs(dx) / 46) * (1 - Math.abs(dy) / 40) : 0, goal = to + (dx < 0 ? -1 : 1) * near * 1.25;
      for (let i = 0; i < steps; i++) { b.v += ((goal - b.a) * 150 - b.v * 13) * hdt; b.a += b.v * hdt; }
      const y = turfLine(b.x, H) + 3, tx = b.x + Math.sin(b.a) * b.h, ty = y - Math.cos(b.a) * b.h, mx = b.x + Math.sin(b.a * 0.35) * b.h * 0.55, my = y - Math.cos(b.a * 0.35) * b.h * 0.55;
      if (b.row !== tone) { tone = b.row; g.fillStyle = this.tone[tone]!; } g.beginPath(); g.moveTo(b.x - b.w / 2, y); g.quadraticCurveTo(mx - b.w * 0.3, my, tx, ty); g.quadraticCurveTo(mx + b.w * 0.3, my, b.x + b.w / 2, y); g.fill();
    }
  }
}

/** One object per drawing, made once: React writes the drawing again whenever it is handed a new object, and whoever was moving its parts is left holding the old ones. */
export const HTML = { horn: { __html: HORN }, quill: { __html: QUILL }, lantern: { __html: LANTERN }, rope: { __html: ROPE(RED) } } as const;
