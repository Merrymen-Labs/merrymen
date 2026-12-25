/**
 * WHEN NOTHING HAPPENS. Every now and then he does a small thing of his own: ties a boot, waters a flower that grows a
 * little each time, carves a bird, warms his hands, hums, follows a firefly with his eyes until it sits on his nose.
 * Never twice the same running, and never anything that has to do with money, with aiming or with hunting: nothing here
 * says how the day goes, because it does not know.
 *
 * It is the last in the row. Whatever else wants him (a trade, a finger, another page, a word) has him at once: whoever
 * takes him calls `end`, and everything he had borrowed is back.
 */
import { Group, Vector3, type Mesh, type Object3D } from "three";
import type { Utter } from "../voice/types";
import type { Actor, Side } from "./actor";
import { Film, type Script } from "./film";
import type { Mood } from "./face";
import { Puffs } from "./fx";
import { glow } from "./paper";
import { ground } from "./scenery/land";
import type { Stage } from "./stage";
import { bird, branch, can, Drops, fly, knife, note, plant, sign, thing, type Solid } from "./trinkets";
import { clamp, Spring } from "./turn";

export type Job = "boot" | "water" | "carve" | "warm" | "hum" | "firefly" | "yawn" | "look";
export const JOBS: readonly Job[] = ["boot", "water", "carve", "warm", "hum", "firefly", "yawn", "look"];

/** What comes next. All of them have had their turn before one comes again, and none ever follows itself. */
export class Order {
  private bag: Job[] = []; private last: Job | null = null;
  constructor(private readonly dice: () => number = Math.random) {}
  next(): Job {
    if (!this.bag.length) { this.bag = [...JOBS]; for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.dice() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j]!, this.bag[i]!]; } if (this.bag.at(-1) === this.last) this.bag.unshift(this.bag.pop()!); }
    return (this.last = this.bag.pop()!);
  }
  /** How long he only stands there before it, in seconds. */
  wait() { return 12 + 13 * this.dice(); }
}

type Host = { readonly me: Actor; readonly stage: Stage; /** What stands in the country stays there. */ readonly land: Object3D; stand(): { at: [number, number, number]; yaw: number }; /** It is over by itself, and he is as he was. */ over(): void; /** What he lets out while he is busy; null when he stops in the middle. `hit`: in so many seconds it bursts. */ voice?(name: Utter | null, hit?: number): void };
const BENT = ["spine", "chest", "upperChest", "neck", "head", "shoulderL", "shoulderR", "armL", "armR", "thighL", "thighR", "shinL", "shinR", "footL", "footR"] as const, SIDES = ["L", "R"] as const;
const V = new Vector3(), W = new Vector3(), soft = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
/** Where the flower stands: on the path, on your left. When somebody comes too near to it, it ducks. */
export const BED = [-0.41, 0.09] as const, NEAR = 0.3, CHIPS = ["#f6d9a4", "#e3b478", "#ffe9c4"], BREATH = ["#fff6ea", "#f3e4f4"];

export class Idle {
  /** What he looks at while he is busy: null is you. And which way he turns for it: null as he always stands. */
  sees: Vector3 | null = null; yaw: number | null = null;
  private film: Film | null = null; private live: ((t: number, dt: number) => void) | null = null; private from = 0; private t = 0; private wait = 0; private may = false; private readonly eye = new Vector3();
  private readonly things = new Set<Solid>(); private readonly dust: Puffs; private readonly rain: Drops; private bed: Solid | null = null; private grown = -1; private readonly up = new Spring(1, 1, 13, 0.42);
  constructor(private readonly h: Host, private readonly order = new Order()) { this.dust = new Puffs(h.stage.air, 56); this.rain = new Drops(h.stage.air); h.stage.scene.add(this.dust.mesh, this.rain.mesh); }
  get busy() { return this.film !== null; }
  dispose() { this.end(); this.bed?.gone(); this.bed = null; this.rain.dispose(); this.dust.mesh.removeFromParent(); this.dust.mesh.geometry.dispose(); (this.dust.mesh.material as { dispose(): void }).dispose(); }

  /** `may`: he is well, nobody asks anything of him, and nothing is being shown. */
  step(dt: number, may: boolean) {
    this.t += dt; this.dust.step(dt); this.rain.step(dt); if (this.bed) { const p = this.h.me.root.position; this.up.to = p.y < 0.8 && Math.hypot(p.x - BED[0], p.z - BED[1]) < NEAR ? 0.2 : 1; const k = this.up.step(dt); this.bed.root.scale.set(1.5 - k * 0.5, k, 1.5 - k * 0.5); }
    if (may !== this.may) { this.may = may; this.end(); this.wait = this.order.wait(); } if (!may) return;
    const f = this.film; if (!f) { if ((this.wait -= dt) <= 0) this.start(this.order.next()); return; }
    f.step(dt); if (this.film === f) this.live?.(this.t - this.from, dt);
  }
  /** Begins one of them now. */
  start(job: Job) { this.end(); this.may = true; this.run(this[job]()); }
  /** Somebody comes back after a while: he has been carving, and looks up. Told a second before the first picture. */
  back() { this.end(); this.may = true; this.run(this.carve(true)); }
  /** At once, and without a word: somebody else has him now. */
  end() { const f = this.film; if (!f) return; this.film = null; this.h.voice?.(null); f.end(); this.tidy(); this.wait = this.order.wait(); }
  private run(s: Script) { const f = (this.film = new Film(s, 14)); f.later(() => { if (this.film !== f) return; this.film = null; this.tidy(); this.wait = this.order.wait(); this.h.over(); }); }
  private tidy(w = 9) {
    const { me } = this.h; this.live = null; this.sees = null; this.yaw = null; for (const s of [...this.things]) this.drop(s); for (const b of BENT) me.bend(b, 0, 0, 0, w); for (const q of SIDES) { me.hand(q, null, 1, w); me.close(q, 0); } me.face.say.to = 0; me.attend.to = 1;
  }

  // ── tools of the trade ────────────────────────────────────────────────
  /** From now on this is done on every picture. */
  private each(f: (t: number, dt: number) => void) { this.from = this.t; this.live = f; f(0, 0); }
  /** A place measured from him: to his left, up from his middle, before him. */
  private by(x: number, y: number, z: number, out = V) { return this.h.me.root.localToWorld(out.set(x, y, z)); }
  /** A hand, so far out to its own side. */
  private hand(side: Side, x: number, y: number, z: number, quick = 12) { this.h.me.hand(side, this.by(side === "L" ? x : -x, y, z), 1, quick); }
  /** A place on his face, from between the eyes: to his left, up, out. */
  private brow(x: number, y: number, z: number) { return this.h.me.head.localToWorld(V.set(x, 0.046 + y, 0.057 + z)); }
  private at(p: Vector3 | null) { this.sees = p ? this.eye.copy(p) : null; }
  private take(s: Solid, on: Object3D = this.h.stage.scene) { this.things.add(s); on.add(s.root); return s; }
  private drop(s: Solid) { if (this.things.delete(s)) s.gone(); }
  /** Lies in a hand, turned as he is turned, and so and so much on top. */
  private lies(s: Solid, side: Side, rx: number, ry: number, rz: number, size = 1) { const { me } = this.h; me.grip[side].getWorldPosition(s.root.position); s.root.rotation.set(rx, me.root.rotation.y + ry, rz, "YXZ"); s.root.scale.setScalar(Math.max(0.01, size)); }

  // ── what there is to do ───────────────────────────────────────────────
  /** Down on one knee, the lace; a look up at you in the middle of it; and a tap with the toe whether it holds. */
  private *boot(): Script {
    const { me } = this.h; let you = false; me.feel("calm"); void me.play("mend", { soft: 0.26 });
    this.each((t) => {
      if (you) this.sees = null; else this.at(this.by(0.1, -0.36, 0.24)); const up = you && t < 4 ? 1 : 0; me.bend("neck", -0.3 * up, 0, 0, 8); me.bend("head", -0.34 * up, 0, 0.13 * up, 8); const k = soft((t - 0.75) / 0.35) * (1 - soft((t - 4.25) / 0.3)); if (k < 0.03) { for (const q of SIDES) me.hand(q, null, 1, 9); return; }
      // Round and round, and then it is pulled tight; twice, because it always has to be twice.
      const pull = Math.max(soft((t - 1.7) / 0.12) * (1 - soft((t - 1.95) / 0.2)), soft((t - 3.75) / 0.12) * (1 - soft((t - 4) / 0.2))), a = t * 8.5, c = (1 - pull) * 0.018; this.hand("L", 0.125 + 0.06 * pull + c * Math.cos(a), -0.33 + 0.03 * pull + c * Math.sin(a), 0.185); this.hand("R", -0.075 + 0.06 * pull + c * Math.sin(a), -0.33 + 0.03 * pull + c * Math.cos(a), 0.19); me.close("L", 0.7); me.close("R", 0.7);
    });
    yield 2.15; you = true; me.feel("glad"); yield 1.05; you = false; me.feel("calm"); yield 1.75; you = true; me.play("idle", { soft: 0.28 }); me.feel("calm"); yield 0.32; for (let i = 0; i < 2; i++) { me.bend("footL", -0.42, 0, 0, 24); yield 0.13; me.bend("footL", 0, 0, 0, 28); yield 0.16; } me.feel("glad"); yield 0.5;
  }
  /** The can comes from behind his back. The flower is a little further each time, and stays as long as the page does. */
  private *water(): Script {
    const { me, stage } = this.h, bed = new Vector3(BED[0], ground(BED[0], BED[1]), BED[1]); if (!this.bed) this.grow(0); this.at(bed); this.yaw = -0.42; me.feel("wonder"); yield 0.45;
    const c = this.take(thing(stage, can)), lip = new Vector3(), low = new Vector3(); let tilt = 0, size = 0, pour = 0; me.feel("glad");
    this.each((t, dt) => {
      // At his side and a little out, so that one sees what he does; the can hangs, and only his wrist tips it.
      const out = soft((t - 0.24) / 0.45) * (1 - soft((t - 3.75) / 0.4)), has = t > 0.2 && t < 4.1; me.close("R", 0.9); this.hand("R", 0.08 + 0.14 * out, -0.05 + 0.15 * out + 0.03 * tilt, -0.17 + 0.29 * out, 15); size += ((has ? 1 : 0) - size) * Math.min(1, dt * 14); c.root.visible = size > 0.05;
      tilt += ((t > 1 && t < 3.35 ? 0.86 + 0.07 * Math.sin(t * 5) : 0) - tilt) * Math.min(1, dt * 6.5); this.lies(c, "R", tilt, -0.2 - 0.62 * out, 0, size); me.bend("spine", 0.07 * out + 0.06 * tilt, 0, 0.09 * tilt, 7); me.bend("head", 0.05 * out, 0, 0.1 * tilt, 7);
      if (tilt < 0.6) return; c.root.updateMatrixWorld(true); for (pour += dt * 85; pour > 0; pour--) { const a = Math.random() * 6.2832, r = Math.sqrt(Math.random()); c.root.localToWorld(lip.set(0.021 * r * Math.cos(a), -0.076 + 0.012 * r * Math.sin(a), 0.168)); this.rain.fall(lip, low.set(bed.x + 0.055 * r * Math.cos(a), bed.y + 0.004, bed.z + 0.035 * r * Math.sin(a))); }
    });
    yield 2.5; this.grow(Math.min(3, this.grown + 1)); if (this.grown > 2) me.feel("bright"); yield 1.75; this.live = null; this.tidy(); this.at(bed); this.yaw = -0.25; yield 0.55; this.yaw = null; this.sees = null; me.feel("glad"); yield 0.8;
  }
  private grow(to: number) {
    const s = thing(this.h.stage, (q) => plant(q, to), 1), new_ = !this.bed, same = to === this.grown; this.bed?.gone(); this.bed = s; this.grown = to; s.root.position.set(BED[0], ground(BED[0], BED[1]) - 0.004, BED[1]); s.root.rotation.y = 0.12; this.h.land.add(s.root); this.up.jump(new_ ? 0.02 : same ? 0.84 : 0.6); this.up.to = 1; s.root.scale.setScalar(this.up.x);
    if (!new_) this.dust.puff(V.copy(s.root.position).setY(s.root.position.y + 0.09), { n: 7, out: 0.14, up: 0.09, size: 0.02, secs: 0.7, colours: ["#fff3c4", "#ffd9e4"] });
  }
  /** A branch, a knife, and chips. What comes out of it is a bird, and he shows it to you. `late`: he was at it already, and only now sees that somebody is there. */
  private *carve(late = false): Script {
    const { me, stage } = this.h, wood = this.take(thing(stage, branch)), blade = this.take(thing(stage, knife)), one = this.take(thing(stage, bird)), tip = new Vector3(), way = new Vector3(-0.5, 0.62, 0.6).normalize(); let cut = 0, you = false, bird_ = false, show = 0, gone = 1e9; me.feel("calm");
    // The left hand holds it, the right goes along it with the knife: away from himself, as one should.
    this.each((t, dt) => {
      const out = soft(t / 0.55), hide = soft((t - gone) / 0.35); show += ((bird_ ? 1 : 0) - show) * Math.min(1, dt * 7.5); const w = clamp((t - 0.55) / 0.2) * (1 - show), a = 0.045 + 0.09 * cut, far = 1 - show;
      this.hand("L", 0.15 - (0.13 - 0.05 * show) * out + 0.08 * hide, -0.12 + (0.2 + 0.1 * show) * out - 0.28 * hide, -0.09 + (0.27 + 0.05 * show) * out - 0.34 * hide, 14); me.close("L", 0.8 - 0.3 * show);
      this.hand("R", 0.15 - 0.11 * out * far - way.x * a * w, -0.12 + 0.2 * out * far + way.y * a * w, -0.09 + 0.27 * out * far + way.z * a * w, 16); me.close("R", 0.9 * far);
      const k = soft((t - 0.14) / 0.25); wood.root.visible = t > 0.14 && !bird_; blade.root.visible = t > 0.14 && show < 0.6; one.root.visible = bird_ && hide < 0.75; this.lies(wood, "L", 0.9, -0.69, 0, k); this.lies(blade, "R", 0.25, 0.1, -1.2, k * (1 - show)); this.lies(one, "L", 0, -0.35 + 0.3 * Math.sin(t * 1.9), 0, 1.3 * (0.4 + 0.6 * show) * (1 - hide * 0.7)); one.root.position.y += 0.022;
      me.bend("spine", 0.13 * far, 0, 0, 8); me.bend("head", you ? -0.03 : 0.08 * far, 0, you ? 0.1 : 0.05 * far, 8); if (you || show > 0.4) this.sees = null; else this.at(this.by(0, 0.04, 0.4));
      wood.root.updateMatrixWorld(true); wood.root.localToWorld(tip.set(0, 0.13, 0));
    });
    const chip = (n: number) => this.dust.puff(tip, { n, out: 0.13, up: 0.08, size: 0.017, secs: 0.62, rise: -0.36, colours: CHIPS }), f = () => this.film!;
    yield late ? 0.5 : 0.7; for (let i = 0; i < (late ? 2 : 5); i++) { f().tween(0.18, (k) => { cut = k; }); yield 0.16; chip(4); yield 0.05; f().tween(0.2, (k) => { cut = 1 - k; }); yield 0.21; if (i === 2) me.feel("sly"); }
    if (late) { you = true; me.feel("wonder"); yield 0.42; }
    chip(10); bird_ = true; me.feel(late ? "bright" : "proud"); yield 1.8; gone = this.t - this.from; me.feel("glad"); yield 0.42; this.live = null; this.tidy(); yield 0.6;
  }
  /** He rubs them, blows into them, rubs them again; and then the two warm hands go where it is nicest, on his cheeks. */
  private *warm(): Script {
    const { me } = this.h; let blow = 0, cosy = 0, next = 0, want = 0; me.feel("calm");
    this.each((t, dt) => {
      const on = soft(t / 0.35), quick = Math.min(1, dt * 8); blow += ((want === 1 ? 1 : 0) - blow) * quick; cosy += ((want === 2 ? 1 : 0) - cosy) * quick; const rub = Math.sin(t * 18) * 0.026 * (1 - blow) * (1 - cosy), e = me.eye, y = 0.08 + blow * (e.y - 0.135 - 0.08); me.bend("chest", 0, 0, t < 1.2 ? 0.014 * Math.sin(t * 44) : 0, 40);
      for (const q of SIDES) { const x = q === "L" ? 1 : -1; this.by(x * (0.012 + 0.016 * blow), (y + x * rub) * on, 0.19 + 0.012 * blow + x * rub * 0.5, W); me.hand(q, W.lerp(this.brow(x * 0.066, -0.112, -0.004), soft(cosy)), 1, 15); me.close(q, 0.12 + 0.3 * blow); }
      me.bend("shoulderL", 0, 0, 0.18 + 0.1 * cosy, 8); me.bend("shoulderR", 0, 0, -0.18 - 0.1 * cosy, 8); me.bend("spine", 0.05 + 0.05 * blow - 0.04 * cosy, 0, 0.05 * cosy * Math.sin(t * 3.4), 8); me.bend("head", 0.06 * blow, 0, cosy * (0.1 + 0.06 * Math.sin(t * 3.4)), 8);
      me.face.say.to = blow > 0.7 ? 0.3 : 0; if (blow > 0.85 && (next -= dt) < 0) { next = 0.2; this.dust.puff(this.brow(0, -0.055, 0.06), { n: 2, out: 0.09, up: 0.06, size: 0.026, secs: 0.75, rise: 0.09, colours: BREATH }); }
    });
    yield 1.2; want = 1; me.feel("sleep"); yield 1.05; want = 0; me.feel("glad"); yield 0.75; want = 2; me.feel("sleep"); this.h.voice?.("mmm"); yield 1.5; this.live = null; this.tidy(8); me.feel("glad"); yield 0.75;
  }
  /** Eyes shut, from one foot to the other, a toe that counts, and notes that go up. */
  private *hum(): Script {
    const { me, stage } = this.h, notes: { s: Solid; at: Vector3; born: number; way: number }[] = [], tint = ["#ffe08a", "#ffc0cf", "#fff3d6"]; let n = 0; me.feel("sleep"); this.h.voice?.("hum");
    this.each((t) => {
      const k = soft(t / 0.5) * (1 - soft((t - 4.7) / 0.5)), beat = t * 1.9, a = k * Math.sin(beat * Math.PI), e = me.eye; me.bend("spine", 0.02, 0, a * 0.08, 9); me.bend("chest", 0, 0, a * 0.05, 9); me.bend("neck", 0, 0, -a * 0.07, 9); me.bend("head", 0.02 + 0.04 * Math.abs(a), a * 0.06, -a * 0.13, 9); me.bend("shoulderL", 0, 0, 0.05 * k + a * 0.05, 9); me.bend("shoulderR", 0, 0, -0.05 * k + a * 0.05, 9); me.attend.to = 1 - 0.75 * k; me.bend("footR", beat % 1 < 0.42 && k > 0.5 ? -0.38 : 0, 0, 0, 24); me.face.say.to = 0.1 * k * Math.abs(Math.sin(beat * 2.1));
      if (t > 0.7 + n * 0.86 && n < 4) { const i = n++; notes.push({ s: this.take(sign(stage, (q) => note(q, i % 2 === 1, tint[i % 3]!), 1.1)), at: this.by(-0.12, e.y + 0.02, 0.18, new Vector3()), born: t, way: i % 2 ? 1 : 0.62 }); }
      for (const q of notes) { const l = (t - q.born) / 1.8; if (l >= 1) { this.drop(q.s); continue; } const o = 1 - (1 - l) ** 2, r = q.s.root; r.position.set(q.at.x - 0.27 * q.way * o + 0.03 * Math.sin(l * 9), q.at.y + 0.34 * o, q.at.z); r.rotation.set(0, 0.2, 0.22 * Math.sin(l * 8 + q.way * 4)); r.scale.setScalar(Math.max(0.01, 1.5 * Math.min(1, l * 5) * clamp((1 - l) / 0.25))); }
    });
    yield 4.75; me.feel("glad"); yield 0.7;
  }
  /** It comes out of the evening, goes round him, and sits down on his nose. That tickles. */
  private *firefly(): Script {
    const { me } = this.h, light = this.spark(), p = light.root.position, from = this.by(-0.75, 0.72, 0.35, new Vector3()), nose = new Vector3(), off = new Vector3(); let away = 1e9, wipe = 1e9; me.feel("wonder");
    this.each((t) => {
      const e = me.eye, l = t - away, k = clamp(t / 2.5), a = 3.6 + k * 7.2, r = 0.34 * (1 - k * 0.35), sit = soft((t - 2.15) / 0.4); nose.copy(this.brow(0, -0.012, 0.034));
      // Once round his head and a half, always before him or well above him, lower and lower; then away over his head.
      if (l < 0) { this.by(0, 0.42, 0); V.set(V.x + Math.cos(a) * r, V.y + 0.12 + 0.1 * Math.sin(t * 3.1), V.z + 0.18 + 0.1 * Math.sin(a)); p.lerpVectors(from, V, soft(t / 0.9)).lerp(nose, sit); p.y += (1 - sit) * 0.012 * Math.sin(t * 23); off.copy(p); if (sit > 0.9) { const w = clamp((t - 3) / 0.3); me.bend("head", 0.05, w * 0.05 * Math.sin(t * 24), w * 0.05 * Math.sin(t * 21), 22); } } else p.set(off.x + 0.55 * l + 0.08 * Math.sin(l * 17), off.y + 0.9 * l + 0.06 * Math.sin(l * 13), off.z);
      light.root.visible = l < 1.6; light.root.rotation.y = me.root.rotation.y + (1 - sit) * 1.4 * Math.sin(t * 5); light.pulse((0.72 + 0.28 * Math.sin(t * 6.2)) * (l < 0 ? 1 - 0.72 * sit : 1)); /* near to a face its light is small, or nobody sees who sits there */ if (l > 0.95) this.sees = null; else this.at(l < 0 && sit > 0.9 ? this.by(0, e.y - 0.2, 0.55) : p);
      if (t > wipe) { const q = t - wipe; const on = q < 0.62; me.hand("R", on ? this.brow(-0.006 + 0.016 * Math.sin(q * 16), -0.092, 0.034) : null, 1, on ? 16 : 9); me.close("R", on ? 0.7 : 0); me.bend("armR", 0, 0, on ? -0.5 : 0, 12); }
    });
    yield 3.2; me.feel("hurt"); me.bend("chest", -0.08, 0, 0, 7); me.bend("neck", -0.14, 0, 0, 7); me.face.say.to = 0.55; this.h.voice?.("sneeze", 0.45); yield 0.45;
    // And there it is.
    away = this.t - this.from; me.face.say.to = 1; for (const [b, x] of [["spine", 0.26], ["chest", 0.16], ["neck", 0.18], ["head", 0.24]] as const) me.bend(b, x, 0, 0, 26); me.bend("shoulderL", 0, 0, 0.2, 22); me.bend("shoulderR", 0, 0, -0.2, 22); this.dust.puff(nose, { n: 8, out: 0.2, up: 0.03, size: 0.03, secs: 0.45, colours: BREATH }); yield 0.2; me.face.say.to = 0; for (const b of BENT) me.bend(b, 0, 0, 0, 9); yield 0.18; me.feel("shock"); yield 0.75;
    me.feel("glad"); wipe = this.t - this.from; yield 0.8; me.feel("glad"); yield 0.7;
  }
  private spark() {
    const { air } = this.h.stage, root = new Group(), who = thing(this.h.stage, fly, 0.7), a = glow(air, "#f4ffc0", 0.017, { hard: 6 }), b = glow(air, "#c8f06a", 0.085, { flicker: 0.3, hard: 1.8 }), much = (m: Mesh) => (m.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch; root.add(b, a, who.root); who.root.scale.setScalar(1.15);
    this.take({ root, gone: () => { root.removeFromParent(); who.gone(); for (const m of [a, b]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); } } }); return { root, pulse: (k: number) => { much(a).value = 0.6 + 0.4 * k; much(b).value = k; } };
  }
  /** Both arms over his head, and a mouth as wide as it goes. */
  private *yawn(): Script {
    const { me } = this.h; me.feel("sleepy"); void me.play("stretch", { soft: 0.3 }); this.h.voice?.("yawn"); this.each((t) => { const k = soft((t - 0.62) / 0.4) * (1 - soft((t - 1.95) / 0.35)); me.face.say.to = k; me.bend("neck", -0.12 * k, 0, 0, 7); me.bend("head", -0.16 * k, 0, 0.06 * k, 7); me.bend("chest", -0.06 * k, 0, 0, 7); me.attend.to = 1 - 0.8 * k; });
    yield 0.6; me.feel("sleep"); yield 1.6; me.feel("sleepy"); yield 0.5; this.live = null; me.attend.to = 1; me.play("idle", { soft: 0.28 }); for (const x of [0.14, -0.14, 0.07, 0]) { me.bend("head", 0, x, 0, 24); yield 0.1; } me.feel("glad"); yield 0.7;
  }
  /** A hand over his eyes: what is it like over there, and over there? */
  private *look(): Script {
    const { me } = this.h; let side = -1; me.feel("firm");
    // Always the hand that is further from us, its elbow out: the near one would hide his face.
    this.each((t) => {
      this.at(V.set(side * 3, 0.95, 2.2)); this.yaw = side < 0 ? -0.55 : 0.55; me.root.updateMatrixWorld(); me.bend("spine", 0.09, 0, 0, 7); me.bend("chest", 0.05, 0, 0, 7);
      for (const q of SIDES) { const x = q === "L" ? 1 : -1, on = x === side; me.bend(`arm${q}`, 0, 0, on ? x * 1.25 : 0, 9); me.hand(q, on ? this.brow(x * 0.03, 0.036, 0.05 + 0.004 * Math.sin(t * 3)) : null, soft(t / 0.35), on ? 13 : 8); me.close(q, on ? 0.12 : 0); }
    });
    yield 1.4; me.feel("wonder"); side = 1; yield 1.6; this.live = null; this.tidy(); me.feel("glad"); yield 0.75;
  }
}
