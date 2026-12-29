/**
 * WHO COMES ALONG. A fox that walks beside them and sits down when they stop, an owl that rides on the left shoulder and
 * takes off when they jump, a frog that has settled on top of the head. They are animals, not badges: they look about,
 * blink when they like, and mind their own business. Each is one draw, moved by eight joints at most.
 *
 * Cut standing on the ground at the middle of their own feet, looking along +z.
 */
import { Quaternion, Vector3 } from "three";
import { clamp } from "./turn";
import { Cut, type Joint, type Made, type P3 } from "./worn-cut";
import type { Fit } from "./worn-head";

/** What a friend can see and do in one frame. */
export type Beast = {
  dt: number; clock: number;
  /** The person: where their middle stands in the world, which way they face, how tall they are, how fast they go, 0 on the ground to 1 in the air. */
  him: { at: Vector3; yaw: number; size: number; pace: number; up: number; hat: boolean };
  /** Takes a point of the body at rest, in centimetres, along with one of its bones to the world. */
  on: (bone: string, p: P3, out: Vector3) => Vector3; /** The bone's own turn in the world. */ turnOf: (bone: string, out: Quaternion) => Quaternion;
  /** Where the animal itself is, for the drawing to be told. */
  at: Vector3; q: Quaternion; scale: number; fresh: boolean;
  /** Turns, moves and swells one of its joints; closes its eyes; points its pupils. */
  turn: (j: number, x: number, y: number, z: number) => void; move: (j: number, x: number, y: number, z: number) => void; swell: (j: number, k: number) => void; blink: (k: number) => void; look: (x: number, y: number) => void;
};
export type Friend = Made & { live: () => (b: Beast) => void };
type Maker = (s: Cut, f: Fit) => Friend;
const dab = Cut.dab, PI = Math.PI, sin = Math.sin, cos = Math.cos, V = new Vector3(), W = new Vector3(), Q = new Quaternion(), UP = new Vector3(0, 1, 0);
const j = (x: number, y: number, z: number): Joint => ({ bone: "", at: [x, y, z], to: [x, y + 1, z], k: 0, d: 0, g: 0 });
/** Shuts for a moment now and then, sometimes twice. */
const winks = (seed: number) => { let next = 1.5 + seed, t = 0; return (dt: number) => { next -= dt; if (next < 0) { t = 0.2; next = sin(seed + next * 99) > 0.55 ? 0.32 : 2.2 + 2.4 * Math.abs(sin((seed += 1.7) * 3.1)); } t = Math.max(0, t - dt); return sin(PI * Math.min(1, t / 0.2)); }; };
/** Goes to a value and stays a while before it picks another. */
const idles = (seed: number, hold: number) => { let to = 0, x = 0, left = 0; return (dt: number, much: number) => { left -= dt; if (left < 0) { seed = (seed * 16807) % 2147483647; to = ((seed % 1000) / 500 - 1) * much; left = hold * (0.5 + ((seed >> 5) % 100) / 80); } x += (to - x) * (1 - Math.exp(-dt * 7)); return x; }; };
const eye = (s: Cut, x: number, y: number, z: number, r: number, yaw: number, pitch: number, iris: Parameters<typeof dab>[0], slit: boolean) => s.mark("eye").inked(0.55).down(x, y, z, pitch, yaw, 0).pane(11, 2, (u, v) => { const a = u * 2 * PI; return [sin(a) * r * v, cos(a) * r * v * 1.08, 0.5 * r * (1 - v * v)]; }, (u, v) => [0.5 + sin(u * 2 * PI) * v * 0.5, 0.5 + cos(u * 2 * PI) * v * 0.5], dab(iris, slit ? 2 : 1, "ink")).up().inked(1).mark("none");

/** A fox no higher than a knee, with a scarf in the owner's colour. */
export const fox: Maker = (s) => {
  s.on(1).split((p) => 9.3 - 0.16 * Math.abs(p.x) + 0.5 * sin(p.z * 1.7) - p.y).loft([[0, 10.6, -9.4], [0, 11.6, -7], [0, 11.7, -1], [0, 12.6, 5.2], [0, 13.6, 8.2]], (t) => { const k = sin(PI * (0.1 + 0.84 * t)) ** 0.42; return [3.5 * k, (3.7 + 0.7 * t) * k]; }, dab("fox", 1, "paper"), { rows: 6, sides: 9, dome: "start" });
  s.on(0).mark("none").loft([[0, 13.2, 5.6], [0, 16.0, 7.0], [0, 19.4, 8.6]], (t) => 3.25 - 0.25 * t, dab("fox", 1), { rows: 2, sides: 9 });
  // Chest: a ruff that stands out in three points.
  s.on(0).mark("none"); for (const [x, y, z, l, a] of [[0, 14.8, 7.6, 7.0, 0], [-1.7, 14.6, 7.0, 5.8, -0.4], [1.7, 14.6, 7.0, 5.8, 0.4]] as const) s.vane([[x * 0.6, y, z], [x + sin(a) * l * 0.4, y - l * 0.45, z + 2.6], [x + sin(a) * l * 0.8, y - l, z + 1.6]], (t) => 2.2 * (1 - t) ** 0.55 + 0.05, (t) => 1.5 * (1 - t), dab("paper", 0.98), { rows: 3 });
  // Legs, dark from the knee down.
  const sock = (p: Vector3) => 4.9 + 0.5 * sin(p.x * 5 + p.z * 4) - p.y; for (const k of [1, -1]) { s.on(k > 0 ? 2 : 3).split(sock).loft([[k * 2.2, 12, 6.4], [k * 2.2, 6, 6.2], [k * 2.2, 1.4, 6.3], [k * 2.2, 0.5, 7.4]], (t) => (t < 0.85 ? 1.7 - 0.75 * t : 1.2), dab("fox", 1, "bark"), { rows: 4, sides: 6, dome: "end" }); s.on(1).mark("none").down(k * 2.35, 9.5, -6.1, 0.1, 0, k * 0.08).pebble(2.25, 4.1, 3.5, dab("fox", 1), 1).up(); s.on(k > 0 ? 4 : 5).split(sock).loft([[k * 2.6, 7.6, -5.8], [k * 2.7, 5.0, -7.7], [k * 2.6, 1.5, -7.2], [k * 2.6, 0.6, -5.8]], (t) => (t < 0.4 ? 1.7 - 1.4 * t : 1.14), dab("fox", 1, "bark"), { rows: 4, sides: 6, dome: "end" }); }
  // The tail is half of a fox.
  s.on(6).mark("fur", 1, 1).loft([[0, 12.4, -8.8], [0, 11.6, -13.5], [0, 13.6, -18.6], [0, 18.0, -21.6], [0, 22.6, -21.6]], (t) => 3.75 * sin(PI * Math.min(1, 0.06 + 0.94 * t ** 1.15)) ** 0.8 + 0.25 * (1 - t), dab("fox", 1, "paper"), { rows: 8, sides: 8, bend: (t) => 0.45 + 0.55 * t });
  // Head: wide cheeks, a short snout, the white of the face up to the eyes in two points.
  s.on(7).down(0, 20.4, 9.4).split((p) => { const x = Math.abs(p.x), up = -0.55 + 1.7 * Math.max(0, 1 - Math.abs(x - 2.6) / 1.5) - Math.max(0, x - 3.4) * 0.2 - Math.max(0, 1.2 - x) * 0.35; return p.z < -2.2 ? -1 : up - p.y; });
  s.loft([[0, 0.4, -4.4], [0, 0.5, -2.4], [0, 0.1, 1.4], [0, -1.2, 4.2], [0, -1.9, 7.2]], (t) => { const k = t < 0.55 ? sin(PI * (0.12 + 0.7 * t)) ** 0.5 : 1 - ((t - 0.55) / 0.45) * 0.84; return [5.1 * k, 4.2 * k]; }, dab("fox", 1, "paper"), { rows: 9, sides: 12 }).mark("none");
  s.down(0, -1.35, 7.3).pebble(0.9, 0.72, 0.7, dab("dark"), 0).up(); s.inked(0).wire([[-1.6, -2.35, 4.9], [-0.65, -2.95, 6.1], [0, -2.6, 6.6], [0.65, -2.95, 6.1], [1.6, -2.35, 4.9]], 0.14, dab("dark"), 0, 6, 3).inked(1);
  for (const k of [1, -1]) { s.split((p) => p.y - 7.2 + 0.3 * sin(p.x * 6)).vane([[k * 2.7, 2.8, -1.2], [k * 3.5, 6.0, -1.4], [k * 3.9, 9.6, -1.9]], (t) => 2.5 * (1 - t) ** 0.62 + 0.04, (t) => 0.9 * (1 - t), dab("fox", 1, "bark"), { rows: 5, flat: [k * 0.35, 0.05, 1] }).mark("none"); s.inked(0).vane([[k * 2.85, 3.4, -0.35], [k * 3.5, 6.0, -0.85], [k * 3.75, 8.0, -1.5]], (t) => 1.45 * (1 - t) ** 0.6, 0.45, dab("rose", 0.9), { rows: 2, flat: [k * 0.35, 0.05, 1] }).inked(1); eye(s, k * 2.5, 0.85, 4.6, 1.46, k * 0.68, -0.25, "gold", true); }
  s.up();
  // The scarf, and its end over the shoulder.
  const n = 12, line: P3[] = [], out: P3[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; line.push([sin(a) * 3.7, 15.6 - cos(a) * 1.0, 6.9 + cos(a) * 3.5]); out.push([sin(a), 0.1, cos(a)]); } s.on(0).mark("edge").strap(line, out, 1.3, 0.75, dab("accent", 1, "light"), { closed: true }); s.on(8).vane([[-2.9, 15.4, 5.6], [-4.8, 14.6, 3.4], [-5.0, 12.2, 1.6], [-5.9, 10.4, -0.6], [-5.2, 8.6, -2.6]], (t) => 1.4 * (0.5 + 0.5 * Math.min(1, t * 3)) * (t > 0.96 ? 0.5 : 1), 0.14, dab("accent", 1, "light"), { rows: 5, flat: [-1, 0.35, 0.1], bend: (t) => t }); s.on(0);
  const J = [j(0, 11.4, -8), j(2.2, 11.6, 6.3), j(-2.2, 11.6, 6.3), j(2.5, 7.2, -6.0), j(-2.5, 7.2, -6.0), j(0, 12.2, -8.4), j(0, 16.2, 7.4), j(-3, 15.4, 5.4)];
  return { joints: J, live: () => {
    const at = new Vector3(), wink = winks(0.7), nod = idles(911, 2.4), turn = idles(37, 1.9), ear = idles(5, 3); let yaw = 0, sat = 1, step = 0, v = 0, still = 9, run = 0;
    return (b) => {
      const { him, dt } = b, S = him.size, c = cos(him.yaw), q = sin(him.yaw), side = 0.36, ahead = -0.02, T = V.set(him.at.x + (c * side + q * ahead) * S, him.at.y - 0.5 * S, him.at.z + (-q * side + c * ahead) * S);
      if (b.fresh || at.distanceTo(T) > 2.2 * S) { at.copy(T); yaw = him.yaw - 0.25; sat = 1; v = 0; still = 9; }
      // It keeps up without hurrying, and only sits when it is sure this is a stop.
      const dx = T.x - at.x, dz = T.z - at.z, far = Math.hypot(dx, dz), want = far > (v > 0.02 ? 0.025 : 0.09) * S ? Math.min(far * 4.2, (him.pace * 1.25 + 0.55) * S) : 0; v += (want - v) * (1 - Math.exp(-dt * 8)); if (far > 1e-4) { const m = Math.min(far, v * dt); at.x += (dx / far) * m; at.z += (dz / far) * m; } at.y += (T.y - at.y) * (1 - Math.exp(-dt * 14));
      still = v > 0.03 * S ? 0 : still + dt; const head = v > 0.05 * S ? Math.atan2(dx, dz) : him.yaw - 0.25, d = Math.atan2(sin(head - yaw), cos(head - yaw)); yaw += d * (1 - Math.exp(-dt * (v > 0.05 * S ? 9 : 4))); sat += ((still > 0.35 ? 1 : 0) - sat) * (1 - Math.exp(-dt * (still > 0.35 ? 6 : 14))); run += (clamp((v / S) * 2.4) - run) * (1 - Math.exp(-dt * 10)); step += dt * (7 + (v / S) * 13);
      const a = run * 0.62, w = sin(step), w2 = sin(step + PI), br = sin(b.clock * 2.1) * 0.012; b.at.copy(at); b.at.y += Math.abs(cos(step)) * 0.012 * run * S; b.q.setFromAxisAngle(UP, yaw); b.scale = S;
      b.turn(0, -0.49 * sat + br + w * 0.05 * run, 0, 0); b.move(0, 0, -6.2 * sat, 2.4 * sat);
      b.turn(1, a * w, 0, 0); b.turn(2, a * w2, 0, 0); b.turn(3, a * w2 - 1.36 * sat, 0.2 * sat, 0); b.turn(4, a * w - 1.36 * sat, -0.2 * sat, 0); b.move(3, 0.5 * sat, -4.4 * sat, 3.2 * sat); b.move(4, -0.5 * sat, -4.4 * sat, 3.2 * sat);
      // On the ground the tail goes round its feet, on the way it streams.
      b.turn(5, (0.62 - 0.5 * run) * (1 - sat) - 0.98 * sat + 0.08 * sin(b.clock * 1.3), 0.34 * sin(b.clock * 1.7) * (0.35 + 0.65 * run) - 1.12 * sat, 0.1 * sat); b.move(5, 0, -8.6 * sat, 2.4 * sat);
      const up = clamp(him.up * 1.5), y = turn(dt, 0.62) * (1 - run) * (1 - up); b.turn(6, nod(dt, 0.14) * (1 - run) - 0.42 * up - 0.1 * sat, y + up * -0.5, 0.2 * ear(dt, 0.5) * (1 - run)); b.look(clamp(y * 1.2, -1, 1), 0); b.blink(Math.max(0.17, wink(dt))); b.turn(7, 0.35 * run + 0.1 * sin(b.clock * 2.3), 0, -0.3 * run - 0.06 * sin(b.clock * 1.6));
    };
  } };
};

/** A small round owl. It turns its head much further than anybody else can. */
export const owl: Maker = (s, f) => {
  s.mark("scale", 7, 5).on(0).loft([[0, 0.3, -0.4], [0, 2.2, 0], [0, 6.0, 0], [0, 8.6, 0.1]], (t) => { const k = sin(PI * (0.13 + 0.74 * t)) ** 0.55; return [3.75 * k, 3.45 * k]; }, dab("bark", 1.12), { rows: 8, sides: 12 }); s.mark("scale", 9, 6).loft([[0, 1.0, 1.2], [0, 3.2, 1.75], [0, 5.6, 1.75], [0, 7.6, 1.2]], (t) => { const k = sin(PI * (0.12 + 0.76 * t)) ** 0.6; return [2.75 * k, 2.2 * k]; }, dab("paper", 0.96), { rows: 5, sides: 11 });
  for (const k of [1, -1]) { for (const o of [-0.55, 0.15, 0.85]) s.mark("none").down(k * 1.5 + o * 0.9, 0.25, 2.1).pebble(0.42, 0.42, 0.95, dab("gold"), 0).up(); }
  s.mark("none").vane([[0, 2.4, -2.6], [0, -0.6, -4.2], [0, -2.8, -4.6]], (t) => 1.5 + 0.4 * t, 0.3, dab("bark", 0.9), { rows: 3 });
  // Wings: three long feathers and a cover, folded along the body.
  for (const k of [1, -1]) { s.on(k > 0 ? 2 : 3).mark("barb"); for (const [i, l] of [[0, 9.4], [1, 8.4], [2, 7.0]] as const) s.vane([[k * 3.35, 7.2, 0.9 - i * 0.9], [k * (4.1 - i * 0.1), 4.4, 0.2 - i * 1.1], [k * (3.7 - i * 0.2), 7.2 - l, -1.6 - i * 0.7]], (t) => 1.45 * sin(PI * Math.min(1, 0.25 + 0.75 * t)) ** 0.5, 0.3, dab("bark", 0.96 - i * 0.05, "accent"), { rows: 4, flat: [k, 0, 0.3], bend: 1 }); s.mark("none").vane([[k * 3.1, 7.9, 1.1], [k * 4.35, 5.6, 0.5], [k * 4.3, 3.0, -0.5]], (t) => 1.9 * sin(PI * Math.min(1, 0.22 + 0.78 * t)) ** 0.5, 0.42, dab("bark", 1.2), { rows: 4, flat: [k, 0, 0.3], bend: 1 }); }
  s.on(1).mark("none").down(0, 10.0, 0.2); s.pebble(4.25, 3.5, 3.75, dab("bark", 1.12), 2); for (const k of [1, -1]) { s.down(k * 1.62, 0.1, 2.35, -0.05, k * 0.32, 0).pebble(2.15, 2.35, 1.25, dab("paper", 0.98), 1).up(); eye(s, k * 1.62, 0.2, 3.35, 1.32, k * 0.26, -0.03, "gold", false); s.vane([[k * 1.9, 2.5, 0.8], [k * 2.9, 4.1, 0.4], [k * 3.7, 5.7, -0.2]], (t) => 0.95 * (1 - t) ** 0.6 + 0.03, 0.4, dab("bark", 0.9), { rows: 4, flat: [0.2 * k, 0, 1] }); s.inked(0).vane([[k * 0.35, 1.6, 3.45], [k * 1.6, 2.5, 3.3], [k * 3.1, 3.0, 2.3]], (t) => 0.42 * sin(PI * (0.15 + 0.8 * t)), 0.2, dab("bark", 0.75), { rows: 4, flat: [0.2 * k, 0.4, 1] }).inked(1); }
  s.down(0, -0.7, 3.65).vane([[0, 0.75, 0], [0, -0.1, 0.75], [0, -1.35, 0.25]], (t) => 0.62 * (1 - t) ** 0.6 + 0.03, 0.4, dab("gold"), { rows: 4 }).up().up(); s.on(0);
  const J = [j(0, 8.2, 0), j(3.3, 7.4, 0.4), j(-3.3, 7.4, 0.4)], arm = f.joint("armL"), perch: P3 = [arm[0] + (f.hood ? 5.2 : 3.4), arm[1] + (f.tail ? 4.0 : f.hood ? 2.4 : 2.9), arm[2] + 0.6];
  return { joints: J, live: () => {
    const at = new Vector3(), vel = new Vector3(), last = new Vector3(), wink = winks(1.9), look = idles(4242, 1.7), nod = idles(77, 2.1); let off = 0, beat = 0, lean = 0;
    return (b) => {
      const { him, dt } = b, S = him.size; b.on("upperChest", perch, V); b.on("armL", [arm[0] + 6, arm[1] - 5, arm[2]], W); const lifted = (W.y - V.y) / S > -0.055, fast = dt > 0 ? last.distanceTo(V) / dt / S : 0; last.copy(V); if (b.fresh || at.distanceTo(V) > 3 * S) { at.copy(V); vel.set(0, 0, 0); off = 0; }
      // It holds on while they walk; when they jump, roll or throw an arm up it is gone, and comes back when things are calm.
      const go = him.up > 0.35 || fast > 2.4 || lifted; off += ((go ? 1 : 0) - off) * (1 - Math.exp(-dt * (go ? 16 : 3.2))); const air = off > 0.04;
      if (air) { const c = cos(him.yaw), q = sin(him.yaw), k = clamp(off * 1.6), hx = 0.36, hz = -0.04; W.set(him.at.x + (c * hx + q * hz) * S, V.y + (0.14 + 0.022 * sin(b.clock * 7)) * S, him.at.z + (-q * hx + c * hz) * S); V.lerp(W, k); const pull = 90 * (1.4 - k * 0.7); vel.addScaledVector(W.copy(V).sub(at), pull * dt).multiplyScalar(Math.exp(-dt * 13)); at.addScaledVector(vel, dt); if (!go && at.distanceTo(V) < 0.012 * S && off < 0.12) off = 0; } else { at.copy(V); vel.set(0, 0, 0); }
      beat += dt * 25; lean += (clamp(vel.x * 0.8, -0.4, 0.4) - lean) * (1 - Math.exp(-dt * 8)); const fl = clamp(off * 2.2), w = sin(beat) * fl, y = look(dt, 1.15) * (1 - fl);
      b.at.copy(at); b.q.setFromAxisAngle(UP, him.yaw + 0.12); if (!air) { b.turnOf("upperChest", Q); b.q.slerp(Q, 0.5); } b.scale = S * 0.86;
      b.turn(0, nod(dt, 0.12), y, -lean * 0.5 + 0.16 * nod(0, 1) * (1 - fl)); b.look(clamp(y * 0.5, -1, 1), 0); b.blink(wink(dt)); const open = 1.75 * fl; b.turn(1, 0, 0, open * 0.86 + w * 0.8); b.turn(2, 0, 0, -open * 0.86 - w * 0.8);
    };
  } };
};

/** A green frog that thinks this head is a good stone. */
export const frog: Maker = (s, f) => {
  s.on(1).split((p) => 1.75 - p.y).loft([[0, 1.9, -3.9], [0, 2.1, -2.2], [0, 2.7, 0.9], [0, 2.7, 3.9]], (t) => { const k = sin(PI * (0.1 + 0.78 * t)) ** 0.46; return [3.9 * k, 2.55 * k]; }, dab("leaf", 1, "paper"), { rows: 9, sides: 13, bend: 1 });
  s.mark("none"); for (const k of [1, -1]) { s.down(k * 2.15, 4.55, 1.7).pebble(1.45, 1.42, 1.3, dab("leaf", 1.03), 1).up(); eye(s, k * 2.25, 4.75, 2.75, 1.02, k * 0.24, -0.1, "gold", true); s.inked(0).down(k * 2.55, 2.55, 3.35, 0, k * 0.55, 0).pebble(0.72, 0.45, 0.2, dab("rose", 1.1), 0).up().inked(1); }
  s.inked(0).wire([[-2.7, 3.15, 2.95], [-1.5, 2.65, 4.0], [0, 2.5, 4.35], [1.5, 2.65, 4.0], [2.7, 3.15, 2.95]], 0.13, dab("dark"), 0, 12, 4); for (const k of [1, -1]) s.down(k * 0.45, 3.35, 4.2).pebble(0.14, 0.12, 0.1, dab("dark"), 0).up(); s.inked(1);
  // Knees up at the sides, hands before it, and a pouch under its chin that fills.
  for (const k of [1, -1]) { s.on(0).loft([[k * 2.3, 1.2, -2.6], [k * 4.3, 2.7, -1.6], [k * 4.7, 1.2, 0.2], [k * 4.3, 0.35, 1.6]], (t) => 1.45 - 0.8 * t, dab("leaf", 0.95), { rows: 5, sides: 6 }).loft([[k * 2.6, 2.0, 2.0], [k * 3.1, 1.0, 3.1], [k * 2.9, 0.3, 4.0]], (t) => 0.78 - 0.2 * t, dab("leaf", 0.95), { rows: 3, sides: 6 }); for (const o of [-0.7, 0, 0.7]) { s.down(k * 4.3 + o, 0.25, 2.2 - Math.abs(o) * 0.4).pebble(0.4, 0.28, 0.62, dab("leaf", 1.05), 0).up(); s.down(k * 2.9 + o * 0.8, 0.22, 4.5 - Math.abs(o) * 0.4).pebble(0.34, 0.26, 0.5, dab("leaf", 1.05), 0).up(); } }
  s.on(2).down(0, 1.7, 3.2).pebble(1.9, 1.25, 1.25, dab("paper", 1), 1).up().on(0);
  const J = [j(0, 0.4, 0), j(0, 1.9, 2.6)], arm = f.joint("armL"), top: P3 = [f.x + (f.hood ? 0 : 0.6), f.eye + (f.hood ? 10.3 : f.tail ? 9.1 : 9.9), f.z + (f.tail ? 3.0 : 0.8)], perch: P3 = [arm[0] + 2.2, arm[1] + (f.tail ? 3.6 : 2.9), arm[2] - 0.4];
  return { joints: J, live: () => {
    const wink = winks(3.1), look = idles(1234, 2.6); let hop = 0, next = 6, puff = 0, sing = 3.5, squash = 0, v = 0, y0 = 0;
    return (b) => {
      const { him, dt } = b, S = him.size, bone = him.hat ? "upperChest" : "head"; b.on(bone, him.hat ? perch : top, b.at); b.turnOf(bone, b.q); if (him.hat) { Q.setFromAxisAngle(UP, him.yaw); b.q.slerp(Q, 0.4); } b.scale = S * (him.hat ? 0.95 : 1.12);
      // Jelly: it is pressed when the head comes up under it and stretched when the head drops away.
      const vy = dt > 0 && !b.fresh ? clamp((b.at.y - y0) / dt / S, -2, 2) : 0; y0 = b.at.y; v += (-squash * 260 - v * 11 + vy * -60) * dt; squash = clamp(squash + v * dt, -0.32, 0.32);
      next -= dt; if (next < 0 && him.up < 0.1 && him.pace < 0.05) { hop = 1; next = 7 + 6 * Math.abs(sin(b.clock)); } hop = Math.max(0, hop - dt * 2.4); const h = hop > 0 ? sin(PI * hop) : 0; b.at.addScaledVector(W.set(0, 1, 0).applyQuaternion(b.q), h * 0.055 * S); if (hop > 0 && hop < 0.1) v -= 40 * dt;
      sing -= dt; if (sing < -1.6) sing = 5 + 4 * Math.abs(sin(b.clock * 3)); puff += ((sing < 0 ? 0.5 + 0.5 * sin(b.clock * 11) : 0) - puff) * (1 - Math.exp(-dt * 16));
      b.swell(0, 1 + squash * 0.35 + 0.012 * sin(b.clock * 2.6)); b.move(0, 0, squash * 1.6 + h * 0.4, 0); b.swell(1, 0.86 + 0.62 * puff); const g = look(dt, 1); b.look(g, 0.1); b.turn(0, 0, g * 0.14, 0); b.blink(wink(dt));
    };
  } };
};
