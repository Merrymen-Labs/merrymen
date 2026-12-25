/**
 * THE STAGE: one canvas behind the page, one camera on springs, one evening of light. It draws only the piece of the
 * window that no words stand on, and it knows how to put anybody, and any place, into that piece whatever its shape.
 */
import { Color, Group, OrthographicCamera, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type Material, type Mesh, type Object3D, type Texture } from "three";
import type { Work } from "./chores";
import { forgetInk, learnInk, Light, Shadow } from "./ink";
import { Air } from "./paper";
import { HIM, SHADE } from "./reach";
import { Spring, clamp } from "./turn";

/** The free piece of the window, in page pixels, and where in it the middle of the view should lie. */
export type Rect = { x: number; y: number; w: number; h: number };
/** What the camera should show: a point, how much of the world fits from top to bottom of the free piece, from where. */
export type Shot = { at: [number, number, number]; tall: number; yaw?: number; pitch?: number; low?: number; roll?: number; side?: number; eager?: number };

export class Stage {
  readonly gl: WebGLRenderer; readonly scene = new Scene(); readonly cam = new PerspectiveCamera(28, 1, 0.05, 120);
  readonly light = new Light(); readonly air = new Air(); readonly shadow: Shadow; readonly near = new Group();
  private readonly s = { x: new Spring(0, 0, 5), y: new Spring(0.5, 0.5, 5), z: new Spring(0, 0, 5), tall: new Spring(1.8, 1.8, 5), yaw: new Spring(0, 0, 5), pitch: new Spring(0.13, 0.13, 5), low: new Spring(0.5, 0.5, 5), side: new Spring(0.5, 0.5, 5), roll: new Spring(0, 0, 7) };
  private readonly r = { x: new Spring(0, 0, 9), y: new Spring(0, 0, 9), w: new Spring(390, 390, 9), h: new Spring(500, 500, 9) };
  private W = 0; private H = 0; /** How far down is drawn, from the top of the free piece. */ private deep = 500; ratio = 1; private shakeBy = 0; private clock = 0;
  /** Where the shadow is cast: under him. */
  readonly under = new Vector3();
  constructor(readonly canvas: HTMLCanvasElement, o: { ratio?: number; sharp?: boolean; shadow?: number; /** Rather none than one that is worked out without a graphics card. */ quick?: boolean } = {}) {
    const gl = (this.gl = new WebGLRenderer({ canvas, antialias: o.sharp ?? true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance", stencil: false, failIfMajorPerformanceCaveat: !!o.quick }));
    // Asking the card after every paint whether it understood it means waiting for the answer each time. The tests of the drawing look at that.
    if (process.env.NODE_ENV === "production") gl.debug.checkShaderErrors = false;
    gl.setOpaqueSort(nearest); this.scene.matrixWorldAutoUpdate = false; /* `settle` does it, once for all looks at a picture */ gl.outputColorSpace = SRGBColorSpace; gl.setClearColor(new Color(0), 0); gl.autoClear = false; this.ratio = o.ratio ?? Math.min(2, window.devicePixelRatio || 1);
    this.shadow = new Shadow(o.shadow ?? 1024); this.scene.add(this.near);
  }
  size(w: number, h: number, ratio = this.ratio) { if (w === this.W && h === this.H && ratio === this.ratio) return; this.W = w; this.H = h; this.ratio = ratio; this.gl.setPixelRatio(ratio); this.gl.setSize(w, h, false); }
  private readonly one = new Scene(); private readonly glance = new OrthographicCamera();
  /**
   * Makes everything under `root` ready to be seen. The card mixes its paints while the page goes on; then it is handed each
   * shape and each picture by itself, drawn into a single point that the next picture wipes away.
   */
  *warm(root: Object3D): Work<void> {
    const { gl } = this, all: Mesh[] = [], mixed = new Set<Material>(); root.traverse((q) => { if ((q as Mesh).isMesh) all.push(q as Mesh); });
    for (const m of all) { const p = m.material as Material; if (mixed.has(p)) continue; gl.compile(m, this.cam, this.one); mixed.add(p); yield; }
    const skinned = all.find((m) => (m as { isSkinnedMesh?: boolean }).isSkinnedMesh && m.layers.isEnabled(1)); if (skinned) { mixed.add(this.shadow.mix(gl, skinned, this.cam)); yield; }
    yield this.known(mixed);
    for (const m of all) { this.once(m); yield; }
    if (skinned) { settle(this.scene); this.shadow.render(gl, this.scene, this.light, this.under, 0.85, SHADE); yield; }
  }
  /** Whether the card has learned these paints. Asking does not hold anything up; using one that it has not learned does. */
  private known(paints: Iterable<Material>) { const left = new Set(paints); return () => { for (const p of left) { const q = (this.gl.properties.get(p) as { currentProgram?: { isReady(): boolean } }).currentProgram; if (q && !q.isReady()) return false; left.delete(p); } return true; }; }
  /** Gets the card ready to dress somebody: it learns how colours are mixed, and has their paint and what lies where on it. */
  *dressing(...pictures: Texture[]): Work<void> { const paints = this.learn(); yield; for (const p of pictures) { this.gl.initTexture(p); yield; } yield this.known(paints); }
  learn() { return learnInk(this.gl); }
  private once(m: Mesh) {
    const { gl, one, glance } = this, { visible, frustumCulled } = m; m.updateWorldMatrix(true, false); one.matrixWorldAutoUpdate = false; one.children = [m]; m.visible = true; m.frustumCulled = false; glance.layers.enableAll();
    gl.setViewport(0, 0, 1, 1); gl.setScissor(0, 0, 1, 1); gl.setScissorTest(true); gl.render(one, glance); gl.setScissorTest(false); m.visible = visible; m.frustumCulled = frustumCulled; one.children = [];
  }
  /** Nothing glides any more. */
  get resting() { for (const g of [this.s, this.r]) for (const k in g) { const q = g[k as keyof typeof g] as Spring; if (Math.abs(q.to - q.x) > 0.004 * Math.max(1, Math.abs(q.to)) || Math.abs(q.v) > 0.01 * Math.max(1, Math.abs(q.to))) return false; } return this.shakeBy < 0.01; }
  /** How far down the page the words in the sky reach. */
  words = 0;
  /** The free piece of the window changed: a hill rose, a keyboard came. */
  free(rect: Rect, now = false) { for (const k of ["x", "y", "w", "h"] as const) { const s = this.r[k]; s.to = Math.max(k === "w" || k === "h" ? 40 : 0, rect[k]); if (now) s.jump(); } }
  look(shot: Shot, now = false) {
    const s = this.s; s.x.to = shot.at[0]; s.y.to = shot.at[1]; s.z.to = shot.at[2]; s.tall.to = shot.tall; s.yaw.to = shot.yaw ?? 0; s.pitch.to = shot.pitch ?? 0.13; s.low.to = shot.low ?? 0.5; s.side.to = shot.side ?? 0.5; s.roll.to = shot.roll ?? 0;
    for (const k of Object.values(s)) { k.w = shot.eager ?? 5; if (now) k.jump(); }
  }
  /** The shot in which the heights `y0` to `y1` of the world lie between two lines of the page. */
  fit(y0: number, y1: number, top: number, bottom: number, o: { x?: number; z?: number; yaw?: number; pitch?: number; roll?: number; side?: number; eager?: number } = {}): Shot {
    const g = this.goal, u = (bottom - top) / (y1 - y0); return { at: [o.x ?? 0, (y0 + y1) / 2, o.z ?? 0], tall: g.h / u, low: ((top + bottom) / 2 - g.y) / g.h, yaw: o.yaw, pitch: o.pitch, roll: o.roll, side: o.side, eager: o.eager };
  }
  /** A second look at him in a band across the picture: his eyes, for the moment before he jumps. */
  strip: { top: number; tall: number; cam: PerspectiveCamera; colour: Color } | null = null;
  /** Lets the camera arrive sooner this time. */
  hurry(w: number) { for (const k of Object.values(this.s)) k.w = w; }
  /** The room it is about to have, not the one it has while the hill still moves. */
  get goal() { const r = this.r; return { x: r.x.to, y: r.y.to, w: r.w.to, h: r.h.to }; }
  get spotY() { return this.s.y.x; }
  get tall() { return this.s.tall.x; }
  shake(much: number) { this.shakeBy = Math.max(this.shakeBy, much); }
  /** How wide the view is, in the world, at a depth behind the point looked at: half of it. */
  half(behind = 0) { const d = this.s.tall.x / (2 * Math.tan((this.cam.fov * Math.PI) / 360)); return ((this.s.tall.x / 2) * (this.r.w.x / this.r.h.x) * (d + behind)) / d; }
  aim(dt: number) {
    this.clock += dt; const { s, r, cam } = this; for (const k in s) s[k as keyof typeof s].step(dt); for (const k in r) r[k as keyof typeof r].step(dt); this.shakeBy *= Math.exp(-dt * 7);
    cam.aspect = r.w.x / r.h.x; const d = s.tall.x / (2 * Math.tan((cam.fov * Math.PI) / 360)), sh = this.shakeBy, j = (f: number) => Math.sin(this.clock * f) * sh;
    const cp = Math.cos(s.pitch.x), at = A.set(s.x.x, s.y.x, s.z.x); cam.position.set(at.x + Math.sin(s.yaw.x) * cp * d + j(61) * 0.03, at.y + Math.sin(s.pitch.x) * d + j(73) * 0.03, at.z + Math.cos(s.yaw.x) * cp * d);
    cam.up.set(Math.sin(s.roll.x), Math.cos(s.roll.x), 0); cam.lookAt(at); cam.near = Math.max(0.05, d * 0.12); cam.updateProjectionMatrix();
    // The lens slides instead of the camera turning, so the point sits where it should and upright things stay upright.
    cam.projectionMatrix.elements[8] = (0.5 - s.side.x) * 2; cam.projectionMatrix.elements[9] = (s.low.x - 0.5) * 2;
    // A hill can sink faster than the picture follows. What it uncovers is drawn along: the same view in the same place and size, only reaching further down.
    const h = r.h.x, deep = (this.deep = h + Math.max(0, r.y.to + r.h.to - r.y.x - h)), k = h / deep, e = cam.projectionMatrix.elements; e[5]! *= k; e[9] = e[9]! * k - (1 - k);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
  }
  draw() {
    const { gl, r, deep } = this;
    settle(this.scene); this.light.u.uPx.value.set(r.w.x, deep);
    this.shadow.render(gl, this.scene, this.light, this.under, 0.85, SHADE);
    gl.setScissorTest(false); gl.clear(true, true, false); gl.setViewport(r.x.x, this.H - r.y.x - deep, r.w.x, deep); gl.setScissor(r.x.x, this.H - r.y.x - deep, r.w.x, deep); gl.setScissorTest(true);
    gl.render(this.scene, this.cam);
    const b = this.strip; if (b) { const y = this.H - b.top - b.tall; gl.setViewport(r.x.x, y, r.w.x, b.tall); gl.setScissor(r.x.x, y, r.w.x, b.tall); gl.setClearColor(b.colour, 1); gl.clear(true, true, false); gl.setClearColor(NONE, 0); b.cam.aspect = r.w.x / b.tall; b.cam.updateProjectionMatrix(); b.cam.updateMatrixWorld(true); b.cam.layers.set(HIM); gl.render(this.scene, b.cam); }
    gl.setScissorTest(false);
  }
  /** Where a point of the world is on the page, in pixels; `in` false when it is behind the camera. */
  onPage(p: Vector3, out = { x: 0, y: 0, in: true }) { const v = V.copy(p).project(this.cam), r = this.r; out.x = r.x.x + ((v.x + 1) / 2) * r.w.x; out.y = r.y.x + ((1 - v.y) / 2) * this.deep; out.in = v.z < 1; return out; }
  /** How many pixels one unit is at the point looked at. */
  get unit() { return this.r.h.x / this.s.tall.x; }
  /** What is drawn: where a point of the page lies in the picture. */
  get rect(): Rect { return { x: this.r.x.x, y: this.r.y.x, w: this.r.w.x, h: this.deep }; }
  /** How high the free piece is, by which everything has its size. */
  get high() { return this.r.h.x; }
  dispose() { this.shadow.target.dispose(); forgetInk(); this.gl.dispose(); }
}
const V = new Vector3(), A = new Vector3(), NONE = new Color(0); void clamp;

export type Order = { groupOrder: number; renderOrder: number; z: number; id: number };
/**
 * What stands in front is painted first, so that the card is spared whatever it covers: on a phone that is half of a whole
 * picture. The ground, the hills and the backdrops, which everything stands before, come last; far below zero is what sets
 * the light for the rest. Each thing keeps its own depth, so the picture is the same in any order.
 */
const place = (o: number) => (o < -50 ? o : o < 0 ? 100 - o : o);
export const nearest = (a: Order, b: Order) => a.groupOrder - b.groupOrder || place(a.renderOrder) - place(b.renderOrder) || a.z - b.z || a.id - b.id;

/** Works out where everything stands. Only what is shown is asked: four of the five places are built and wait, and there are hundreds of things in them. */
export function settle(o: Object3D, moved = false) {
  if (!o.visible) return; if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || moved) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); o.matrixWorldNeedsUpdate = false; moved = true; }
  for (const c of o.children) settle(c, moved);
}
