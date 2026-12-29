/**
 * WHAT HE DOES WHEN SOMETHING HAS HAPPENED. One script for every kind of news, played by `film.ts`.
 *
 * A trade is a throw: to buy he throws dollars into the sky and a coin comes down; to sell, the coin goes up and dollars
 * come down. What was not bought never comes down. A sale that made money and one that lost some are the same act, second
 * by second, and only the two piles in his hands differ, each as tall as its amount, and the breath he lets out when he has
 * seen them. Every word stands on the page before he moves; here there is only the picture.
 */
import { Color, Group, Mesh, PerspectiveCamera, Vector3 } from "three";
import { relief } from "../voice/small";
import type { Utter } from "../voice/types";
import type { Actor } from "./actor";
import type { Act } from "./api";
import { Coin, coinColours } from "./coin";
import { ease, type Film, type Script } from "./film";
import { lend, Puffs, Stack, Trail } from "./fx";
import { SEAT, seat } from "./keep";
import { glow, inkLine, paint } from "./paper";
import { bow, gate, lamp, leaf, sack, wall } from "./props";
import { ground } from "./scenery/land";
import { Shape } from "./shape";
import type { Shot, Stage } from "./stage";

/** What the page draws for an act: colours and letters behind him, letters in front, the paper edges round his eyes. */
export type Beat =
  | { kind: "flash"; colours: [string, string]; secs: number } | { kind: "lines"; colour: string; secs: number } | { kind: "slam"; text: string; colour: string; secs: number } | { kind: "shout"; text: "got" | "sold" | "sent"; secs: number }
  | { kind: "eyes"; top: number; tall: number; secs: number } | { kind: "sound"; name: string } | { kind: "clear" }
  /** He lets something out, without a word. Null: what he did by himself is over, and so is what was heard of it. `hit`: in so many seconds it bursts. `idle`: nobody asked him for it. */
  | { kind: "voice"; name: Utter | null; hit?: number; idle?: boolean }
  /** He opens his mouth for the sentence that stands on the page. */
  | { kind: "line"; text: string };
export type Set = {
  me: Actor; /** Who comes over from the fire for this act. */ guest: Actor | null; stage: Stage; film: () => Film; wide: boolean; /** Where he lives at Home. */ home: Vector3; yaw: number;
  beat(b: Beat): void; /** His mouth over finished words. */ talk(words: string | null): void; /** You, or a point, or a thing. */ see(at: Vector3 | "you"): void;
  shot(s: Shot): void; homeShot(): Shot; /** Everything stands still for a moment, as in a drawn fight. */ hold(secs: number): void; /** The country is gone and he is alone on flat colour. */ alone(secs: number): void; /** Points the page can hang words on while the act lasts. */ points: Map<string, Group | Vector3>;
};

const G = 9.6, V = (x: number, y: number, z: number) => new Vector3(x, y, z), W = new Vector3();
const cry = (s: Set, name: Utter) => s.beat({ kind: "voice", name });
/** Where he stands on the page: between these two lines, whatever the window. A high phone keeps its number over his head; a low one has no room for both, so he comes up in front of it. */
const lines = (s: Set) => { const g = s.stage.goal; return s.wide ? { top: g.y + g.h - 250 - 372 * 1.06, foot: g.y + g.h - 64, full: g.y + 26 } : { top: g.y + Math.min(214, Math.max(46, g.h - 262)), foot: g.y + g.h - 12, full: g.y + 14 }; };
const solid = (s: Set, shape: Shape, ink = 1.4) => { const g = shape.geometry(), a = new Mesh(g, paint(s.stage.light, s.stage.air, { shadow: true })), b = new Mesh(g, inkLine(s.stage.light, s.stage.air, ink)), q = new Group(); q.add(a, b); q.traverse((o) => { o.frustumCulled = false; }); s.film().later(() => { q.removeFromParent(); g.dispose(); a.material.dispose(); b.material.dispose(); }); return q; };
const coinFor = (s: Set, a: Act, usd: boolean, size: number, px = 256) => { const c = new Coin(s.stage.light, s.stage.air, usd ? { tag: "$", seed: "usd", kind: "usd", wood: a.practice } : { tag: a.coin?.tag ?? "?", seed: a.coin?.seed ?? "", wood: a.practice }, size, px); s.film().later(() => c.dispose()); return c; };
const put = (s: Set, o: Group | Mesh) => { s.stage.scene.add(o); s.film().later(() => o.removeFromParent()); return o; };
const dust = (s: Set) => { const p = new Puffs(s.stage.air); put(s, p.mesh); every(s, (dt) => p.step(dt)); return p; };
/** Something that is done on every picture while the act lasts. */
const every = (s: Set, f: (dt: number) => void) => { const film = s.film(); let was = film.t; const go = () => { const dt = film.t - was; was = film.t; f(dt); }; ticks.set(film, [...(ticks.get(film) ?? []), go]); };
const ticks = new WeakMap<Film, (() => void)[]>();
export const tick = (film: Film) => { for (const f of ticks.get(film) ?? []) f(); };
/** A coin between his fingertips. Its letters look at you, whatever the hand does; it can be spun, lifted and shown bigger. */
const held = (s: Set, c: Coin, side: "L" | "R" = "R", size = c.root.scale.x) => {
  const h = { size, spin: 0, tilt: 0.06, lift: 0.86, z: 0.03, on: true, let: () => { h.on = false; } }, at = new Vector3(), up = new Vector3(0, 1, 0); c.root.removeFromParent(); s.stage.scene.add(c.root); s.film().later(() => c.root.removeFromParent());
  const go = () => { if (!h.on) return; s.me.grip[side].getWorldPosition(at); c.root.scale.setScalar(Math.max(1e-4, h.size)); const to = Math.atan2(s.stage.cam.position.x - at.x, s.stage.cam.position.z - at.z); c.root.position.copy(at).addScaledVector(up, h.size * h.lift); c.root.position.z += h.z; c.root.rotation.set(-0.08, to * 0.8 + h.spin, h.tilt, "YXZ"); }; go(); every(s, go); return h;
};
type Held = ReturnType<typeof held>;
/** Lifts what he holds to where it can be seen, without coming nearer. */
const raise = (s: Set, h: Held) => { const { me } = s, r = me.root.position, to = V(r.x - 0.225, r.y + 0.155, r.z + 0.17), from = me.grip.R.getWorldPosition(new Vector3()), at = from.clone(), z = h.z; s.film().tween(0.32, (k) => { at.lerpVectors(from, to, k); me.hand("R", at, Math.min(1, k * 1.5)); h.z = z + (-0.02 - z) * k; h.lift = 0.86 - 0.06 * k; }, ease.back); s.film().later(() => me.hand("R", null)); return V(to.x, to.y + h.size * 0.8, to.z); };
/** What he holds is put away without a gesture of its own. */
const away = (s: Set, h: Held, c: Coin) => { const k0 = h.size; s.film().tween(0.18, (k) => { h.size = k0 * (1 - k); }, ease.in); s.film().later(() => { c.root.visible = false; }); s.me.close("R", 0); };
/** Both hands open, palms up: there is nothing. */
const open = (s: Set, y = 0.0) => { const { me } = s, r = me.root.position; me.play("palms", { soft: 0.16, from: 0.2, speed: 0.35 }); me.close("R", 0); me.close("L", 0); me.hand("R", V(r.x - 0.25, r.y + y, r.z + 0.16), 1); me.hand("L", V(r.x + 0.25, r.y + y, r.z + 0.16), 1); const shut = () => { me.hand("R", null); me.hand("L", null); }; s.film().later(shut); return shut; };
const feet = (s: Set) => V(s.me.root.position.x, ground(s.me.root.position.x, s.me.root.position.z) + 0.02, s.me.root.position.z);

/** Throws what is in his hand up into the evening. Afterwards it is a star. */
function* toss(s: Set, c: Coin, to: Vector3, streak: string): Script {
  const { me } = s; const h = held(s, c);
  me.feel("sly"); void me.play("throw", { soft: 0.09, from: 0.12, speed: 1.35 }); me.close("R", 0.35); s.see(to); s.shot({ ...s.homeShot(), eager: 6 }); yield 0.47;
  s.beat({ kind: "sound", name: "whoosh" }); me.close("R", 0); h.let(); const from = c.root.position.clone(), t = new Trail(streak, 0.03, 16); put(s, t.mesh); let on = true; every(s, () => t.step(on ? c.root.position : null, s.stage.cam.position));
  s.film().tween(0.62, (k) => { c.root.position.lerpVectors(from, to, k); c.root.position.y += Math.sin(Math.PI * k) * 0.35; c.root.rotation.set(k * 21, k * 5, 0.3); c.root.scale.setScalar(c.root.scale.x * (1 - 0.012)); }, ease.out);
  const l = lines(s); s.shot(s.stage.fit(me.root.position.y - 0.5, to.y + 0.15, l.full, l.foot, { x: s.home.x + 0.12, pitch: 0.01, eager: 4.5 })); yield 0.58; on = false; c.root.visible = false;
}
/** A star where something went into the sky, or is about to come out of it. */
function* star(s: Set, at: Vector3, colour: string, secs: number): Script {
  const g = glow(s.stage.air, colour, 0.75, { hard: 5 }), h = glow(s.stage.air, "#fff6e6", 0.24, { hard: 1.6 }); for (const m of [g, h]) { m.position.copy(at); put(s, m); }
  const much = (m: Mesh, k: number) => { (m.material as unknown as { uniforms: { uMuch: { value: number }; uSize: { value: number } } }).uniforms.uMuch.value = k; };
  s.film().tween(secs, (k) => { const q = Math.sin(Math.PI * k) ** 0.6; much(g, q * 0.9); much(h, q); g.rotation.z = k; }, ease.line); yield 0;
}
/** His eyes, across the whole picture, for less than half a second. */
function* eyes(s: Set, colour: string): Script {
  const { me, stage } = s, g = stage.goal, tall = s.wide ? 190 : 118, top = Math.round(g.y + (s.wide ? g.h * 0.4 : Math.min(226, Math.max(64, g.h - tall - 74)))), cam = new PerspectiveCamera(16, 2, 0.05, 20), at = new Vector3(), fwd = new Vector3();
  me.feel("firm"); s.see("you"); me.attend.to = 1;
  me.play("idle", { soft: 0.12 }); me.also(null); const aim = () => { me.head.updateWorldMatrix(true, false); me.head.localToWorld(at.set(0, 0.05, 0.05)); fwd.set(Math.sin(me.root.rotation.y * 0.35), 0, Math.cos(me.root.rotation.y * 0.35)); const d = (s.wide ? 0.33 : 0.25) / (2 * Math.tan((16 * Math.PI) / 360) * (g.w / tall)); cam.position.copy(at).addScaledVector(fwd, d + 0.05); cam.up.set(0.05, 1, 0); cam.lookAt(at); };
  const SECS = 0.5, b = { top, tall, cam, colour: new Color(colour) }, open = (k: number) => { b.tall = Math.max(1, tall * k); b.top = top + (tall - b.tall) / 2; };
  yield 0.1; aim(); every(s, aim); open(0); stage.strip = b; s.film().later(() => { stage.strip = null; }); s.beat({ kind: "eyes", top, tall, secs: SECS }); s.beat({ kind: "sound", name: "snap" }); s.film().tween(0.07, open, ease.out); yield SECS - 0.07; s.film().tween(0.07, (k) => open(1 - k), ease.in); yield 0.07; stage.strip = null;
}
/** Up, with one turn, and what falls out of the sky is in his hand. */
function* leap(s: Set, c: Coin, from: Vector3, size: number, slam: { text: string; colour: string; flash: [string, string] }): Generator<number | (() => boolean), ReturnType<typeof held>, void> {
  const { me, stage } = s, root = me.root, y0 = root.position.y, l = lines(s), film = s.film(), high = 1.02, up = Math.sqrt((2 * high) / G), top = V(s.home.x - 0.15, y0 + high + 0.54, 0.16);
  me.feel("bright"); void me.play("jumpUp", { soft: 0.05, speed: 1.7 }); s.see(from); stage.look({ ...stage.fit(y0 - 0.55, y0 + high + 0.86, l.full + 10, l.foot + 30, { x: s.home.x + 0.1, pitch: -0.07, roll: -0.05, eager: 9 }) }); yield 0.17;
  s.beat({ kind: "sound", name: "boots" }); cry(s, "hup"); const p = dust(s); p.puff(feet(s), { n: 9, out: 0.34, up: 0.07, size: 0.07, secs: 0.5 }); me.play("air", { soft: 0.07 }); me.hand("R", top, 1); me.close("R", 0.1);
  c.root.visible = true; c.root.scale.setScalar(size * 0.4); c.root.position.copy(from); const t = new Trail("#fff1c2", 0.055, 14); put(s, t.mesh); let on = true; every(s, () => t.step(on ? c.root.position : null, stage.cam.position));
  film.tween(up, (k) => { const q = 1 - (1 - k) ** 2; root.position.y = y0 + high * q; c.root.position.lerpVectors(from, top, k * k * (3 - 2 * k)); c.root.scale.setScalar(size * (0.4 + 0.6 * k)); c.root.rotation.set(0.2, (1 - k) * 15, 0.15); root.rotation.y = s.yaw + (1 - k) * -6.283 * (k > 0 ? 1 : 0); }, ease.line);
  yield up; on = false;
  // The catch: two flat colours, lines, letters, and nothing moves.
  me.close("R", 0.75); s.beat({ kind: "flash", colours: slam.flash, secs: 0.13 }); s.beat({ kind: "lines", colour: slam.flash[1], secs: 0.75 }); s.beat({ kind: "slam", text: slam.text, colour: slam.colour, secs: 1.05 }); s.beat({ kind: "sound", name: "bell" }); stage.shake(0.5); c.flash(0.7); film.tween(0.35, (k) => c.flash(0.7 * (1 - k))); s.alone(0.2); s.hold(0.13); yield 0.12;
  const h = held(s, c, "R", size); film.tween(0.5, (k) => { h.spin = (1 - k) * -6.283; }, ease.out);
  film.tween(up * 0.92, (k) => { root.position.y = y0 + high * (1 - k * k); }, ease.line); yield up * 0.92 - 0.1; me.hand("R", null); me.play("land", { soft: 0.06, speed: 1.15 }); yield 0.1;
  root.position.y = y0; stage.shake(0.8); s.beat({ kind: "sound", name: "thud" }); p.puff(feet(s), { n: 14, out: 0.52, up: 0.06, size: 0.085, secs: 0.6 }); me.puff = 0.7; s.see("you"); me.feel("laugh"); s.shot({ ...s.homeShot(), eager: 8 }); return h;
}
/** Three quick steps towards you, until he fills the picture. */
function* near(s: Set, z = 0.72, aside = 0): Script {
  const { me, stage } = s, root = me.root, from = root.position.z, x0 = root.position.x, l = lines(s), film = s.film(), secs = (z - from) / 1.5; me.play("jog", { soft: 0.09, speed: 0.62 }); s.see("you");
  const y = root.position.y; s.shot(stage.fit(y - 0.04, y + 0.68, l.top, l.foot + (s.wide ? 60 : 24), { x: x0, z, pitch: 0.03, eager: 5.5 }));
  film.tween(secs, (k) => { root.position.x = x0 + aside * k; root.position.z = from + (z - from) * k; root.position.y = 0.5 + ground(root.position.x, Math.min(root.position.z, 0.4)); root.rotation.y = s.yaw * (1 - k) + 0.1 * k; }, ease.line); yield secs;
}
/** Back to where he lives, looking at you. */
function* back(s: Set): Script {
  const { me } = s, root = me.root, from = root.position.clone(), film = s.film(), secs = Math.max(0.3, from.distanceTo(s.home) / 1.05); s.shot({ ...s.homeShot(), eager: 4 }); me.play("walk", { soft: 0.16, speed: -1.5 }); me.feel("calm");
  film.tween(secs, (k) => { root.position.lerpVectors(from, s.home, k); root.rotation.y = 0.1 + (s.yaw - 0.1) * k; }, ease.both); yield secs; me.play("idle", { soft: 0.2 }); yield 0.15;
}
/** Holds something up to the glass beside his face, turns it once, and says his sentence. */
function* present(s: Set, a: Act, h: ReturnType<typeof held>, c: Coin, secs: number): Script {
  const { me } = s, film = s.film(), size = h.size, root = me.root, there = V(root.position.x - (s.wide ? 0.235 : 0.215), root.position.y + 0.1, root.position.z + 0.2), hand = me.grip.R.getWorldPosition(new Vector3()), from = hand.clone(); me.play("idle", { soft: 0.18 }); me.feel("proud"); s.points.set("act:coin", c.root as Group);
  film.tween(0.42, (k) => { hand.lerpVectors(from, there, k); me.hand("R", hand, Math.min(1, k * 1.6)); }, ease.both); film.later(() => me.hand("R", null)); film.tween(0.5, (k) => { h.size = size * (1 + 0.24 * k); h.tilt = 0.06 + 0.06 * k; h.z = 0.03 - 0.055 * k; h.lift = 0.86 - 0.08 * k; }, ease.back); yield 0.3; s.see(V(there.x, there.y + 0.12, there.z)); film.tween(1.1, (k) => { h.spin = k * 6.283; }, ease.both); yield 0.55;
  s.see("you"); s.talk(a.line); me.feel("bright"); void me.also("talk", "armL", { soft: 0.2 }); const talk = Math.max(1.4, secs - 1.6); yield talk * 0.6; s.see(V(there.x, there.y + 0.12, there.z)); me.feel("glad"); film.tween(0.5, (k) => { hand.copy(there); hand.y += Math.sin(Math.PI * k) * 0.035; me.hand("R", hand, 1); }, ease.line); yield talk * 0.14; s.see("you"); yield talk * 0.26; void me.also(null); me.feel("calm");
}
/** Into the bag on his hip. */
function* bag(s: Set, c: Coin, h: ReturnType<typeof held>): Script {
  const { me } = s, film = s.film(), k0 = h.size; me.hand("R", null); void me.play("putback", { soft: 0.14, speed: 1.5 }); yield 0.36; film.tween(0.3, (k) => { h.size = k0 * (1 - k); h.lift = 0.86 * (1 - k); }, ease.in); yield 0.32; h.let(); c.root.visible = false; me.close("R", 0); s.beat({ kind: "sound", name: "rustle" });
}

const STREAK = "#ffe08a", up = (s: Set) => V(s.home.x + 0.42, s.home.y + 1.95, -0.5);
/** Money became a coin. */
function* bought(a: Act, s: Set): Script {
  if (a.short || a.practice) { yield* shown(a, s); return; }
  const usd = coinFor(s, a, true, 0.07, 128), coin = coinFor(s, a, false, 0.12, 512), sky = up(s), [face, rim, cut] = coinColours(a.coin?.seed || a.coin?.tag || "");
  yield* toss(s, usd, sky, STREAK); yield* star(s, sky, "#ffd27a", 0.5); s.beat({ kind: "sound", name: "tick" }); yield 0.1;
  yield* eyes(s, cut); const h = yield* leap(s, coin, sky, 0.12, { text: a.coin?.tag ?? "", colour: rim, flash: [face, rim] });
  s.beat({ kind: "shout", text: "got", secs: 0.8 }); yield 0.42; yield* near(s, 0.72, s.wide ? 0.06 : 0.1); yield* present(s, a, h, coin, a.first ? 5 : 4.2); yield* bag(s, coin, h); yield* back(s);
}
/** The third of its kind that day, or only practice: he holds it out, says it, and that is all. */
function* shown(a: Act, s: Set): Script {
  const c = coinFor(s, a, a.kind === "sell", 0.115, 256), { me } = s, h = held(s, c); s.beat({ kind: "sound", name: a.practice ? "wood" : "tick" }); s.see("you"); me.close("R", 0.7); raise(s, h); me.feel(a.practice ? "calm" : "glad"); s.points.set("act:coin", c.root as Group);
  s.film().tween(0.9, (k) => { h.spin = k * 6.283; }, ease.both); s.talk(a.line); yield 1.7; yield* bag(s, c, h); me.play("idle", { soft: 0.2 });
}
/** A coin became money. More or less than it had cost: the same seconds, the same steps, two honest piles. */
function* sold(a: Act, s: Set): Script {
  if (a.short || a.practice) { yield* shown(a, s); return; }
  const { me } = s, film = s.film(), coin = coinFor(s, a, false, 0.095, 256), usd = coinFor(s, a, true, 0.12, 512), sky = up(s), [, , cut] = coinColours(a.coin?.seed || a.coin?.tag || "");
  yield* toss(s, coin, sky, coinColours(a.coin?.seed || a.coin?.tag || "")[1]); yield* star(s, sky, "#ffd27a", 0.5); s.beat({ kind: "sound", name: "tick" }); yield 0.1;
  yield* eyes(s, cut); yield* leap(s, usd, sky, 0.12, { text: a.coin?.tag ?? "", colour: "#ffe08a", flash: ["#ffc53a", "#fff1c2"] }); s.beat({ kind: "shout", text: "sold", secs: 0.8 }); yield 0.42; yield* near(s, 0.66);
  // His hands are the scale: what it had cost on one, what came back on the other.
  const both = typeof a.cost === "number" && typeof a.back === "number" && a.cost > 0 && a.back >= 0, most = both ? Math.max(a.cost!, a.back!) : 1, N = 13, root = me.root, y = root.position.y;
  usd.root.visible = false; me.play("palms", { soft: 0.16, from: 0.2, speed: 0.4 }); me.feel("calm"); const hand = (x: number) => V(root.position.x + x, y + 0.13, root.position.z + 0.24); me.hand("R", hand(-0.2), 1); me.hand("L", hand(0.2), 1); me.close("R", 0); me.close("L", 0); film.later(() => { me.hand("R", null); me.hand("L", null); });
  const pile = (n: number, x: number, id: string) => { const p = new Stack(s.stage.light, s.stage.air, Math.max(1, n), { tag: "$", seed: "usd", kind: "usd" }, 0.05); p.root.position.copy(hand(x)).add(V(0, 0.035, 0.02)); put(s, p.root); film.later(() => p.dispose()); const at = V(p.root.position.x, p.root.position.y + p.tall + 0.05, p.root.position.z); s.points.set(id, at); return p; };
  // Seen from the front his right hand is on the left: first the cost, then what came back, as one reads.
  const left = both ? pile(Math.round((a.cost! / most) * N), -0.2, "act:cost") : null, right = pile(both ? Math.round((a.back! / most) * N) : 9, both ? 0.2 : -0.2, "act:back"); yield 0.3; s.see("you");
  if (left) { film.tween(0.75, (k) => left.grow(k), ease.line); s.beat({ kind: "sound", name: "tick" }); s.see(left.root.position); yield 0.85; s.see(right.root.position); } film.tween(0.75, (k) => right.grow(k), ease.line); s.beat({ kind: "sound", name: "tick" }); yield 0.65;
  const glad = relief(a, N); if (glad) cry(s, glad);
  s.see("you"); s.talk(a.line); yield 1.9; void me.also("yes", "head", { soft: 0.15 }); yield 0.7; void me.also(null); const p0 = right.root.scale.x; film.tween(0.3, (k) => { for (const p of [left, right]) p?.root.scale.setScalar(Math.max(1e-4, p0 * (1 - k))); }, ease.in); s.beat({ kind: "sound", name: "rustle" }); yield 0.32; me.hand("R", null); me.hand("L", null); yield* back(s);
}
/** Gone up, and nothing has come down yet. */
function* sent(a: Act, s: Set): Script {
  const c = coinFor(s, a, true, 0.07, 128), sky = V(s.home.x + 0.46, s.home.y + 1.06, -0.4), { me } = s; yield* toss(s, c, sky, STREAK); yield* star(s, sky, "#ffd27a", 2.9); s.see(sky); me.feel("wonder"); void me.play("peer", { soft: 0.2 }); s.talk(a.line); s.shot({ ...s.homeShot(), eager: 3 }); yield 2.1; s.see("you"); me.play("idle", { soft: 0.25 });
}
/** What went up comes down again as it was. */
function* failed(a: Act, s: Set): Script {
  const { me, stage } = s, film = s.film(), c = coinFor(s, a, true, 0.085, 256), sky = up(s), l = lines(s), y = me.root.position.y, hand = V(s.home.x - 0.2, y + 0.56, 0.2); c.root.position.copy(sky); s.stage.scene.add(c.root); s.see(sky); me.feel("wonder"); stage.look(stage.fit(y - 0.5, sky.y + 0.1, l.full, l.foot, { x: s.home.x, pitch: 0.02, eager: 6 })); me.hand("R", hand, 1); film.later(() => me.hand("R", null)); yield 0.35;
  film.tween(0.62, (k) => { c.root.position.lerpVectors(sky, hand, k); c.root.rotation.set(k * 9, 0.4, k * 3); }, ease.in); yield 0.6; me.close("R", 0.6); s.beat({ kind: "sound", name: "dull" }); cry(s, "oh"); stage.shake(0.25); const h = held(s, c); me.feel("worry"); s.shot({ ...s.homeShot(), eager: 5 }); const at = raise(s, h); me.play("idle", { soft: 0.2 }); s.see(at); yield 0.7;
  s.see("you"); s.talk(a.line); void me.also("no", "head", { soft: 0.2 }); yield a.kind === "dropped" ? 1.4 : 2.4; void me.also(null); yield* bag(s, c, h); me.play("idle", { soft: 0.2 });
}

/** He wants to throw, and something is there that does not let him. Which one tells you whose rule it was. */
function* refused(a: Act, s: Set): Script {
  const { me, stage } = s, film = s.film(), root = me.root, by = a.by ?? "belt", c = coinFor(s, a, true, 0.07, 128), y = root.position.y, h = held(s, c); me.close("R", 0.4); film.later(() => me.close("R", 0)); me.feel("sly"); s.see(up(s)); void me.play("throw", { soft: 0.1, from: 0.1, speed: 1.1 });
  const speak = function* (secs: number): Script { s.see("you"); s.talk(a.line); yield secs; }, calm = () => { me.feel("calm"); };
  if (by === "wall") {
    const g = solid(s, wall(new Shape(0.004))); g.position.set(s.home.x - 0.06, y - 1.75, 0.34); g.rotation.y = 0.12; put(s, g); yield 0.22; film.tween(0.2, (k) => { g.position.y = y - 1.75 + 0.98 * k; }, ease.out); yield 0.19; stage.shake(0.9); s.beat({ kind: "sound", name: "stone" }); cry(s, "whoa"); dust(s).puff(V(s.home.x, y - 0.46, 0.45), { n: 12, out: 0.6, up: 0.05, size: 0.08 });
    me.play("startle", { soft: 0.05, speed: 1.2 }); me.feel("shock"); yield 0.55; calm(); away(s, h, c); me.play("lean", { soft: 0.25 }); yield* speak(2.9); film.tween(0.45, (k) => { g.position.y = y - 0.77 - 1 * k; }, ease.in); yield 0.35;
  } else if (by === "gate") {
    const g = solid(s, gate(new Shape(0.004).down(0.78, 0, 0))), x = s.home.x - 0.54; g.scale.setScalar(0.68); g.position.set(x, y - 0.5, 0.36); put(s, g); film.tween(0.4, (k) => { g.rotation.y = -1.7 * (1 - k); }, ease.in); yield 0.4; away(s, h, c); stage.shake(0.5); s.beat({ kind: "sound", name: "wood" }); cry(s, "hmm"); me.play("fold", { soft: 0.22 }); calm(); yield* speak(3.1); film.tween(0.5, (k) => { g.position.y = y - 0.5 - 0.9 * k; }, ease.in); yield 0.4;
  } else if (by === "belt") {
    // The rope round his waist goes to a peg in the ground, and it is as long as he was told it may be.
    yield 0.3; const peg = V(s.home.x - 1.25, ground(s.home.x - 1.25, 0.1) + 0.05, 0.1), r = new Trail("#e8b070", 0.024, 12); r.mesh.renderOrder = 0; put(s, r.mesh); const at = new Vector3(), q = new Vector3(); let slack = 0.4; every(s, () => { me.hips.getWorldPosition(at); at.y += 0.02; const way: Vector3[] = []; for (let i = 0; i < 12; i++) { const k = i / 11; way.push(q.lerpVectors(at, peg, k).clone().setY(at.y + (peg.y - at.y) * k - Math.sin(Math.PI * k) * slack * 0.3)); } (r as unknown as { way: Vector3[] }).way = way; r.step(way.shift()!, stage.cam.position); });
    film.tween(0.3, (k) => { root.position.x = s.home.x + 0.34 * k; slack = 0.4 * (1 - k); }, ease.in); me.play("jog", { soft: 0.08 }); yield 0.3; s.beat({ kind: "sound", name: "creak" }); cry(s, "oof"); stage.shake(0.4); me.play("startle", { soft: 0.04, speed: 1.1 }); me.feel("shock"); film.tween(0.35, (k) => { root.position.x = s.home.x + 0.34 * (1 - k); slack = 0.35 * k; }, ease.out); away(s, h, c); yield 0.55; calm(); me.play("ponder", { soft: 0.25 }); yield* speak(2.8);
  } else if (by === "smoke") {
    const coin = coinFor(s, a, false, 0.12, 256), sky = up(s), hand = V(s.home.x - 0.18, y + 0.5, 0.26); yield 0.45; c.root.visible = false; coin.root.position.copy(sky); stage.scene.add(coin.root); s.see(sky); me.hand("R", hand, 1); film.later(() => me.hand("R", null)); film.tween(0.7, (k) => { coin.root.position.lerpVectors(sky, hand, k); coin.root.rotation.y = k * 9; }, ease.in); yield 0.68; coin.root.visible = false; const p = dust(s); p.puff(hand, { n: 16, out: 0.22, up: 0.18, size: 0.09, secs: 1.1, rise: 0.34, colours: ["#e6dcf6", "#c9b8e6", "#a893cf"] }); s.beat({ kind: "sound", name: "leaf" }); me.close("R", 0.9); me.feel("wonder"); cry(s, "huh"); yield 0.5; open(s); yield* speak(2.8);
  } else if (by === "nail") {
    const coin = coinFor(s, a, false, 0.13, 256), at = V(s.home.x + 0.24, ground(s.home.x + 0.24, 0.34) + 0.17, 0.34); coin.root.position.copy(at); coin.root.rotation.set(-0.35, 0, -0.08); stage.scene.add(coin.root); const n = new Shape(0.001); n.down(0, 0, 0, 1.05, 0, 0).stick(0.014, 0.014, 0.12, "#8a8fa3", 7).down(0, 0.12, 0).stick(0.036, 0.036, 0.014, "#c4c9da", 9).up().up(); const g = solid(s, n, 1.2); g.position.copy(at).add(V(0.008, 0.098, 0.0)); g.scale.setScalar(0.8); put(s, g);
    c.root.visible = false; s.see(at); me.feel("bright"); void me.play("pickup", { soft: 0.12, speed: 1.1 }); yield 0.8; s.beat({ kind: "sound", name: "knock" }); cry(s, "huh"); film.tween(0.5, (k) => { coin.root.position.x = at.x + Math.sin(k * 40) * 0.012 * (1 - k); }, ease.line); me.feel("shock"); yield 0.6; me.play("no", { soft: 0.2 }); me.feel("firm"); yield* speak(2.8);
  } else if (by === "bag") {
    yield 0.25; c.root.visible = false; const l = solid(s, leaf(new Shape(0)), 1); put(s, l); l.position.set(s.home.x + 0.12, y + 0.05, 0.32); open(s); me.feel("worry"); cry(s, "oh"); film.tween(1.6, (k) => { l.position.set(s.home.x + 0.12 + Math.sin(k * 9) * 0.1, y + 0.08 - 0.56 * k, 0.36); l.rotation.set(Math.sin(k * 11) * 0.8, k * 4, Math.cos(k * 8) * 0.7); }, ease.line); s.beat({ kind: "sound", name: "leaf" }); s.see(l.position); yield 1.1; yield* speak(2.9);
  } else {
    yield 0.25; away(s, h, c); const p = dust(s), f = (x: number, yy: number, z: number, n = 7) => p.puff(V(s.home.x + x, y + yy, z), { n, out: 0.42, up: 0.05, size: 0.15, secs: 3.4, rise: 0.05, flat: true, colours: ["#d9cbea", "#c6b3de", "#b7a0d4"] }); f(-0.5, -0.36, 0.42); f(0.5, -0.32, 0.36); s.beat({ kind: "sound", name: "whoosh" }); void me.play("peer", { soft: 0.16 }); me.feel("wonder"); cry(s, "hmm"); yield 0.4; f(0, -0.4, 0.46); f(-0.7, 0.05, -0.5, 6); yield 0.35; f(0.65, 0, -0.5, 6); f(0.1, -0.34, 0.5); yield 0.45; yield* speak(2.6); void me.also("no", "head"); yield 0.5; void me.also(null);
  }
  s.see("you"); me.play("idle", { soft: 0.25 }); yield 0.2;
}

/** A lantern in his hand says how the permission is: burning, low, or out. */
function* lanternWork(a: Act, s: Set): Script {
  const { me } = s, film = s.film(), r = me.root.position, g = solid(s, lamp(new Shape(0.001)), 1.3), fire = glow(s.stage.air, "#ffe6a8", 0.12, { flicker: 0.2, hard: 5 }), on = glow(s.stage.air, "#ffb347", 0.5, { flicker: 0.12, hard: 1.8 }); for (const m of [on, fire]) { g.add(m); m.position.set(0, -0.182, 0.06); } film.later(() => { on.removeFromParent(); fire.removeFromParent(); });
  const u = (m: Mesh) => (m.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch, lit = (k: number) => { u(on).value = k; u(fire).value = Math.min(1, k * 1.6); }; g.scale.setScalar(1.35); put(s, g); const at = new Vector3(), was = me.grip.R.getWorldPosition(new Vector3()), to = V(r.x - 0.27, r.y + 0.17, r.z + 0.16), hand = was.clone(); let swing = 0.5;
  me.close("R", 0.9); film.later(() => { me.close("R", 0); me.hand("R", null); }); film.tween(0.45, (k) => { hand.lerpVectors(was, to, k); me.hand("R", hand, Math.min(1, k * 1.5)); }, ease.both); every(s, (dt) => { me.grip.R.getWorldPosition(at); g.position.copy(at); g.position.y -= 0.01; swing *= Math.exp(-dt * 1.2); g.rotation.z = Math.sin(film.t * 5.2) * swing * 0.4; });
  if (a.kind === "renewed") { lit(0); me.feel("wonder"); yield 0.6; s.beat({ kind: "sound", name: "flint" }); cry(s, "aha"); film.tween(0.5, (k) => lit(k * 0.9), ease.back); me.feel("glad"); s.see("you"); s.talk(a.line); yield 1.9; }
  else if (a.kind === "expiring") { film.tween(1.4, (k) => lit(0.9 - 0.55 * k)); me.feel("worry"); cry(s, "hmm"); yield 0.7; s.see("you"); s.talk(a.line); yield 2.8; }
  else { lit(0.4); me.feel("worry"); yield 0.8; film.tween(0.35, (k) => lit(0.4 * (1 - k))); s.beat({ kind: "sound", name: "leaf" }); dust(s).puff(V(g.position.x, g.position.y - 0.2, g.position.z + 0.05), { n: 4, out: 0.04, up: 0.1, size: 0.035, secs: 1.2, rise: 0.3, colours: ["#d9cbea", "#b7a0d4"] }); cry(s, "oh"); yield 0.6; me.feel("sad"); s.see("you"); s.talk(a.line); yield 2.6; }
  me.play("idle", { soft: 0.25 });
}
/** Something heavy lands beside him. It is yours, not something he has earned. */
function* moneyIn(a: Act, s: Set): Script {
  const { me, stage } = s, film = s.film(), g = solid(s, sack(new Shape(0.004)), 1.6), y = me.root.position.y, at = V(s.home.x - 0.43, ground(s.home.x - 0.43, 0.12), 0.12); g.position.set(at.x, y + 2.4, at.z); put(s, g); s.see(g.position); me.feel("wonder"); yield 0.15; film.tween(0.48, (k) => { g.position.y = y + 2.4 - (y + 2.4 - at.y) * k; g.rotation.z = (1 - k) * 0.5; }, ease.in); yield 0.47;
  stage.shake(1); s.beat({ kind: "sound", name: "thud" }); cry(s, "whoa"); dust(s).puff(V(at.x, at.y + 0.03, at.z + 0.1), { n: 14, out: 0.6, up: 0.06, size: 0.09 }); film.tween(0.4, (k) => { g.scale.set(1 + 0.16 * Math.sin(k * 9) * (1 - k), 1 - 0.2 * Math.sin(k * 9) * (1 - k), 1); }, ease.line); void me.play("startle", { soft: 0.05, speed: 1.3 }); me.feel("shock"); yield 0.6; me.feel("glad"); void me.play("reach", { soft: 0.2 }); yield 0.6; s.see("you"); s.talk(a.line); me.play("talk", { soft: 0.25 }); yield 2.7; film.tween(0.3, (k) => g.scale.setScalar(Math.max(1e-3, 1 - k)), ease.in); yield 0.3; me.play("idle", { soft: 0.2 });
}
/** The bow goes onto his back: he buys nothing more, and he can still sell. */
function* lossStop(a: Act, s: Set): Script {
  const { me } = s, film = s.film(), g = solid(s, bow(new Shape(0.0015)), 1.3); film.later(lend(g, me.grip.L)); me.close("L", 0.9); film.later(() => me.close("L", 0)); me.play("holdout", { soft: 0.2 }); me.feel("firm"); s.see(g.getWorldPosition(W).clone()); yield 0.9; s.beat({ kind: "sound", name: "creak" }); cry(s, "sigh"); void me.play("putback", { soft: 0.15 }); yield 0.55; me.close("L", 0); film.later(lend(g, me.chest, [0.02, 0.02, -0.16], [0, 0, 0.75])); yield 0.6; me.play("fold", { soft: 0.25 }); s.see("you"); me.feel("calm"); s.talk(a.line); yield 2.7; me.play("idle", { soft: 0.25 });
}
/** He held a coin against the light and gave it back to the evening. */
function* looked(a: Act, s: Set): Script {
  const { me } = s, film = s.film(), c = coinFor(s, a, false, 0.1, 256), h = held(s, c); me.close("R", 0.7); film.later(() => me.close("R", 0)); const at = raise(s, h); me.feel("think"); cry(s, "hmm"); yield 0.4; s.see(at); film.tween(1, (k) => { h.spin = k * 6.283; }, ease.both); yield 1; void me.also("no", "head", { soft: 0.18 }); s.see("you"); s.talk(a.line); yield 1.7; void me.also(null); me.hand("R", null); h.let(); const from = c.root.position.clone(), to = V(s.home.x + 1.5, s.home.y + 2.2, -1.2); void me.play("throw", { soft: 0.1, from: 0.4, speed: 1.4 }); film.tween(0.7, (k) => { c.root.position.lerpVectors(from, to, k); c.root.rotation.x = k * 14; c.root.scale.setScalar(0.1 * (1 - 0.7 * k)); }, ease.out); yield 0.75; me.play("idle", { soft: 0.2 });
}
/** Another agent comes over from the fire and says to him what it answered in the talk of all agents. The page draws its words over its head ("act:guest"). */
function* said(a: Act, s: Set): Script {
  const g = s.guest; if (!g) { yield* small(a, s); return; }
  const { me, stage, home } = s, film = s.film(), gap = s.wide ? 0.78 : 0.66, z = home.z + 0.04, x1 = home.x - gap, x0 = home.x - (s.wide ? 3.3 : 2.1), eye = new Vector3(), him = new Vector3(), way = g.pace("jog") * 1.05;
  let follow = true, you = false, talk = -1; const on = (x: number) => { g.root.position.set(x, 0.5 + ground(x, z), z); }; on(x0); g.root.rotation.y = Math.PI / 2; g.play("jog", { soft: 0.01, speed: 1.05 }); g.feel("bright"); g.still(); put(s, g.root);
  every(s, (dt) => { if (you) stage.cam.getWorldPosition(eye); else me.head.getWorldPosition(eye); g.lookAt(eye); if (talk >= 0) { talk += dt * 11; g.face.say.to = 0.25 + 0.55 * Math.abs(Math.sin(talk) * Math.sin(talk * 0.37 + 1)); } g.step(dt); if (follow) s.see(g.head.getWorldPosition(him)); });
  // Both of them in the picture, with room over their heads for what is said.
  const v = stage.goal, foot = v.y + v.h - (s.wide ? 64 : 14), top = Math.min(v.y + (s.wide ? 236 : 322), foot - (s.wide ? 260 : 130)); s.shot(stage.fit(home.y - (s.wide ? 0.5 : 0.22), home.y + 0.6, top, foot, { x: home.x - (s.wide ? gap + 0.16 : gap * 0.46), pitch: 0.05, eager: 4.5 }));
  me.feel("wonder"); me.play("idle", { soft: 0.2 }); s.beat({ kind: "sound", name: "boots" }); const turn = (who: Group, to: number, secs: number) => { const from = who.rotation.y; film.tween(secs, (k) => { who.rotation.y = from + (to - from) * k; }, ease.both); }; turn(me.root, s.yaw - 0.55, 0.5);
  const run = (x1 - x0) / way; film.tween(run, (k) => on(x0 + (x1 - x0) * k), ease.line); yield run - 0.1; g.play("idle", { soft: 0.2 }); yield 0.1; turn(g.root, 0.62, 0.35); yield 0.28;
  s.points.set("act:guest", g.head as unknown as Group); talk = 0; g.play("talk", { soft: 0.22 }); const secs = Math.max(2.8, Math.min(7.2, 1.7 + a.line.length * 0.042)); yield secs * 0.5; you = true; me.feel("glad"); yield secs * 0.22; you = false; void me.also("yes", "head", { soft: 0.18 }); yield secs * 0.28;
  talk = -1; g.face.say.to = 0; g.feel("glad"); you = true; g.play("idle", { soft: 0.2 }); void g.also("wave", "armR", { soft: 0.16 }); s.see("you"); follow = false; yield 0.95; void me.also(null); void g.also(null); s.points.delete("act:guest"); you = false;
  turn(g.root, -Math.PI / 2, 0.28); g.play("jog", { soft: 0.14, speed: 1.05 }); s.beat({ kind: "sound", name: "boots" }); s.shot({ ...s.homeShot(), eager: 3 }); turn(me.root, s.yaw, 0.6); film.tween(run * 0.9, (k) => on(x1 + (x0 - x1) * k), ease.in); yield run * 0.9; me.feel("calm");
}
/** Everything small: one movement, one face, his sentence. */
const SMALL: Partial<Record<Act["kind"], { does: Parameters<Actor["play"]>[0]; mood: Parameters<Actor["feel"]>[0]; secs: number; then?: Parameters<Actor["play"]>[0]; sound?: string; cry?: Utter }>> = {
  stopped: { does: "sitDown", mood: "calm", secs: 2.4, then: "sit" }, started: { does: "sitUp", mood: "glad", secs: 2.6, cry: "hup" }, woke: { does: "getUp", mood: "sleepy", secs: 3.2, sound: "rustle", cry: "yawn" }, energy: { does: "mend", mood: "sleepy", secs: 3 }, kept: { does: "yes", mood: "glad", secs: 1.9, sound: "tick" }, hello: { does: "wave", mood: "bright", secs: 2.4 }, moneyOut: { does: "idle", mood: "calm", secs: 2.4 }, said: { does: "listen", mood: "wonder", secs: 3 },
};
function* small(a: Act, s: Set): Script {
  const m = SMALL[a.kind]; if (!m) return; const { me } = s; s.see("you"); me.feel(m.mood); void me.play(m.does, { soft: 0.18, again: true });
  if (m.does === "sitDown") { const g = solid(s, seat(), 1.2), x = me.root.position.x + SEAT[0], z = me.root.position.z + SEAT[2]; g.position.set(x, -9, z); put(s, g); s.film().tween(0.3, (k) => { g.position.y = ground(x, z) - 0.02 - 0.36 * (1 - k); }, ease.back); }
  if (m.sound) s.beat({ kind: "sound", name: m.sound }); if (m.cry) cry(s, m.cry); yield 0.35; s.talk(a.line); yield m.secs - 0.35; me.feel(a.kind === "woke" ? "glad" : m.mood); me.play(m.then ?? "idle", { soft: 0.28 }); yield 0.2;
}

/** The script for a piece of news. Unknown ones are only said. */
export function script(a: Act, s: Set): Script {
  switch (a.kind) {
    case "buy": return bought(a, s); case "sell": return sold(a, s); case "sent": return sent(a, s); case "failed": case "dropped": return failed(a, s); case "refused": return refused(a, s);
    case "expiring": case "expired": case "renewed": return lanternWork(a, s); case "moneyIn": return moneyIn(a, s); case "lossStop": return lossStop(a, s); case "looked": return looked(a, s); case "said": return said(a, s); default: return small(a, s);
  }
}
