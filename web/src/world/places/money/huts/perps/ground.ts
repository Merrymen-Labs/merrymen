/** THE LAND OF ONE TRADE AS LINES: its slope, its broken edge, its grass, its stones. Pure, and always drawn the same way twice. */
import { dice, f1 } from "../../../../kit/hand";
import type { Land } from "./trade";

/** How high the picture is. Its width is the page's. */
export const TALL = 248;
/** Where the ground is under a share of the picture, and how much it leans there (degrees). */
export type Ground = {
  w: number;
  at(share: number): { x: number; y: number; lean: number };
  /** Where the land breaks off, in pixels; below 0 where nobody knows the place. */
  cliff: number;
  soil: string; deep: string; turf: string; rim: string;
  blades: string[]; stones: { x: number; y: number; w: number; h: number; k: number }[];
};
const line = (p: readonly (readonly [number, number])[]) => p.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

export function groundOf(land: Pick<Land, "edge" | "steep">, w: number, seed = 1): Ground {
  const rise = 26 + land.steep * 82, right = 138 - rise * 0.36, cliff = land.edge === null ? -24 : land.edge * w, end = w + 14;
  // The hand slipped a little: long waves, small enough that higher is still higher.
  const y = (x: number) => { const s = Math.max(-0.1, Math.min(1.04, x / w)), k = (s - 0.13) / 0.73; return right + rise * (1 - k) + Math.sin(x * 0.035 + seed) * 2.1 + Math.sin(x * 0.083 + seed * 2) * 1.1; };
  const top: [number, number][] = []; for (let x = cliff; x < end; x += 9) top.push([x, y(x)]); top.push([end, y(end)]);
  // The broken edge: it hangs over a little, and bites run down it.
  const face: [number, number][] = [[cliff, y(cliff)]]; let fy = y(cliff), n = 0; while (fy < TALL + 6) { n++; fy += 7 + dice(seed, n) * 9; face.push([cliff + Math.min(30, 2 + n * 2.6) + (dice(seed, n + 40) - 0.5) * 9, fy]); }
  const grass = top.map(([x, yy], i) => [x, yy + 9 + dice(seed, i + 100) * 6 + (i === 0 ? -3 : 0)] as [number, number]);
  const blades = [0, 1, 2].map((group) => { let d = ""; for (let i = group, x = cliff + 4 + group * 5; x < end; x += 15, i += 3) { const h = 5 + dice(seed, i + 200) * 8, by = y(x), dx = (dice(seed, i + 300) - 0.5) * 6; d += `M${f1(x)} ${f1(by + 2)}Q${f1(x + dx * 0.4)} ${f1(by - h * 0.6)} ${f1(x + dx)} ${f1(by - h)}`; } return d; });
  const stones: Ground["stones"] = []; for (let i = 0; stones.length < Math.round(w / 48) && i < 60; i++) { const x = cliff + 40 + dice(seed, i + 400) * (w - cliff - 60), size = 8 + dice(seed, i + 440) * 12, yy = y(x) + 26 + dice(seed, i + 480) * (TALL - y(x) - 40); if (yy < TALL - 8 && stones.every((s) => Math.hypot(s.x - x, s.y - yy) > 34)) stones.push({ x, y: yy, w: size * 1.35, h: size, k: i + 1 }); }
  return {
    w, cliff,
    at(share) { const x = share * w, a = y(x - 5), b = y(x + 5); return { x, y: y(x), lean: (Math.atan2(b - a, 10) * 180) / Math.PI }; },
    soil: `M${line(top)}L${f1(end)} ${TALL + 8}L${line([...face].reverse())}Z`,
    deep: `M${line(top.map(([x, yy], i) => [x + (i ? 0 : 9), yy + 46 + Math.sin(x * 0.05 + seed) * 5 + dice(seed, i + 600) * 5] as [number, number]))}L${f1(end)} ${TALL + 8}L${f1(cliff + 32)} ${TALL + 8}Z`,
    turf: `M${line(top)}L${line([...grass].reverse())}Z`, rim: `M${line(top)}`, blades, stones,
  };
}
