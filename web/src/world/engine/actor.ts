/**
 * SOMEBODY. A body, the clothes and face they wear, and everything that makes them move like a person:
 *
 *   - no movement ever starts from nothing: whatever he was doing carries on into the next thing and dies away
 *     (each bone keeps its own turning speed across a change, so there is no fade and no pop);
 *   - arms can do one thing while the legs do another;
 *   - eyes go first, the head follows, the chest a little;
 *   - he breathes, harder after running;
 *   - coat, scarf, hood, cape, braid and hair hang on springs and feel the wind and his own speed;
 *   - a hand can be sent to a place in the world and close round a thing.
 *
 * One call a frame, `step(dt)`. It makes no objects while it runs.
 */
import { Bone, Color, Group, Matrix4, Object3D, PerspectiveCamera, Quaternion, Skeleton, SkinnedMesh, SRGBColorSpace, Vector3, type WebGLRenderer, type WebGLRenderTarget } from "three";
import type { Body } from "./body";
import { Face, type FaceLook, type Mood } from "./face";
import { Dye, fringe, Light, skinInk, type Dyes } from "./ink";
import { sample, type Frames, type Move } from "./moves";
import { MIDDLE } from "./reach";
import { between, clamp, dice, fromArc, mix, mul, mulInv, Spring, toArc, turn, unit } from "./turn";
import { holds, Worn, type Bear, type Host } from "./worn";
import type { WornWord } from "../look";

export type Side = "L" | "R";
export type Look = { body: "robin" | "wren" | "john"; dyes: Dyes; face: FaceLook; worn?: readonly WornWord[] };
type Play = { f: Frames; t: number; speed: number; done?: () => void; over: boolean };
type Part = "arms" | "armL" | "armR" | "head" | "top";
type Hang = { name: string; bone: number; len: number; dir: [number, number, number]; k: number; d: number; g: number; r: number; tail: Float64Array; was: Float64Array; thigh: number; fwd: number; back: number; trunk: boolean; soft: number; /** Hangs down the whole back. */ long: boolean; /** The side of the thigh it keeps to. */ out: [number, number, number] };

const ID = new Matrix4(), Y = new Vector3(0, 1, 0);
const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), m1 = new Matrix4();
const a3 = new Float32Array(3), b3 = new Float32Array(3), a4 = new Float32Array(4), b4 = new Float32Array(4), c4 = new Float32Array(4);

/** How high a head stands in the picture, in points of the page: `h` the page, `lens` the camera's, `far` how far away it is in the head's own measure. */
const headOn = (h: number, lens: number, far: number) => (0.16 * h * lens) / (2 * Math.max(far, 0.1));
/** And how heavy the lines of its face are then: 1 close by, 1.75 where a head is no bigger than a thumbnail. */
export const faceLines = (head: number) => 1 + 0.75 * clamp((52 - head) / 32);

/** The bones are posed here and handed to the graphics card as they are, so the library must not pose them again. */
class OwnBones extends Skeleton { override update() { /* filled in by Actor.step */ } }

export class Actor {
  readonly root = new Group();
  /** Things can be put into these: they ride along with the hands, the head and the chest. */
  readonly grip = { L: new Object3D(), R: new Object3D() };
  readonly head = new Object3D(); readonly chest = new Object3D(); readonly hips = new Object3D();
  readonly face: Face;
  /** Hat, bow, fox: whatever the look puts on them. */
  readonly worn: Worn;
  readonly mesh: SkinnedMesh; readonly line: SkinnedMesh;
  /** How big his head is against the rest of him. */
  headSize = 1.16;
  /** 0 calm to 1 out of breath. */
  puff = 0;
  readonly wind = new Vector3();
  /** How much he follows with his head what he looks at. */
  readonly attend = new Spring(1, 1, 5);
  /** Something that goes through his hair: a line through the world, how thick it is, and how fast it goes. */
  brush: { at: Vector3; along: Vector3; go: Vector3; r: number } | null = null;
  /** Something that pulls at one of the things that hang on him (hood, scarf, tip), towards a point of the world. */
  tug: { of: string; at: Vector3; much: number } | null = null;
  private readonly skel: OwnBones; private readonly ink: ReturnType<typeof skinInk>; private readonly dye: Dye; private readonly front: WebGLRenderTarget; private readonly headM = new Matrix4();
  private readonly B: number; private readonly n: number; private readonly map: number[];
  private readonly tb: Float32Array; private readonly to: Float32Array; private readonly t2: Float32Array;
  private readonly out: Float32Array; private readonly vel: Float32Array; private readonly offX: Float32Array; private readonly offV: Float32Array;
  private readonly hb = new Float32Array(3); private readonly ho = new Float32Array(3); /** Where the hips of the movement on top go, which nobody reads: the hips belong to the movement below. */ private readonly hx = new Float32Array(3); private readonly hOut = new Float32Array(3); private readonly hVel = new Float32Array(3); private readonly hOffX = new Float32Array(3); private readonly hOffV = new Float32Array(3);
  private readonly loc: Float32Array; private readonly wq: Float32Array; private readonly wp: Float32Array; private readonly big: Uint8Array;
  private base: Play; private top: (Play & { mask: Float32Array }) | null = null; private cut = false; private soft = 0.1;
  private readonly masks: Record<Part, Float32Array>;
  private readonly chains: Hang[] = []; private fresh = true;
  private readonly yaw = new Spring(0, 0, 7.5, 0.9); private readonly pitch = new Spring(0, 0, 7.5, 0.9); private target: Vector3 | null = null;
  private readonly hold = { L: new Spring(0, 0, 14), R: new Spring(0, 0, 14) };
  private readonly reach = { L: { at: new Vector3(), w: new Spring(0, 0, 9), pole: new Vector3() }, R: { at: new Vector3(), w: new Spring(0, 0, 9), pole: new Vector3() } };
  /** What a hand would like to do for the thing it carries, if nobody asks anything else of it. */
  private readonly bear: Record<Side, Bear> = { L: { at: new Vector3(), up: new Vector3(0, 1, 0), free: 0, w: new Spring(0, 0, 9), fist: 0 }, R: { at: new Vector3(), up: new Vector3(0, 1, 0), free: 0, w: new Spring(0, 0, 9), fist: 0 } };
  private readonly handQ = { L: new Quaternion(), R: new Quaternion() }; private readonly mean = { L: new Vector3(), R: new Vector3() }; private readonly host: Host;
  private readonly curl: { bone: number; axis: [number, number, number]; most: number; side: Side }[] = [];
  private readonly palm = { L: new Vector3(), R: new Vector3() };
  /** Breath and idling start somewhere of their own for everybody, and at the same place every time for the same one. */ private clock: number; private readonly at: Record<string, number>;

  constructor(private readonly gl: WebGLRenderer, readonly body: Body, look: Look, readonly light: Light, o: { lite?: boolean; /** Not taller than a thumb. */ far?: boolean; dye?: number; face?: number; seed?: number; ink?: number; /** What the face is drawn on, where there is no page. */ sheet?: () => HTMLCanvasElement } = {}) {
    const n = (this.n = body.names.length), B = (this.B = body.moves.bones.length);
    this.clock = dice(o.seed ?? 1, 23) * 9;
    this.map = body.map;
    this.tb = new Float32Array(B * 4); this.to = new Float32Array(B * 4); this.t2 = new Float32Array(B * 4); this.out = new Float32Array(B * 4); this.vel = new Float32Array(B * 3); this.offX = new Float32Array(B * 3); this.offV = new Float32Array(B * 3);
    this.loc = new Float32Array(n * 4); this.wq = new Float32Array(n * 4); this.wp = new Float32Array(n * 3); this.big = new Uint8Array(n);
    for (let i = 0; i < n; i++) this.loc[i * 4 + 3] = 1;
    const at = (this.at = Object.fromEntries(body.names.map((x, i) => [x, i])));
    for (let i = 0; i < n; i++) { let p = i; while (p >= 0 && p !== at.head) p = body.par[p]!; this.big[i] = p === at.head ? 1 : 0; }

    this.dye = new Dye(o.dye ?? 1024); this.dye.mix(gl, body, look.dyes);
    this.face = new Face(body, look.face, o.face ?? 512, o.seed ?? 1, o.sheet); this.face.settle();
    this.front = fringe(gl, body, this.dye, this.face.box); this.ink = skinInk(body, this.dye, this.face.texture, light, this.face.box, this.front.texture); this.ink.line.uniforms.uWide!.value = o.ink ?? 1;
    this.wears = look; this.tint(look); this.skel = new OwnBones(body.names.map(() => new Bone()), body.names.map(() => new Matrix4())); this.skel.computeBoneTexture();
    const g = o.far ? body.far : o.lite ? body.lite : body.full;
    this.mesh = new SkinnedMesh(g, this.ink.fill); this.line = new SkinnedMesh(g, this.ink.line);
    for (const m of [this.mesh, this.line]) { m.bindMode = "detached"; m.bind(this.skel, ID); m.frustumCulled = false; m.boundingSphere = MIDDLE; }
    // Hair before the face lets it show through, so the paint has to know where it is being looked at from.
    this.mesh.onBeforeRender = (_g, _s, cam) => { if (!(cam instanceof PerspectiveCamera)) return; const eye = (this.ink.own.uFaceEye.value as Vector3).setFromMatrixPosition(cam.matrixWorld).applyMatrix4(m1.multiplyMatrices(this.root.matrixWorld, this.headM).invert()); this.near = Math.max(this.near, headOn(light.u.uPx.value.y, cam.projectionMatrix.elements[5]!, eye.distanceTo(v1.set(body.face.cx, body.face.eye, body.face.z)))); };
    this.root.add(this.mesh, this.line, this.grip.L, this.grip.R, this.head, this.chest, this.hips);

    // which bones an arm, a head or the whole top half takes with it, the spine sharing the difference
    const mask = (f: (b: string) => number) => new Float32Array(body.moves.bones.map((b) => clamp(f(b))));
    const arm = (s: Side) => (b: string) => (b.endsWith(s) && !/^(thigh|shin|foot|toe)/.test(b) ? 1 : 0), top = (b: string) => (/^(thigh|shin|foot|toe|hips)/.test(b) ? 0 : b === "spine" ? 0.35 : b === "chest" ? 0.7 : 1);
    this.masks = { armL: mask(arm("L")), armR: mask(arm("R")), arms: mask((b) => Math.max(arm("L")(b), arm("R")(b))), head: mask((b) => (b === "head" || b === "neck" ? 1 : 0)), top: mask(top) };

    const P = (b: string) => v1.fromArray(body.pos, at[b]! * 3).clone();
    for (const s of ["L", "R"] as const) {
      const hand = P(`hand${s}`), f = P(`middle1${s}`).sub(hand).normalize(), th = P(`thumb1${s}`).sub(hand).normalize(), nrm = (s === "L" ? f.clone().cross(th) : th.clone().cross(f)).normalize();
      this.palm[s].copy(nrm);
      for (const fin of ["index", "middle", "ring", "pinky"]) for (const i of [1, 2, 3]) { const d = i < 3 ? P(`${fin}${i + 1}${s}`).sub(P(`${fin}${i}${s}`)).normalize() : f, ax = d.clone().cross(nrm).normalize(); this.curl.push({ bone: body.moves.bones.indexOf(`${fin}${i}${s}`), axis: [ax.x, ax.y, ax.z], most: [0.95, 1.35, 0.9][i - 1]!, side: s }); }
      for (const i of [1, 2, 3]) { const d = i < 3 ? P(`thumb${i + 1}${s}`).sub(P(`thumb${i}${s}`)).normalize() : f, ax = d.clone().cross(nrm.clone().addScaledVector(f, 0.35)).normalize(); this.curl.push({ bone: body.moves.bones.indexOf(`thumb${i}${s}`), axis: [ax.x, ax.y, ax.z], most: [0.35, 0.55, 0.6][i - 1]!, side: s }); }
      const grip = P(`middle1${s}`).sub(hand).multiplyScalar(0.92).addScaledVector(nrm, 0.024);
      this.gripAt[s].copy(grip);
      // A held thing points its own +Y along the thumb side and its +Z out of the palm.
      const up = th.clone().addScaledVector(nrm, -th.dot(nrm)).normalize(); this.gripQ[s].setFromRotationMatrix(m1.makeBasis(up.clone().cross(nrm), up, nrm));
    }

    // what hangs
    for (const c of body.swing) {
      const bones = body.names.map((x, i) => [x, i] as const).filter(([x]) => x.replace(/\d+$/, "") === c.b).map(([, i]) => i);
      bones.forEach((b, i) => {
        const a = v2.fromArray(body.pos, b * 3), e = i + 1 < bones.length ? v3.fromArray(body.pos, bones[i + 1]! * 3) : v3.fromArray(c.tip), d = e.clone().sub(a), s = c.b.includes("L") && !c.b.startsWith("hair") ? "L" : "R", skirt = /^(coat|skirt)/.test(c.b), F = /F[LR]$/.test(c.b), S = /S[LR]$/.test(c.b);
        const leg = skirt ? new Vector3().fromArray(body.pos, at[`shin${s}`]! * 3).sub(v1.fromArray(body.pos, at[`thigh${s}`]! * 3)).normalize() : Y, open = c.b.startsWith("coat"), out = s === "L" ? 1 : -1;
        // An open coat makes way to the side when a knee comes forward; a closed tunic is lifted by it.
        const side = new Vector3(S ? out : F && open ? 0.8 * out : 0, 0, S ? 0 : F ? (open ? 0.2 : 1) : -1); side.addScaledVector(leg, -side.dot(leg)).normalize();
        this.chains.push({ name: c.b, bone: b, len: d.length(), dir: d.normalize().toArray() as [number, number, number], k: c.k * 0.62, d: c.d, g: c.g * 0.62, r: c.r, tail: new Float64Array(3), was: new Float64Array(3), thigh: skirt && c.b !== "skirtB" ? at[`thigh${s}`]! : -1, fwd: i ? 0 : F ? (open ? 0.86 : 1) : S ? (open ? 0.34 : 0.8) : 0.1, back: i ? 0 : F ? 0.25 : S ? 0.28 : 0.72, trunk: /^(tail|cape|scarf|tip|hood)/.test(c.b), soft: /^hair/.test(c.b) ? 0.35 : 1, long: c.b === "tail" && bones.length > 2, out: side.toArray() as [number, number, number] });
      });
    }
    this.base = { f: body.fitted.get("idle"), t: this.clock, speed: 1, over: false };
    const me = this; this.host = { body, root: this.root, light, skel: this.skel, own: this.ink.own, wind: this.wind, grip: this.grip, bear: this.bear, bulk: 0, busy: (s) => this.wanted(s), get playing() { return me.base.f.name; }, get into() { return me.base.t; } }; this.worn = new Worn(this.host); if (look.worn?.length) this.worn.wear(look.worn, look.dyes);
    this.step(0); this.still();
  }
  private readonly gripAt = { L: new Vector3(), R: new Vector3() }; private readonly gripQ = { L: new Quaternion(), R: new Quaternion() };

  // ── what he does ──────────────────────────────────────────────────────
  get playing(): Move { return this.base.f.name; }
  get above(): Move | null { return this.top?.f.name ?? null; }
  /** How far into the present movement he is, in seconds. */
  get into() { return this.base.t; }
  /**
   * Starts a movement with the whole body. `soft` is how long the old one takes to be half gone.
   * Resolves when the movement has played through, or at once if it is one that repeats.
   */
  play(name: Move, o: { soft?: number; speed?: number; from?: number; keepStep?: boolean; again?: boolean } = {}): Promise<void> {
    const f = this.body.fitted.get(name);
    if (this.base.f === f && !o.again && f.loop) { this.base.speed = o.speed ?? 1; return Promise.resolve(); }
    this.base.done?.();
    const t = o.keepStep ? (this.base.t / this.base.f.secs) * f.secs : (o.from ?? 0);
    this.cut = true; this.soft = o.soft ?? 0.1;
    return new Promise((ok) => { this.base = { f, t, speed: o.speed ?? 1, over: false }; if (f.loop) ok(); else this.base.done = ok; });
  }
  /** The same with one part of him only, the rest carrying on. */
  also(name: Move | null, part: Part = "top", o: { soft?: number; speed?: number; from?: number } = {}): Promise<void> {
    this.top?.done?.();
    if (!name) { if (this.top) { this.top = null; this.cut = true; this.soft = o.soft ?? 0.12; } return Promise.resolve(); }
    const f = this.body.fitted.get(name);
    this.cut = true; this.soft = o.soft ?? 0.1;
    return new Promise((ok) => { this.top = { f, t: o.from ?? 0, speed: o.speed ?? 1, over: false, mask: this.masks[part] }; if (f.loop) ok(); else this.top.done = ok; });
  }
  speed(s: number) { this.base.speed = s; }
  lookAt(p: Vector3 | null) { this.target = p; }
  feel(m: Mood) { this.face.feel(m); }
  /** Closes a hand: 0 as the movement has it, 1 a fist. */
  close(side: Side, much: number) { this.hold[side].to = much; }
  /** Sends a hand to a place in the world, as far as the arm goes. `much` 0 lets it go again. */
  hand(side: Side, to: Vector3 | null, much = 1, quick = 9) { const r = this.reach[side]; if (to) r.at.copy(to); r.w.to = to ? much : 0; r.w.w = quick; }
  /** A small turn of one bone on top of whatever he does: a head that leans into a hand, a bow. In radians: forwards, about himself, to his right. It comes and goes on a spring. */
  bend(bone: string, x: number, y = 0, z = 0, w = 9) { let b = this.bends.get(bone); if (!b) this.bends.set(bone, (b = { x: new Spring(0), y: new Spring(0), z: new Spring(0) })); b.x.to = x; b.y.to = y; b.z.to = z; b.x.w = b.y.w = b.z.w = w; b.x.z = b.y.z = b.z.z = 0.72; }
  private readonly bends = new Map<string, Record<"x" | "y" | "z", Spring>>();
  wear(look: Look) { this.wears = look; this.dye.mix(this.gl, this.body, look.dyes); this.tint(look); this.face.look = look.face; this.face.redraw(); this.face.step(0, true); this.worn.wear(look.worn ?? [], look.dyes); }
  /** What they have on now. */
  wears: Look;
  /** The tips of the hair shine in their own colour. */
  private tint(look: Look) { const t = this.body.ref[2]!, tips = this.ink.own.uTips.value as Color; if (look.dyes.tips) tips.set(look.dyes.tips); else tips.setRGB(t[1] / 255, t[2] / 255, t[3] / 255, SRGBColorSpace); }
  /** All of the triangles, or a third of them: for somebody who comes near, or steps back. */
  detail(all: boolean, far = false) { this.mesh.geometry = this.line.geometry = all ? this.body.full : far ? this.body.far : this.body.lite; }
  /** A white (or any) flash over the whole of him, 0 to 1. */
  flash(much: number, colour?: string) { this.ink.own.uFlash.value = much; if (colour) (this.ink.own.uFlashCol.value as Color).set(colour); }
  /** Everything hangs still, as if he had stood here a while. Call after putting him somewhere new. */
  still() { this.fresh = true; this.worn.loose(); }
  /** All of them where it wants to be, at once: for a picture that is drawn once. `shut` closes their eyes. */
  settle(shut = false) { this.still(); for (let i = 0; i < 4; i++) { this.step(0); for (const s of [this.yaw, this.pitch, this.attend, this.hold.L, this.hold.R, this.reach.L.w, this.reach.R.w]) s.jump(); } this.step(0); this.face.settle(shut); }
  /** Between their eyes, the point of the chin and the top of the head, in their own space, as they hold it now. */
  get eye() { const f = this.body.face; return new Vector3(f.cx, f.eye, f.z).applyMatrix4(this.headM); }
  get chin() { const f = this.body.face; return new Vector3(f.cx, f.chin, f.z0).applyMatrix4(this.headM).y; }
  get crown() { const f = this.body.face; return new Vector3(f.cx, 0.5, f.z0).applyMatrix4(this.headM).y; }
  dispose() { this.worn.dispose(); this.dye.dispose(); this.front.dispose(); this.ink.fill.dispose(); this.ink.line.dispose(); this.face.texture.dispose(); this.skel.dispose(); this.root.removeFromParent(); }

  /** A hand is asked for: sent somewhere, closed round something, given a thing, or moved by what they are doing. */
  private wanted(s: Side) { const t = this.top, i = t ? t.mask[this.body.moves.bones.indexOf(`fore${s}`)]! : 0; return this.reach[s].w.to > 0 || this.hold[s].to > 0.02 || this.grip[s].children.length > 0 || i > 0.5 || !holds(s, this.base.f.name); }

  // ── one frame ─────────────────────────────────────────────────────────
  private play1(p: Play, dt: number, t: Float32Array, h: Float32Array) {
    p.t += dt * p.speed;
    if (!p.f.loop && p.t >= p.f.secs && !p.over) { p.over = true; const d = p.done; p.done = undefined; if (d) queueMicrotask(d); }
    sample(p.f, p.t, t, h, this.B);
  }
  private aim(into: Float32Array, hips: Float32Array, ahead: number) {
    const { B, tb, to } = this;
    sample(this.base.f, this.base.t + ahead * this.base.speed, tb, hips, B); into.set(tb);
    if (this.top) { sample(this.top.f, this.top.t + ahead * this.top.speed, to, this.hx, B); const m = this.top.mask; for (let b = 0; b < B; b++) if (m[b]! > 0) { if (m[b]! >= 1) for (let k = 0; k < 4; k++) into[b * 4 + k] = to[b * 4 + k]!; else mix(into, b * 4, tb, b * 4, to, b * 4, m[b]!); } }
  }
  step(dt: number) {
    const { B, out, vel, offX, offV, t2 } = this, tg = this.want;
    dt = Math.min(dt, 0.1); this.clock += dt;
    this.play1(this.base, dt, this.tb, this.hb); if (this.top) this.play1(this.top, dt, this.to, this.ho);
    this.aim(tg, this.hb, 0);
    if (this.cut || !this.begun) {
      // Where he is against where the new movement wants him, and how fast each bone is already turning.
      this.aim(t2, this.ho, 1 / 60);
      for (let b = 0; b < B; b++) {
        if (!this.begun) { for (let k = 0; k < 3; k++) offX[b * 3 + k] = offV[b * 3 + k] = 0; continue; }
        mulInv(a4, 0, out, b * 4, tg, b * 4); toArc(offX, b * 3, a4, 0); mulInv(a4, 0, t2, b * 4, tg, b * 4); toArc(a3, 0, a4, 0);
        for (let k = 0; k < 3; k++) offV[b * 3 + k] = clamp(vel[b * 3 + k]! - a3[k]! * 60, -14, 14);
      }
      for (let k = 0; k < 3; k++) { this.hOffX[k] = this.begun ? this.hOut[k]! - this.hb[k]! : 0; this.hOffV[k] = this.begun ? clamp(this.hVel[k]! - (this.ho[k]! - this.hb[k]!) * 60, -3, 3) : 0; }
      this.cut = false; this.begun = true;
    }
    const y = (4 * Math.LN2) / Math.max(this.soft, 0.01) / 2, e = Math.exp(-y * dt), idt = dt > 1e-5 ? 1 / dt : 0;
    const fade = (x: Float32Array, v: Float32Array, i: number) => { const j = v[i]! + x[i]! * y; x[i] = e * (x[i]! + j * dt); v[i] = e * (v[i]! - j * y * dt); };
    for (let b = 0; b < B; b++) {
      for (let k = 0; k < 3; k++) fade(offX, offV, b * 3 + k);
      fromArc(a4, 0, offX, b * 3); mul(b4, 0, a4, 0, tg, b * 4); unit(b4, 0);
      if (idt) { mulInv(c4, 0, b4, 0, out, b * 4); toArc(a3, 0, c4, 0); for (let k = 0; k < 3; k++) vel[b * 3 + k] = a3[k]! * idt; }
      out[b * 4] = b4[0]!; out[b * 4 + 1] = b4[1]!; out[b * 4 + 2] = b4[2]!; out[b * 4 + 3] = b4[3]!;
    }
    for (let k = 0; k < 3; k++) { fade(this.hOffX, this.hOffV, k); const x = this.hb[k]! + this.hOffX[k]!; if (idt) this.hVel[k] = (x - this.hOut[k]!) * idt; this.hOut[k] = x; }
    // The lines of a face grow with the distance, or there would be nothing left of them.
    if (dt > 0 && this.near > 0) { const w = faceLines(this.near); this.near = 0; if (Math.abs(w - this.face.weight) > 0.07) { this.face.weight = w; this.face.redraw(); } }
    this.pose(dt); this.face.step(dt); this.worn.step(dt);
  }
  private begun = false; private readonly want = new Float32Array(52 * 4); /** How high the head stood in the last picture, in points of the page. */ private near = 0;

  private pose(dt: number) {
    const { body, loc, wq, wp, out, map, at, n } = this, pos = body.pos, par = body.par, hs = this.headSize;
    for (let b = 0; b < this.B; b++) { const i = map[b]! * 4; for (let k = 0; k < 4; k++) loc[i + k] = out[b * 4 + k]!; }
    // fingers close round what is held
    this.hold.L.step(dt); this.hold.R.step(dt);
    for (const c of this.curl) { const g = this.bear[c.side], h = Math.max(this.hold[c.side].x, clamp(g.w.x) * g.fist); if (h < 0.01) continue; const i = map[c.bone]! * 4; for (let k = 0; k < 3; k++) a3[k] = c.axis[k]! * c.most * Math.max(h, 0); fromArc(a4, 0, a3, 0); mix(loc, i, loc, i, a4, 0, clamp(h * 1.6)); }
    // breath: the chest opens, the shoulders ride up on it
    this.puff = Math.max(0, this.puff - dt * 0.16); const br = Math.sin(this.clock * (1.5 + this.puff * 3.4)) * (0.011 + this.puff * 0.03);
    const lift = (bone: string, x: number, y: number, z: number) => { a3[0] = x; a3[1] = y; a3[2] = z; fromArc(a4, 0, a3, 0); const i = at[bone]! * 4; mul(b4, 0, loc, i, a4, 0); loc.set(b4, i); };
    lift("chest", -br, 0, 0); lift("upperChest", -br * 1.3, 0, 0); lift("neck", br * 1.6, 0, 0); lift("shoulderL", 0, 0, br * 1.5); lift("shoulderR", 0, 0, -br * 1.5);
    for (const [bone, b] of this.bends) lift(bone, b.x.step(dt), b.y.step(dt), b.z.step(dt));

    this.root.updateMatrixWorld(true);
    const M = this.root.matrixWorld;
    M.decompose(v1, q1, v2); const size = v2.x || 1; this.inv.copy(M).invert();
    // Eyes first, then the head, then a little of the chest.
    const chain: [number, number][] = [[at.upperChest!, 0.14], [at.neck!, 0.34], [at.head!, 0.52]];
    this.attend.step(dt); this.yaw.step(dt); this.pitch.step(dt);
    const yaw = this.yaw.x, pit = this.pitch.x;
    const joint = (i: number) => {
      const p = par[i]!;
      if (p < 0) { wq.set(loc.subarray(0, 4), 0); wp[0] = pos[0]! + this.hOut[0]!; wp[1] = pos[1]! + this.hOut[1]!; wp[2] = pos[2]! + this.hOut[2]!; return; }
      mul(wq, i * 4, wq, p * 4, loc, i * 4);
      const s = this.big[p] ? hs : 1; for (let k = 0; k < 3; k++) a3[k] = (pos[i * 3 + k]! - pos[p * 3 + k]!) * s;
      turn(a3, 0, wq, p * 4); for (let k = 0; k < 3; k++) wp[i * 3 + k] = wp[p * 3 + k]! + a3[k]!;
      for (const [b, w] of chain) if (b === i) {
        a3[0] = 0; a3[1] = yaw * w; a3[2] = 0; fromArc(a4, 0, a3, 0); mul(b4, 0, a4, 0, wq, i * 4);
        b3[0] = 1; b3[1] = 0; b3[2] = 0; turn(b3, 0, b4, 0); b3[1] = 0; const l = Math.hypot(b3[0]!, b3[2]!) || 1; b3[0] = (b3[0]! / l) * pit * w; b3[2] = (b3[2]! / l) * pit * w; fromArc(a4, 0, b3, 0); mul(wq, i * 4, a4, 0, b4, 0); unit(wq, i * 4);
      }
    };
    const lib = this.firstHang;
    for (let i = 0; i < lib; i++) joint(i);
    this.gaze(dt, yaw, pit);
    for (const s of ["L", "R"] as const) this.arm(s, dt, joint);

    this.hang(dt, M, size, joint);

    // to the card
    const bm = this.skel.boneMatrices!;
    for (let i = 0; i < n; i++) {
      const o = i * 16, x = wq[i * 4]!, y = wq[i * 4 + 1]!, z = wq[i * 4 + 2]!, w = wq[i * 4 + 3]!, s = this.big[i] ? hs : 1, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      const m0 = (1 - yy - zz) * s, m1_ = (xy + wz) * s, m2 = (xz - wy) * s, m4 = (xy - wz) * s, m5 = (1 - xx - zz) * s, m6 = (yz + wx) * s, m8 = (xz + wy) * s, m9 = (yz - wx) * s, m10 = (1 - xx - yy) * s, px = pos[i * 3]!, py = pos[i * 3 + 1]!, pz = pos[i * 3 + 2]!;
      bm[o] = m0; bm[o + 1] = m1_; bm[o + 2] = m2; bm[o + 3] = 0; bm[o + 4] = m4; bm[o + 5] = m5; bm[o + 6] = m6; bm[o + 7] = 0; bm[o + 8] = m8; bm[o + 9] = m9; bm[o + 10] = m10; bm[o + 11] = 0;
      bm[o + 12] = wp[i * 3]! - (m0 * px + m4 * py + m8 * pz); bm[o + 13] = wp[i * 3 + 1]! - (m1_ * px + m5 * py + m9 * pz); bm[o + 14] = wp[i * 3 + 2]! - (m2 * px + m6 * py + m10 * pz); bm[o + 15] = 1;
    }
    this.skel.boneTexture!.needsUpdate = true;
    this.headM.fromArray(bm, at.head! * 16);
    this.root.getWorldQuaternion(q1).multiply(q2.set(wq[at.head! * 4]!, wq[at.head! * 4 + 1]!, wq[at.head! * 4 + 2]!, wq[at.head! * 4 + 3]!)); (this.ink.own.uFaceSun.value as Vector3).copy(this.light.u.uSun.value).applyQuaternion(q1.invert());
    const put = (o: Object3D, b: number, add?: Vector3, q?: Quaternion) => { o.quaternion.set(wq[b * 4]!, wq[b * 4 + 1]!, wq[b * 4 + 2]!, wq[b * 4 + 3]!); o.position.set(wp[b * 3]!, wp[b * 3 + 1]!, wp[b * 3 + 2]!); if (add) o.position.add(v3.copy(add).applyQuaternion(o.quaternion)); if (q) o.quaternion.multiply(q); };
    put(this.grip.L, at.handL!, this.gripAt.L, this.gripQ.L); put(this.grip.R, at.handR!, this.gripAt.R, this.gripQ.R); put(this.head, at.head!); this.head.scale.setScalar(hs); put(this.chest, at.upperChest!); put(this.hips, at.hips!);
  }
  private readonly inv = new Matrix4();
  private get firstHang() { return this.chains.length ? Math.min(...this.chains.map((c) => c.bone)) : this.n; }

  /** Works out where his eyes and head should be going, for the next frame. */
  private gaze(dt: number, yaw: number, pit: number) {
    const { wq, wp, at } = this, h = at.head!, w = clamp(this.attend.x);
    if (!this.target || w < 0.02) { this.yaw.to = this.pitch.to = 0; if (!this.target) { this.face.gx.to = this.face.gy.to = 0; } return; }
    v1.copy(this.target).applyMatrix4(this.inv); const dx = v1.x - wp[h * 3]!, dy = v1.y - (wp[h * 3 + 1]! + 0.05 * this.headSize), dz = v1.z - wp[h * 3 + 2]!;
    b3[0] = 0; b3[1] = 0; b3[2] = 1; turn(b3, 0, wq, h * 4); const hy = Math.atan2(b3[0]!, b3[2]!), hp = -Math.asin(clamp(b3[1]!, -1, 1));
    a3[0] = 0; a3[1] = 0; a3[2] = 1; turn(a3, 0, wq, at.chest! * 4); const cy = Math.atan2(a3[0]!, a3[2]!), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    const ty = cy + clamp(wrap(Math.atan2(dx, dz) - cy), -1.25, 1.25), tp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.75, 0.7);
    const leftY = wrap(ty - hy), leftP = tp - hp;
    this.yaw.to = clamp((yaw + leftY) * 0.86, -1.15, 1.15) * w; this.pitch.to = clamp((pit + leftP) * 0.8, -0.62, 0.6) * w;
    this.face.gx.to = clamp(leftY / 0.5, -1, 1); this.face.gy.to = clamp(-leftP / 0.42, -1, 1);
  }

  /** A two-part arm bent to put the grip on a point; for something carried, also turned so that it stands as it should. */
  private arm(s: Side, dt: number, joint: (i: number) => void) {
    const r = this.reach[s], g = this.bear[s]; r.w.step(dt); g.w.step(dt); const wr = clamp(r.w.x), wg = clamp(g.w.x) * (1 - wr), w = Math.min(1, wr + wg); if (w < 0.01) { this.mean[s].set(0, -9, 0); return; }
    const { wq, wp, at } = this, A = at[`arm${s}`]!, F = at[`fore${s}`]!, H = at[`hand${s}`]!, P = (i: number, v: Vector3) => v.fromArray(wp, i * 3);
    const a = P(A, new Vector3()), f = P(F, new Vector3()), h = P(H, new Vector3()), to = v1.copy(r.at).applyMatrix4(this.inv), hq = q1.set(wq[H * 4]!, wq[H * 4 + 1]!, wq[H * 4 + 2]!, wq[H * 4 + 3]!);
    if (wg > 0.01) {
      // Some of the arm's own swing is left in it, or they would walk like somebody with a tray.
      const m = this.mean[s]; if (m.y < -5) m.copy(h); m.lerp(h, 1 - Math.exp(-dt * 1.4)); v3.copy(h).sub(m).multiplyScalar(g.free).add(g.at); if (wr < 0.01) to.copy(v3); else to.lerp(v3, wg / w); hq.slerp(this.handQ[s], wg);
    }
    to.sub(v2.copy(this.gripAt[s]).applyQuaternion(hq));
    to.lerpVectors(h, to.clone(), w);
    const la = a.distanceTo(f), lb = f.distanceTo(h), d = clamp(a.distanceTo(to), Math.abs(la - lb) + 1e-3, (la + lb) * 0.998), dir = to.clone().sub(a).normalize(), bend = f.clone().sub(a); bend.addScaledVector(dir, -bend.dot(dir));
    if (bend.lengthSq() < 1e-6) bend.set(0, -1, -0.4); bend.y -= 0.02 * w; if (wg > 0.01) bend.add(v3.set(s === "L" ? 0.35 : -0.35, -0.55, -0.75).multiplyScalar(0.1 * wg)); bend.addScaledVector(dir, -bend.dot(dir)).normalize();
    const c = (la * la + d * d - lb * lb) / (2 * la * d), e = a.clone().addScaledVector(dir, la * c).addScaledVector(bend, la * Math.sqrt(Math.max(0, 1 - c * c))), end = a.clone().addScaledVector(dir, d);
    between(a4, 0, f.x - a.x, f.y - a.y, f.z - a.z, e.x - a.x, e.y - a.y, e.z - a.z); mul(b4, 0, a4, 0, wq, A * 4); wq.set(b4, A * 4); joint(F);
    const f2 = P(F, new Vector3()), h2 = (() => { joint(H); return P(H, new Vector3()); })();
    between(a4, 0, h2.x - f2.x, h2.y - f2.y, h2.z - f2.z, end.x - f2.x, end.y - f2.y, end.z - f2.z); mul(b4, 0, a4, 0, wq, F * 4); wq.set(b4, F * 4); joint(H);
    if (wg > 0.01) this.turnHand(s, wg, F, H, joint);
    for (let i = H + 1; i < this.firstHang; i++) { let p = this.body.par[i]!; while (p > H) p = this.body.par[p]!; if (p === H) joint(i); }
  }
  /** Turns a fist so that what it holds points up as it should: the forearm rolls for half of it, the wrist does the rest, as far as a wrist goes. */
  private turnHand(s: Side, w: number, F: number, H: number, joint: (i: number) => void) {
    const { wq, wp } = this, want = this.bear[s].up, axis = v2.set(wp[H * 3]! - wp[F * 3]!, wp[H * 3 + 1]! - wp[F * 3 + 1]!, wp[H * 3 + 2]! - wp[F * 3 + 2]!).normalize(), now = () => v3.set(0, 1, 0).applyQuaternion(this.gripQ[s]).applyQuaternion(q1.set(wq[H * 4]!, wq[H * 4 + 1]!, wq[H * 4 + 2]!, wq[H * 4 + 3]!));
    // how far round the forearm the thumb has to go
    const u = now(), t = v1.copy(want).addScaledVector(axis, -want.dot(axis)), n = u.addScaledVector(axis, -u.dot(axis)); if (t.lengthSq() > 1e-4 && n.lengthSq() > 1e-4) { t.normalize(); n.normalize(); const c = clamp(n.dot(t), -1, 1), si = axis.x * (n.y * t.z - n.z * t.y) + axis.y * (n.z * t.x - n.x * t.z) + axis.z * (n.x * t.y - n.y * t.x), roll = clamp(Math.atan2(si, c), -2.2, 2.2) * w, put = (i: number, k: number) => { a3[0] = axis.x * k; a3[1] = axis.y * k; a3[2] = axis.z * k; fromArc(a4, 0, a3, 0); mul(b4, 0, a4, 0, wq, i * 4); wq.set(b4, i * 4); }; put(F, roll * 0.55); joint(H); put(H, roll * 0.45); }
    const e = now(), l = clamp(e.dot(want), -1, 1), far = Math.acos(l); if (far > 1e-3) { between(a4, 0, e.x, e.y, e.z, want.x, want.y, want.z); toArc(a3, 0, a4, 0); const k = (Math.min(far, 0.95) / far) * w; a3[0]! *= k; a3[1]! *= k; a3[2]! *= k; fromArc(a4, 0, a3, 0); mul(b4, 0, a4, 0, wq, H * 4); wq.set(b4, H * 4); }
    this.handQ[s].set(wq[H * 4]!, wq[H * 4 + 1]!, wq[H * 4 + 2]!, wq[H * 4 + 3]!);
  }

  /** Cloth and hair: every joint pulled back to where it rests, down by its weight, along by the wind, and slowed by the air. */
  private hang(dt: number, M: Matrix4, size: number, joint: (i: number) => void) {
    const { wq, wp, loc, at } = this, bulk = this.host?.bulk ?? 0, fresh = this.fresh || dt <= 0, steps = Math.min(4, Math.max(1, Math.ceil(dt / 0.02))), h = dt / steps, inv = this.inv, wind = v2.copy(this.wind).transformDirection(inv).multiplyScalar(this.wind.length());
    const br = fresh ? null : this.brush; if (br) { this.b0.copy(br.at).applyMatrix4(inv); this.b1.copy(br.along).transformDirection(inv); this.b2.copy(br.go).transformDirection(inv).multiplyScalar(br.go.length()); }
    const tug = this.tug; if (tug) this.b3.copy(tug.at).applyMatrix4(inv);
    // Tails are remembered in the world, so moving, turning or jumping drags them behind him by itself.
    for (const c of this.chains) {
      const i = c.bone, p = this.body.par[i]!;
      loc[i * 4] = loc[i * 4 + 1] = loc[i * 4 + 2] = 0; loc[i * 4 + 3] = 1; joint(i);
      a4.set(wq.subarray(p * 4, p * 4 + 4));
      if (c.thigh >= 0) { toArc(a3, 0, loc, c.thigh * 4); const w = a3[0]! < 0 ? c.fwd : c.back; for (let k = 0; k < 3; k++) a3[k]! *= w; fromArc(c4, 0, a3, 0); mul(b4, 0, a4, 0, c4, 0); a4.set(b4); }
      a3[0] = c.dir[0]; a3[1] = c.dir[1]; a3[2] = c.dir[2]; turn(a3, 0, a4, 0); const dx = a3[0]!, dy = a3[1]!, dz = a3[2]!, L = c.len * (this.big[p] ? this.headSize : 1), ox = wp[i * 3]!, oy = wp[i * 3 + 1]!, oz = wp[i * 3 + 2]!;
      let outX = 0, outY = 0, outZ = 0; if (c.thigh >= 0) { a3[0] = c.out[0]; a3[1] = c.out[1]; a3[2] = c.out[2]; turn(a3, 0, wq, c.thigh * 4); outX = a3[0]!; outY = a3[1]!; outZ = a3[2]!; }
      const T = c.tail, W = c.was;
      if (fresh) { v1.set(ox + dx * L, oy + dy * L, oz + dz * L).applyMatrix4(M); T[0] = W[0] = v1.x; T[1] = W[1] = v1.y; T[2] = W[2] = v1.z; }
      v1.set(T[0]!, T[1]!, T[2]!).applyMatrix4(inv); let x = v1.x, y = v1.y, z = v1.z; v1.set(W[0]!, W[1]!, W[2]!).applyMatrix4(inv); let px = v1.x, py = v1.y, pz = v1.z;
      if (!fresh) for (let s = 0; s < steps; s++) {
        const keep = Math.pow(1 - c.d, h * 60) * Math.min(1.6, h / (this.lastH || h)), pinned = bulk > 0 && c.trunk && !c.long, K = pinned ? c.k * 3 : c.k, gust = (0.6 + 0.4 * Math.sin(this.clock * 2.3 + i * 1.7) + 0.25 * Math.sin(this.clock * 5.1 + i)) * (pinned ? 0.3 : 1), nx = x + (x - px) * keep + (dx * K + wind.x * c.soft * gust) * h, ny = y + (y - py) * keep + (dy * K - c.g + wind.y * c.soft * gust) * h, nz = z + (z - pz) * keep + (dz * K + wind.z * c.soft * gust) * h;
        px = x; py = y; pz = z; let ex = nx - ox, ey = ny - oy, ez = nz - oz, l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l;
        // Never further from its rest than a cloth would fold.
        const cos = ex * dx + ey * dy + ez * dz; if (cos < 0.18) { ex += dx * (0.18 - cos) * 1.4; ey += dy * (0.18 - cos) * 1.4; ez += dz * (0.18 - cos) * 1.4; l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l; }
        x = ox + ex * L; y = oy + ey * L; z = oz + ez * L;
        const push = (A: number, B2: number, r: number) => { const ax = wp[A * 3]!, ay = wp[A * 3 + 1]!, az = wp[A * 3 + 2]!, bx = wp[B2 * 3]! - ax, by = wp[B2 * 3 + 1]! - ay, bz = wp[B2 * 3 + 2]! - az, t = clamp(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz)), qx = x - ax - bx * t, qy = y - ay - by * t, qz = z - az - bz * t, q = Math.hypot(qx, qy, qz); if (q < r && q > 1e-5) { const k = r / q - 1; x += qx * k; y += qy * k; z += qz * k; ex = x - ox; ey = y - oy; ez = z - oz; l = Math.hypot(ex, ey, ez) || 1; x = ox + (ex / l) * L; y = oy + (ey / l) * L; z = oz + (ez / l) * L; } };
        if (br && c.thigh < 0) { const b = this.b0, u = this.b1, bx = x - b.x, by = y - b.y, bz = z - b.z, t = bx * u.x + by * u.y + bz * u.z, qx = bx - u.x * t, qy = by - u.y * t, qz = bz - u.z * t, q = Math.hypot(qx, qy, qz) || 1e-4; if (q < br.r) { const k = 1 - q / br.r, out = (k * br.r * 0.2) / q; x += qx * out + this.b2.x * h * k; y += qy * out + this.b2.y * h * k; z += qz * out + this.b2.z * h * k; ex = x - ox; ey = y - oy; ez = z - oz; l = Math.hypot(ex, ey, ez) || 1; x = ox + (ex / l) * L; y = oy + (ey / l) * L; z = oz + (ez / l) * L; } }
        // A step may not carry a thigh through the cloth: each panel stays on its own side of it.
        if (c.thigh >= 0) for (let again = 0; again < 2; again++) {
          const A = c.thigh * 3, B2 = A + 3, r = 0.05 + c.r, ax = wp[A]!, ay = wp[A + 1]!, az = wp[A + 2]!, bx = wp[B2]! - ax, by = wp[B2 + 1]! - ay, bz = wp[B2 + 2]! - az, t = clamp(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz)), qx = x - ax - bx * t, qy = y - ay - by * t, qz = z - az - bz * t, far = qx * outX + qy * outY + qz * outZ, wide = qx * qx + qy * qy + qz * qz - far * far; if (wide >= r * r) break;
          const need = Math.sqrt(r * r - wide) - far; if (need <= 0) break; ex = x + outX * need - ox; ey = y + outY * need - oy; ez = z + outZ * need - oz; l = Math.hypot(ex, ey, ez) || 1; x = ox + (ex / l) * L; y = oy + (ey / l) * L; z = oz + (ez / l) * L;
        } else if (c.trunk) push(at.spine!, at.neck!, 0.055 + c.r + (c.long ? bulk : 0));
      }
      if (tug && !fresh && c.name === tug.of) { const b = this.b3, ex = b.x - ox, ey = b.y - oy, ez = b.z - oz, l = Math.hypot(ex, ey, ez) || 1, k = tug.much; x += (ox + (ex / l) * L - x) * k; y += (oy + (ey / l) * L - y) * k; z += (oz + (ez / l) * L - z) * k; }
      v1.set(x, y, z).applyMatrix4(M); T[0] = v1.x; T[1] = v1.y; T[2] = v1.z; v1.set(px, py, pz).applyMatrix4(M); W[0] = v1.x; W[1] = v1.y; W[2] = v1.z;
      between(c4, 0, dx, dy, dz, x - ox, y - oy, z - oz); mul(b4, 0, c4, 0, a4, 0); wq.set(b4, i * 4); unit(wq, i * 4);
    }
    this.lastH = h || this.lastH; this.fresh = false; void size; void Y;
  }
  private lastH = 1 / 60; private readonly b0 = new Vector3(); private readonly b1 = new Vector3(); private readonly b2 = new Vector3(); private readonly b3 = new Vector3();

  /** How fast this movement carries him if his feet are not to slide, in body heights a second. */
  pace(name: Move): number {
    const kept = PACE.get(this.body.name + name); if (kept !== undefined) return kept;
    const f = this.body.fitted.get(name), t = new Float32Array(this.B * 4), hp = new Float32Array(3), N = 48, z: { L: number[]; R: number[] } = { L: [], R: [] }, low: { L: number[]; R: number[] } = { L: [], R: [] }, bones = this.body.moves.bones;
    const at = (n: string) => bones.indexOf(n), w = new Float32Array(16), p = new Float32Array(3), pos = this.body.pos, d = (a: string, b: string) => [0, 1, 2].map((k) => pos[this.at[b]! * 3 + k]! - pos[this.at[a]! * 3 + k]!);
    for (let i = 0; i < N; i++) { sample(f, (i / N) * f.secs, t, hp, this.B); for (const s of ["L", "R"] as const) { w.set(t.subarray(0, 4), 0); mul(w, 4, w, 0, t, at(`thigh${s}`) * 4); mul(w, 8, w, 4, t, at(`shin${s}`) * 4); let y = hp[1]!, x = hp[2]!; for (const [a, b, o] of [["hips", `thigh${s}`, 0], [`thigh${s}`, `shin${s}`, 4], [`shin${s}`, `foot${s}`, 8]] as const) { p.set(d(a, b)); turn(p, 0, w, o); y += p[1]!; x += p[2]!; } z[s].push(x); low[s].push(y); } }
    let sum = 0, c = 0; for (const s of ["L", "R"] as const) { const min = Math.min(...low[s]); for (let i = 0; i < N; i++) { const j = (i + 1) % N, dz = z[s][i]! - z[s][j]!; if (low[s][i]! < min + 0.022 && dz > 0) { sum += (dz * N) / f.secs; c++; } } }
    const v = c ? sum / c : 0; PACE.set(this.body.name + name, v); return v;
  }
}
const PACE = new Map<string, number>();
