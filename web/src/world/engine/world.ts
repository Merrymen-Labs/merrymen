/**
 * THE DRAWN WORLD: one canvas, one camera, one of him, and five places he goes to. It draws while it can be seen, gives
 * way when the machine is slow, and never decides anything: what happened comes from the page (`api.ts`).
 */
import { Object3D, Vector3 } from "three";
import { drawn, lookOf, type Look } from "../look";
import { breathOf, ownLine } from "../voice/small";
import { script, tick as during, type Beat, type Set as Scene } from "./acts";
import { Actor } from "./actor";
import { lowOf, wideOf, type Act, type Facts, type How, type PlaceId, type Point, type Pose, type Seat, type ToyName, type ToyNews, type World } from "./api";
import { Keep } from "./keep";
import type { Body } from "./body";
import { theBody } from "./cast";
import { Chores, next, type Chore, type Work } from "./chores";
import type { Corner, Stand, Tools } from "./corner";
import { Film, type Script } from "./film";
import type { Mood } from "./face";
import { Idle } from "./idle";
import { Home, POSES } from "./scenery/home";
import { ground, Land, SUN } from "./scenery/land";
import { Pace } from "./pace";
import { himself } from "./reach";
import { Stage, type Rect } from "./stage";
import { Toys } from "./toys";
import { clamp } from "./turn";

/** What the page's own sky needs to know after every picture. */
export type SkyNow = { sunX: number; sunY: number; /** 0 on the land, 1 high up at the market. */ up: number; /** 1 under the ground. */ down: number; /** How far to the side the picture looks. */ side: number };
export type Options = { calm?: () => boolean; onSky?: (s: SkyNow) => void; onBeat?: (b: Beat) => void; /** How far open his mouth is for what is heard now, 0 to 1. Below 0: nothing is heard, and it moves as it did before. */ mouth?: () => number; /** He stands there for the first time. */ onReady?: () => void; /** The drawing cannot go on: show the painted one. */ onLost?: (why: string) => void };

type Late = Exclude<PlaceId, "home">;
const HEAD = 1.34, LATE: Record<Late, () => Promise<{ make: (t: Tools) => Work<Corner> }>> = {
  agents: () => import("./scenery/fire"), market: () => import("./scenery/market"), money: () => import("./scenery/soil"), settings: () => import("./scenery/tent"),
};
/** How he is when he comes running into the first picture. Whoever sleeps, waits or has a worry was there before. */
const GLAD = new Set<Pose>(["you", "up", "talk"]);
/** Only who has nothing on his mind does small things of his own. */
const FREE = new Set<Pose>(["you", "up"]);
/** Milliseconds of building at a stretch, as long as nothing is shown. */
const TURN = 12;
/** So long nobody looked, in milliseconds: then it was a while. */
const AWAY = 20000;
/** In this order the other places are built while nothing happens: the ones most people go to first, first. */
const AHEAD: readonly Late[] = ["market", "agents", "money", "settings"];
/** So long after the first picture that begins, in milliseconds: he comes running then, and nothing may hold him up. */
const REST = 2600;
/** Where the camera waits while a corner is still being fetched. */
const ROUGH: Record<PlaceId, [number, number, number]> = { home: [0, 0.5, 0], agents: [-9, 0.5, 0], market: [0, 8.6, -1], money: [0, -5.4, 0.4], settings: [9, 0.5, 0] };

export class Drawn implements World {
  readonly live = true;
  readonly stage: Stage; readonly land: Land; readonly tools: Tools;
  me: Actor | null = null; place: PlaceId = "home"; spot = "";
  readonly corners = new Map<PlaceId, Corner>();
  /** Where he walks to and how, and what he should be doing when he is there. */
  private stand: Stand; private how: How = { pose: "you" }; private wearing = ""; private look: Look | null = null; private film: Film | null = null; private way: Film | null = null;
  private readonly subs = new Set<() => void>(); private readonly holds = new Set<symbol>(); private readonly seats: Seat[] = []; private readonly told = new Map<keyof Facts, unknown>();
  private raf = 0; private last = 0; private t = 0; private off = false; private talk: { left: number; phase: number } | null = null; private heard = false;
  private readonly eye = new Vector3(); private readonly see = new Vector3(); private readonly sky: SkyNow = { sunX: 0, sunY: 0, up: 0, down: 0, side: 0 }; private readonly p2 = { x: 0, y: 0, in: true };
  /** 0 is best; each step gives something up. */
  private readonly pace = new Pace(); private seen = 0;

  /** The country is built in small steps, so the page answers all the while. */
  static make(canvas: HTMLCanvasElement, o: Options = {}): Promise<Drawn> {
    const stage = new Stage(canvas, { quick: true }), c = new Chores(); return new Promise((ok, no) => {
      c.do((function* (): Work<void> { stage.learn(); yield; const land = yield* Land.make(stage.light, stage.air); ok(new Drawn(canvas, o, stage, land)); })(), true, no);
      const on = () => { c.turn(TURN); if (!c.idle) next(on); }; on();
    });
  }
  constructor(readonly canvas: HTMLCanvasElement, private readonly o: Options = {}, stage?: Stage, land?: Land) {
    this.stage = stage ?? new Stage(canvas); this.work(this.stage.dressing(), true); this.land = land ?? new Land(this.stage.light, this.stage.air); this.stage.scene.add(this.land.group); if (land) this.under = land.rest((g) => this.stage.warm(g));
    this.tools = { stage: this.stage, land: this.land, wide: () => this.stage.goal.w > 700 && wideOf(), low: lowOf, calm: () => this.calm, heard: () => this.o.mouth?.() ?? -1 };
    this.add("home", new Home(this.tools)); this.stand = this.corners.get("home")!.stand("");
    canvas.addEventListener("webglcontextlost", this.lost); document.addEventListener("visibilitychange", this.wake); this.work(this.stage.warm(this.land.group), true); this.wake();
    // Where nobody is known, the country stands there without anybody.
    setTimeout(() => { this.late = true; this.ready(); }, 1500);
  }
  private shown = false; private late = false; /** So many more pictures, and the page may take away its own. */ private due = 0;
  /** It is worth looking at once the place itself is there and somebody stands in it. The first pictures take long: the page hears of it when two are painted. */
  private ready() { if (this.shown || this.off || this.chores.wanted || !this.corners.has(this.place) || !(this.me || (this.late && !this.wearing))) return; this.thin(); this.shown = true; this.pace.rest(); this.due = 2; setTimeout(() => void this.ahead(), REST); }

  // ── what is built beside the picture ──────────────────────────────────
  private readonly chores = new Chores(); private rushing = false; private readonly growing = new Map<Late, { chore: Chore | null; done: Promise<void> }>(); /** What lies under the grass, until it is there. */ private under: Work<void> | null = null;
  private work(w: Work, wanted = false, fail?: (e: unknown) => void): Chore { const c = this.chores.do(w, wanted, fail); if (!this.shown && !this.rushing) { this.rushing = true; next(this.rush); } return c; }
  /** Before anything is shown there is no picture to lose: turn after turn, and between two of them the page answers whoever touches it. */
  private readonly rush = () => { if (this.off || this.shown) { this.rushing = false; return; } const did = this.chores.turn(TURN); this.ready(); if (!this.chores.idle && !this.shown) { if (did) next(this.rush); else setTimeout(this.rush, 3); } else this.rushing = false; };
  /** The rest of the country, one place after the other, so that nobody ever waits for one. */
  private async ahead() { this.work(this.deepen()); for (const id of AHEAD) { if (this.off) return; await this.bring(id); } }
  private *deepen(): Work<void> { while (this.under) { const r = this.under.next(); if (r.done) this.under = null; else yield r.value; } }
  /** Fetches a place and builds it, once. Whoever stands before it already has it built first. */
  private bring(id: Late): Promise<void> {
    const had = this.growing.get(id); if (had) return had.done; const g: { chore: Chore | null; done: Promise<void> } = { chore: null, done: Promise.resolve() }; this.growing.set(id, g);
    g.done = LATE[id]().then((m) => new Promise<void>((ok, no) => { if (this.off) ok(); else g.chore = this.work(this.grow(id, m.make, ok), this.place === id, no); })).catch(() => { this.growing.delete(id); if (this.place === id) this.o.onLost?.("scene"); });
    return g.done;
  }
  private *grow(id: Late, make: (t: Tools) => Work<Corner>, done: () => void): Work<void> {
    if (id === "money") yield* this.deepen(); const c = yield* make(this.tools), warm = (g: Object3D) => this.stage.warm(g); c.group.visible = false; this.stage.scene.add(c.group); yield; yield* warm(c.group); this.add(id, c); yield;
    if (this.place === id) { this.arrive(this.from, this.spot, false); this.ready(); } if (c.rest) this.work(c.rest(warm), this.place === id); done();
  }
  private from: PlaceId = "home";
  get calm() { return this.o.calm?.() ?? false; }
  private readonly lost = (e: Event) => { e.preventDefault(); this.o.onLost?.("context"); };
  private add(id: PlaceId, c: Corner) { this.corners.set(id, c); c.group.visible = false; this.stage.scene.add(c.group); for (const [k, v] of this.told) c.tell?.(k, v as never); if (this.seats.length) c.cast?.([...this.seats]); }

  // ── the page asks ─────────────────────────────────────────────────────
  room(rect: Rect, now = false) {
    now ||= !this.seen; /* before the first picture there is nothing that could glide */ const wide = this.tools.wide(); this.stage.size(window.innerWidth, window.innerHeight, this.ratio()); this.stage.free(rect, now); if (wide !== this.tools.wide()) this.thin();
    this.frameIt(now); if (now) { this.stage.aim(0); this.land.compose((b) => this.stage.half(b)); }
  }
  private frameIt(now = false) { const c = this.corners.get(this.place); this.stage.look(c ? c.shot(this.spot) : { at: ROUGH[this.place], tall: this.tools.wide() ? 2.4 : 1.9, pitch: 0.09 }, now); }
  him(look: Look | null, how: How) {
    const same = this.how.pose === how.pose && !!this.how.grey === !!how.grey; this.how = how; this.look = look;
    const key = look ? JSON.stringify(look) : ""; if (key !== this.wearing) { this.wearing = key; void this.dress(look); } else if (!same && !this.way) this.settle(); /* whoever is on the way does it when they are there */
  }
  private async dress(look: Look | null) {
    const mine = this.wearing, d = drawn(look ?? lookOf("")), lite = this.far; let body; try { body = await theBody(d.body, lite); } catch { if (mine === this.wearing) { this.wearing = "?"; this.o.onLost?.("art"); } return; } if (this.off || mine !== this.wearing) return;
    const wear = { body: d.body, dyes: d.dyes, face: d.face, worn: d.worn } as ConstructorParameters<typeof Actor>[2];
    if (this.me && this.me.body === body) { this.me.wear(wear); return; }
    this.work(this.put(look, body, wear, lite, mine), true);
  }
  /** Somebody comes into the picture. Their paint is sent ahead, so that they are dressed in one picture. */
  private *put(look: Look | null, body: Body, wear: ConstructorParameters<typeof Actor>[2], lite: boolean, mine: string): Work<void> {
    yield* this.stage.dressing(body.paint, body.parts); if (this.off || mine !== this.wearing) return;
    const from = this.coming && this.me ? this.me.root.position.x : null; /* somebody else is on the path already when it is known who really lives here */ this.held = false; this.film?.end(); this.way?.end(); this.walks.clear(); this.keep?.clear(); this.toybox?.dispose(); this.toybox = null; this.job?.dispose(); this.job = null; const old = this.me, me = new Actor(this.stage.gl, body, wear, this.stage.light, { dye: this.tools.wide() ? 2048 : 1024, seed: (look?.seed ?? 1) % 97, lite });
    me.headSize = HEAD; me.wind.set(0.7, 0, 0.1); himself(me); me.root.position.copy(old ? old.root.position : new Vector3(...this.stand.at)); me.root.rotation.y = old ? old.root.rotation.y : this.stand.yaw;
    if (old) { this.corners.get(this.place)?.leave?.(old); old.dispose(); } this.me = me; this.come(); this.keep = new Keep(this.stage, me); this.toybox = this.box(me); this.job = new Idle({ me, stage: this.stage, land: this.corners.get("home")!.group, stand: () => this.stand, over: () => this.settle(), voice: (name, hit) => this.o.onBeat?.({ kind: "voice", name, ...(hit === undefined ? {} : { hit }), idle: true }) }); this.stage.scene.add(me.root); this.work(this.stage.warm(me.root), true); this.corners.get(this.place)?.enter?.(me, this.spot); this.settle(true); me.still(); const first = !this.shown && this.corners.has(this.place); this.ready(); if ((first || from !== null) && GLAD.has(this.pose) && this.place === "home" && !this.spot && !this.how.grey && !this.calm) this.comes(me, from);
  }
  /** The evening stood empty when the page opened. So the first time he is not simply there: he comes along the path, and lifts a hand. */
  private comes(me: Actor, from: number | null) {
    const self = this, to = new Vector3(...this.stand.at), root = me.root; let there = false; root.position.x = from ?? to.x - this.stage.half(0.4) - 0.5; root.rotation.y = 1.4; me.still(); this.coming = true;
    this.way = new Film((function* (): Script { yield from === null ? 0.35 : 1e-3; yield* self.walk(me, to); there = true; })(), 6);
    this.way.later(() => { this.coming = false; if (me !== this.me) return; root.position.copy(to); this.way = null; this.settle(); if (there && !this.film) void me.also("wave", "armR", { soft: 0.16 }); });
  }
  private coming = false;
  /** On his own feet to a place, as fast as they carry him. */
  private *walk(me: Actor, to: Vector3): Script {
    const root = me.root, left = () => Math.hypot(to.x - root.position.x, to.z - root.position.z), gait = left() > 0.8 ? "jog" : "walk", v = me.pace(gait) * (gait === "jog" ? 1 : 1.35); me.feel("bright"); me.play(gait, { soft: 0.08, speed: gait === "jog" ? 1 : 1.35 });
    const tick = this.along((dt) => { const l = left(); if (l < 0.03) return false; const dx = (to.x - root.position.x) / l, dz = (to.z - root.position.z) / l, w = Math.min(1, l / 0.18 + 0.25); root.position.x += dx * v * w * dt; root.position.z += dz * v * w * dt; root.position.y += (to.y - root.position.y) * Math.min(1, dt * 8); this.turnTo(Math.atan2(dx, dz), dt, 13); return true; }); yield () => tick.over; root.position.copy(to);
  }
  /** Back to what he does by himself. */
  private settle(now = false) {
    const me = this.me; if (!me || this.film || this.toybox?.own) return; this.job?.end(); const home = this.place === "home", p = POSES[this.pose] ?? POSES.you, s = this.stand;
    this.greyTo = this.how.grey && home ? 1 : 0; const does = home ? p.does : s.does, mood: Mood = (home ? p.mood : s.mood) ?? "calm";
    const sit = does === "sit" && me.playing !== "sit" && me.playing !== "sitTalk", up = me.playing === "sit" && does !== "sit";
    if (sit && !now) void me.play("sitDown").then(() => { if (me === this.me && !this.film && me.playing === "sitDown") me.play("sit"); }); else if (up && !now) void me.play("sitUp").then(() => { if (me === this.me && !this.film && me.playing === "sitUp") me.play(does, { soft: 0.2 }); });
    else if (home && p.once && !now) void me.play(p.once).then(() => { if (me === this.me && !this.film && me.playing === p.once) me.play(does, { soft: 0.25 }); }); else me.play(does, { soft: now ? 0.01 : 0.22 });
    me.feel(mood); if (home) this.keep?.set(this.pose); else this.keep?.clear();
  }
  /** On the page where he is played with, he stands there for that. */
  private get pose(): Pose { return this.may === "all" ? "you" : this.how.pose; }
  private keep: Keep | null = null;
  private greyTo = 0;

  go(place: PlaceId, spot = "") {
    if (place === this.place && spot === this.spot) return; const from = this.place, moved = place !== from; this.place = place; this.spot = spot;
    if (moved && this.me) this.corners.get(from)?.leave?.(this.me);
    const c = this.corners.get(place);
    this.from = from; for (const [id, g] of this.growing) if (g.chore) g.chore.wanted = id === place;
    if (!c) { void this.bring(place as Late); this.frameIt(); this.stage.hurry(10); return; }
    this.arrive(from, spot, moved);
  }
  /** The camera is there first; he comes into the picture from where he was: running, climbing or falling. */
  private arrive(from: PlaceId, spot: string, soon: boolean) {
    const c = this.corners.get(this.place)!, me = this.me, s = (this.stand = c.stand(spot)), moved = from !== this.place || !soon; this.frameIt(this.calm || !this.shown); /* the first picture of all stands: nobody flies through a country they have not seen yet */ this.stage.hurry(moved ? 10 : 6); this.film?.end(); this.job?.end(); if (from === this.place && this.toybox?.own) { void this.toybox.leaveAll().then(() => this.settle()); return; } /* only the page has changed: he comes to his feet and goes back by himself */ this.toybox?.give(); this.way?.end(); this.way = null; /* or the last walk goes on pulling him to where he no longer goes */ this.walks.clear(); if (!me) return; this.come();
    const to = new Vector3(...s.at), root = me.root;
    if (this.calm) { root.position.copy(to); root.rotation.y = s.yaw; c.enter?.(me, spot); this.settle(true); me.still(); return; }
    const self = this, tall = Math.abs(ROUGH[from][1] - ROUGH[this.place][1]) > 3, sign = Math.sign(to.x - root.position.x) || 1;
    const steps: Script = (function* (): Script {
      if (moved && tall) {
        const rise = to.y > root.position.y; me.feel("bright"); me.play(rise ? "jumpUp" : "jumpUp", { soft: 0.06, speed: 1.6 }); yield 0.16;
        root.position.set(to.x, to.y + (rise ? -1.5 : 1.7), to.z); root.rotation.y = s.yaw; me.play("air", { soft: 0.05 }); me.still(); c.enter?.(me, spot); let v = rise ? 5.6 : 0;
        const tick = self.along((dt) => { v -= 9.5 * dt; root.position.y += v * dt; if (v < 0 && root.position.y <= to.y) { root.position.y = to.y; return false; } return true; }); yield () => tick.over;
        self.stage.shake(0.5); self.o.onBeat?.({ kind: "sound", name: "boots" }); me.play("land", { soft: 0.05, speed: 1.25 }); yield 0.42;
      } else {
        const far = root.position.distanceTo(to); if (far > 0.05) {
          if (moved && far > 3) { root.position.set(to.x - sign * 1.35, to.y, to.z); me.still(); c.enter?.(me, spot); } else if (moved) c.enter?.(me, spot);
          yield* self.walk(me, to);
        } else if (moved) c.enter?.(me, spot);
      }
    })();
    this.way = new Film(steps, 5); this.way.later(() => { if (me !== this.me) return; root.position.copy(to); this.way = null; this.settle(); });
  }
  /** On a phone he sits at the fire, and leans on the rail over a list, not taller than a thumb. */
  private get small() { return !this.tools.wide() && ((this.place === "agents" && !this.spot) || (this.place === "market" && this.spot === "list")); }
  /** On a phone, and wherever pictures come slowly, he has a third of the triangles; before the glass he has them all. */
  private get far() { return this.spot !== "glass" && (!this.tools.wide() || this.pace.level > 1); }
  private come() { const me = this.me; if (!me) return; if (this.far) { me.detail(false, this.small); return; } void theBody(me.body.name).then(() => { if (me === this.me && !this.far) me.detail(true); }, () => { /* the light one does as well */ }); }
  /** Something that goes on every picture until it says it is done. */
  private along(f: (dt: number) => boolean) { const it = { over: false, f }; this.walks.add(it); return it; }
  private readonly walks = new Set<{ over: boolean; f: (dt: number) => boolean }>();
  private turnTo(yaw: number, dt: number, quick = 7) { const r = this.me!.root.rotation, d = Math.atan2(Math.sin(yaw - r.y), Math.cos(yaw - r.y)); r.y += d * Math.min(1, dt * quick); }

  // ── news ──────────────────────────────────────────────────────────────
  private now: { a: Act; done: () => void } | null = null; private still = 0; private alone = 0; private see0: Vector3 | "you" = "you"; private held = false; private readonly told2 = new Map<string, Object3D | Vector3>();
  act(a: Act): Promise<void> {
    this.film?.end(); const me = this.me, turn = ++this.turn; if (!me || this.place !== "home" || this.off) { if (!a.from) this.say("me", a.line); return Promise.resolve(); }
    const play = () => new Promise<void>((done) => { this.now = { a, done }; this.begin(); }), stays = () => turn === this.turn && me === this.me && this.place === "home" && !this.off, go = (): Promise<void> => { const b = this.toybox; return b?.busy ? b.leaveAll().then(() => (stays() ? play() : undefined)) : play(); }; if (!a.from || this.calm) return go();
    // Somebody who comes over needs a body first. If anything else happens meanwhile, they stay where they are.
    return this.call(a.from.look).then((g) => { if (turn !== this.turn || me !== this.me || this.place !== "home" || this.off) { g?.dispose(); return; } this.guest = g; return go(); });
  }
  private turn = 0; private guest: Actor | null = null;
  private async call(look: Look): Promise<Actor | null> {
    const d = drawn(look); try { const g = new Actor(this.stage.gl, await theBody(d.body, !this.tools.wide()), { body: d.body, dyes: d.dyes, face: d.face, worn: d.worn } as ConstructorParameters<typeof Actor>[2], this.stage.light, { lite: !this.tools.wide(), dye: this.tools.wide() ? 1024 : 512, face: this.tools.wide() ? 512 : 256, seed: look.seed % 97 }); g.headSize = HEAD; g.wind.set(0.7, 0, 0.1); return g; } catch { return null; }
  }
  private begin() {
    const me = this.me!, home = new Vector3(...this.stand.at), { a } = this.now!; this.way?.end(); this.way = null; this.walks.clear(); this.job?.end(); this.keep?.clear(); void me.also(null); /* a hand that still waves */ me.root.position.copy(home); me.root.rotation.y = this.stand.yaw; this.see0 = "you"; this.still = 0; this.told2.clear();
    let film: Film | null = null; const calm = this.calm;
    const s: Scene = { me, guest: this.guest, stage: this.stage, film: () => film!, wide: this.tools.wide(), home, yaw: this.stand.yaw, beat: (b) => { if (!this.held) this.o.onBeat?.(b); }, talk: (w) => { this.say("me", w); if (w && ownLine(a)) s.beat({ kind: "line", text: w }); }, see: (at) => { this.see0 = at === "you" ? at : at.clone(); }, shot: (x) => this.stage.look(x), homeShot: () => this.corners.get("home")!.shot(""), hold: (t) => { this.still = t; }, alone: (t) => { this.alone = t; }, points: this.told2 as Scene["points"] };
    // Somebody who asked for less movement gets the last pose and the words.
    const quiet = function* (): Script { yield 1e-3; const out = breathOf(a); if (out) s.beat({ kind: "voice", name: out }); if (!a.from) s.talk(a.line); me.feel("glad"); yield 1.6; };
    const lines = calm ? quiet() : (function* (): Script { yield 1e-3; yield* script(a, s); })();
    film = new Film((function* (): Script { yield* lines; })(), 13); this.film = film;
    film.later(() => { if (this.film === film) this.film = null; this.o.onBeat?.({ kind: "clear" }); this.told2.clear(); this.still = 0; this.see0 = "you"; if (!this.held) this.close(me); });
  }
  /** Everything borrowed goes back, he stands where he stood, and whoever waits for the end hears of it. */
  private close(me: Actor) {
    this.guest?.dispose(); this.guest = null; const n = this.now; this.now = null; if (this.me === me && this.place === "home") { me.hand("R", null); me.hand("L", null); me.close("R", 0); me.close("L", 0); void me.also(null); me.attend.to = 1; me.root.position.set(...this.stand.at); this.frameIt(); this.settle(); } n?.done();
  }
  skip() { this.turn++; this.held = false; this.film?.end(); }
  /** Runs the act to any moment of it, forwards or, by starting again, backwards; and leaves it there until it is let go with a number below zero. */
  scrub(t: number) {
    if (!this.now || !this.me) return; if (t < 0) { this.held = false; if (!this.film) this.close(this.me); return; } const to = clamp(t) * 9; this.held = true;
    if (!this.film || this.film.t > to) { const f = this.film; this.film = null; f?.end(); this.begin(); } for (let i = 0; i < 400 && this.film && (this.film as Film).t < to; i++) this.tick(1 / 45);
  }
  cast(seats: Seat[]) { this.seats.splice(0, this.seats.length, ...seats); for (const c of this.corners.values()) (c as unknown as { cast?: (s: Seat[]) => void }).cast?.(seats); }
  data<K extends keyof Facts>(what: K, facts: Facts[K]) { this.told.set(what, facts); if (what === "words") { const y = Number(facts) || 0; if (Math.abs(y - this.stage.words) > 1.5) { this.stage.words = y; this.frameIt(!this.seen); } return; } for (const c of this.corners.values()) c.tell?.(what, facts); }
  say(id: string, words: string | null) {
    if (id === "me") { this.talk = words ? { left: Math.min(9, 0.5 + words.length * 0.045), phase: 0 } : null; const me = this.me; if (!words && me) me.face.say.to = 0; }
    for (const c of this.corners.values()) (c as unknown as { say?: (id: string, w: string | null) => void }).say?.(id, words);
  }

  // ── where things are ──────────────────────────────────────────────────
  private find(id: string): Object3D | Vector3 | null {
    const me = this.me; if (id === "me") return me?.head ?? null; if (id === "me:hand") return me?.grip.R ?? null; if (id === "me:chest") return me?.chest ?? null;
    return this.told2.get(id) ?? this.corners.get(this.place)?.points.get(id) ?? null;
  }
  headAt(id: string, out: Point = { x: 0, y: 0, in: false, unit: 0 }): Point | null {
    const at = this.find(id); if (!at) return null; const v = at instanceof Vector3 ? this.see.copy(at) : at.getWorldPosition(this.see); const far = this.see.distanceTo(this.stage.cam.position);
    this.stage.onPage(v, this.p2); out.x = this.p2.x; out.y = this.p2.y; out.in = this.p2.in; out.unit = this.stage.high / 2 / Math.tan((this.stage.cam.fov * Math.PI) / 360) / Math.max(0.1, far); return out;
  }
  each(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  poke(kind: "down" | "move" | "up" | "tap" | "off", x: number, y: number): string | null {
    if (kind !== "tap" && this.place === "home" && !this.film && !this.way) this.toybox?.finger(kind, x, y);
    const p: Point = { x: 0, y: 0, in: false, unit: 0 }; let best: string | null = null, near = 1;
    const me = this.headAt("me:chest", p); if (me && me.in) { const d = Math.max(Math.abs(x - p.x) / (p.unit * 0.24), Math.abs(y - p.y - p.unit * 0.1) / (p.unit * 0.58)); if (d < near) { near = d * 0.8; best = "me"; } }
    const c = this.corners.get(this.place); if (c) for (const [id, t] of c.touch) { const v = t.at instanceof Vector3 ? this.see.copy(t.at) : t.at.getWorldPosition(this.see), far = v.distanceTo(this.stage.cam.position); this.stage.onPage(v, this.p2); if (!this.p2.in) continue; const r = Math.max(24, (t.r * this.stage.rect.h) / 2 / Math.tan((this.stage.cam.fov * Math.PI) / 360) / far), d = Math.hypot(x - this.p2.x, y - this.p2.y) / r; if (d < near) { near = d; best = id; } }
    if (kind === "move") this.finger = { x, y, left: 2.5 }; else if (this.finger && kind !== "down") this.finger.left = 0.5; return best;
  }
  private finger: { x: number; y: number; left: number } | null = null;
  // ── his toys ──
  private toybox: Toys | null = null; private may: "all" | "poke" | null = null; private readonly toyEars = new Set<(n: ToyNews) => void>();
  private box(me: Actor) {
    const b = new Toys({ me, stage: this.stage, stand: () => this.stand, shot: () => this.corners.get("home")!.shot(this.spot), wide: this.tools.wide, calm: () => this.calm, oak: (x, y) => { const t = this.corners.get("home")!.touch.get("market"); if (!t) return false; this.stage.onPage(t.at as Vector3, this.p2); return Math.hypot(x - this.p2.x, y - this.p2.y) < t.r * this.stage.unit; }, tree: () => (this.corners.get("home")!.touch.get("market")?.at as Vector3 | undefined) ?? null, sound: (name) => this.o.onBeat?.({ kind: "sound", name }), voice: (name) => this.o.onBeat?.({ kind: "voice", name }), news: (n) => { for (const f of [...this.toyEars]) f(n); }, free: () => this.job?.end(), over: () => this.settle() });
    b.may = this.may; return b;
  }
  toys(may: "all" | "poke" | null) {
    if (may === this.may) return; const was = this.pose, b = this.toybox; this.may = may; if (b) b.may = may; if (b?.busy && !may) { void b.leaveAll().then(() => this.settle()); return; }
    if (this.pose !== was && !this.way) this.settle(); // whoever is on the way does it when they are there
  }
  toy(name: ToyName) { return this.place === "home" && !this.film && !this.way && !this.off ? this.toybox?.start(name) ?? false : false; }
  onToy(f: (n: ToyNews) => void) { this.toyEars.add(f); return () => { this.toyEars.delete(f); }; }
  hold(id: string | null) { if (id) this.corners.get(this.place)?.poke?.(id); }
  show(id: string, coin: { tag: string; seed: string } | null, practice = false) { this.corners.get("agents")?.show?.(id, coin, practice); }
  touch(id: string) { this.corners.get("agents")?.poke?.(id); }
  catch(id: string) { return this.corners.get(this.place)?.catch?.(id) ?? Promise.resolve(); }
  pause(why: string) { const k = Symbol(why); this.holds.add(k); return () => { this.holds.delete(k); }; }
  dispose() {
    this.off = true; this.chores.clear(); cancelAnimationFrame(this.raf); document.removeEventListener("visibilitychange", this.wake); this.canvas.removeEventListener("webglcontextlost", this.lost); this.film?.end(); this.toybox?.dispose(); this.toybox = null; this.job?.dispose(); this.job = null; this.me?.dispose(); this.subs.clear(); this.toyEars.clear();
    this.stage.scene.traverse((q) => { const m = q as unknown as { geometry?: { dispose(): void }; material?: { dispose(): void } }; m.geometry?.dispose(); m.material?.dispose(); }); this.stage.dispose();
  }

  // ── pictures ──────────────────────────────────────────────────────────
  private ratio() { return Math.min([2, 1.6, 1.25, 1][this.pace.level] ?? 1, window.devicePixelRatio || 1); }
  private thin() { this.land.thin([1, 0.6, 0.4, 0.25][this.pace.level]! * (this.tools.wide() ? 1 : 0.62)); }
  private left = 0;
  private readonly wake = () => {
    cancelAnimationFrame(this.raf); if (this.off) return; if (document.hidden) { this.left = performance.now(); return; }
    // Whoever was away for a while finds him busy with something, and he looks up.
    if (this.left && performance.now() - this.left > AWAY && this.free && !this.holds.size) { this.job?.back(); for (let i = 0; i < 38; i++) this.tick(1 / 30); } this.left = 0; this.last = performance.now(); this.pace.rest(); this.raf = requestAnimationFrame(this.picture);
  };
  private readonly picture = (now: number) => {
    if (this.off) return; this.raf = requestAnimationFrame(this.picture); const wide = this.tools.wide(); if (!this.pace.due(now, wide)) return; const gone = now - this.last, dt = clamp(gone / 1000, 0, 0.05); this.last = now;
    // Nothing is drawn before somebody stands there, and nothing moves: the first picture is where it begins.
    if (!this.shown) { this.after(); return; }
    // One in four came late, and something is given up. Loading does not count.
    if (this.built) this.built = false; else { const how = this.pace.took(gone, wide); if (how === "lost") { this.o.onLost?.("slow"); return; } if (how === "changed") { this.stage.size(window.innerWidth, window.innerHeight, this.ratio()); this.thin(); this.come(); } }
    if (this.holds.size) { this.after(); return; } this.build(now); const from = performance.now(); if (!this.held) { this.t += dt; this.tick(dt); } this.paintAll(); this.cost += (performance.now() - from - this.cost) * 0.2;
  };
  /** What a picture usually costs, in milliseconds, and whether something was built before this one. */
  private cost = 6; private built = false;
  /** Builds in what is left of this picture. While anything glides, runs or is shown, only what somebody waits for is built. */
  private build(now: number) {
    if (this.chores.idle) return; const left = this.pace.room * 0.8 - this.cost - (performance.now() - now), wanted = this.chores.wanted;
    if (wanted || (left > 1 && this.quiet)) this.built = this.chores.turn(wanted ? Math.max(8, left) : Math.min(left, 6));
  }
  private get quiet() { return !this.film && !this.way && !this.talk && !this.toybox?.busy && !this.finger && this.stage.resting; }
  /** The world moves on by one step. Nothing is drawn. */
  private tick(dt: number) {
    this.alone -= dt;
    const { stage, land, me } = this, air = land.air.u; air.uTime.value += dt; air.uGrey.value += (this.greyTo - air.uGrey.value) * Math.min(1, dt * 2.4);
    // In a drawn fight everything stops for a moment when a blow lands. Only the camera still trembles.
    if (this.still > 0) { this.still -= dt; stage.aim(dt); return; }
    const f = this.film; if (f) { f.step(dt); if (!f.over) during(f); } this.way?.step(dt); if (!f && !this.way) this.keep?.step(dt); for (const w of [...this.walks]) if (!w.f(dt)) { w.over = true; this.walks.delete(w); }
    if (me) {
      const toy = this.place === "home" && !this.way && !this.film ? this.toybox : null; toy?.step(dt); if (!this.film && !this.way && !toy?.own) this.turnTo(this.job?.yaw ?? this.stand.yaw, dt); this.job?.step(dt, this.free);
      if (this.talk) { const k = this.talk; k.left -= dt; k.phase += dt * 11; me.face.say.to = k.left > 0 ? 0.25 + 0.55 * Math.abs(Math.sin(k.phase) * Math.sin(k.phase * 0.37 + 1)) : 0; if (k.left <= 0) this.talk = null; }
      // What is heard goes before what is only made to look like it.
      const open = this.o.mouth?.() ?? -1; if (open >= 0 && (this.place !== "agents" || this.talk)) { me.face.say.to = open; this.heard = true; } else if (this.heard) { this.heard = false; if (!this.talk) me.face.say.to = 0; }
      me.lookAt(this.gaze(dt)); me.step(dt);
      stage.under.set(me.root.position.x, me.root.position.y, me.root.position.z); air.uFeet.value[0]!.set(me.root.position.x, me.root.position.y - 0.5, me.root.position.z, 0.3);
    }
    this.corners.get(this.place)?.step(dt, this.t); stage.aim(dt);
  }
  private readonly at = new Vector3();
  private gaze(dt: number) {
    if (this.film) return this.see0 === "you" ? this.stage.cam.getWorldPosition(this.eye) : this.see0;
    if (this.place === "home" && !this.way && this.toybox?.eyes) return this.toybox.sees; if (this.job?.sees) return this.job.sees;
    const f = this.finger; if (f) { f.left -= dt; if (f.left <= 0) this.finger = null; else { this.at.set(((f.x - this.stage.rect.x) / this.stage.rect.w) * 2 - 1, 1 - ((f.y - this.stage.rect.y) / this.stage.rect.h) * 2, 0.2).unproject(this.stage.cam); return this.at; } }
    const s = this.place === "home" ? POSES[this.pose]?.sees : undefined, own = this.place === "home" ? null : this.stand.sees; if (s && !this.film) return this.at.set(...s); if (own && !this.film) return own; return this.stage.cam.getWorldPosition(this.eye);
  }
  /** What he does by himself, and whether he may: nothing is shown, nobody plays with him, he says nothing, and all is well. */
  private job: Idle | null = null;
  private get free() { return this.place === "home" && FREE.has(this.pose) && !this.film && !this.way && !this.toybox?.busy && !this.talk && !this.how.grey && !this.calm; }
  private paintAll() {
    const { stage, land } = this, c = stage.cam.position, half = stage.half(4) + 0.6;
    for (const [id, k] of this.corners) k.group.visible = id === this.place || (Math.abs(k.box.x - c.x) < k.box.w + half && Math.abs(k.box.y - stage.spotY) < k.box.h + stage.tall); land.see(c.x, stage.spotY, half, !!this.corners.get("agents")?.group.visible);
    if (this.alone > 0) { land.group.visible = false; for (const k of this.corners.values()) k.group.visible = false; } else land.group.visible = true;
    stage.draw(); this.seen++; this.after(); if (this.due && !--this.due) this.o.onReady?.();
  }
  private after() {
    const s = this.sky, st = this.stage; st.onPage(SUN, this.p2); s.sunX = this.p2.x; s.sunY = this.p2.y; s.up = clamp((st.spotY - 1.2) / 6.4); s.down = clamp((-st.spotY - 0.4) / 3); s.side = st.cam.position.x; if (this.shown || this.corners.has(this.place)) this.o.onSky?.(s); /* until the land of this page is here the camera only guesses, and the sun would slide up and down again */ for (const f of this.subs) f();
  }
}
export { ground };
export type { Beat, Pose };
