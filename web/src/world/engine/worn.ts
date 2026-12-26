/**
 * WHAT SOMEBODY WEARS. One thing at most on the head, before the eyes, on the back, in the hand, beside them and in the
 * air: 25 things in all, and each is only made for who wears it.
 *
 * What sits on the body is held by the same bones as the body, so it can never come loose from it. What is held in a
 * hand is put away by itself as soon as that hand is wanted for something else, and comes back when it is free.
 */
import { Box3, Matrix4, Mesh, Quaternion, SkinnedMesh, Vector2, Vector3, Vector4, type BufferGeometry, type Object3D, type ShaderMaterial, type Skeleton } from "three";
import { WORN, type WornWord } from "../look";
import type { Body } from "./body";
import type { Dyes, Light } from "./ink";
import type { Move } from "./moves";
import { HIM, MIDDLE } from "./reach";
import { clamp, Spring } from "./turn";
import { about, type AirWord } from "./worn-air";
import * as back from "./worn-back";
import { cm, Cut, type Made, type P3 } from "./worn-cut";
import * as friend from "./worn-friend";
import * as hand from "./worn-hand";
import * as head from "./worn-head";
import { dyeWorn, JOINTS, wornInk } from "./worn-ink";
import { Lag } from "./worn-lag";

export type Side = "L" | "R";
/** Where a hand that carries something would like to be, in the body's own space, and where the thing's top points. */
export type Bear = { at: Vector3; up: Vector3; free: number; w: Spring; fist: number };
/** What there is to know of whoever wears it. */
export type Host = {
  readonly body: Body; readonly root: Object3D; readonly light: Light; readonly skel: Skeleton; readonly own: Record<string, { value: unknown }>; readonly wind: Vector3;
  readonly grip: Record<Side, Object3D>; readonly bear: Record<Side, Bear>;
  readonly playing: Move; readonly into: number;
  /** A hand is wanted for something else than what it carries. */
  busy: (side: Side) => boolean;
  /** How far hair and cloth behind have to keep off, for what is on the back. */
  bulk: number;
};
type All = Made & { hat?: head.Hat } & Partial<hand.Held> & Partial<back.Back> & Partial<Pick<friend.Friend, "live">>;
type Cutting = Omit<All, "live"> & { geo: BufferGeometry; live?: () => (x: never) => void };

const ID = new Matrix4(), M = new Matrix4(), I = new Matrix4(), R = new Matrix4(), v = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), one = new Vector3(1, 1, 1), q = new Quaternion(), p2 = new Vector3(), s2 = new Vector3();
const cuttings = new Map<string, Cutting>(), fits = new Map<string, head.Fit>();
const ON: Partial<Record<WornWord, (s: Cut, f: head.Fit) => All>> = { ...pick(head, ["feather", "bandana", "beanie", "wizard", "tophat", "helm", "glasses", "shades", "monocle", "visor"]), ...pick(back, ["quiver", "backpack", "wings"]) }, HELD: Partial<Record<WornWord, (s: Cut, f: head.Fit) => All>> = pick(hand, ["bow", "staff", "lantern", "mug", "sword", "shield"]), ALIVE: Partial<Record<WornWord, (s: Cut, f: head.Fit) => All>> = pick(friend, ["fox", "owl", "frog"]);
function pick(from: object, words: WornWord[]) { return Object.fromEntries(words.map((w) => [w, (from as Record<string, unknown>)[w]])) as Partial<Record<WornWord, (s: Cut, f: head.Fit) => All>>; }
const AIR = new Set<string>(WORN.air), TOP = new Set<string>(WORN.head), B = new Box3();

/** Each thing is cut once for each body, however many people wear it. */
export function cut(word: WornWord, body: Body): Cutting | null {
  const key = `${body.name} ${word}`, had = cuttings.get(key), make = ON[word] ?? HELD[word] ?? ALIVE[word]; if (had || !make) return had ?? null;
  let fit = fits.get(body.name); if (!fit) fits.set(body.name, (fit = head.measure(body)));
  const s = new Cut(body.names), made = make(s, fit), c = { ...made, geo: s.finish(ON[word] ? body : undefined) } as unknown as Cutting; cuttings.set(key, c); return c;
}

/** Quiet enough to go on holding what one holds. */
const CALM = new Set<Move>(["idle", "talk", "walk", "stroll", "jog", "yes", "no", "peer", "proud", "sit", "sitTalk", "lean", "think", "ponder", "listen"]), CHIN = new Set<Move>(["think", "ponder", "listen"]), SITS = new Set<Move>(["sit", "sitTalk"]), GOES = new Set<Move>(["walk", "stroll", "jog"]), FLIES = new Set<Move>(["air", "flip", "tuck", "fall"]);
export const holds = (side: Side, m: Move) => CALM.has(m) && !(side === "R" && CHIN.has(m));

/** One thing that is a mesh of its own with its joints, whatever it hangs on. */
class Piece {
  readonly mesh: Mesh; readonly ink: ShaderMaterial; private readonly lags: Lag[]; private readonly bones: number[]; readonly seen = new Spring(1, 1, 16, 0.72); private readonly tilt = new Quaternion(); private fresh = true; private readonly run: ((x: never) => void) | null;
  constructor(readonly word: WornWord, readonly of: Cutting, private readonly h: Host) {
    this.ink = wornInk(h.light, h.own as never, { glass: of.glass }); const joints = of.joints ?? [];
    if (ON[word]) { const m = new SkinnedMesh(of.geo, this.ink); m.bindMode = "detached"; m.bind(h.skel, ID); m.boundingSphere = MIDDLE; this.mesh = m; } else { this.mesh = new Mesh(of.geo, this.ink); this.mesh.matrixAutoUpdate = false; }
    this.mesh.frustumCulled = false; this.mesh.layers.enable(HIM); if (!of.glass || of.hat || of.side) this.mesh.layers.enable(1); else this.mesh.userData.noShade = true;
    this.lags = joints.some((j) => j.k > 0) ? joints.map((j, i) => new Lag(j, i * 2.1 + word.length)) : []; this.bones = joints.map((j) => Math.max(0, h.body.names.indexOf(j.bone))); this.run = of.live?.() ?? null;
    joints.forEach((j, i) => { if (i < JOINTS) (this.ink.uniforms.uJp!.value as Vector4[])[i]!.set(j.at[0] * cm, j.at[1] * cm, j.at[2] * cm, 1); }); h.root.add(this.mesh);
    // A hat has no shade of its own hair to fear: what is under it is gone, though the sun does not know that.
    if (of.hat) this.ink.uniforms.uShadowOn = { value: 0 };
  }
  loose() { this.fresh = true; for (const l of this.lags) l.loose(); }
  private readonly turn = (j: number, a: number, b: number, c: number) => { const cx = Math.cos(a / 2), sx = Math.sin(a / 2), cy = Math.cos(b / 2), sy = Math.sin(b / 2), cz = Math.cos(c / 2), sz = Math.sin(c / 2); (this.ink.uniforms.uJq!.value as Vector4[])[j]!.set(sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz); };
  private readonly flight = { up: 0, pace: 0, clock: 0, dt: 0, turn: this.turn, q };
  private readonly beast: friend.Beast = {
    dt: 0, clock: 0, him: { at: new Vector3(), yaw: 0, size: 1, pace: 0, up: 0, hat: false }, at: new Vector3(), q: new Quaternion(), scale: 1, fresh: true, turn: this.turn,
    on: (b, p, out) => out.set(p[0] * cm, p[1] * cm, p[2] * cm).applyMatrix4(M.fromArray(this.h.skel.boneMatrices!, this.h.body.at(b) * 16)).applyMatrix4(this.h.root.matrixWorld),
    turnOf: (b, out) => { M.fromArray(this.h.skel.boneMatrices!, this.h.body.at(b) * 16).premultiply(this.h.root.matrixWorld).decompose(p2, out, s2); return out; },
    move: (j, a, b, c) => { (this.ink.uniforms.uJm!.value as Vector3[])[j]!.set(a * cm, b * cm, c * cm); }, swell: (j, k) => { (this.ink.uniforms.uJp!.value as Vector4[])[j]!.w = k; },
    blink: (k) => { this.ink.uniforms.uBlink!.value = k; }, look: (a, b) => { (this.ink.uniforms.uGaze!.value as Vector3).set(a, b, 0); },
  };
  step(dt: number, clock: number, him: friend.Beast["him"]) {
    const { h, of, ink } = this; ink.uniforms.uTime!.value = clock; const Jq = ink.uniforms.uJq!.value as Vector4[], b = h.skel.boneMatrices!;
    if (of.side) this.held(dt);
    if (this.run && ON[this.word]) { const f = this.flight; f.up = him.up; f.pace = him.pace; f.clock = clock; f.dt = dt; (this.run as unknown as (l: back.Live) => void)(f); }
    else if (this.run) { const a = this.beast; a.dt = dt; a.clock = clock; a.him = him; a.fresh = this.fresh; (this.run as unknown as (l: friend.Beast) => void)(a); this.mesh.matrix.compose(a.at, a.q, v.setScalar(a.scale)).premultiply(I.copy(h.root.matrixWorld).invert()); }
    for (let i = 0; i < this.lags.length; i++) { if (of.side) M.multiplyMatrices(h.root.matrixWorld, this.mesh.matrix); else M.fromArray(b, this.bones[i]! * 16).premultiply(h.root.matrixWorld); this.lags[i]!.step(dt, M, h.wind, clock, Jq[i]!); }
    this.fresh = false;
  }
  /** Tells the arm where to be, and puts the thing where the hand really is. */
  private held(dt: number) {
    const { h, of } = this, side = of.side!, bear = h.bear[side], c = SITS.has(h.playing) ? of.sit! : GOES.has(h.playing) ? of.walk! : of.stand!, off = h.busy(side); bear.w.to = off ? 0 : 1; this.seen.to = off ? 0 : 1; if (this.fresh) { bear.w.jump(bear.w.to); this.seen.jump(this.seen.to); } this.seen.w = off ? 26 : 15; const k = this.seen.step(dt);
    const e = this.fresh ? 1 : 1 - Math.exp(-dt * 9); y.set(...c.up).normalize(); if (of.foot && !off) y.addScaledVector(z.set(0, 0, 1), clamp(h.grip[side].position.z - bear.at.z, -0.1, 0.1) * (c.free ?? 0) * 5).normalize(); z.set(...c.front); z.addScaledVector(y, -z.dot(y)).normalize(); x.crossVectors(y, z); q.setFromRotationMatrix(R.makeBasis(x, y, z)); if (this.fresh) this.tilt.copy(q); else this.tilt.slerp(q, e);
    v.set(c.at[0] * cm, c.at[1] * cm, c.at[2] * cm); if (of.foot) v.y = Math.max(v.y, -0.5 + of.foot * cm * y.y); if (this.fresh) { bear.at.copy(v); bear.up.copy(y); } else { bear.at.lerp(v, e); bear.up.lerp(y, e).normalize(); } bear.free = c.free ?? 0; bear.fist = of.fist!;
    this.mesh.visible = k > 0.02; this.mesh.matrix.compose(h.grip[side].position, this.tilt, one.setScalar(Math.max(0.001, k)));
  }
  dispose() { if (this.of.side) this.h.bear[this.of.side].w.to = 0; this.mesh.removeFromParent(); this.ink.dispose(); }
}

export class Worn {
  private readonly on = new Map<WornWord, Piece>(); private readonly round = new Map<WornWord, ReturnType<typeof about>>(); private clock = 0; private dyes: Dyes = {}; private fresh = true;
  private readonly him: friend.Beast["him"] = { at: new Vector3(), yaw: 0, size: 1, pace: 0, up: 0, hat: false }; private readonly was = new Vector3(); private readonly lag = new Vector3();
  constructor(private readonly h: Host) {}
  get words(): WornWord[] { return [...this.on.keys(), ...this.round.keys()]; }
  /** Puts on what is new, takes off what is gone, and dyes all of it. */
  wear(words: readonly WornWord[], dyes: Dyes) {
    this.dyes = dyes; for (const [w, p] of [...this.on]) if (!words.includes(w)) { p.dispose(); this.on.delete(w); } for (const [w, a] of [...this.round]) if (!words.includes(w)) { a.mesh.removeFromParent(); a.dispose(); this.round.delete(w); }
    for (const w of words) if (AIR.has(w)) { if (!this.round.has(w)) { const a = about(w as AirWord, this.h.light, this.h.own as never); a.mesh.matrixAutoUpdate = false; this.round.set(w, a); this.h.root.add(a.mesh); } } else if (!this.on.has(w)) { const c = cut(w, this.h.body); if (c) this.on.set(w, new Piece(w, c, this.h)); }
    for (const p of this.on.values()) dyeWorn(p.ink, this.dyes); for (const a of this.round.values()) a.dye(this.dyes); this.hat(); this.h.bulk = Math.max(0, ...[...this.on.values()].map((p) => (p.of.bulk ?? 0) * cm));
  }
  /** Tells the hair and the hood what sits on them. */
  private hat() {
    const o = this.h.own, at = o.uHatAt!.value as Vector4, up = o.uHatUp!.value as Vector4, r = o.uHatR!.value as Vector4, tail = o.uHatTail!.value as Vector4, bones = o.uHatBones!.value as Vector2, h = [...this.on.values()].find((p) => p.of.hat)?.of.hat; this.him.hat = !!h && h.cut !== null;
    if (!h) { at.w = 0; tail.w = 0; return; }
    at.set(h.at[0] * cm, h.at[1] * cm, h.at[2] * cm, h.cut === null ? 1 : 2); up.set(0, Math.cos(h.tilt), -Math.sin(h.tilt), (h.cut ?? 0) * cm); r.set(h.r[0] * 0.965 * cm, h.r[1] * 0.965 * cm, h.spring, (h.band ?? 0) * cm);
    const names = this.h.body.names, t = names.flatMap((n, i) => (/^tail\d/.test(n) ? [i] : [])); bones.set(t[0] ?? -2, t[t.length - 1] ?? -2); const t3 = h.tail ?? [0, 0, 0]; tail.set(t3[0] * cm, t3[1] * cm, t3[2] * cm, h.shade * cm);
  }
  loose() { this.fresh = true; for (const p of this.on.values()) p.loose(); }
  /** The room taken by what sits on the head, in the world, as they hold it now. Empty when nothing does. */
  over(out: Box3): Box3 {
    out.makeEmpty(); const { h } = this; for (const [w, p] of this.on) { const top = TOP.has(w); if (!top && !(w === "frog" && !this.him.hat)) continue; const g = p.mesh.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (top) M.fromArray(h.skel.boneMatrices!, h.body.at("head") * 16); else M.copy(p.mesh.matrix); out.union(B.copy(g.boundingBox!).applyMatrix4(M.premultiply(h.root.matrixWorld))); } return out;
  }
  step(dt: number) {
    if (!this.on.size && !this.round.size) return; const { h, him, was } = this, e = h.root.matrixWorld.elements; this.clock += dt;
    him.at.set(e[12]!, e[13]!, e[14]!); him.size = Math.hypot(e[0]!, e[1]!, e[2]!) || 1; him.yaw = Math.atan2(e[8]!, e[10]!); if (this.fresh) { was.copy(him.at); him.pace = 0; him.up = 0; this.lag.set(0, 0, 0); }
    if (dt > 0) { v.copy(him.at).sub(was).divideScalar(dt * him.size); him.pace += (Math.min(4, Math.hypot(v.x, v.z)) - him.pace) * (1 - Math.exp(-dt * 10)); const up = FLIES.has(h.playing) || (h.playing === "jumpUp" && h.into > 0.22) ? 1 : 0; him.up += (up - him.up) * (1 - Math.exp(-dt * 14)); this.lag.lerp(v.clampLength(0, 2).multiplyScalar(0.16), 1 - Math.exp(-dt * 5)); } was.copy(him.at);
    for (const p of this.on.values()) p.step(dt, this.clock, him);
    // What flies about them does not turn with them, and falls behind a little.
    for (const a of this.round.values()) { a.u.uTime!.value = this.clock; (a.u.uLag!.value as Vector3).copy(this.lag); (a.u.uWind!.value as Vector3).copy(h.wind); a.mesh.matrix.makeRotationY(-him.yaw); }
    this.fresh = false;
  }
  dispose() { for (const p of this.on.values()) p.dispose(); this.on.clear(); for (const a of this.round.values()) { a.mesh.removeFromParent(); a.dispose(); } this.round.clear(); this.h.bulk = 0; const { uHatAt, uHatTail } = this.h.own; if (uHatAt) (uHatAt.value as Vector4).w = 0; if (uHatTail) (uHatTail.value as Vector4).w = 0; }
}
export type { P3 };
