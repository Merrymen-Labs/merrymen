/**
 * A PEN FOR WHERE THERE IS NO PAGE. A face (`engine/face.ts`) and what flies about somebody (`engine/easel-air.ts`) are
 * drawn with the pen of a browser. This one knows the same strokes, exactly those they ask for, and writes them down as a
 * drawing (SVG) that `sharp` can turn into points. A stroke it does not know is an error and not a gap in a face.
 */
type Turn = readonly [number, number, number, number, number, number];
type Spot = readonly [number, number];
/** A circle in four curves: how far their handles reach. */
const ROUND = 0.5522848;
const n2 = (x: number) => (Number.isFinite(x) ? String(Math.round(x * 100) / 100) : "0"), n4 = (x: number) => String(Math.round(x * 1e4) / 1e4);
/** `rgba(1,2,3,0.4)` as a colour and how solid it is: not every drawer knows both in one word. */
function inks(c: string): { c: string; a: number } {
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(c); if (m) return { c: `rgb(${m[1]},${m[2]},${m[3]})`, a: m[4] === undefined ? 1 : Number(m[4]) };
  if (/^#[0-9a-f]{6}$/i.test(c)) return { c, a: 1 }; throw new Error("the pen does not know this colour");
}
/** Colours that run into each other, in the numbers of whoever fills with them. */
class Fade {
  private readonly stops: string[] = [];
  constructor(private readonly kind: "linearGradient" | "radialGradient", private readonly at: string) {}
  addColorStop(k: number, colour: string) { const { c, a } = inks(colour); this.stops.push(`<stop offset="${n4(k)}" stop-color="${c}" stop-opacity="${n4(a)}"/>`); }
  as(id: string, m: Turn) { return `<${this.kind} id="${id}" gradientUnits="userSpaceOnUse" ${this.at} gradientTransform="matrix(${m.map(n4).join(" ")})">${this.stops.join("")}</${this.kind}>`; }
}
type State = { m: Turn; lineWidth: number; lineCap: string; lineJoin: string; globalAlpha: number; fillStyle: string | Fade; strokeStyle: string; globalCompositeOperation: string; inside: number };

export class Pen {
  lineWidth = 1; lineCap = "butt"; lineJoin = "miter"; globalAlpha = 1; fillStyle: string | Fade = "#000000"; strokeStyle = "#000000"; globalCompositeOperation = "source-over";
  private m: Turn = [1, 0, 0, 1, 0, 0]; private path = ""; private at: Spot | null = null; private inside = 0; private readonly kept: State[] = []; private out: string[] = []; private defs: string[] = []; private id = 0;
  /** `mark` goes before every name in the drawing, so that two of them can lie in one. */
  constructor(private readonly mark = "p") {}

  save() { const { m, lineWidth, lineCap, lineJoin, globalAlpha, fillStyle, strokeStyle, globalCompositeOperation, inside } = this; this.kept.push({ m, lineWidth, lineCap, lineJoin, globalAlpha, fillStyle, strokeStyle, globalCompositeOperation, inside }); }
  restore() { const s = this.kept.pop(); if (!s) return; for (; this.inside > s.inside; this.inside--) this.out.push("</g>"); Object.assign(this, s); }
  translate(x: number, y: number) { this.by([1, 0, 0, 1, x, y]); }
  scale(x: number, y: number) { this.by([x, 0, 0, y, 0, 0]); }
  rotate(a: number) { const c = Math.cos(a), s = Math.sin(a); this.by([c, s, -s, c, 0, 0]); }
  private by([a, b, c, d, e, f]: Turn) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; }

  beginPath() { this.path = ""; this.at = null; }
  private p(x: number, y: number) { const m = this.m; return `${n2(m[0] * x + m[2] * y + m[4])} ${n2(m[1] * x + m[3] * y + m[5])}`; }
  moveTo(x: number, y: number) { this.path += `M${this.p(x, y)}`; this.at = [x, y]; }
  lineTo(x: number, y: number) { if (!this.at) return this.moveTo(x, y); this.path += `L${this.p(x, y)}`; }
  quadraticCurveTo(a: number, b: number, x: number, y: number) { if (!this.at) this.moveTo(a, b); this.path += `Q${this.p(a, b)} ${this.p(x, y)}`; }
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number) { if (!this.at) this.moveTo(a, b); this.path += `C${this.p(a, b)} ${this.p(c, d)} ${this.p(x, y)}`; }
  closePath() { if (this.at) this.path += "Z"; }
  arc(x: number, y: number, r: number, from: number, to: number) { this.ellipse(x, y, r, r, 0, from, to); }
  /** Whole ones only: nobody here draws a piece of one. */
  ellipse(x: number, y: number, rx: number, ry: number, turned: number, from: number, to: number) {
    if (from !== 0 || to < Math.PI * 2) throw new Error("the pen draws whole circles only"); const c = Math.cos(turned), s = Math.sin(turned), q = (u: number, v: number): Spot => [x + u * rx * c - v * ry * s, y + u * rx * s + v * ry * c], k = ROUND;
    this[this.at ? "lineTo" : "moveTo"](...q(1, 0)); for (const [a, b, e, f, g, h] of [[1, k, k, 1, 0, 1], [-k, 1, -1, k, -1, 0], [-1, -k, -k, -1, 0, -1], [k, -1, 1, -k, 1, 0]] as const) this.bezierCurveTo(...q(a, b), ...q(e, f), ...q(g, h));
  }
  roundRect(x: number, y: number, w: number, h: number, r: number) {
    const k = r * (1 - ROUND), R = x + w, B = y + h; this.moveTo(x + r, y); this.lineTo(R - r, y); this.bezierCurveTo(R - k, y, R, y + k, R, y + r); this.lineTo(R, B - r); this.bezierCurveTo(R, B - k, R - k, B, R - r, B); this.lineTo(x + r, B); this.bezierCurveTo(x + k, B, x, B - k, x, B - r); this.lineTo(x, y + r); this.bezierCurveTo(x, y + k, x + k, y, x + r, y); this.closePath();
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number) { return new Fade("linearGradient", `x1="${n4(x0)}" y1="${n4(y0)}" x2="${n4(x1)}" y2="${n4(y1)}"`); }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) { if (r0) throw new Error("the pen draws lights from their middle only"); return new Fade("radialGradient", `cx="${n4(x1)}" cy="${n4(y1)}" r="${n4(r1)}" fx="${n4(x0)}" fy="${n4(y0)}"`); }

  fill() { this.put(this.path); }
  fillRect(x: number, y: number, w: number, h: number) { this.put(`M${this.p(x, y)}L${this.p(x + w, y)}L${this.p(x + w, y + h)}L${this.p(x, y + h)}Z`); }
  private put(d: string) {
    if (!d) return; let ink = "", a = this.globalAlpha; if (this.fillStyle instanceof Fade) { const id = `${this.mark}${++this.id}`; this.defs.push(this.fillStyle.as(id, this.m)); ink = `url(#${id})`; } else { const q = inks(this.fillStyle); ink = q.c; a *= q.a; }
    this.out.push(`<path d="${d}" fill="${ink}"${a < 1 ? ` fill-opacity="${n4(a)}"` : ""}${this.mixed()}/>`);
  }
  stroke() {
    if (!this.path) return; const q = inks(this.strokeStyle), a = this.globalAlpha * q.a, m = this.m, w = this.lineWidth * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    this.out.push(`<path d="${this.path}" fill="none" stroke="${q.c}" stroke-width="${n2(w)}" stroke-linecap="${this.lineCap}" stroke-linejoin="${this.lineJoin}"${a < 1 ? ` stroke-opacity="${n4(a)}"` : ""}${this.mixed()}/>`);
  }
  /** Light is added to what is there. The nearest thing a drawing knows is a screen. */
  private mixed() { return this.globalCompositeOperation === "lighter" ? ` style="mix-blend-mode:screen"` : ""; }
  /** From here to the next `restore` only what lies inside this path is seen. */
  clip() { const id = `${this.mark}${++this.id}`; this.defs.push(`<clipPath id="${id}"><path d="${this.path || "M0 0"}"/></clipPath>`); this.out.push(`<g clip-path="url(#${id})">`); this.inside++; }
  /** A whole sheet is wiped, never a part of one. */
  clearRect() { this.out = []; this.defs = []; this.inside = 0; this.id = 0; }

  /** What was drawn, without the paper round it. */
  get drawing() { return `<defs>${this.defs.join("")}</defs>${this.out.join("")}${"</g>".repeat(this.inside)}`; }
}
/** As a whole picture. */
export const svg = (w: number, h: number, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;

/** A sheet as a face wants one: it has a size and gives a pen. */
export class Sheet {
  width = 0; height = 0; readonly pen = new Pen("f");
  getContext() { return this.pen; }
  get svg() { return svg(this.width, this.height, this.pen.drawing); }
}
