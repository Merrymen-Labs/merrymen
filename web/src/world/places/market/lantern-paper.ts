/**
 * HOW A COIN'S PAPER IS CUT, worked out from its address and nothing else: nobody has the right to invent a logo for
 * somebody's token. The same sums as the drawn sky (engine/coin.ts, engine/scenery/things-fire-market.ts), so that a coin
 * hangs on its row in the paper it wears up there; `lantern-paper.test.ts` holds the two together. They stand here a
 * second time because those files bring the whole country with them, and a row must not wait for that.
 */
export const COLOURS: readonly (readonly [face: string, cut: string, edge: string])[] = [
  ["#2f9e73", "#ffd76a", "#1f7a5a"], ["#4a63d8", "#ffe08a", "#354abb"], ["#8a55cf", "#ffd76a", "#6c3db0"], ["#e07a3a", "#ffe9b0", "#c05f26"], ["#2c93b8", "#ffe08a", "#1d7597"], ["#d8609a", "#ffe9b0", "#b84780"],
  ["#5f8f34", "#ffe08a", "#477220"], ["#c99326", "#fff0c4", "#a97612"], ["#3d4a7c", "#ffcf6a", "#2c3763"], ["#b06a4a", "#ffe0a0", "#8d4f33"], ["#38a39a", "#fff0c4", "#25827a"], ["#7a4a6e", "#ffc98a", "#5f3555"],
];
export const hashOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };
export const coloursOf = (seed: string) => COLOURS[hashOf(seed) % COLOURS.length]!;

type P = readonly [x: number, y: number];
/** Half its outline, from the top down: how far out, how high. One is as wide as the whole lantern. */
const round = (H: number, R: number, n: number, k: number, rib: number): P[] => Array.from({ length: n * 2 + 1 }, (_, i) => { const t = i / (n * 2); return [R * Math.sin(Math.PI * (0.125 + 0.75 * t)) ** k * (i % 2 ? 1 : rib), (1 - t * 2) * H] as const; });
export const BODIES: readonly { line: readonly P[]; panes?: boolean; bell?: boolean }[] = [
  { line: round(0.44, 0.5, 7, 0.78, 0.95) },
  { line: round(0.56, 0.4, 9, 0.5, 0.95) },
  { line: [[0, 0.58], [0.18, 0.565], [0.36, 0.5], [0.47, 0.39], [0.5, 0.24], [0.46, 0.06], [0.37, -0.18], [0.3, -0.38], [0.27, -0.46]], bell: true },
  { line: [[0.24, 0.47], [0.5, 0.14], [0.5, -0.1], [0.2, -0.46]], panes: true },
];
const n1 = (x: number) => String(Math.round(x * 1000) / 10);
const at = (p: P) => `${n1(p[0])} ${n1(-p[1])}`;
const poly = (ps: readonly P[]) => (ps.length ? `M${ps.map(at).join("L")}Z` : "");

/** How far out the paper is at this height. */
function reach(line: readonly P[], y: number): number {
  for (let i = 1; i < line.length; i++) { const [r0, y0] = line[i - 1]!, [r1, y1] = line[i]!; if (y <= y0 && y >= y1) return y0 === y1 ? r1 : r0 + ((r1 - r0) * (y0 - y)) / (y0 - y1); }
  return 0;
}

export type Cut = { shape: number; colours: readonly [string, string, string]; body: string; holes: string; ribs: string; top: number; foot: number };
const made = new Map<string, Cut>();

/** The outline, the paper cut away, and the ribs of one lantern, in hundredths of its width, the middle at nought. */
export function lanternOf(seed: string): Cut {
  const old = made.get(seed); if (old) return old;
  const h = hashOf(seed), shape = h % 4, cut = (h >>> 4) % 6, s = h >>> 6, N = 4 + (s % 4), turn = ((s >>> 3) % 63) / 10, { line, panes, bell } = BODIES[shape]!;
  const top = line[0]![1], foot = line.at(-1)![1], HALF = Math.PI / 2, wrap = (a: number, v: number): P => [Math.sin(Math.max(-HALF, Math.min(HALF, a))) * reach(line, Math.max(foot + 0.001, Math.min(top - 0.001, v))), Math.max(foot, Math.min(top, v))];
  const steps = 10, heights = Array.from({ length: steps + 1 }, (_, i) => top - 0.012 - ((top - foot - 0.024) * i) / steps); let holes = "";
  if (cut === 0) { // Stripes from top to bottom.
    for (let k = -9; k < 18; k++) { const a = (k * 2 * Math.PI) / N - turn, b = a + Math.PI / N; if (b <= -HALF || a >= HALF) continue; holes += poly([...heights.map((v) => wrap(a, v)), ...[...heights].reverse().map((v) => wrap(b, v))]); }
  } else if (cut === 1 || cut === 3) { // Leaves, or dots, in rows that stand between each other.
    const wide = cut === 1 ? N : N * 1.6, high = cut === 1 ? N * 0.62 : N * 0.95;
    for (let row = Math.floor(foot * high); row <= Math.ceil(top * high); row++) for (let k = -14; k < 15; k++) {
      const a = ((k + 0.5 - 0.5 * (((row % 2) + 2) % 2)) * 2 * Math.PI) / wide - turn, v = (row + 0.5) / high, ra = ((cut === 1 ? 0.29 : 0.29) * 2 * Math.PI) / wide, rv = (cut === 1 ? 0.43 : 0.29) / high; if (a - ra <= -HALF || a + ra >= HALF || v + rv > top - 0.02 || v - rv < foot + 0.02) continue;
      if (cut === 1) { const l = wrap(a - ra * 1.7, v), r = wrap(a + ra * 1.7, v); holes += `M${at(wrap(a, v + rv))}Q${at(r)} ${at(wrap(a, v - rv))}Q${at(l)} ${at(wrap(a, v + rv))}Z`; }
      else holes += poly(Array.from({ length: 9 }, (_, i) => wrap(a + Math.cos((i / 9) * 6.283) * ra, v + Math.sin((i / 9) * 6.283) * rv)));
    }
  } else if (cut === 2) { // Waves around.
    const f = 13 + N * 2, along = Array.from({ length: 13 }, (_, i) => -HALF + (Math.PI * i) / 12), edge = (k: number) => along.map((a) => wrap(a, (k * Math.PI - Math.sin((a + turn) * 4) * 1.25) / f));
    for (let k = -8; k < 9; k++) { const up = edge(2 * k + 1), down = edge(2 * k); if (up.every((p) => p[1] <= foot + 0.03) || down.every((p) => p[1] >= top - 0.03)) continue; holes += poly([...up, ...down.reverse()]); }
  } else if (cut === 4) { // One star.
    const x = ((s % 7) - 3) * 0.02; holes = poly(Array.from({ length: (N + 1) * 2 }, (_, i) => { const e = (i / ((N + 1) * 2)) * 6.283 + turn, q = i % 2 ? 0.15 : 0.35; return [x + Math.cos(e) * q, Math.sin(e) * q] as const; }));
  } else { // Rings.
    const ring = (q: number, back: boolean) => { const c = Array.from({ length: 22 }, (_, i) => { const e = ((back ? -i : i) / 22) * 6.283; return wrap(Math.asin(Math.max(-1, Math.min(1, (Math.cos(e) * q) / 0.5))), Math.sin(e) * q); }); return poly(c); };
    holes = ring(0.07, false) + ring(0.254, false) + ring(0.161, true) + ring(0.4, false) + ring(0.346, true);
  }
  const right = line, left = [...line].reverse().map(([x, y]) => [-x, y] as const), body = `M${[...right, ...left].map(at).join("L")}Z`;
  const ribs = panes ? [-0.5, 0.5].map((k) => `M${line.map(([r, y]) => at([r * k, y])).join("L")}`).join("") : bell ? `M${at([-0.41, -0.09])}Q0 ${n1(0.17)} ${at([0.41, -0.09])}` : line.filter((_, i) => i % 2 === 0 && i > 0 && i < line.length - 1).map(([r, y]) => `M${at([-r, y])}Q0 ${n1(-y + 0.055)} ${at([r, y])}`).join("");
  const c: Cut = { shape, colours: coloursOf(seed), body, holes, ribs, top, foot }; made.set(seed, c); return c;
}
