/**
 * THE LONGER TOYS. An acorn that he catches, and has an idea about; round and round until he sits down; a dance for whoever
 * claps; and once round the world. Each of them is one small scene, told in seconds. What it may use comes from the toybox
 * (`Kit`), and the toybox clears up after it, whatever ends it: so nothing in here has to think of being interrupted.
 */
import { Vector3 } from "three";
import type { Side } from "./actor";
import type { Script } from "./film";
import type { Puffs } from "./fx";
import type { Puppet } from "./puppet";
import type { Host } from "./toys";
import { acorn as nutOf, bang, note, sign, star as starOf, thing, type Solid } from "./trinkets";
import { clamp } from "./turn";

export type Kit = {
  readonly h: Host; readonly body: Puppet; readonly dust: Puffs;
  /** Done on every picture from now on: seconds since, seconds since the last. */ each(f: ((t: number, dt: number) => void) | null): void;
  /** Stands or flies about for as long as this toy lasts. */ take(s: Solid): Solid; drop(s: Solid): void;
  /** What he looks at, as you see it. Null: the finger again, or you. */ look(p: Vector3 | null): void;
  /** A small light does what a finger would. */ lead(path: (t: number) => Vector3): void; unlead(): void;
  /** From here on something new may begin. */ easy(): void; told(): void; back(): Script; breath(): Script; puff(n: number, out: number): void;
  /** Every small bend, and both hands, back to where the movement has them. */ loose(w?: number): void;
};
const V = new Vector3(), W = new Vector3(), D = new Vector3(), SIDES = ["L", "R"] as const, G = 9.5;
const soft = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
/** A place measured from him: to his left, up from his middle, before him. */
const by = (k: Kit, x: number, y: number, z: number, out = V) => k.h.me.root.localToWorld(out.set(x, y, z));
const LEAVES = ["#ffb27a", "#f58f6c", "#ffd08a", "#d9708a"], GOLD = ["#ffe08a", "#ffc65c", "#fff3d0"];

// ── the acorn ───────────────────────────────────────────────────────────
/** From this moment of the throw on it is out of his hand. */
const LOOSE = 0.35;
/** So far before the eye is the glass. */
const GLASS = 0.75;
export function* acorn(k: Kit, led: boolean): Script {
  const { h, body } = k, { me, stage } = h, nut = k.take(thing(stage, nutOf)), burst = k.take(sign(stage, bang, 0.9)), p = nut.root.position, from = new Vector3(), palm = new Vector3(), tree = h.tree()?.clone() ?? new Vector3(-1.4, 1.5, -3), u = h.wide() ? 0.64 : 0.74, v0 = 0.33;
  let now: "tree" | "comes" | "held" | "up" | "arm" | "flies" | "glass" | "gone" = "tree", s = 0, vy = 0, turn = 0, size = 1, low = 0; const to = (n: typeof now) => { now = n; s = 0; }; nut.root.visible = burst.root.visible = false;
  /** A point of the glass: across, down, both from nothing to one. It stays where it is on the page, however the picture shakes. */
  const pane = (x: number, y: number, out: Vector3) => { const c = stage.cam; out.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(c).sub(c.position); return out.multiplyScalar(GLASS / out.dot(c.getWorldDirection(D))).add(c.position); };
  const inHand = () => { me.grip.R.getWorldPosition(p); p.y += 0.02; p.z += 0.012; nut.root.rotation.set(0.25, me.root.rotation.y, 0.2); };
  k.each((_t, dt) => {
    s += dt; const r = nut.root;
    if (now === "comes") {
      // Out of the crown and over to him; it is drawn larger while it is far away, or nobody would see it come.
      const l = clamp(s / 0.88); by(k, -0.2, 0.31, 0.2, palm); p.lerpVectors(from, palm, l); p.y += 2.1 * l * (1 - l) * (1 - 0.35 * l); size = 2.7 - 1.7 * l; turn += dt * 11; r.rotation.set(turn * 0.6, 0, turn); if (l > 0.3) { me.hand("R", palm, 1, 14); me.bend("spine", -0.05, 0, 0.05 * l, 8); }
      if (l >= 1) { to("held"); low = 1; me.close("R", 1); body.flat.v += 1.9; body.tz.v += 0.9; h.sound("snap"); h.voice?.("aha"); me.feel("bright"); }
    } else if (now === "held") { low *= Math.exp(-dt * 9); me.hand("R", by(k, -0.165, 0.15 - 0.07 * low, 0.2), 1, 13); inHand(); }
    else if (now === "up") { vy -= G * dt; p.y += vy * dt; turn += dt * 9; r.rotation.set(0, 0, turn); me.hand("R", W.set(p.x, by(k, 0, 0.13 + clamp(vy) * 0.05, 0).y, p.z), 1, 16); if (vy < 0 && p.y < me.grip.R.getWorldPosition(W).y + 0.03) { to("held"); low = 0.9; me.close("R", 1); body.flat.v += 0.9; h.sound("snap"); } }
    else if (now === "arm") inHand();
    else if (now === "flies") {
      const l = clamp(s / 0.17); p.lerpVectors(from, pane(u, v0, W), l); turn += dt * 26; r.rotation.set(turn, 0, turn * 0.4);
      if (l >= 1) { to("glass"); h.sound("knock"); stage.shake(0.85); burst.root.visible = true; }
    }
    if (now === "glass") {
      // Tock. For a moment it sticks; then it goes down, a little at a time, as things do on glass.
      const e = clamp((s - 0.62) / 1.55), fall = clamp(e ** 1.6 + 0.03 * Math.sin(e * 26) * e * (1 - e) * 4), flat = Math.exp(-s * 9) * Math.cos(s * 34); pane(u + 0.012 * Math.sin(e * 9), v0 + (1.12 - v0) * fall, p); r.quaternion.copy(stage.cam.quaternion); r.rotateZ(0.6 + 0.35 * Math.sin(e * 8) * e + Math.exp(-s * 7) * 0.5 * Math.sin(s * 28)); r.scale.set(1 + 0.4 * flat, 1 - 0.28 * flat, 0.62);
      const b = burst.root, q = clamp(s / 0.09); pane(u, v0, b.position); b.position.lerp(stage.cam.position, /* from behind the nut */ -0.06); b.quaternion.copy(stage.cam.quaternion); b.scale.setScalar(0.6 + 0.56 * q); b.visible = s < 0.2; if (e >= 1) { r.visible = false; to("gone"); }
    } else r.scale.setScalar(size);
  });
  me.feel("wonder"); k.look(tree); body.yawTo = tree.x < body.p.x ? -0.12 : 0.6; if (led) { const a = body.p.clone().add(V.set(-0.25, 0.75, 0.2)); k.lead((t) => W.lerpVectors(a, tree, soft(t / 0.5))); yield 0.5; k.unlead(); }
  h.sound("leaf"); h.voice?.("oh"); k.dust.puff(tree, { n: 16, out: 0.62, up: 0.12, size: 0.085, secs: 1.3, rise: -0.8, colours: LEAVES }); me.bend("neck", -0.08); yield 0.14; from.copy(tree); from.y -= 0.1; nut.root.visible = true; k.look(p); to("comes"); yield () => now === "held";
  // It is a good one. Up with it, once.
  k.look(p); body.yawTo = h.stand().yaw; me.bend("spine", 0, 0, 0, 9); me.bend("neck", 0); yield 0.46; low = 0.8; yield 0.1; to("up"); vy = 2.05; me.close("R", 0.2); yield () => now === "held"; yield 0.14;
  // And there he has an idea.
  k.look(null); me.feel("sly"); body.tz.to = 0.03; me.bend("head", 0.03, 0, 0.1, 9); yield 0.52; body.tz.to = 0; me.bend("head", 0); body.yawTo = 0.04; body.turnBy = 12; to("arm"); me.hand("R", null, 1, 16); void me.play("throw", { soft: 0.12, speed: 0.62 }); yield 0.37; me.feel("firm"); void me.play("throw", { soft: 0.03, from: 0.23, speed: 1.05, again: true }); yield (LOOSE - 0.23) / 1.05;
  me.grip.R.getWorldPosition(from); size = 1; to("flies"); me.close("R", 0); h.sound("whoosh"); h.voice?.("hup"); yield () => now === "glass"; me.feel("shock"); yield 0.42; h.voice?.("oh"); void me.play("idle", { soft: 0.3 }); body.yawTo = h.stand().yaw; k.look(p); yield 0.24;
  // Now he sees it, too.
  const e = new Vector3(); yield* until(() => { me.hand("L", me.head.localToWorld(e.set(0.008, -0.05, 0.09)), 1, 11); return now === "gone"; });
  k.look(null); me.feel("hurt"); let sorry = 0, much = 1; k.each((t) => { sorry = soft(t / 0.16) * much; const nod = sorry * (0.8 + 0.2 * Math.cos(t * 13) * Math.exp(-t * 3)); me.bend("spine", 0.2 * nod, 0, 0, 13); me.bend("neck", 0.1 * nod, 0, 0, 13); me.bend("head", 0.06 * nod, 0, 0.1 * sorry, 13); for (const q of SIDES) { const x = q === "L" ? 1 : -1; me.bend(`arm${q}`, 0, 0, x * 0.8 * sorry, 12); me.hand(q, by(k, x * 0.036, 0.168, 0.2), sorry, 15); } });
  k.easy(); yield 0.3; me.feel("wink"); h.voice?.("chuckle"); k.told(); yield 1.05; me.feel("glad"); much = 0; k.each(null); k.loose(9); yield 0.3; yield* k.back();
}
/** Goes on until that is so, and does it on every picture. */
function* until(f: () => boolean): Script { yield f; }

// ── round and round ─────────────────────────────────────────────────────
export function* dizzy(k: Kit, led: boolean): Script {
  const { h, body } = k, { me, stage } = h, stars = [0, 1, 2, 3].map((i) => k.take(sign(stage, (q) => starOf(q, i % 2 ? "#ffc65c" : "#fff0b0"), 1))), mid = new Vector3(), eye = new Vector3(), tall = me.body.name === "wren" ? 0.215 : 0.185; let much = 0, want = 0, sits = 0, down = false, shook = 1e9, a = 0; for (const s of stars) s.root.visible = false;
  if (led) { const o = body.p.clone(); k.lead((t) => { const q = t * 8.6 + 2.4; return W.set(o.x + 0.3 * Math.cos(q), o.y + 0.86 + 0.22 * Math.sin(q), o.z + 0.16); }); }
  me.feel("wonder"); if (led) { h.voice?.("huh"); body.flat.v += 1.2; me.bend("neck", -0.1); me.bend("head", -0.08); yield 1.7; } k.unlead(); want = 1; const clock = { t: 0 };
  k.each((t, dt) => {
    clock.t = t; much += (want - much) * (1 - Math.exp(-dt * (want > much ? 3.4 : 5))); a += dt * (6.4 - 1.6 * sits); sits += ((down ? 1 : 0) - sits) * (1 - Math.exp(-dt * 9)); const c = Math.cos(a), s = Math.sin(a), free = 1 - sits, w = 11;
    // All of him goes round, his head a little later than the rest, his eyes later still.
    body.tx.w = body.tz.w = 10; body.tx.to = much * free * 0.11 * s; body.tz.to = much * free * 0.13 * c; me.bend("spine", much * (0.05 + 0.1 * s) + sits * 0.08, 0, much * 0.12 * c, w); me.bend("neck", much * 0.1 * Math.sin(a - 0.6), 0, much * 0.13 * Math.cos(a - 0.6), w); me.bend("head", much * 0.13 * Math.sin(a - 0.9) - sits * 0.1, 0, much * 0.17 * Math.cos(a - 0.9), w);
    for (const q of SIDES) { const x = q === "L" ? 1 : -1, l = Math.max(0, -x * c) * much * free; me.bend(`arm${q}`, 0, 0, x * much * free * (0.85 + 0.3 * Math.sin(a * 1.3 + x)), w); me.bend(`thigh${q}`, -0.42 * l, 0, x * 0.1 * l, 14); me.bend(`shin${q}`, 0.7 * l, 0, 0, 14); }
    if (t < shook) k.look(by(k, 0.75 * Math.cos(a * 1.35), 0.4 + 0.42 * Math.sin(a * 1.35), 0.85, eye)); me.face.say.to = 0.3 * much * (1 - 0.5 * sits);
    // Stars, one after the other, on a ring that is no steadier than he is.
    me.head.localToWorld(mid.set(0, tall, 0.01)); stars.forEach((q, i) => { const born = clamp((t - 0.25 - i * 0.3) / 0.22), off = Math.max(0, t - shook), b = a * 1.05 + (i * Math.PI) / 2, r = 0.17 * soft(born) + off * 1.7, o = q.root; o.visible = born > 0 && off < 0.5; o.position.set(mid.x + r * Math.cos(b), mid.y + 0.035 * Math.sin(b + 0.7) + 0.012 * Math.sin(t * 7 + i) + off * 0.35, mid.z + r * 0.8 * Math.sin(b)); o.rotation.set(0, 0, t * 2.2 + i); o.scale.setScalar(Math.max(0.01, (born < 1 ? born * (1.7 - 0.7 * born) : 1) * (1 - off * 2) * (0.92 + 0.16 * Math.sin(b)))); });
  });
  me.feel("worry"); h.sound("cloth"); h.voice?.("dizzy"); yield 1.55;
  // His legs give up before he does.
  down = true; me.feel("shock"); void me.play("fall", { soft: 0.1 }); yield 0.3; h.sound("thud"); h.voice?.("oof"); stage.shake(0.35); k.puff(9, 0.3); body.flat.v = 5; /* his legs come down after him; only when they lie there he sits, or their swing would carry them into the ground */ yield 0.115; me.feel("sleepy"); void me.play("getUp", { soft: 0.2, from: 0.42, speed: 0.05 }); yield 0.6; h.voice?.("groan"); yield 0.3; want = 0.62; yield 0.8;
  // He shakes his head, and they fly off.
  want = 0; shook = clock.t; k.look(null); me.feel("hurt"); h.sound("cloth"); const t0 = clock.t; yield* until(() => { const t = clock.t - t0, e = clamp(t / 0.08) * clamp((0.5 - t) / 0.2); me.bend("head", -0.1, e * 0.42 * Math.sin(t * 36), e * 0.1 * Math.sin(t * 31), 34); return t > 0.5; });
  k.each(null); k.loose(); me.face.say.to = 0; me.feel("wonder"); k.easy(); yield 0.24; k.told(); void me.play("getUp", { soft: 0.18, from: 0.5, speed: 1.12, again: true }); yield 0.9; me.feel("sly"); void me.play("idle", { soft: 0.26 }); yield 0.15; yield* k.back(); me.feel("glad"); yield 0.1;
}

// ── a dance ─────────────────────────────────────────────────────────────
/** One beat, in seconds. */
const BEAT = 0.4;
export function* dance(k: Kit): Script {
  const { h, body } = k, { me, stage } = h, home = h.stand().yaw, notes: { s: Solid; at: Vector3; born: number; way: number }[] = []; let last = -1, t0 = 0, n = 0, off = false;
  /** A hand's place in this step; it gets there a little after the beat. */
  const put = (q: Side, x: number, y: number, z: number, w = 17) => { me.hand(q, by(k, q === "L" ? x : -x, y, z), 1, w); };
  /** The notes go up, whatever he does meanwhile. */
  let now = 0; const rise = (dt: number) => { now += dt; for (const q of notes) { const l = (now - q.born) / 1.7; if (l >= 1) { if (q.s.root.parent) k.drop(q.s); continue; } const o = 1 - (1 - l) ** 2, r = q.s.root; r.position.set(q.at.x + q.way * 0.16 * o + 0.025 * Math.sin(l * 10), q.at.y + 0.5 * o, q.at.z); r.rotation.set(0, 0.1, 0.25 * Math.sin(l * 9 + q.way)); r.scale.setScalar(Math.max(0.01, 1.9 * Math.min(1, l * 5) * clamp((1 - l) / 0.25))); } };
  k.each((t, dt) => {
    rise(dt); if (off) return; t0 = t; const b = t / BEAT, i = Math.floor(b), f = b - i, hit = Math.exp(-f * 5), bar = Math.floor(i / 4), even = i % 2 === 0, x = even ? 1 : -1;
    if (i !== last) {
      last = i; if (i < 15) h.sound(even ? "boots" : "clack"); if (bar === 2 && i < 12) { body.fly(x * 0.16, 1.02, 0); body.turnBy = 12; } if (i % 2 === 0 && n < 6 && i < 13) { const j = n++; notes.push({ s: k.take(sign(stage, (q) => note(q, j % 2 === 1, GOLD[j % 3]!), 1.1)), at: by(k, j % 2 ? 0.26 : -0.26, 0.16, 0.05, new Vector3()), born: now, way: j % 2 ? 1 : -1 }); }
    }
    body.tz.w = body.tx.w = 14; if (bar < 3) body.flat.to = 0.028 * hit;
    if (bar === 0) {
      // First only his head and his hips know it, and two fingers that snap.
      const go = soft(b / 2); body.tz.to = go * x * 0.05; me.bend("spine", 0.03, 0, -go * x * 0.1, 11); me.bend("head", go * 0.17 * hit, 0, go * x * 0.08, 16); const q: Side = even ? "R" : "L"; if (b > 1) { put(q, 0.2, 0.2 + 0.05 * hit, 0.17); me.hand(q === "R" ? "L" : "R", null, 1, 10); me.close(q, hit > 0.6 ? 1 : 0.2); }
    } else if (bar === 1) {
      // One hand on his hip, the other up to the sky and down across him: everybody has done that once.
      const up = even, q: Side = i < 6 ? "R" : "L", other: Side = q === "R" ? "L" : "R", d = q === "R" ? 1 : -1; if (up) put(q, 0.2, 0.52, 0.09, 19); else put(q, -0.1, -0.06, 0.19, 19); put(other, 0.135, 0.0, 0.045, 14); me.close(q, 0.55); me.close(other, 0.4); body.tz.to = (up ? 0.075 : -0.045) * d; me.bend("spine", up ? -0.07 : 0.1, 0, (up ? -0.12 : 0.1) * d, 13); me.bend("head", up ? -0.12 : 0.1, 0, (up ? 0.1 : -0.06) * d, 13); const l = up ? 0.35 : 0; me.bend(q === "R" ? "thighL" : "thighR", -l, 0, 0, 13); me.bend(q === "R" ? "shinL" : "shinR", l * 1.8, 0, 0, 13);
    } else if (bar === 2) {
      // From one foot to the other, and the free one flies out.
      const q: Side = even ? "R" : "L", o: Side = even ? "L" : "R", y = even ? -1 : 1; body.tz.to = -y * 0.07; me.bend(`thigh${q}`, -0.55, 0, y * 0.55, 19); me.bend(`shin${q}`, 0.25, 0, 0, 19); me.bend(`thigh${o}`, -0.3, 0, 0, 19); me.bend(`shin${o}`, 0.55, 0, 0, 19); me.bend("spine", 0.03, 0, y * 0.12, 14); me.bend("head", -0.04, 0, -y * 0.1, 14); put(q, 0.24, 0.12, 0.13); put(o, 0.27, 0.42, 0.06); me.close("L", 0.5); me.close("R", 0.5);
    }
  });
  me.feel("wonder"); h.voice?.("oh"); void me.play("dance", { soft: 0.18, speed: 1 / (2 * BEAT) }); yield 0.3; me.feel("sly"); yield () => t0 >= 4 * BEAT; me.feel("bright"); h.voice?.("hum"); yield () => t0 >= 8 * BEAT; me.feel("laugh"); yield () => t0 >= 11.6 * BEAT;
  // Round himself, down, and over: and he stands as if it had been nothing.
  k.loose(16); void me.play("idle", { soft: 0.12 }); me.feel("bright"); let sum = 0, was = body.yaw; put("L", 0.16, 0.1, 0.12); put("R", 0.16, 0.1, 0.12); h.sound("whoosh"); yield* until(() => { sum += Math.max(0, body.yaw - was); was = body.yaw; body.turnBy = 9; body.yawTo = body.yaw + 1.35; put("L", 0.1, 0.12, 0.15); put("R", 0.1, 0.12, 0.15); return sum > 5.1; });
  k.loose(16); body.yawTo = 1.42; body.turnBy = 14; body.flat.to = 0.13; body.flat.w = 16; me.bend("spine", 0.3, 0, 0, 14); for (const q of SIDES) { me.bend(`thigh${q}`, -0.4, 0, 0, 14); me.bend(`shin${q}`, 0.75, 0, 0, 14); me.bend(`foot${q}`, -0.32, 0, 0, 14); me.bend(`arm${q}`, 0.7, 0, 0, 14); } yield 0.26;
  off = true; k.loose(20); body.flat.to = 0; body.flat.v = -5; void me.play("flip", { soft: 0.06, speed: 1.3 }); me.feel("star"); h.sound("whoosh"); h.voice?.("hup"); body.fly(0, 2.75, 0, -1); body.yawTo = 1.42; yield () => body.mode !== "air";
  void me.play("land", { soft: 0.05, speed: 1.4 }); body.yawTo = home * 0.4; body.turnBy = 15; stage.shake(0.3); k.dust.puff(by(k, 0, 0.35, 0.05), { n: 18, out: 0.75, up: 0.3, size: 0.034, secs: 1.1, rise: -0.5, colours: [...LEAVES, ...GOLD] }); yield 0.24; void me.play("idle", { soft: 0.16 });
  k.each((t, dt) => { rise(dt); put("R", 0.17 + 0.01 * Math.sin(t * 9), 0.55, 0.1, 18); put("L", 0.14, 0.0, 0.05, 14); me.close("L", 0.4); me.bend("spine", -0.05, 0, -0.08, 12); me.bend("head", -0.05, 0, 0.12, 12); }); me.feel("wink"); k.easy(); h.voice?.("chuckle"); yield 0.3; k.told(); yield 0.75; k.each(null); k.loose(10); me.feel("glad"); yield 0.2; yield* k.back();
}

// ── once round the world ────────────────────────────────────────────────
export function* race(k: Kit, way: number): Script {
  const { h, body } = k, { me, stage } = h, s = h.stand(), pace = me.pace("sprint"), edge = () => stage.half(0), mid = stage.cam.position.x; let kick = 0; way = way < 0 ? -1 : 1;
  // Ready: low, all his weight on the front foot, and the other one scrapes.
  me.feel("sly"); body.yawTo = way * 1.12; body.turnBy = 13; body.flat.w = 14; body.flat.to = 0.09; body.tx.to = 0.1; const back: Side = way > 0 ? "R" : "L", front: Side = way > 0 ? "L" : "R"; me.bend("spine", 0.4, 0, 0, 12); me.bend("neck", -0.2, 0, 0, 12); me.bend("head", -0.2, 0, 0, 12); me.bend(`thigh${front}`, -0.75, 0, 0, 12); me.bend(`shin${front}`, 0.95, 0, 0, 12); me.bend(`foot${front}`, -0.2, 0, 0, 12); me.bend(`arm${front}`, 0.7, 0, 0, 12); me.bend(`arm${back}`, -0.7, 0, 0, 12); yield 0.2;
  for (let i = 0; i < 2; i++) { me.bend(`thigh${back}`, 0.35, 0, 0, 24); me.bend(`shin${back}`, 0.2, 0, 0, 24); yield 0.09; h.sound("cloth"); k.dust.puff(V.set(body.p.x - way * 0.12, body.floor + 0.02, body.p.z + 0.03), { n: 4, out: 0.14, up: 0.06, size: 0.045, secs: 0.5, flat: true }); me.bend(`thigh${back}`, -0.1, 0, 0, 18); yield 0.12; }
  const dusty = () => k.each((t) => { if (t > 0.075 * kick) { kick++; k.dust.puff(V.set(body.p.x - way * 0.1, body.floor + 0.03, body.p.z), { n: 3, out: 0.12, up: 0.07, size: 0.06, secs: 0.55, rise: 0.05 }); } });
  k.loose(18); body.flat.to = 0; me.feel("firm"); void me.play("sprint", { soft: 0.09, speed: 1.1 }); h.sound("whoosh"); h.voice?.("hup"); body.go(mid + way * (edge() + 1.1), s.at[2], pace * 1.1); body.yawTo = way * 1.5; body.turnBy = 18; me.bend("spine", 0.14); kick = 0; dusty(); yield () => Math.abs(body.p.x - mid) > edge() + 0.42 || body.mode !== "go";
  // Nobody there. The dust comes down. One breath, no longer.
  k.each(null); k.look(null); yield h.wide() ? 0.55 : 0.75; h.sound("boots"); body.stand(); body.p.x = mid - way * (edge() + 0.45); body.yaw = body.yawTo = way * 1.5; me.still(); body.go(s.at[0] - way * 0.26, s.at[2], pace * 1.1); body.yawTo = way * 1.5; body.turnBy = 18; void me.play("sprint", { soft: 0.05, speed: 1.1 }); kick = 0; dusty(); yield () => (s.at[0] - body.p.x) * way < 0.34 || body.mode !== "go";
  // He stops with both heels, his arms still want to go on.
  k.each(null); me.bend("spine", 0); void me.play("idle", { soft: 0.1 }); me.feel("shock"); h.sound("cloth"); h.voice?.("whoaoa"); body.slide((s.at[0] - body.p.x), 0.5); body.yawTo = way * 1.15; body.turnBy = 12; body.tx.w = 13; body.tx.to = -0.2; for (const q of SIDES) { me.bend(`thigh${q}`, -0.42, 0, 0, 18); me.bend(`shin${q}`, 0.4, 0, 0, 18); me.bend(`foot${q}`, -0.25, 0, 0, 18); me.bend(`arm${q}`, -0.85, 0, q === "L" ? 0.5 : -0.5, 18); } me.bend("spine", 0.18, 0, 0, 18); for (let i = 0; i < 4; i++) { k.dust.puff(V.set(body.p.x + way * 0.1, body.floor + 0.02, body.p.z + 0.04), { n: 5, out: 0.2, up: 0.08, size: 0.06, secs: 0.55, flat: true }); yield 0.1; }
  // First! There was nobody else, but that is not his fault.
  body.tx.to = 0; k.loose(13); body.yawTo = s.yaw; me.feel("star"); h.sound("snap"); h.voice?.("aha"); body.fly(0, 1.75, 0); void me.play("jumpUp", { soft: 0.06, from: 0.25 }); k.each(() => { for (const q of SIDES) { me.hand(q, by(k, q === "L" ? 0.2 : -0.2, 0.56, 0.06), 1, 20); me.close(q, 1); } }); k.told(); yield () => body.mode !== "air"; void me.play("idle", { soft: 0.12 }); yield 0.62; k.each(null); k.loose(11); yield 0.1; yield* k.breath(); yield* k.back(); me.feel("glad"); yield 0.1;
}
/** Over there, because somebody tapped there. He stands for a moment, looks round, and prefers his own spot. */
export function* walk(k: Kit, x: number, z: number): Script {
  const { h, body } = k, { me } = h, dx = x - body.p.x, dz = z - body.p.z, l = Math.hypot(dx, dz), run = l > 0.8; me.feel("wonder"); body.go(x, z, me.pace(run ? "jog" : "walk") * (run ? 1 : 1.35)); body.yawTo = Math.atan2(dx, Math.max(0.02, dz) + l * 0.45); void me.play(run ? "jog" : "walk", { soft: 0.14, speed: run ? 1 : 1.35 }); yield () => body.mode !== "go";
  k.easy(); body.yawTo = h.stand().yaw; void me.play("idle", { soft: 0.2 }); yield 0.3; me.feel("think"); h.voice?.("hmm"); const eye = new Vector3(); for (const q of [-1, 1]) { k.look(by(k, q * 1.4, 0.25, 1, eye).clone()); yield 0.42; } k.look(null); me.feel("sly"); k.told(); yield 0.5; yield* k.back(); me.feel("glad"); yield 0.05;
}
