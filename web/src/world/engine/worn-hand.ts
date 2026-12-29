/**
 * IN THE HAND. Each thing is cut round the point where the fist closes: +y runs out on the side of the thumb, +z looks
 * away from whoever holds it. With it comes how it is carried, standing, walking and sitting, so the arm knows where to
 * be: a staff wants a bent elbow, a sword its point on the ground.
 */
import { Cut, type Made, type P3 } from "./worn-cut";
import type { Fit } from "./worn-head";

/** Where the fist is, seen from the middle of the body (its feet are at -50), where the thing's top points, where its front looks. */
export type Carry = { at: P3; up: P3; front: P3; /** How much of the arm's own swing is left. */ free?: number };
export type Held = Made & { side: "L" | "R"; stand: Carry; walk: Carry; sit: Carry; /** How tightly the hand closes. */ fist: number; /** This far below the fist is its foot, which must not go into the ground. */ foot?: number };
type Maker = (s: Cut, f: Fit) => Held;
const dab = Cut.dab, PI = Math.PI, sin = Math.sin, cos = Math.cos;

/** A recurve bow, its back to the world, with a bound grip and light horn tips. */
export const bow: Maker = (s) => {
  const H = 38, back = (a: number) => 1.1 - 15.5 * a * a + (a > 0.8 ? (a - 0.8) * 27 : 0) - 0.4, limb = (k: number): P3[] => [0, 0.16, 0.34, 0.52, 0.7, 0.84, 0.93, 1].map((a) => [0, k * a * H * (1 - 0.04 * a), back(a)]);
  for (const k of [1, -1]) s.mark("none").loft(limb(k), (t) => [1.05 * (1 - 0.62 * t) + 0.1, 0.72 * (1 - 0.55 * t)], Cut.by((q) => { const h = Math.abs(q.y) / H; return h > 0.86 ? ["paper", 0.95] : h > 0.8 ? ["accent"] : ["wood"]; }), { rows: 13, sides: 6, flat: [0, 0, 1] });
  // The grip is thicker, and bound; a second binding holds the arrow's place.
  s.mark("ribs", 1, 1).loft([[0, -4.2, 0.75], [0, 0, 1.15], [0, 4.2, 0.75]], (t) => 1.1 + 0.42 * sin(PI * t), dab("leather", 0.9), { rows: 5, sides: 8 }); for (const y of [-4.4, 4.4]) s.mark("none").down(0, y, 0.72).stick(1.3, 1.3, 0.9, dab("accent"), 8).up();
  const tip = back(0.93) - 0.3; s.inked(0.45).wire([[0, H * 0.9, tip], [0, 0, tip - 0.15], [0, -H * 0.9, tip]], 0.13, dab("paper"), 0, 2, 4).inked(1);
  return { side: "L", fist: 0.95, stand: { at: [21.5, 4, 9], up: [0.1, 1, -0.06], front: [0.62, 0, 0.78], free: 0.12 }, walk: { at: [22, 2.5, 6], up: [0.1, 1, 0.12], front: [0.62, 0, 0.78], free: 0.3 }, sit: { at: [21, -4, 12], up: [0.12, 1, -0.05], front: [0.62, 0, 0.78] }, foot: 38 };
};

/** A walking staff out of a root that has grown round something that glows. */
export const staff: Maker = (s) => {
  const line: P3[] = [[0.6, -56, 0.4], [0.1, -40, -0.3], [-0.5, -20, 0.3], [0, 0, 0], [0.7, 16, -0.3], [0.2, 27, 0.2], [-0.6, 34, 0.4]];
  s.mark("grain", 1, 7).loft(line, (t) => 1.02 + 0.42 * t + 0.13 * sin(t * 31) + (t > 0.93 ? 0.5 * (t - 0.93) / 0.07 : 0), dab("wood", 0.92), { rows: 20, sides: 7 });
  // Three fingers of root hold the stone.
  const T: P3 = [-0.6, 40.4, 0.4]; [0.4, 2.5, 4.6].forEach((a, i) => { const r = 4.1, at = (h: number, q: number): P3 => [T[0] + cos(a + h * 0.05) * q, h, T[2] + sin(a + h * 0.05) * q]; s.mark("none").loft([at(32.6, 0.7), at(35.2, 2.9), at(39.4, r), at(43.4, 3.2 + i * 0.35), at(46.4 + i, 1.1 - i * 0.4), at(47.4 + i * 1.6, -0.4 - i * 0.6)], (t) => 1.1 * (1 - t) ** 0.7 + 0.1, dab("wood", 0.86 + i * 0.04), { rows: 9, sides: 6 }); });
  s.mark("glow").down(...T).pebble(2.75, 3.35, 2.75, dab("accent", 1, "paper"), 2).up();
  s.mark("ribs").loft([[0, -4, 0], [0, 0, 0], [0.1, 4.5, 0]], (t) => 1.5 + 0.1 * sin(PI * t), dab("leather", 0.86), { rows: 3, sides: 8 }); s.mark("none").down(-0.1, 26.4, 0.2).stick(1.75, 1.75, 1.3, dab("accent"), 9).up();
  // A strip of cloth and two beads on a cord.
  const a: P3 = [1.3, 26.8, 1.1]; s.on(1).mark("edge").vane([a, [2.5, 22.6, 1.8], [2.1, 18.4, 1.6], [2.9, 14.2, 2.0]], (t) => 1.0 * (t > 0.97 ? 0.4 : 1), 0.1, dab("accent", 1, "light"), { rows: 7, flat: [0.35, 0, 0.94], bend: (t) => t ** 0.8 });
  const b: P3 = [-1.5, 26.6, 1.2]; s.on(2).mark("none").inked(0.6).wire([b, [-1.9, 23.6, 1.6], [-1.9, 20.6, 1.6]], 0.13, dab("bark"), (t) => t, 5, 4); s.sway = 0.9; s.inked(0.9).down(-1.9, 20.8, 1.6).pebble(0.75, 0.75, 0.75, dab("gold"), 1).down(0, -1.5, 0).pebble(0.6, 0.85, 0.6, dab("light"), 1).up().up(); s.sway = 0; s.on(0);
  return { side: "R", fist: 0.92, foot: 56, stand: { at: [-23.5, 6.2, 11], up: [-0.05, 1, 0.02], front: [-0.2, 0, 1], free: 0.05 }, walk: { at: [-23, 9.6, 12], up: [-0.06, 1, 0.16], front: [-0.2, 0, 1], free: 0.3 }, sit: { at: [-23, 6.2, 17], up: [-0.07, 1, -0.1], front: [-0.2, 0, 1] },
    joints: [{ bone: "", at: a, to: [2.9, 14.2, 2.0], k: 1.2, d: 0.16, g: 8, wind: 1.4, most: 1.3 }, { bone: "", at: b, to: [-1.9, 19, 1.6], k: 0.8, d: 0.08, g: 9, wind: 0.4, most: 1 }] };
};

/** A lantern on a ring. It swings, and is never quite still. */
export const lantern: Maker = (s) => {
  s.mark("none").wire(Array.from({ length: 13 }, (_, i): P3 => { const a = (i / 12) * 2 * PI; return [sin(a) * 1.9, -1.7 + cos(a) * 1.9, 0]; }), 0.3, dab("gold"), 0, 14, 5);
  s.on(1); s.sway = 1; const y = -4.2; s.down(0, y, 0);
  // Cap, chimney, foot; four bars; the light in the middle of it.
  s.pot([[0, 1.9], [0.7, 1.8], [0.75, 1.1], [1.6, 0.8], [1.7, 0.2], [3.4, -1.4], [4.3, -2.0], [4.3, -2.7], [3.6, -2.8], [0, -2.8]], dab("cloth", 0.72), 10); s.pot([[0, -11.6], [3.3, -11.6], [4.1, -11.2], [4.1, -10.3], [3.4, -9.9], [0, -9.9]], dab("cloth", 0.72), 10);
  for (let i = 0; i < 5; i++) { const a = i * 2 * PI / 5 + 0.3; s.down(cos(a) * 3.45, -10.2, sin(a) * 3.45).stick(0.3, 0.3, 7.6, dab("gold"), 5).up(); }
  s.mark("glow").inked(0).down(0, -6.3, 0).pebble(1.75, 2.7, 1.75, dab("flame", 1, "paper"), 2).up().up(); s.sway = 0;
  // The shine round it always faces whoever looks.
  s.sway = 1; s.mark("halo").halo([0, y - 6.3, 0], 11.5, dab("flame", 0.55)); s.sway = 0; s.on(0).inked(1);
  return { side: "R", glass: true, fist: 0.95, foot: 16, stand: { at: [-22.5, 9, 15], up: [0, 0.75, 0.66], front: [0, -0.66, 0.75], free: 0.15 }, walk: { at: [-22.5, 7, 15], up: [0, 0.75, 0.66], front: [0, -0.66, 0.75], free: 0.35 }, sit: { at: [-21, 3, 19], up: [0, 0.75, 0.66], front: [0, -0.66, 0.75] }, joints: [{ bone: "", at: [0, -3.4, 0], to: [0, -14, 0], k: 0.25, d: 0.035, g: 9.5, wind: 0.5, most: 0.9 }] };
};

/** A wooden mug, full and hot. */
export const mug: Maker = (s) => {
  s.mark("none").wire([[0.9, 2.6, 0], [-1.1, 2.7, 0], [-1.7, 0, 0], [-1.1, -2.7, 0], [0.9, -2.4, 0]], 0.62, dab("wood", 0.86), 0, 12, 6); s.down(4.1, -4.1, 0);
  s.mark("grain", 3, 0.6).pot([[0, 0], [3.4, 0], [3.65, 0.4], [3.3, 4.2], [3.35, 8.0], [3.1, 8.3], [2.85, 7.9], [2.85, 7.0]], dab("wood"), 14).mark("none").pot([[3.6, 1.0], [3.85, 1.15], [3.8, 2.3], [3.5, 2.45]], dab("accent"), 14).pot([[3.32, 5.7], [3.58, 5.85], [3.58, 6.9], [3.36, 7.05]], dab("accent"), 14);
  // What is in it, and what stands over it.
  s.inked(0.7); for (const [x, z, r, h] of [[0, 0, 2.2, 7.6], [1.5, 0.9, 1.35, 7.9], [-1.4, 0.7, 1.5, 7.8], [0.3, -1.4, 1.45, 7.9], [0.4, 1.6, 1.1, 7.8]] as const) s.down(x, h, z).pebble(r, r * 0.6, r, dab("paper"), 1).up();
  s.inked(0).mark("steam"); for (const [x, k, h] of [[-0.9, 0, 10], [1.0, 1.7, 12]] as const) s.pane(2, 9, (u, v) => [x + (u - 0.5) * 2 * (1.0 + 0.5 * v), 9.4 + v * h, 0], (u, v) => [u, v + k], dab("paper")); s.inked(1).up();
  return { side: "R", glass: true, fist: 0.8, stand: { at: [-15.5, 8, 19], up: [0.04, 1, 0], front: [-0.35, 0, 1], free: 0.15 }, walk: { at: [-16, 7, 19], up: [0, 1, 0.04], front: [-0.35, 0, 1], free: 0.3 }, sit: { at: [-14, 4, 18], up: [0.05, 1, -0.05], front: [-0.35, 0, 1] } };
};

/** A straight sword, its point to the ground, with a tassel in the owner's colour. */
export const sword: Maker = (s) => {
  s.mark("steel").vane([[0, -4.2, 0], [0, -26, 0], [0, -42, 0], [0, -49, 0]], (t) => (t < 0.88 ? 2.15 - 0.4 * t : 1.8 * (1 - (t - 0.88) / 0.12) ** 0.75 + 0.02), (t) => 0.62 * (1 - 0.4 * t), dab("steel", 1.06), { rows: 9, crisp: true });
  // Guard, grip, pommel, and a stone in the guard on both sides.
  s.mark("none").loft([[-6.6, -2.4, 0], [-3.6, -3.7, 0], [0, -3.9, 0], [3.6, -3.7, 0], [6.6, -2.4, 0]], (t) => { const a = Math.abs(t * 2 - 1); return [0.85 + 0.45 * a ** 3, 0.95 - 0.1 * a]; }, dab("gold"), { rows: 8, sides: 7, flat: [0, 0, 1] });
  s.mark("ribs").loft([[0, -3.2, 0], [0, 0.6, 0], [0, 4.6, 0]], (t) => 0.95 + 0.16 * sin(PI * t), dab("legs", 0.8), { rows: 4, sides: 8 }).mark("none").down(0, 5.6, 0).pebble(1.45, 1.35, 1.1, dab("gold"), 1).up(); for (const k of [1, -1]) s.down(0, -3.85, k * 0.85).pebble(1.0, 1.0, 0.55, dab("accent"), 1).up();
  const a: P3 = [0.9, 5.6, 0.3]; s.on(1).mark("grain", 3, 1).loft([a, [2.6, 3.4, 0.7], [3.0, 0.2, 0.9], [2.9, -3.2, 0.9]], (t) => (t < 0.35 ? 0.24 : t < 0.45 ? 0.75 : 0.62 + 0.45 * (t - 0.45)) * (t > 0.98 ? 0.6 : 1), dab("accent"), { rows: 9, sides: 6, bend: (t) => t ** 0.7 }); s.on(0);
  return { side: "R", fist: 0.95, foot: 49.5, stand: { at: [-22, 0.2, 13], up: [-0.1, 1, -0.1], front: [-0.25, 0, 1], free: 0.05 }, walk: { at: [-21.5, 3, 7], up: [-0.12, 0.86, 0.5], front: [-0.25, -0.4, 0.86], free: 0.45 }, sit: { at: [-19, 0.4, 20], up: [-0.06, 1, -0.16], front: [-0.25, 0, 1] }, joints: [{ bone: "", at: a, to: [2.9, -3.2, 0.9], k: 0.7, d: 0.12, g: 9, wind: 0.8, most: 1.6 }] };
};

/** A round shield of planks with a steel edge, painted in two of the owner's colours. */
export const shield: Maker = (s) => {
  const R = 13.6, Z = 3.6, bowl = (r: number) => Z + 1.9 * (1 - (r / R) ** 2);
  s.mark("emblem").pane(28, 4, (u, v) => { const a = u * 2 * PI, r = R * 0.93 * v; return [sin(a) * r, cos(a) * r, bowl(r)]; }, (u, v) => [0.5 + sin(u * 2 * PI) * v * 0.5, 0.5 + cos(u * 2 * PI) * v * 0.5], dab("accent", 1, "light"));
  s.mark("grain", 1, 3).pane(28, 3, (u, v) => { const a = -u * 2 * PI, r = R * 0.95 * v; return [sin(a) * r, cos(a) * r, bowl(r) - 0.9]; }, (u, v) => [0.5 + sin(-u * 2 * PI) * v, 0.5 + cos(-u * 2 * PI) * v], dab("wood", 0.86));
  s.mark("steel").wire(Array.from({ length: 29 }, (_, i): P3 => { const a = (i / 28) * 2 * PI; return [sin(a) * R * 0.96, cos(a) * R * 0.96, Z - 0.15]; }), 0.95, dab("steel"), 0, 28, 6);
  s.inked(0.6).mark("none"); for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI + PI / 8; s.down(sin(a) * R * 0.96, cos(a) * R * 0.96, Z + 0.6).pebble(0.5, 0.5, 0.42, dab("gold", 1.1), 0).up(); }
  s.inked(1).down(0, 0, bowl(0) - 0.3).mark("none").disc(4.1, 0.5, dab("gold"), 16).mark("steel").down(0, 0, 0.4).pebble(3.2, 3.2, 2.3, dab("steel"), 2).up().up(); s.mark("none").wire([[0, 4.2, Z + 0.6], [0, 3, 0.2], [0, -3, 0.2], [0, -4.2, Z + 0.6]], 0.7, dab("leather"), 0, 10, 5);
  return { side: "L", fist: 0.95, stand: { at: [19.5, 5.5, 14], up: [0, 1, 0.05], front: [0.42, 0.05, 0.9], free: 0.15 }, walk: { at: [21, 5, 11], up: [0, 1, 0.05], front: [0.62, 0.05, 0.78], free: 0.35 }, sit: { at: [20, -1, 14], up: [0, 1, -0.1], front: [0.45, 0.1, 0.88] } };
};
