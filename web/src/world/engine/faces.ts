/**
 * PORTRAITS: head and shoulders of anybody, drawn once from the same body that stands at the fire and kept as a small
 * picture. Nobody waits for one: whoever asks gets a promise, and at most two are drawn between two frames.
 *
 * They are drawn in a graphics context of their own, so they never disturb the country, and it is handed back when
 * nobody has asked for a while. Phones allow only a few of those, and the pictures stay without it.
 */
import { Box3, BufferGeometry, Color, PerspectiveCamera, Scene, SRGBColorSpace, Texture, Vector3, WebGLRenderer, type Mesh } from "three";
import { drawn, type Look } from "../look";
import { Actor } from "./actor";
import type { Body, BodyName } from "./body";
import { theBody } from "./cast";
import { Light, Shadow } from "./ink";
import { album, frame, keyOf, moodOf, pixels, SEEN, Turns } from "./portraits";
import { clamp } from "./turn";

const REST_MS = 25_000;

/** One body in this context, dressed again for everybody who has it. */
type Sitter = { a: Actor; body: Body; copies: Map<BufferGeometry, BufferGeometry> };

class Painter {
  private readonly canvas = document.createElement("canvas"); readonly gl: WebGLRenderer; private readonly light = new Light(); private readonly shadow = new Shadow(512); private readonly cam = new PerspectiveCamera(20, 1, 0.1, 12);
  private readonly sitters = new Map<BodyName, Promise<Sitter>>(); private side = 0; private readonly out = document.createElement("canvas"); private readonly cut = document.createElement("canvas"); lost = false;
  constructor() {
    this.gl = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power", stencil: false }); this.gl.outputColorSpace = SRGBColorSpace; this.gl.setPixelRatio(1); this.gl.setClearColor(new Color(0), 0); this.gl.autoClear = false;
    this.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
  }
  sitter(name: BodyName): Promise<Sitter> {
    let s = this.sitters.get(name); if (!s) this.sitters.set(name, (s = this.sit(name).catch((e) => { this.sitters.delete(name); throw e; }))); return s;
  }
  private async sit(name: BodyName): Promise<Sitter> {
    // The big paint is made for somebody who fills the window. Here a quarter of it is plenty, and a phone has the memory.
    const whole = await theBody(name, true), [paint, parts] = await Promise.all([smaller(whole.paint, 1024), smaller(whole.parts, 512)]), copies = new Map<BufferGeometry, BufferGeometry>(), body = Object.create(whole) as Body, lite = copy(whole.lite, copies);
    Object.defineProperties(body, { paint: { value: paint }, parts: { value: parts }, lite: { value: lite }, full: { value: lite } });
    const a = new Actor(this.gl, body, { body: name, dyes: {}, face: { iris: "#888888", brow: "#222222", line: "#1b1013", cut: 0.5, slant: 0.3, size: 1, thick: 1, lashes: 0.2 } }, this.light, { lite: true, dye: 1024, face: 512, ink: 1 }); a.headSize = HEAD;
    // The card gets its programs while the page goes on.
    a.root.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.geometry = copy(m.geometry, copies); }); const sc = new Scene(); sc.add(a.root); sc.updateMatrixWorld(true); await this.gl.compileAsync(sc, this.cam).catch(() => {}); sc.remove(a.root); return { a, body, copies };
  }
  async paint(look: Look, size: number, px: number, mood: string | undefined, shut: boolean): Promise<HTMLCanvasElement> {
    const { a, copies } = await this.sitter(look.body), { gl, cam, light } = this, d = drawn(look), says = moodOf(mood), small = clamp((76 - size) / 46);
    a.wear({ body: d.body, dyes: d.dyes, face: { ...d.face, size: d.face.size * (1 + 0.1 * small), thick: d.face.thick * (1 + 0.15 * small) }, worn: d.worn.filter((w) => SEEN.has(w)) });
    a.root.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry = copy(m.geometry, copies); if (!m.userData.noShade && m !== a.line) m.layers.enable(1); } });
    a.root.rotation.y = 0.46; a.face.weight = 1 + 0.75 * small; a.face.feel(says.mood); a.face.say.to = says.say ?? 0;
    // Where the camera is, how much it sees, and where they look: at whoever looks at them.
    const see = (o?: Box3) => { const f = frame(size, a.crown, a.chin, 0.022, o && !o.isEmpty() ? o : undefined), far = f.tall / (2 * Math.tan((cam.fov * Math.PI) / 360)); cam.position.set(f.x, f.y + far * 0.03, far + 0.03); cam.lookAt(f.x, f.y, 0.03); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); };
    see(); a.lookAt(cam.position); a.settle(shut); see(a.worn.over(BOX));
    const S = Math.min(2 * px, 1440), scene = new Scene(); if (S > this.side) { this.side = S; gl.setSize(S, S, false); } scene.add(a.root); scene.updateMatrixWorld(true);
    light.u.uPx.value.set(size, size).divideScalar(0.55 + 0.95 * clamp((size - 20) / 160)); this.shadow.render(gl, scene, light, AT.set(0, a.chin, 0), 0.3, 1);
    gl.setViewport(0, 0, S, S); gl.setScissor(0, 0, S, S); gl.setScissorTest(true); gl.clear(true, true, false); gl.render(scene, cam); scene.remove(a.root); return this.trim(S, px, size);
  }
  /** Cuts them out of paper: a soft edge below the shoulders, and one dark line round all of it. */
  private trim(S: number, px: number, size: number): HTMLCanvasElement {
    const { cut, out } = this, k = px / size, w = (1.1 + 0.9 * clamp(size / 90) + 1.1 * clamp((size - 90) / 140)) * k; for (const c of [cut, out]) { c.width = c.height = px; }
    const g = cut.getContext("2d")!; g.imageSmoothingQuality = "high"; const l = w * 1.1, r = px - l, b = px - l; g.save(); g.beginPath(); g.moveTo(l, l); g.lineTo(r, l); g.lineTo(r, b * 0.9); g.quadraticCurveTo(r * 0.985, b * 0.985, r * 0.86, b * 0.992); g.quadraticCurveTo(px * 0.5, b * 1.006, l + px * 0.13, b * 0.988); g.quadraticCurveTo(l * 1.2, b * 0.98, l, b * 0.88); g.closePath(); g.clip(); g.drawImage(this.canvas, 0, this.canvas.height - S, S, S, w * 0.5, w * 0.5, px - w, px - w); g.restore();
    const o = out.getContext("2d")!; o.imageSmoothingQuality = "high"; for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; o.drawImage(cut, Math.cos(t) * w, Math.sin(t) * w); } o.globalCompositeOperation = "source-in"; o.fillStyle = "#120f12"; o.fillRect(0, 0, px, px); o.globalCompositeOperation = "source-over"; o.drawImage(cut, 0, 0); return out;
  }
  dispose() {
    for (const s of this.sitters.values()) void s.then(({ a, body, copies }) => { a.dispose(); body.paint.dispose(); body.parts.dispose(); for (const g of copies.values()) g.dispose(); }).catch(() => {});
    this.sitters.clear(); this.shadow.target.dispose(); this.gl.dispose(); if (!this.lost) this.gl.forceContextLoss(); this.canvas.width = this.canvas.height = this.cut.width = this.cut.height = this.out.width = this.out.height = 1;
  }
}
/** As big a head as in the country. */
const HEAD = 1.34, AT = new Vector3(), BOX = new Box3();

/** The same points under another name: what this context remembers about them goes when it goes. */
function copy(g: BufferGeometry, had: Map<BufferGeometry, BufferGeometry>): BufferGeometry {
  const old = had.get(g); if (old) return old; for (const c of had.values()) if (c === g) return g;
  const c = new BufferGeometry(); for (const k of Object.keys(g.attributes)) c.setAttribute(k, g.getAttribute(k)); c.setIndex(g.index); c.boundingSphere = g.boundingSphere; had.set(g, c); return c;
}
/** A smaller copy of a picture that has already arrived. */
async function smaller(t: Texture, side: number): Promise<Texture> {
  const im = t.image as HTMLImageElement, n = t.clone(); let pic: ImageBitmap | HTMLCanvasElement | null = null;
  if ((im.naturalWidth || im.width) > side) {
    if (typeof createImageBitmap === "function") pic = await createImageBitmap(im, { resizeWidth: side, resizeHeight: side, resizeQuality: "medium", premultiplyAlpha: "none", colorSpaceConversion: "none" }).catch(() => null);
    if (!pic) { pic = document.createElement("canvas"); pic.width = pic.height = side; const g = pic.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, side, side); }
    n.source = new Texture(pic as HTMLCanvasElement).source;
  }
  n.needsUpdate = true; return n;
}

// ── whose turn it is ──────────────────────────────────────────────────────
let painter: Painter | null = null, rest: ReturnType<typeof setTimeout> | null = null; const cost = { n: 0, ms: 0, most: 0 };
const giveBack = () => { if (turns.working) return; painter?.dispose(); painter = null; };
const turns = new Turns(() => new Promise<void>((ok) => { if (document.hidden) setTimeout(ok, 120); else requestAnimationFrame(() => ok()); }), () => performance.now(), () => { if (rest) clearTimeout(rest); rest = setTimeout(giveBack, REST_MS); });
/** Pictures in memory now, and what the last ones cost, for the test page. */
export const kept = () => ({ pictures: album.size, waiting: turns.waiting, awake: painter !== null, ms: +(cost.ms / Math.max(1, cost.n)).toFixed(1), worst: +cost.most.toFixed(1) });
/**
 * The portrait of somebody, `size` points wide, as the address of a picture. The same person at the same size is drawn
 * once. `shut` is the same picture in the middle of a blink. Fails where nothing can be drawn: then the cut-out stays.
 */
export function portrait(look: Look, size: number, mood = "calm", o: { shut?: boolean; ratio?: number } = {}): Promise<string> {
  const px = pixels(size, o.ratio), key = keyOf(look, size, px, mood, o.shut), had = album.get(key); if (had) return Promise.resolve(had);
  return turns.ask(key, async () => {
    if (rest) clearTimeout(rest); if (painter?.lost) { painter.dispose(); painter = null; } painter ??= new Painter(); await painter.sitter(look.body);
    const t0 = performance.now(), c = await painter.paint(look, size, px, mood, !!o.shut), t = performance.now() - t0; cost.n++; cost.ms += t; cost.most = Math.max(cost.most, t);
    const url = await new Promise<string>((ok, no) => c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : no(new Error("a portrait was not written"))), "image/png")); album.put(key, url); return url;
  });
}
