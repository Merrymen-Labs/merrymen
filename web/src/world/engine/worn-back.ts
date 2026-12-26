/**
 * ON THE BACK. A quiver, a pack and a pair of wings, each hung so that it lies on whatever that body has there: a hood
 * thrown back, a cape, a bare vest. The straps take the way leather would take round the clothes.
 */
import type { Quaternion } from "three";
import { Cut, round, surface, type Joint, type Made, type P3 } from "./worn-cut";
import type { Fit } from "./worn-head";

/** What drives a part that no spring drives: the sweep of a wing. */
export type Live = { /** 0 on the ground to 1 in the air. */ up: number; /** How fast they go, in bodies a second. */ pace: number; clock: number; dt: number; turn: (joint: number, x: number, y: number, z: number) => void; q: Quaternion };
export type Back = Made & { /** How far whatever hangs behind has to stand off. */ bulk: number; live?: () => (l: Live) => void };
type Maker = (s: Cut, f: Fit) => Back;

const dab = Cut.dab, PI = Math.PI, sin = Math.sin, cos = Math.cos;
const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Five arrows over the right shoulder, fletched in the owner's colours. */
export const quiver: Maker = (s, f) => {
  const zl = surface(f.body, -1, 6, 8, 14), zh = surface(f.body, -8, 0, 20, 29), B: P3 = [3.4, 7.6, Math.min(zl, -4) - 2.6], M: P3 = [-5.6, 26.6, Math.min(zh, -5) - 2.9], len = Math.hypot(M[0] - B[0], M[1] - B[1], M[2] - B[2]), d: P3 = [(M[0] - B[0]) / len, (M[1] - B[1]) / len, (M[2] - B[2]) / len], up = (t: number): P3 => [M[0] + d[0] * t, M[1] + d[1] * t, M[2] + d[2] * t];
  const chest = round(f.body, { at: [0, 19.5, f.joint("upperChest")[2]], facing: [0.83, 0.55, 0], lift: 0.1, steps: 40 });
  s.cling().mark("none").strap(chest.line, chest.out, 0.95, 0.32, dab("leather", 0.86), { closed: true });
  // A buckle where the strap crosses the breastbone.
  const n = chest.line.reduce((m, p, i) => (p[2] + (Math.abs(p[1] - 21) < 5 ? 40 : 0) > chest.line[m]![2] + (Math.abs(chest.line[m]![1] - 21) < 5 ? 40 : 0) ? i : m), 0), bk = chest.line[n]!, bo = chest.out[n]!; s.down(bk[0] + bo[0] * 0.35, bk[1] + bo[1] * 0.35, bk[2] + bo[2] * 0.35, -Math.asin(bo[1]) * 0.8, Math.atan2(bo[0], bo[2]), 0.58).box(2.5, 2.1, 0.45, dab("gold")).down(0, 0, 0.12).box(1.3, 1.0, 0.45, dab("leather", 0.7)).up().up();
  s.bone("upperChest").mark("grain", 1, 1).loft([B, mix(B, M, 0.5), M], (t) => (t < 0.02 ? 1.7 : 2.35 + 0.65 * t), dab("leather"), { rows: 6, sides: 12 });
  // The mouth: a rolled edge with a dark inside, two bands, and a painted leaf nobody else has.
  const ring = (t: number, h: number, r: number, tone: Parameters<typeof dab>[0], k = 1) => { const p = mix(B, M, t), q: P3 = [p[0] + d[0] * h, p[1] + d[1] * h, p[2] + d[2] * h]; s.mark("none").loft([p, mix(p, q, 0.25), mix(p, q, 0.75), q], (v) => r + 0.18 * sin(PI * v), dab(tone, k), { rows: 3, sides: 12 }); };
  ring(0.93, 1.7, 3.08, "accent"); ring(0.1, 1.5, 2.5, "accent"); ring(0.56, 0.6, 2.75, "light"); s.inked(0).loft([up(-0.2), up(0.02)], (t) => (t ? 0.02 : 2.95), dab("dark"), { rows: 1, sides: 12 }).inked(1);
  // The shafts stand a little apart, as they do when nobody has tidied them.
  const side: P3 = [d[1], -d[0], 0]; for (const [x, z, l, k] of [[-1.5, 0.5, 8.6, 0], [0.1, 1.3, 9.6, 1], [1.5, 0.3, 8.2, 0], [-0.5, -1.2, 9.0, 1], [0.9, -0.9, 7.8, 0]] as const) {
    const at = (t: number): P3 => { const q = up(t), o = 1 + t * 0.035; return [q[0] + side[0] * x * o, q[1] + side[1] * x * o, q[2] + z * o]; }, a = at(-1), b = at(l), v = (t: number) => at(l - 5.4 + 4.9 * t);
    s.mark("none").inked(0.8).wire([a, mix(a, b, 0.5), b], 0.24, dab("wood"), 0, 2, 5);
    for (const g of [0, 1]) { const flat: P3 = g ? [side[0], side[1], 0] : [0, 0, 1]; s.mark("barb").vane([v(0), v(0.5), v(1)], (t) => 1.25 * sin(PI * (0.06 + 0.88 * t)) ** 0.5 * (0.72 + 0.28 * (1 - t)), 0.1, dab(k ? "light" : "accent", 1, k ? "accent" : "light"), { rows: 4, flat }); }
  }
  return { bulk: 6.2 };
};

/** A leather pack for somebody who stays out: a flap with two buckles, side pockets, a rolled blanket and a tin cup. */
export const backpack: Maker = (s, f) => {
  const top = f.hood || f.tail ? 25.5 : 23.4, low = 9.2, z0 = Math.min(surface(f.body, -6, 6, 12, 24), -4), Z = z0 - 4.1;
  for (const k of [-1, 1]) { const loop = round(f.body, { at: [k * 7.1, 21.5, f.joint("upperChest")[2]], facing: [0.94, k * 0.34, 0], lift: 0.12, steps: 17, near: 1.6 }); s.cling().mark("none").strap(loop.line, loop.out, 1.1, 0.34, dab("leather", 0.84), { closed: true }); }
  s.bone("upperChest").mark("none"); const H = top - low, wide = (t: number) => { const e = Math.min(1, Math.min(t, 1 - t) / 0.13), r = Math.sqrt(1 - (1 - e) ** 2); return [(8.1 - 1.1 * t) * (0.72 + 0.28 * r) * (t <= 0 || t >= 1 ? 0.02 : 1), (4.5 - 0.7 * t) * (0.6 + 0.4 * r) * (t <= 0 || t >= 1 ? 0.02 : 1)] as [number, number]; };
  s.loft([[0, low, Z], [0, low + H * 0.5, Z - 0.3], [0, top, Z + 0.2]], wide, dab("leather"), { rows: 9, sides: 14, square: 0.55 });
  // The flap comes over the top and a good way down.
  const D = 4.9, flap = (u: number, v: number, o: number): P3 => { const x = (u - 0.5) * 2, w = 7.7 - 0.5 * v, a = Math.min(1, v / 0.42), y = v < 0.42 ? top - 1.1 + 1.3 * sin(a * PI / 2) - 1.0 * a * a : top - 0.9 - (v - 0.42) * 14.2 + (Math.abs(x) > 0.8 ? 0.9 * (Math.abs(x) - 0.8) / 0.2 : 0) * v, z = v < 0.42 ? Z + 2.6 - (D + 2.6) * a ** 0.8 : Z - D - 0.5 * sin(PI * (v - 0.42) / 0.58) - 0.2; return [x * w * (1 + 0.03 * o), y + (v < 0.42 ? o * 0.35 : 0), z + 1.5 * Math.abs(x) ** 5 - o * 0.4]; };
  s.mark("stitch", 1, 1).pane(8, 7, (u, v) => flap(1 - u, v, 1), (u, v) => [u, v * 17], dab("accent", 0.96, "paper")).mark("none").pane(6, 4, (u, v) => flap(u, v, 0), (u, v) => [u, v], dab("accent", 0.6));
  for (const x of [-3.3, 3.3]) { const y = top - 8.6; s.mark("none").down(x, y - 0.6, Z - D - 0.95).box(1.5, 5.4, 0.5, dab("leather", 0.74)).down(0, -0.9, -0.3).box(2.2, 1.7, 0.4, dab("gold")).box(1.1, 0.7, 0.6, dab("leather", 0.6)).up().up(); }
  for (const k of [-1, 1]) s.mark("none").down(k * 8.0, low + 4.6, Z - 0.2).pebble(1.9, 3.9, 3.0, dab("leather", 0.9), 1).down(0, 2.4, 0).pebble(2.05, 1.5, 3.15, dab("accent", 0.92), 0).up().up();
  // The blanket under it, with its two straps and the spiral at its ends.
  const by0 = low - 2.5, R = 2.75; s.mark("none").loft([[-9.4, by0, Z - 0.6], [0, by0, Z - 0.6], [9.4, by0, Z - 0.6]], () => R, dab("light", 0.98), { rows: 1, sides: 12 });
  for (const k of [-1, 1]) { s.down(k * 9.4, by0, Z - 0.6, 0, k * PI / 2, 0).disc(R * 1.05, 0.25, dab("light", 0.9), 12).inked(0).wire(Array.from({ length: 11 }, (_, i): P3 => { const t = i / 10, a = t * 11; return [cos(a) * R * 0.92 * (1 - t), sin(a) * R * 0.92 * (1 - t), 0.32]; }), 0.16, dab("accent", 0.8), 0, 10, 3).inked(1).up(); s.loft([[k * 5.2, by0, Z - 0.6], [k * 6.5, by0, Z - 0.6]], () => R + 0.32, dab("leather", 0.72), { rows: 1, sides: 12 }); }
  // The cup hangs by its ear and taps the leather when he walks.
  const c: P3 = [-9.6, low + 7.2, Z + 0.6]; s.on(1).mark("steel").down(c[0] - 0.5, c[1] - 3.6, c[2]); s.sway = 1; s.stick(1.25, 1.5, 2.7, dab("steel", 1.05), 10).inked(0).down(0, 2.6, 0).stick(1.3, 1.3, 0.12, dab("dark"), 10).up().inked(0.8).mark("none").wire([[0.2, 2.2, 1.3], [0.2, 2.9, 2.3], [0.2, 1.4, 2.6], [0.2, 0.7, 1.35]], 0.2, dab("steel", 0.9), 0, 6, 4); s.sway = 0; s.up().on(0);
  return { bulk: 11.5, joints: [{ bone: "upperChest", at: c, to: [c[0], c[1] - 3.4, c[2]], k: 0.6, d: 0.07, g: 9, wind: 0.2, most: 0.7 } as Joint] };
};

/** A pair of wings, half folded on the ground and wide open in the air. */
export const wings: Maker = (s, f) => {
  const z = Math.min(surface(f.body, -5, 5, 18, 26), -4.5) - 0.6, S: P3 = [2.6, 21.5, z]; s.bone("upperChest");
  for (const k of [1, -1]) {
    // A wing is drawn flat, u out and v up, and leans back as it goes out.
    const put = (u: number, v: number, o = 0): P3 => [k * (S[0] + u * 1.06), S[1] + v * 1.12, S[2] - u * 0.44 - 0.005 * u * u - o], root = [[0, 0], [5.2, 6.8], [11.6, 11.2], [16.4, 10.4]] as const, along = (t: number): [number, number] => { const q = t * 3, i = Math.min(2, Math.floor(q)), r = q - i, a = root[i]!, b = root[i + 1]!; return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]; }, reach = (u: number) => Math.min(1, u / 22) ** 0.9;
    const feather = (t: number, ang: number, len: number, w: number, o: number, tone: Paint, rows: number, thick: number) => { const [u, v] = along(t), a = ang * PI / 180, q = (r: number, sag: number) => put(u + cos(a) * len * r + sin(a) * sag, v + sin(a) * len * r - cos(a) * sag, o); s.on(k > 0 ? 1 : 2).mark("barb").vane([q(0, 0), q(0.35, 0.5), q(0.7, 0.35), q(1, -0.7)], (r) => w * sin(PI * Math.min(1, 0.2 + 0.8 * r ** 1.15)) ** 0.55, thick, tone, { rows, flat: [0.42 * k, 0, 0.93], bend: (r) => 0.35 + 0.65 * reach(u + cos(a) * len * r) }); };
    for (let i = 0; i < 10; i++) { const t = 0.13 + 0.87 * (i / 9); feather(t, -112 + 88 * (i / 9) ** 1.25, 8.6 + 11.5 * sin((i / 9) * 1.75) ** 1.2 / 1.0, 1.75 + 0.35 * sin((i / 9) * PI), 0.1 + (i % 2) * 0.22, dab("light", 1, "accent"), 5, 0.24); }
    for (let i = 0; i < 7; i++) { const t = 0.1 + 0.86 * (i / 6); feather(t, -108 + 78 * (i / 6) ** 1.2, 4.6 + 4.0 * sin((i / 6) * 1.9), 1.7, 0.1, dab("light", 0.94, "light"), 3, 0.8); }
    s.on(k > 0 ? 1 : 2).mark("none").loft([[-0.6, -1.2], [2, 2.6], [5.4, 7.2], [11.8, 11.7], [16.8, 10.6], [18.8, 8.9]].map(([u, v]) => put(u!, v!, 0.1)), (t) => 1.35 * (1 - 0.75 * t) + 0.25 * sin(PI * t), dab("light", 1), { rows: 9, sides: 7, bend: (t) => 0.35 + 0.65 * reach(18.8 * t) });
  }
  s.on(0);
  return {
    bulk: 3.4, joints: [1, -1].map((k): Joint => ({ bone: "upperChest", at: [k * S[0], S[1], S[2]], to: [k * 22, 26, S[2] - 9], k: 0, d: 0, g: 0 })),
    live: () => { let open = 0, beat = 0, was = 0; return (l) => {
      // In the air they spread and beat; walking they close; standing they breathe, and stretch once in a while.
      const stretch = Math.max(0, sin(l.clock * 0.37 + 1) - 0.93) * 13, want = l.up > 0.4 ? 1 : Math.max(-0.35 * Math.min(1, l.pace * 2.2), stretch * (1 - Math.min(1, l.pace * 3))); open += (want - open) * (1 - Math.exp(-l.dt * (want > open ? 13 : 6))); beat += l.dt * (3 + 13 * Math.max(0, open)); was = open;
      const flap = 0.05 * sin(l.clock * 1.7) + 0.3 * Math.max(0, was) * sin(beat); [1, -1].forEach((k, i) => l.turn(i, 0.05 * open, k * (0.3 - 0.75 * open - flap * 0.6), k * (-0.12 + 0.34 * open + flap)));
    }; },
  };
};
type Paint = ReturnType<typeof dab>;
