/** THE SAME LAND, CUT OUT OF PAPER: where its ridge runs when no country can be drawn. Pure. */
import type { Land } from "./land";

export type At = { x: number; y: number };
/** `points` has one entry for each bar, null in a hole. `skin` is every piece of land from its ridge down, `edge` only the ridge. */
export interface Ridge { points: (At | null)[]; skin: string; edge: string }
const f = (n: number) => String(Math.round(n * 10) / 10);

/** `high` and `low` are where the dearest and the cheapest price lie. One price alone, or the same one all along, lies in the middle. */
export function ridgeOf(land: Land, box: { left: number; right: number; high: number; low: number; foot: number }): Ridge {
  const n = land.line.length, top = land.line[land.hi]!.v, base = land.line[land.lo]!.v, wide = box.right - box.left;
  const points = land.line.map((p, i): At | null => (p ? { x: box.left + (n > 1 ? i / (n - 1) : 0.5) * wide, y: top > base ? box.low - ((p.v - base) / (top - base)) * (box.low - box.high) : (box.low + box.high) / 2 } : null));
  let skin = "", edge = "";
  for (let i = 0; i < n; ) {
    if (!points[i]) { i++; continue; } let j = i; while (points[j + 1]) j++;
    // A bar that stands alone is a small mound, or nobody would see it. The land runs on beyond its first and its last price only at the sides of the page.
    const a = points[i]!, b = points[j]!, from = i === 0 ? a.x - 60 : a.x - 4, to = j === n - 1 ? b.x + 60 : b.x + 4, line = `M${f(from)} ${f(a.y)}${points.slice(i, j + 1).map((p) => `L${f(p!.x)} ${f(p!.y)}`).join("")}L${f(to)} ${f(b.y)}`;
    edge += line; skin += `${line}L${f(to)} ${f(box.foot)}L${f(from)} ${f(box.foot)}Z`; i = j + 1;
  }
  return { points, skin, edge };
}

/** Nothing is known about the price: a quiet piece of ground to stand on, which is no price at all. `stand` is where they wait. */
export function groundOf(box: { right: number; low: number; foot: number }): { skin: string; edge: string; stand: At } {
  const w = box.right, y = box.low, line = `M-20 ${f(y + 6)}C${f(w * 0.2)} ${f(y - 7)} ${f(w * 0.34)} ${f(y + 9)} ${f(w * 0.52)} ${f(y + 3)}S${f(w * 0.84)} ${f(y - 8)} ${f(w + 20)} ${f(y + 2)}`; return { edge: line, skin: `${line}V${f(box.foot)}H-20Z`, stand: { x: Math.min(56, w * 0.16), y: y + 1 } };
}
