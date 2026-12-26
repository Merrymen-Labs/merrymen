/**
 * HIS TOYS: what a finger can do with him. He is answered to at once, with his whole body: first the eyes, then the face,
 * then the weight of him. What a gesture means is worked out in `finger.ts`, where he is and how he falls in `puppet.ts`;
 * here is what he does about it.
 *
 * Nothing in here touches money, counts anything or promises anything. Something that really happened always goes first:
 * whatever he is being played with, he is home within a third of a second (`home`), and nothing begins while the page has
 * not said that it may (`may`).
 */
import { Group, Mesh, Vector3 } from "three";
import { SMALL } from "../voice/small";
import type { Utter } from "../voice/types";
import type { Actor, Side } from "./actor";
import type { ToyName, ToyNews } from "./api";
import type { Mood } from "./face";
import { Film, type Script } from "./film";
import { Patience, Reader, type Means, type Zone } from "./finger";
import { Puffs, Trail } from "./fx";
import { BED } from "./idle";
import type { Move } from "./moves";
import { glow } from "./paper";
import { Puppet } from "./puppet";
import { ground } from "./scenery/land";
import type { Shot, Stage } from "./stage";
import { acorn, dance, dizzy, race, walk, type Kit } from "./tricks";
import type { Solid } from "./trinkets";
import { clamp } from "./turn";

export type Host = {
  readonly me: Actor; readonly stage: Stage;
  /** Where he stands when nobody plays with him, and how that is looked at. */
  stand(): { at: [number, number, number]; yaw: number }; shot(): Shot; wide(): boolean; calm(): boolean;
  /** The oak is under this finger; and where its crown is. */
  oak(x: number, y: number): boolean; tree(): Vector3 | null;
  sound(name: string): void; /** What he lets out himself, without a word: a laugh, a yell. */ voice?(name: Utter): void; news(n: ToyNews): void; /** Somebody begins: whatever he was doing by himself is over. */ free?(): void; /** He is his own again. */ over(): void; /** The clock on the wall, in seconds: a gesture is as long as it was, however slow the pictures are. */ now?(): number;
};
type Doing = ToyName | "tired" | "touched";
const V = new Vector3(), W = new Vector3(), N = new Vector3(), TOP = new Vector3(0, 0.075, 0.02);
/** Every bone a toy may bend, so that all of them can be let go at once. */
const BENT = ["spine", "chest", "upperChest", "neck", "head", "thighL", "thighR", "shinL", "shinR", "footL", "footR", "shoulderL", "shoulderR", "armL", "armR"] as const;
/** What can be begun, and what he is asked for by name. The page has a word for each of them. */
export const TOYS: readonly ToyName[] = ["poke", "stroke", "tickle", "lift", "throw", "circle", "clap", "walk", "race", "acorn"];

export class Toys {
  /** What a finger may do now; null while anything serious is on the page. */
  may: "all" | "poke" | null = null;
  /** He is not his own: where he is, is decided in here. */
  own = false;
  /** What he looks at while he is played with; null leaves his eyes to the world. */
  readonly sees = new Vector3(); eyes = false;
  private what: Doing | null = null; private readonly body: Puppet; private readonly read = new Reader(); private readonly patience = new Patience(); private t = 0;
  /** What the same toy means while it is still going on; whether it is running out by itself, so that a finger may begin anew; whether its end was told. */
  private more: (() => void) | null = null; private easy = false; private said = false;
  private film: Film | null = null; private live: ((dt: number) => void) | null = null;
  private readonly dust: Puffs; private readonly fly: Group; private readonly tail = new Trail("#fff1c2", 0.011, 17);
  /** The finger: where on the page, how long it still counts, whether it is down. A small light stands in for it when somebody asked by a word. */
  private readonly f = { x: 0, y: 0, left: 0, down: false, led: false, /** It also speaks while nothing is pressed: a mouse. */ mouse: false, /** So long nothing was heard of it. */ mute: 0 }; private readonly at = new Vector3(); private readonly go = new Vector3(); private had = false; private over: Zone = "far";
  private pokes = 0; private poked = -9; private waiting: (() => void) | null = null; private side = 1; private moved = false; private depth = 0;

  /** What the longer toys have brought with them, and what he looks at while one of them goes on. */
  private readonly things = new Set<Solid>(); private looks: Vector3 | null = null; private readonly kit: Kit;
  constructor(private readonly h: Host) {
    const { me, stage } = h, kind = me.body.name; this.body = new Puppet(me.root, ground, kind === "wren" ? new Vector3(0, 0.56, -0.07) : new Vector3(0, 0.39, -0.06));
    this.dust = new Puffs(stage.air, 44); this.fly = new Group(); const a = glow(stage.air, "#fff3c4", 0.02, { hard: 6 }), b = glow(stage.air, "#ffcf6b", 0.085, { flicker: 0.4, hard: 1.8 }); this.fly.add(b, a); this.fly.visible = false; stage.scene.add(this.dust.mesh, this.fly, this.tail.mesh);
    this.body.landed = (fast) => this.landed(fast);
    this.kit = {
      h, body: this.body, dust: this.dust, each: (f) => { const t0 = this.t; this.live = f && ((dt) => f(this.t - t0, dt)); }, take: (s) => { this.things.add(s); stage.scene.add(s.root); return s; }, drop: (s) => { if (this.things.delete(s)) s.gone(); }, look: (p) => { this.looks = p; }, lead: (path) => this.lead(path), unlead: () => this.unlead(),
      easy: () => { this.easy = true; this.more = null; }, told: () => this.told(), back: () => this.back(), breath: () => this.breath(), puff: (n, out) => this.puff(n, out), loose: (w = 12) => { for (const b of BENT) me.bend(b, 0, 0, 0, w); for (const q of ["L", "R"] as const) { me.hand(q, null, 1, w); me.close(q, 0); } me.attend.to = 1; me.face.say.to = 0; this.body.flat.to = this.body.tx.to = this.body.tz.to = 0; },
    };
  }
  dispose() { this.film?.end(); this.film = null; this.live = null; this.give(); for (const m of [this.dust.mesh, this.tail.mesh, ...this.fly.children] as Mesh[]) { m.removeFromParent(); m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); } this.fly.removeFromParent(); }
  private get big() { return this.h.me.body.name === "john"; }

  // ── the finger ────────────────────────────────────────────────────────
  private wall() { return this.h.now?.() ?? performance.now() / 1000; }
  finger(kind: "down" | "move" | "up" | "off", x: number, y: number, t = this.wall()) {
    const f = this.f; f.mute = 0; if (kind !== "off") { f.x = x; f.y = y; f.left = 2.5; } if (kind === "down") { f.down = true; const held = f.led && this.body.mode === "held"; this.unlead(); if (held) this.letGo(null); /* the small light had him: it lets go when a real finger comes */ } if (kind === "move" && !f.down) f.mouse = true;
    // A finger that is lifted is gone: he looks after it for a moment, and then at you. A mouse is still there.
    if (kind === "up" || kind === "off") { f.down = false; if (!f.mouse) f.left = 0.5; } if (!this.may) { this.read.off(); return; }
    this.over = this.zone(x, y); if (!this.read.down || kind === "down") this.base.copy(this.own ? V.copy(this.body.p).setY(this.body.floor + 0.5) : this.h.me.root.position); const u = this.unit, m = this.h.stage.onPage(V.copy(this.base)), X = (x - m.x) / u, Y = (m.y - y) / u, means = kind === "down" ? this.read.press(t, X, Y, this.over) : kind === "move" ? this.read.move(t, X, Y, this.over) : kind === "up" ? this.read.release(t) : this.read.off(); if (means) this.hear(means, t);
  }
  private get unit() { return this.h.stage.unit; }
  /** What a gesture is measured from: where he stood when it began, or it would change its meaning by moving him. */
  private readonly base = new Vector3();
  private zone(x: number, y: number): Zone {
    const { me, stage } = this.h, u = this.unit; me.root.updateMatrixWorld(); let q = stage.onPage(me.head.localToWorld(V.copy(TOP))); if (Math.hypot((x - q.x) / u / 0.17, (y - q.y) / u / 0.2) < 1) return "head";
    q = stage.onPage(V.copy(me.root.position)); const bx = (x - q.x) / u, by = (q.y - y) / u, near = this.t - this.poked < 1.6 ? 0.46 : 0.21; /* he has just jumped away: a near miss is one too */ if (Math.abs(bx) < near && by > -0.56 && by < 0.34) return "body"; if (by > -0.2 && this.h.oak(x, y)) return "oak"; /* the crown and the trunk: what lies at its foot is ground to walk on */ return by > 0.42 ? "sky" : Math.abs(bx) < 0.4 ? "near" : "far";
  }
  /** Where the finger is in the world, on a plane that stands before him. */
  private ray(z: number, out: Vector3) { const s = this.h.stage, r = s.rect; out.set(((this.f.x - r.x) / r.w) * 2 - 1, 1 - ((this.f.y - r.y) / r.h) * 2, 0.5).unproject(s.cam).sub(s.cam.position); return out.multiplyScalar((z - s.cam.position.z) / out.z).add(s.cam.position); }
  private feel(dt: number) {
    if (this.lights) this.led.copy(this.lights(this.t - this.ledAt)); const { me } = this.h, f = this.f, root = me.root.position; /* A page that begins to scroll takes the finger away and never says so. */ if (f.down && this.may !== "all" && (f.mute += dt) > 1) f.down = false; if (!f.led) { if (!f.down) f.left -= dt; if (f.left > 0) this.ray(root.z + 0.15, N); } else N.copy(this.led); const on = f.led || f.left > 0;
    if (on && this.had && dt > 0) this.go.lerp(V.copy(N).sub(this.at).divideScalar(dt).clampLength(0, 5), 1 - Math.exp(-dt * 22)); else if (!on) this.go.set(0, 0, 0); if (on) this.at.copy(N); this.had = on;
    this.eyes = on; if (on) { if (f.led) this.sees.copy(N).setZ(root.z + 0.5); else this.ray(root.z + 0.5, this.sees); }
    // What a toy wants him to look at goes before the finger, and he looks where you see it, not where it is.
    if (this.looks) { const c = this.h.stage.cam.position; V.copy(this.looks).sub(c); if (V.z < -0.05) { this.eyes = true; this.sees.copy(V).multiplyScalar((root.z + 0.5 - c.z) / V.z).add(c); } }
    // His hair and his hood feel it too, also when it only passes.
    me.brush = on && this.what !== "lift" ? { at: this.at, along: V2.copy(this.h.stage.cam.position).sub(this.at).normalize(), go: G2.copy(this.go).clampLength(0, 2.4), r: 0.1 } : null;
  }
  private hear(m: Means, t: number) {
    if (this.h.calm() && m !== "press" && m !== "leave" && m !== "tap" && m !== "drop") { const n = m as string; if ((TOYS as readonly string[]).includes(n)) this.begin(n as ToyName); return; }
    switch (m) {
      case "press": if (!this.h.calm()) this.touched(t); return;
      case "leave": this.leave(); return;
      case "poke": this.begin("poke"); return;
      case "drop": case "throw": if (this.what !== "lift") return; if (this.big) this.leave(); else this.letGo(m === "throw" ? this.read.speed(t) : null); return;
      case "tap": return;
      default: if ((TOYS as readonly string[]).includes(m)) this.begin(m as ToyName);
    }
  }

  // ── beginning and ending ──────────────────────────────────────────────
  /** The same by a word. A small light does what a finger would. */
  start(name: ToyName): boolean { if (!this.may || !TOYS.includes(name)) return false; if (this.f.down) return false; return this.begin(name, true); }
  private begin(name: ToyName, led = false): boolean {
    if (!this.may || (this.may === "poke" && name !== "poke")) return false; const { h } = this; if (this.patience.tired(name, this.t)) { this.refuse(name); return false; }
    if (h.calm()) { this.calmly(name); return true; } if (this.what === name && this.more) { this.more(); return true; } if (this.out) { this.next = name; return true; }
    this.take(); this.loose(); this.what = name; this.said = false; this.f.led = led; if (name !== "throw" || this.big) this.tell("on", this.big && name === "throw" ? "lift" : name);
    if (name === "poke") this.poke(led); else if (name === "stroke") this.stroke(led); else if (name === "tickle") this.tickle(led); else if (name === "lift" || name === "throw") { if (this.big) this.lifted(led); else this.lift(led, name === "throw"); }
    else {
      // Asked for once more while it goes on: it is still going on. Only for a walk another place is another walk.
      if (name !== "walk") this.more = () => {}; const k = this.kit, x = this.at.x - this.body.p.x; this.side = -this.side; this.run(name === "acorn" ? acorn(k, led) : name === "circle" ? dizzy(k, led) : name === "clap" ? dance(k) : name === "race" ? race(k, led ? this.side : x) : walk(k, ...this.there(led)));
    }
    return true;
  }
  /** Nobody can see him: he is running round the hill. What is asked for now he does when he is back. */
  private get out() { const s = this.h.stage; return this.own && Math.abs(this.body.p.x - s.cam.position.x) > s.half(this.body.p.z) + 0.12; }
  private next: ToyName | null = null;
  private take() { if (!this.own) { this.h.free?.(); this.own = true; this.body.take(); } }
  /** Whatever the last toy had borrowed goes back. He keeps his place and his speed. */
  private loose() {
    this.film?.end(); this.film = null; this.live = null; this.more = this.waiting = this.next = null; this.easy = false; const { me } = this.h; for (const b of BENT) me.bend(b, 0); for (const s of ["L", "R"] as const) { me.hand(s, null); me.close(s, 0); } if (me.above) void me.also(null, "arms", { soft: 0.14 });
    me.attend.to = 1; me.tug = null; me.face.say.to = 0; this.body.flat.to = 0; this.body.tx.to = this.body.tz.to = 0; this.unlead(); this.looks = null; for (const s of this.things) s.gone(); this.things.clear();
  }
  /** The place on the ground that was tapped, as far as he goes for a tap: never out of the picture, never into the tent, never onto a flower. By a word it is one side, then the other. */
  private there(led: boolean): [number, number] {
    const s = this.h.stage, c = s.cam.position, half = s.half(0) - 0.17; if (led) return this.beside(clamp(this.side * 0.62, -half, half), 0.04);
    this.ray(0, V); const x = clamp(V.x, c.x - half, c.x + half); V.sub(c); const l = V.y < -1e-3 ? (this.body.floor - c.y) / V.y : 0; return this.beside(x, l > 0 ? clamp(c.z + V.z * l, -0.3, 0.22) : 0);
  }
  private beside(x: number, z: number): [number, number] { return Math.hypot(x - BED[0], z - BED[1]) < 0.17 ? [x, BED[1] - 0.2] : [x, z]; }
  private run(script: Script) { this.film = new Film(script, 16); }
  /** This toy is over: he goes back to where he stood, if he is not there. From here on a finger may begin anew. */
  private *back(): Script {
    const { h, body } = this, s = h.stand(), me = h.me; this.unlead(); this.easy = true; if (this.moved) { this.moved = false; h.stage.look({ ...h.shot(), eager: 3.4 }); } const far = Math.hypot(s.at[0] - body.p.x, s.at[2] - body.p.z);
    if (far > 0.03) { const run = far > 0.7, gait: Move = run ? "jog" : "walk", x = s.at[0] - body.p.x, z = s.at[2] - body.p.z; body.go(s.at[0], s.at[2], me.pace(gait) * (run ? 1 : 1.25)); if (far > 0.34) body.yawTo = Math.atan2(x, Math.max(z, 0.02) + far * 0.55); me.play(gait, { soft: 0.16, speed: run ? 1 : 1.25 }); yield () => body.mode !== "go"; }
    body.yawTo = s.yaw; me.play("idle", { soft: 0.2 }); yield 0.18;
  }
  private tell(is: ToyNews["is"], toy = this.what as ToyName) { this.h.news(this.big ? { toy, is, big: true } : { toy, is }); }
  /** What there is to say about it when it is over; said once, at the moment that suits it. */
  private told() { const n = this.what; if (this.said || !n || n === "tired" || n === "touched") return; this.said = true; this.tell("over"); }
  private leave() { this.waiting?.(); if (this.what === "touched") { this.loose(); this.what = null; } }
  /** Given back to himself, exactly where he stands by himself. */
  give() { this.uncalm(); if (this.own) { this.loose(); this.own = false; this.body.give(); this.what = null; if (this.moved) { this.moved = false; this.h.stage.look(this.h.shot()); } } const g = this.gone; this.gone = null; g?.ok(); }
  /** Something real has happened: everything is let go, and he is home before it begins. Whoever asks twice waits for the same thing. */
  leaveAll(): Promise<void> {
    this.read.off(); if (this.gone) return this.gone.all; this.uncalm(); if (!this.own) return Promise.resolve(); const s = this.h.stand(); this.loose(); this.what = null; this.body.home(V.set(...s.at), s.yaw); this.h.me.play("idle", { soft: 0.1 }); if (this.moved) { this.moved = false; this.h.stage.look({ ...this.h.shot(), eager: 9 }); }
    let ok!: () => void; const all = new Promise<void>((r) => { ok = r; }); this.gone = { left: 0.27, all, ok }; return all;
  }
  private gone: { left: number; all: Promise<void>; ok: () => void } | null = null;

  step(dt: number) {
    this.t += dt; this.feel(dt); this.dust.step(dt); this.h.me.root.updateMatrixWorld(); if (this.fly.visible) this.fly.position.copy(this.led).setZ(this.led.z + 0.05); this.tail.step(this.fly.visible ? this.fly.position : null, this.h.stage.cam.position); this.calmed?.(dt);
    if (this.gone) { this.body.step(dt); if ((this.gone.left -= dt) <= 0) this.give(); return; }
    const now = this.wall(), m = this.may ? this.read.tick(now) : null; if (m) this.hear(m, now);
    // On a page that scrolls, a finger that begins to scroll never says that it has left.
    if (this.what === "touched" && this.may === "poke" && this.t - this.touchedAt > 0.6) this.leave(); if (!this.own) return;
    const w = this.what, film = this.film; film?.step(dt); if (film && this.film === film && film.over) this.film = null; this.live?.(dt); this.body.step(dt);
    if (w && w !== "tired" && w !== "touched" && this.what === w && this.patience.spend(w, dt, this.t)) { this.enough(w); return; } if (this.next && !this.out) { const n = this.next; this.next = null; this.begin(n, true); return; }
    if (this.film || this.live) return; if (this.what && this.what !== "touched") { this.told(); this.what = null; }
    if (this.what || !this.body.still) return; const s = this.h.stand().at, self = this, far = Math.hypot(s[0] - this.body.p.x, s[2] - this.body.p.z); if (far > 0.03) this.run((function* (): Script { yield* self.back(); })()); else if (far > 1e-4) this.body.ease(s[0], s[2]); else { this.give(); this.h.over(); }
  }

  // ── he has had enough ─────────────────────────────────────────────────
  private enough(n: ToyName) { const { h, body } = this; this.read.off(); this.loose(); this.what = "tired"; h.voice?.("nuh"); h.news({ toy: n, is: "tired" }); const self = this; if (body.mode === "held") body.fly(0, 0, 0); this.run((function* (): Script { yield () => body.mode !== "air"; yield* self.back(); yield* self.arms(2.4); })()); }
  private refuse(n: ToyName) { const { h } = this; h.voice?.("nuh"); h.news({ toy: n, is: "no" }); if (h.calm() || this.what) return; this.take(); this.what = "tired"; const self = this; this.run((function* (): Script { yield* self.arms(1.3); })()); }
  private *arms(secs: number): Script { const me = this.h.me; me.feel("firm"); me.play("fold", { soft: 0.16 }); me.bend("head", -0.06, 0, 0.06); yield secs * 0.45; me.feel("cross"); yield secs * 0.35; me.feel("sly"); yield secs * 0.2; me.bend("head", 0); me.play("idle", { soft: 0.22 }); yield 0.1; }
  /** For whoever wants less movement: a face and one small, slow pose. He stays where he is, and says so instead of crying out. */
  private calmly(n: ToyName) {
    const { me } = this.h, w = 4.5, big = this.big, tell = (is: "on" | "over") => this.h.news(big && n === "lift" ? { toy: n, is, big: true, still: true } : { toy: n, is, still: true }), belly = (x: number) => me.root.localToWorld(V.set(x, 0.06, 0.13)), hood = me.body.name === "wren" ? "tip" : "hood"; this.uncalm(); let left = 1.9;
    if (n === "poke") { me.feel("wonder"); me.bend("spine", -0.07, 0, 0.05, w); me.bend("head", 0.03, 0, -0.08, w); }
    else if (n === "stroke") { me.feel("sleep"); me.bend("neck", 0.05, 0, -0.1, w); me.bend("head", 0.08, 0, -0.14, w); me.bend("shoulderL", 0, 0, 0.1, w); me.bend("shoulderR", 0, 0, -0.1, w); }
    else if (n === "tickle") { me.feel("laugh"); me.bend("spine", 0.2, 0, 0, w); me.bend("head", -0.12, 0, 0.08, w); me.bend("shoulderL", 0, 0, 0.16, w); me.bend("shoulderR", 0, 0, -0.16, w); for (const q of ["L", "R"] as const) me.hand(q, belly(q === "L" ? 0.03 : -0.03), 1, w); }
    else if (n === "lift" && !big) { me.feel("worry"); me.bend("shoulderL", 0, 0, 0.2, w); me.bend("shoulderR", 0, 0, -0.2, w); me.bend("head", 0.05, 0, 0, w); const up = me.head.getWorldPosition(new Vector3()).add(V.set(0, 0.7, 0)); this.calmPull = (k) => { me.tug = { of: hood, at: up, much: 0.75 * k }; }; }
    else if (n === "circle") { me.feel("sleepy"); const o = new Vector3(); me.bend("neck", 0.04, 0, 0.05, w); this.calmPull = (k) => { me.hand("L", me.head.localToWorld(o.set(0.05, 0.03, 0.085)), k, w); }; }
    else if (n === "clap") { me.feel("bright"); let t = 0; this.calmPull = (k, dt) => { t += dt; me.bend("head", k * 0.075 * (1 - Math.cos(t * 4.2)), 0, k * 0.05 * Math.sin(t * 2.1), 9); }; }
    else if (n === "acorn" || n === "walk") { me.feel(n === "walk" ? "think" : "wonder"); const s = this.h.stage, far = n === "acorn" ? this.h.tree() : null, x = me.root.position.x; this.looks = far ?? new Vector3((this.had && !this.f.led ? this.at.x : x + 0.8) * 1.4, me.root.position.y + 0.1, me.root.position.z - 0.6); me.bend("head", -0.05, clamp((this.looks.x - s.cam.position.x) * 0.12, -0.2, 0.2), 0, w); }
    else { me.feel("sly"); void me.also("fold", "arms", { soft: 0.4 }); me.bend("head", 0, 0, 0.06, w); }
    if (SMALL[n]) this.h.voice?.(SMALL[n]); tell("on"); this.patience.spend(n, 2, this.t);
    this.calmed = (dt) => { left -= dt; this.calmPull?.(clamp((1.9 - left) / 0.5) * clamp(left / 0.4), dt); if (left > 0) return true; this.uncalm(); me.feel("glad"); tell("over"); return false; };
  }
  private calmPull: ((k: number, dt: number) => void) | null = null;
  private uncalm() { if (!this.calmed) return; this.calmed = this.calmPull = this.looks = null; const { me } = this.h; for (const b of BENT) me.bend(b, 0, 0, 0, 4.5); for (const q of ["L", "R"] as const) me.hand(q, null, 1, 4.5); me.tug = null; if (me.above) void me.also(null, "arms", { soft: 0.4 }); }
  /** Somebody plays with him, or he still holds the small pose of it. */
  get busy() { return this.own || this.calmed !== null; }
  private calmed: ((dt: number) => boolean) | null = null;

  // ── poke ──────────────────────────────────────────────────────────────
  private touchedAt = -9;
  /** The finger is on him: he gives way in the same instant, before anybody knows what it wants. */
  private touched(t: number) {
    const { me } = this.h, { body } = this; if (this.out || (this.what && this.what !== "touched" && !this.easy)) return; this.touchedAt = this.t; if (this.t - this.poked > 2.4) this.pokes = 0;
    if (this.pokes >= 2) { this.take(); this.loose(); this.what = "poke"; this.said = false; this.catchIt(); return; }
    this.take(); this.loose(); if (body.mode === "go" || body.mode === "slide") body.stand(); this.what = "touched"; void t; if (me.playing !== "idle") me.play("idle", { soft: 0.12 }); me.feel(this.over === "head" ? "wonder" : "worry"); body.flat.v += 1.1;
    this.live = () => { const s = this.press(); body.tz.w = body.tx.w = 19; body.tz.to = s * 0.085; body.tx.to = -0.055; me.bend("spine", -0.05, 0, s * 0.07, 14); me.bend("head", 0.02, 0, -s * 0.05, 14); body.flat.to = 0.022; };
  }
  /** On which side of him the finger is: 1 to your right. */
  private press() { return clamp((this.at.x - this.h.me.root.position.x) / 0.13, -1, 1); }
  private poke(led: boolean) {
    const { body } = this; if (led) { if (this.t - this.poked > 6) this.pokes = 0; this.side = -this.side; this.led.set(body.p.x + this.side * 0.12, body.floor + 0.6, body.p.z + 0.2); this.lead(); if (this.pokes >= 2) { this.catchIt(); return; } }
    this.hop(this.press() || this.side, led ? "body" : this.over === "head" ? "head" : this.low() ? "boots" : "body");
  }
  /** The finger is at his boots. */
  private low() { return this.at.y < this.body.floor + 0.2; }
  /** Every place answers in its own way: his body jumps back, his head is held with both hands, his boots go up as if the ground were hot. */
  private hop(s: number, where: "head" | "body" | "boots") {
    const { me } = this.h, { body, h } = this, n = ++this.pokes, self = this; let again = false; this.poked = this.t; this.more = () => { again = true; me.feel("shock"); }; this.easy = false;
    // Never out of the picture: from its edge he jumps back towards the middle.
    const x = body.p.x - h.stand().at[0]; if (-s * x > 0.2) s = -s;
    this.run((function* (): Script {
      if (where === "head") { yield* self.bonk(); }
      else {
        me.feel("shock"); h.sound("cloth"); h.voice?.(where === "boots" ? "oh" : n > 1 ? "huh" : "hm"); body.flat.v = -4; if (where === "boots") { me.play("air", { soft: 0.05, from: 0.1, again: true }); body.fly(s * -0.16, 2.35, -0.3); body.tz.v = -s * 1.4; } else { me.play("startle", { soft: 0.05, from: 0.1, speed: 1.3, again: true }); body.fly(-s * 0.5, 1.6, -0.75); }
        yield () => body.mode !== "air"; self.unlead(); if (where === "boots") me.play("idle", { soft: 0.1 }); me.feel("wonder");
      }
      if (!again) yield 0.16; self.poked = self.t; if (again) { if (self.pokes >= 2) self.catchIt(); else self.hop(self.press() || -s, where); return; }
      self.easy = true; yield 0.2; me.feel(n > 1 ? "cross" : "sly"); self.told(); yield 0.26; yield* self.back(); me.feel(n > 1 ? "firm" : "glad"); yield 0.15;
    })());
  }
  /** On the head: both hands go there, and he makes himself small. */
  private *bonk(): Script {
    const { me } = this.h, { body } = this; this.h.sound("wood"); this.h.voice?.("ow"); me.feel("hurt"); me.attend.to = 0.2; body.flat.v = 5.5; body.flat.to = 0.05; body.tz.v += -this.press() * 1.2; const c = new Vector3(), from = this.t; me.bend("spine", 0.14, 0, 0, 16); me.bend("neck", 0.1, 0, 0, 16); me.bend("head", 0.16, 0, 0, 16); me.bend("thighL", -0.3, 0, 0, 16); me.bend("shinL", 0.52, 0, 0, 16); me.bend("footL", -0.2, 0, 0, 16); me.bend("thighR", -0.3, 0, 0, 16); me.bend("shinR", 0.52, 0, 0, 16); me.bend("footR", -0.2, 0, 0, 16);
    this.live = () => { const rub = Math.sin((this.t - from) * 17) * 0.012; for (const q of ["L", "R"] as const) { const x = q === "L" ? 1 : -1; me.hand(q, me.head.localToWorld(c.set(x * (0.052 + rub * x), 0.168, 0.03)), 1, 26); } };
    yield 0.62; this.live = null; for (const q of ["L", "R"] as const) me.hand(q, null, 1, 11); for (const b of BENT) me.bend(b, 0, 0, 0, 11); body.flat.to = 0; me.attend.to = 1; this.unlead();
  }
  /** The third one in a row he sees coming: his hand is there first. */
  private catchIt() {
    const { me } = this.h, { h, body } = this, side: Side = this.press() < 0 ? "R" : "L", self = this; this.pokes = 0; this.poked = -9; let held = 0, free = !this.f.down; this.read.kept = !free; this.more = this.waiting = () => { free = true; }; this.easy = false; h.news({ toy: "poke", is: "caught" });
    me.feel("sly"); h.sound("snap"); h.voice?.("chuckle"); body.tz.w = body.tx.w = 16; me.play("idle", { soft: 0.12 });
    this.live = (dt) => {
      held += dt; const s = this.press(); me.hand(side, W.copy(this.at).setZ(body.p.z + 0.27), 1, 30); if (held > 0.09) me.close(side, 1); body.tz.to = -s * 0.05; body.tx.to = 0.05; me.bend("spine", 0.06, 0, -s * 0.05, 14); me.bend("head", 0.05, 0, s * 0.07); if (held > 0.45) me.feel("proud");
      if (held > (free ? 1.05 : 4)) { this.live = null; this.loose(); this.run((function* (): Script { self.easy = true; me.feel("wink"); self.told(); yield 0.7; me.feel("glad"); yield* self.back(); })()); }
    };
  }

  // ── stroke ────────────────────────────────────────────────────────────
  private stroke(led: boolean) {
    const { me } = this.h, { body } = this; let on = 0, off = 0, left = false, purr = 0.2; this.waiting = () => { left = true; }; this.more = () => { left = false; }; if (me.playing !== "idle") me.play("idle", { soft: 0.2 }); me.feel("sleep"); this.h.sound("cloth");
    if (led) this.lead((t) => { const c = this.crown(); if (t > 3.3) left = true; return N.set(c.x + Math.sin(t * 2.3) * 0.13, c.y + 0.035 - Math.abs(Math.sin(t * 2.3)) * 0.035, c.z + 0.12); });
    this.live = (dt) => {
      const c = this.crown(), s = clamp((this.at.x - c.x) / 0.15, -1, 1), near = !left && (this.f.led || this.over === "head" || Math.hypot(this.at.x - c.x, this.at.y - c.y) < 0.24); if (near) { on += dt; off = 0; } else off += dt;
      if (near) {
        // His head goes where the hand goes, a little late, and pushes up against it.
        me.attend.to = 0; me.feel("sleep"); if ((purr -= dt) < 0) { purr = 3.8; this.h.voice?.("mmm"); } const k = clamp(on / 0.5); me.bend("neck", 0.06, 0, -s * 0.13 * k, 6); me.bend("head", 0.09 - Math.abs(s) * 0.03, -s * 0.1 * k, -s * 0.17 * k, 6); me.bend("upperChest", 0.02, 0, -s * 0.05 * k, 5); me.bend("shoulderL", 0, 0, 0.1 * k + s * 0.05, 5); me.bend("shoulderR", 0, 0, -0.1 * k + s * 0.05, 5);
        body.tz.w = body.tx.w = 5; body.tz.z = 0.8; body.tz.to = -s * 0.035; body.flat.w = 8; body.flat.z = 0.8; body.flat.to = 0.012 + 0.01 * Math.sin(on * 5.2);
      } else if (off > 0.16) {
        // The hand is gone: one eye opens, he looks for it, and his head goes on asking for a moment.
        me.attend.to = 1; me.feel(off < 0.5 ? "wonder" : "glad"); me.bend("head", -0.05, 0, -s * 0.08, 6); me.bend("neck", 0, 0, -s * 0.05, 6); me.bend("shoulderL", 0, 0, 0); me.bend("shoulderR", 0, 0, 0); if (off > 1.05 || (left && off > 0.8)) { const self = this; this.loose(); me.feel("wonder"); this.run((function* (): Script { self.easy = true; self.told(); yield 0.7; me.feel("glad"); yield* self.back(); })()); }
      }
    };
  }
  /** The middle of the top of his head, in the world. */
  private crown() { return this.h.me.head.localToWorld(W.set(0, 0.13, 0.0)); }

  // ── tickle ────────────────────────────────────────────────────────────
  private tickle(led: boolean) {
    const { me } = this.h, { body, h } = this; let k = 0, wob = 0, sum = 0, out = false, low = false, still = 0, next = 0, ha = 0, laughs = 0; this.waiting = () => { out = true; }; me.feel("laugh"); if (led) this.lead((t) => { const r = me.root.position; if (t > 2.9) out = true; return N.set(r.x + 0.1 * Math.sin(t * 19) + 0.05, body.floor + 0.6 + 0.05 * Math.sin(t * 7), r.z + 0.17); });
    if (me.playing !== "idle") me.play("idle", { soft: 0.12 });
    this.live = (dt) => {
      const rate = this.go.length(); still = rate > 0.5 && !out ? 0 : still + dt; k += ((still < 0.14 ? 1 : 0) - k) * (1 - Math.exp(-dt * (still < 0.14 ? 14 : 5))); wob += dt * (15 + 5 * k); if (k > 0.4) sum += dt; const s = this.press() || 1, a = Math.sin(wob), b = Math.sin(wob * 0.71 + 1), near: Side = s < 0 ? "R" : "L", other: Side = s < 0 ? "L" : "R";
      if (k > 0.25) { me.feel("laugh"); me.face.say.to = 0.35 + 0.55 * Math.abs(Math.sin(wob * 0.42)); if ((next -= dt) < 0) { next = 0.42; h.sound(low ? "cloth" : "rustle"); } if ((ha -= dt) < 0) { ha = 1.15; h.voice?.(laughs++ ? "laugh" : "giggle"); } }
      if (!low && sum > 1.35) { low = true; me.play("crouch", { soft: 0.2 }); body.flat.v += 1.6; }
      // He bends away from it, his hands come to fend it off, his knees come up one after the other.
      body.tz.w = body.tx.w = 21; body.tz.z = 0.55; body.tz.to = k * (s * 0.12 + a * 0.05); body.tx.to = k * (0.03 + b * 0.04); body.flat.to = k * 0.03 * (1 + b); body.yawTo = h.stand().yaw - k * s * 0.22;
      me.bend("spine", k * (0.2 + b * 0.05), k * b * 0.12, k * (s * 0.16 + a * 0.07), 18); me.bend("chest", k * 0.1, 0, k * a * 0.07, 18); me.bend("neck", -k * 0.12, 0, -k * s * 0.08, 15); me.bend("head", k * (low ? -0.34 : -0.16), k * a * 0.08, k * (-s * 0.12 + b * 0.1), 15); me.bend("shoulderL", 0, 0, k * 0.16, 12); me.bend("shoulderR", 0, 0, -k * 0.16, 12); me.attend.to = 1 - k * 0.8;
      if (!low) { const l = Math.max(0, a), r = Math.max(0, -a); me.bend("thighL", -k * 0.5 * l, 0, -k * 0.1 * l, 18); me.bend("shinL", k * 0.95 * l, 0, 0, 18); me.bend("thighR", -k * 0.5 * r, 0, k * 0.1 * r, 18); me.bend("shinR", k * 0.95 * r, 0, 0, 18); } else for (const q of ["thighL", "shinL", "thighR", "shinR"] as const) me.bend(q, 0);
      const r = me.chest.getWorldPosition(V); if (k > 0.2) { me.hand(near, W.set(this.at.x + s * 0.03, clamp(this.at.y - 0.02, r.y - 0.26, r.y + 0.06), r.z + 0.13), k, 16); me.hand(other, W.set(r.x - s * 0.02, r.y - 0.12 + a * 0.015, r.z + 0.12), k * 0.9, 14); } else { me.hand(near, null); me.hand(other, null); }
      if (sum > 2.6) { this.loose(); this.rollOff(-s); return; }
      if (still > (out ? 0.12 : 0.6)) { this.loose(); this.pant(); }
    };
  }
  /** It was too much: he rolls away from it, gets up out of breath and comes back. */
  private rollOff(way: number) {
    const { me } = this.h, { body, h } = this, self = this; /* from the edge of the picture back into it */ if (way * (body.p.x - h.stand().at[0]) > 0.2) way = -way;
    this.run((function* (): Script {
      me.feel("laugh"); body.yawTo = way * 1.35; body.turnBy = 16; me.play("roll", { soft: 0.1, from: 0.12, speed: 1.12 }); self.widen(way); h.sound("rustle"); yield 0.12; body.slide(way * (h.wide() ? 1 : 0.62), 0.85); body.yawTo = way * 1.35; body.turnBy = 16; h.sound("leaf"); yield 0.3; self.puff(5, 0.2); yield 0.55; body.yawTo = way * 0.3; body.turnBy = 6;
      yield 0.18; yield* self.breath(); me.feel("sly"); yield* self.back(); me.feel("glad"); yield 0.1;
    })());
  }
  private pant() { const self = this, { me } = this.h; this.run((function* (): Script { yield* self.breath(); yield* self.back(); me.feel("glad"); })()); }
  /** Both hands on his knees, his back goes up and down, and he looks up at you from below. */
  private *breath(): Script {
    const { me } = this.h, { body } = this; this.easy = true; me.puff = 1; me.play("idle", { soft: 0.2 }); me.feel("laugh"); const c = new Vector3(), from = this.t; body.flat.w = 11; body.flat.z = 0.7; this.h.voice?.(this.what === "race" ? "pant" : "gasping");
    this.live = () => {
      const t = this.t - from, k = clamp(t / 0.28) * clamp((1.5 - t) / 0.3), b = Math.sin(t * 9.5), r = me.root; r.updateMatrixWorld(); body.flat.to = k * 0.06; me.bend("spine", k * (0.56 + b * 0.07), 0, 0, 11); me.bend("chest", k * (0.26 + b * 0.08), 0, 0, 11); me.bend("neck", -k * 0.3, 0, 0, 11); me.bend("head", -k * (0.5 + b * 0.05), 0, k * 0.08, 11); me.bend("shoulderL", 0, 0, k * (0.1 + b * 0.1), 11); me.bend("shoulderR", 0, 0, -k * (0.1 + b * 0.1), 11);
      for (const q of ["L", "R"] as const) { const x = q === "L" ? 1 : -1; me.bend(`thigh${q}`, -k * 0.46, 0, 0, 11); me.bend(`shin${q}`, k * 0.8, 0, 0, 11); me.bend(`foot${q}`, -k * 0.34, 0, 0, 11); if (k > 0.05) me.hand(q, r.localToWorld(c.set(x * 0.105, -0.19, 0.16)), k, 13); else me.hand(q, null); }
    };
    yield 0.5; this.told(); yield 0.35; me.feel("bright"); yield 0.7; this.live = null; body.flat.to = 0; for (const b of BENT) me.bend(b, 0, 0, 0, 9); for (const q of ["L", "R"] as const) me.hand(q, null, 1, 9); me.feel("glad"); yield 0.12;
  }

  // ── lift and throw ────────────────────────────────────────────────────
  private lift(led: boolean, thrown: boolean) {
    const { me } = this.h, { body, h } = this, wren = me.body.name === "wren"; let t = 0, bored = 0, run = 0, wild = 1, folded = false; body.hang(); this.depth = h.stand().at[2] - 0.05; if (!led) this.ray(this.depth, this.at); this.rel.copy(body.p).sub(this.at).setZ(0); if (led) this.rel.set(0, 0, 0);
    me.feel("shock"); h.sound("cloth"); h.voice?.("whoa"); me.play("air", { soft: 0.07, from: 0.2 }); this.side = -this.side; const side = this.side;
    if (led) { const o = body.p.clone(); this.lead((q) => { const up = clamp(q / 0.5), e = 1 - (1 - up) ** 3; if (q > (thrown ? 1.25 : 3.4)) { this.f.led = false; this.unlead(); this.letGo(thrown ? { x: side * 4.2, y: 2.2 } : null); } const swing = thrown ? (q > 0.8 ? -side * 0.16 + side * ((q - 0.8) / 0.45) ** 2 * 0.5 : -side * 0.16 * clamp((q - 0.4) / 0.4)) : Math.sin(Math.max(0, q - 0.6) * 4.4) * 0.13 * clamp((3 - q) / 0.6); return N.set(o.x + swing, o.y + e * (h.wide() ? 0.42 : 0.3), this.depth); }); }
    this.live = (dt) => {
      t += dt; if (!this.f.led) { if (!this.f.down) { this.letGo(null); return; } /* nobody holds him any more */ this.ray(this.depth, this.at); }
      // The place where he was taken slides up to the finger, so in the end he hangs from it.
      const drag = Math.exp(-dt * 1.4); this.rel.x *= Math.exp(-dt * 7); this.rel.y *= drag; body.pull.copy(this.at).add(this.rel).setZ(this.depth); if (!led) body.pull.y += 0.05; this.keepIn(body.pull); me.tug = { of: wren ? "tip" : "hood", at: T2.copy(body.p).setY(body.p.y + 0.3), much: 0.85 };
      const v = this.body.flying, fast = Math.hypot(v.x, v.y); wild += ((fast > 0.75 || t < 0.9 ? 1 : 0.32) - wild) * (1 - Math.exp(-dt * 5)); bored = fast > 0.75 ? 0 : bored + dt; body.yawTo = clamp(v.x * 0.22, -0.7, 0.7) + 0.12; body.turnBy = 7;
      if (bored > 2.3 && !folded) { folded = true; void me.also("fold", "arms", { soft: 0.18 }); me.feel("firm"); h.voice?.("hmm"); } if (folded && bored === 0) { folded = false; void me.also(null, "arms", { soft: 0.1 }); me.feel("shock"); }
      if (!folded) { if (t > 0.55 && fast < 0.75) me.feel(bored > 1.2 ? "cross" : "worry"); else if (t > 0.3 && fast > 1.6) me.feel(v.y > 1 ? "bright" : "shock"); } me.face.say.to = fast > 1.2 || t < 0.4 ? 0.5 : 0;
      // His feet run, though there is nothing under them.
      run += dt * (6 + 13 * wild); const a = Math.sin(run), k = folded ? 0.12 : 0.35 + 0.65 * wild; me.bend("thighL", -0.18 - 0.62 * k * a, 0, 0, 24); me.bend("shinL", 0.3 + 0.75 * k * Math.max(0, Math.sin(run - 0.9)), 0, 0, 24); me.bend("thighR", -0.18 + 0.62 * k * a, 0, 0, 24); me.bend("shinR", 0.3 + 0.75 * k * Math.max(0, -Math.sin(run - 0.9)), 0, 0, 24); me.bend("footL", 0.45, 0, 0, 12); me.bend("footR", 0.45, 0, 0, 12);
      // His arms row for something to hold on to; when nothing comes, they sink.
      const sunk = folded ? 0 : 0.12 + 0.95 * (1 - wild), row = folded ? 0 : 0.6 * wild; me.bend("armL", 0, 0, -sunk + row * Math.sin(run * 0.55), 13); me.bend("armR", 0, 0, sunk - row * Math.sin(run * 0.55 + 2.2), 13);
      me.bend("spine", 0.05, 0, clamp(-body.tz.v * 0.05, -0.25, 0.25), 12); me.bend("head", folded ? 0.1 : -0.12, 0, clamp(body.tz.x * 0.4, -0.3, 0.3), 9); me.bend("shoulderL", 0, 0, 0.18); me.bend("shoulderR", 0, 0, -0.18); me.attend.to = folded ? 0.9 : 0.75;
    };
  }
  private readonly rel = new Vector3();
  /** Never out of the picture: he is held by somebody who wants to see him. */
  private keepIn(p: Vector3) { const s = this.h.stage, half = s.half(0) - 0.16, top = s.spotY + s.tall * 0.5; p.x = clamp(p.x, s.cam.position.x - half, s.cam.position.x + half); p.y = Math.min(p.y, top + 0.05); }
  private letGo(by: { x: number; y: number } | null) {
    const { me } = this.h, { body, h } = this, v = body.flying, self = this; this.live = null; this.unlead(); for (const b of BENT) me.bend(b, 0, 0, 0, 12); me.tug = null; me.face.say.to = 0; if (me.above) void me.also(null, "arms", { soft: 0.08 }); me.attend.to = 1; const fall = body.p.y - 0.89 - body.floor;
    if (by) { this.tossed(by); return; }
    this.run((function* (): Script {
      me.feel("shock"); me.play("air", { soft: 0.06 }); body.fly(clamp(v.x, -1.4, 1.4) * 0.6, clamp(v.y, -2, 1.8) * 0.7, 0); yield () => body.mode !== "air";
      me.play("land", { soft: 0.05, speed: 1.15 }); me.feel(fall > 0.2 ? "hurt" : "wonder"); h.voice?.(fall > 0.2 ? "oof" : "huh"); yield 0.42; me.feel("glad"); body.yawTo = 0.08; yield 0.3; self.told(); yield* self.bow(); yield* self.back(); me.feel("glad"); yield 0.05;
    })());
  }
  /** One hand on his chest, and down: no harm done. */
  private *bow(): Script {
    const { me } = this.h; this.easy = true; me.play("idle", { soft: 0.2 }); const c = me.chest.getWorldPosition(new Vector3()); me.hand("R", c.add(V.set(0.02, -0.03, 0.12)), 1, 13); me.attend.to = 0.1; yield 0.12; me.bend("spine", 0.42, 0, 0, 9); me.bend("chest", 0.26, 0, 0, 9); me.bend("neck", 0.16, 0, 0, 8); me.bend("head", 0.2, 0, 0, 8); this.body.tx.to = -0.05; me.bend("thighL", 0.05); let t = 0; this.live = (dt) => { t += dt; me.hand("R", me.chest.getWorldPosition(W).add(V.set(0.01, -0.03, 0.115)), 1, 13); }; yield 0.62;
    for (const b of ["spine", "chest", "neck", "head"] as const) me.bend(b, 0, 0, 0, 7.5); this.body.tx.to = 0; me.attend.to = 1; me.feel("wink"); yield 0.3; this.live = null; me.hand("R", null); yield 0.25;
  }
  /** Off he goes: over once in the air if it is far enough, then along the ground until he has run out. */
  private tossed(by: { x: number; y: number }) {
    const { me } = this.h, { body, h } = this, way = Math.sign(by.x) || 1, self = this; this.what = "throw"; this.said = false; h.news({ toy: "throw", is: "on" }); const vy = clamp(1.3 + by.y * 0.35, 1.1, 2.6), high = Math.max(0, body.p.y - 0.8 - body.floor), over = vy > 1.7 || high > 0.25;
    // However hard he is thrown, he comes down where he can still be seen.
    const secs = (vy + Math.sqrt(vy * vy + 2 * 9.5 * high)) / 9.5, half = h.stage.half(0), room = Math.max(0.3, (h.wide() ? half : half * 1.22 + 0.5) - 0.3 - way * (body.p.x - h.shot().at[0])), vx = way * Math.min(clamp(Math.abs(by.x) * 0.42, 1.1, 2.6), (room * 0.66) / Math.max(0.25, secs));
    this.run((function* (): Script {
      me.feel(over ? "star" : "shock"); me.face.say.to = 0.8; body.yawTo = way * 1.45; body.turnBy = 17; me.play(over ? "flip" : "air", { soft: 0.07, speed: 0.9 }); h.sound("whoosh"); h.voice?.("yell"); body.fly(vx, vy, -0.1, over ? -way : 0); self.widen(way); yield () => body.mode !== "air"; me.face.say.to = 0;
      body.yawTo = way * 1.45; me.play("roll", { soft: 0.07, from: over ? 0.34 : 0.22, speed: 1.12 }); me.feel("hurt"); body.slide(way * Math.min(clamp(Math.abs(vx) * 0.34, 0.4, 0.95), room * 0.34), 0.95); body.yawTo = way * 1.45; h.sound("rustle"); yield 0.16; self.puff(5, 0.22); h.sound("thud"); h.voice?.("oof"); yield 0.3; self.puff(4, 0.16); yield 0.4; me.feel("cross");
      yield 0.12; yield* self.brushOff(way); self.told(); yield* self.back(); me.feel("glad"); yield 0.1;
    })());
  }
  /** He shakes the dust off like a dog, knocks the rest out of his knees, and only then looks at you. */
  private *brushOff(way: number): Script {
    const { me } = this.h, { body, h } = this, a = new Vector3(), from = this.t; this.easy = true; me.play("idle", { soft: 0.2 }); body.yawTo = way * 0.42; body.turnBy = 7; me.attend.to = 0.15; me.feel("hurt"); yield 0.16; h.sound("cloth"); body.tz.w = 30; body.tz.z = 0.7; let puffs = 0;
    this.live = () => { const t = this.t - from - 0.16, k = clamp(t / 0.1) * clamp((0.62 - t) / 0.18), w = Math.sin(t * 34); body.tz.to = k * w * 0.05; me.bend("spine", k * 0.2, k * w * 0.3, 0, 30); me.bend("chest", 0, k * w * 0.2, 0, 30); me.bend("head", k * 0.12, -k * w * 0.34, k * w * 0.12, 30); me.bend("shoulderL", 0, 0, k * 0.2, 14); me.bend("shoulderR", 0, 0, -k * 0.2, 14); me.bend("armL", 0, 0, k * (0.3 + w * 0.16), 24); me.bend("armR", 0, 0, -k * (0.3 - w * 0.16), 24); if (t > 0.07 * puffs && puffs < 7) { puffs++; const q = puffs % 2 ? 1 : -1; this.dust.puff(me.root.localToWorld(a.set(q * 0.1, 0.32 - puffs * 0.09, 0.08)), { n: 4, out: 0.26, up: 0.06, size: 0.05, secs: 0.6, rise: 0.04 }); } };
    yield 0.62; this.live = null; body.tz.to = 0; for (const b of BENT) me.bend(b, 0, 0, 0, 14); me.feel("firm");
    for (let i = 0; i < 2; i++) { const q: Side = i ? "L" : "R", x = i ? 1 : -1, t0 = this.t; this.live = () => { const k = clamp((this.t - t0) / 0.13), r = me.root; r.updateMatrixWorld(); a.set(x * (0.05 + 0.08 * k), -0.13 - 0.05 * k, 0.17 - 0.03 * k); me.hand(q, r.localToWorld(a), 1, 24); me.bend("spine", 0.5, -x * 0.14, 0, 15); me.bend("chest", 0.2, 0, 0, 15); me.bend("head", 0.06, 0, 0, 13); me.bend(`thigh${q}`, -0.3, 0, 0, 15); me.bend(`shin${q}`, 0.5, 0, 0, 15); }; yield 0.17; h.sound("cloth"); this.dust.puff(me.root.localToWorld(a.set(x * 0.12, -0.18, 0.15)), { n: 4, out: 0.13, up: 0.02, size: 0.042, secs: 0.5, rise: 0.05 }); yield 0.09; this.live = null; me.hand(q, null, 1, 16); me.bend(`thigh${q}`, 0, 0, 0, 13); me.bend(`shin${q}`, 0, 0, 0, 13); }
    for (const b of BENT) me.bend(b, 0, 0, 0, 10); me.attend.to = 1; body.yawTo = way * 0.12; me.feel("cross"); yield 0.42; me.feel("sly");
  }
  /** On a narrow picture the camera goes a little of the way with him. */
  private widen(way: number) { const { h } = this; if (h.wide()) return; const s = h.shot(); this.moved = true; h.stage.look({ ...s, at: [s.at[0] + way * 0.5, s.at[1], s.at[2]], tall: s.tall * 1.22, eager: 5 }); }

  /** Him you cannot lift. He takes your finger and lifts that instead: for whoever holds on, the whole country sinks. */
  private lifted(led: boolean) {
    const { me } = this.h, { body, h } = this, s = h.shot(), self = this; let t = 0, out = false, up = 0, heaved = false; this.what = "lift"; this.waiting = this.more = () => { out = true; }; if (led) { this.led.set(body.p.x + 0.12, body.floor + 0.7, body.p.z + 0.2); this.lead(); } else this.ray(body.p.z + 0.2, this.at); const from = this.at.clone(), side: Side = this.press() < 0 ? "R" : "L";
    me.feel("wonder"); me.play("idle", { soft: 0.12 }); h.sound("cloth"); h.voice?.("hm"); this.moved = true; const other: Side = side === "L" ? "R" : "L";
    this.live = (dt) => {
      t += dt; const reach = 0.5 + body.floor + 0.66; if (!led) this.ray(body.p.z + 0.2, this.at);
      // First he only stands there and looks at what is pulling at him. Then he takes it, bends his knees, and up it goes.
      if (t < 0.4) { body.flat.to = -0.02; me.bend("spine", -0.05); return; }
      const e = clamp((t - 0.75) / 0.6), k = e * e * (3 - 2 * e), most = clamp(reach - (this.at.y - up), 0, 0.36); up = led ? 0 : most * k; if (led) this.led.set(from.x - (from.x - body.p.x) * 0.3 * k, from.y + k * 0.42, from.z); else if (k > 0) h.stage.look({ ...s, at: [s.at[0], s.at[1] + up, s.at[2]], eager: 12 });
      me.hand(side, W.copy(led ? this.led : this.at).setZ(body.p.z + 0.2), 1, 24); if (t > 0.5) me.close(side, 1); if (t < 0.75) { body.flat.to = 0.075; me.feel("sly"); me.bend("spine", 0.14, 0, 0, 12); me.bend("thighL", -0.3, 0, 0, 12); me.bend("shinL", 0.52, 0, 0, 12); me.bend("thighR", -0.3, 0, 0, 12); me.bend("shinR", 0.52, 0, 0, 12); return; }
      if (!heaved) { heaved = true; h.sound("whoosh"); h.voice?.("strain"); } body.flat.to = -0.03 * k; for (const b of ["thighL", "shinL", "thighR", "shinR"] as const) me.bend(b, 0, 0, 0, 12); me.bend("spine", -0.1 * k, 0, 0, 9); me.bend("head", -0.2 * k, 0, 0, 9); me.feel(k > 0.9 ? "proud" : "firm"); if (k > 0.5) me.hand(other, me.root.localToWorld(V.set(other === "L" ? 0.13 : -0.13, 0.02, 0.05)), 1, 10);
      if (t > (out || led ? 2.3 : 6)) { this.loose(); this.run((function* (): Script { me.feel("wink"); h.voice?.("chuckle"); self.told(); yield* self.back(); me.feel("proud"); yield 0.5; me.feel("glad"); })()); }
    };
  }

  // ── small things ──────────────────────────────────────────────────────
  private landed(fast: number) { const { h } = this; h.sound("boots"); if (fast > 1.2) h.stage.shake(Math.min(0.7, fast * 0.12)); this.puff(Math.round(clamp(fast * 3, 3, 11)), clamp(fast * 0.09, 0.12, 0.34)); }
  private puff(n: number, out: number) { const p = this.body.p; this.dust.puff(V.set(p.x, ground(p.x, p.z) + 0.02, p.z + 0.04), { n, out, up: 0.05, size: 0.055, secs: 0.5, flat: true }); }
  /** The small light that stands in for a finger. */
  private readonly led = new Vector3(); private lights: ((t: number) => Vector3) | null = null; private ledAt = 0;
  private lead(path?: (t: number) => Vector3) { if (!this.fly.visible) for (let i = 0; i < 18; i++) this.tail.step(null, this.led); /* a new light, a new streak */ this.f.led = true; this.fly.visible = true; this.ledAt = this.t; this.lights = path ?? null; if (path) this.led.copy(path(0)); this.at.copy(this.led); this.had = false; }
  private unlead() { this.f.led = false; this.fly.visible = false; this.lights = null; }
}
const V2 = new Vector3(), G2 = new Vector3(), T2 = new Vector3();
