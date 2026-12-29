/** A STRIP TORN OUT OF THE EVENING: the paper that the tear leaves bare, and the part of it that may be painted on. */
import { dice, f1, tear } from "../../../kit/hand";

type Dot = readonly [number, number];
const line = (p: readonly Dot[]) => p.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

/** `ends`: both ends are seen, as on the wall beside the world, and so they are torn too. Anywhere else the strip runs out of the window. */
export function stripOf(w: number, h: number, seed: number, ends: boolean): { paper: string; skin: string } {
  if (!w) return { paper: "", skin: "" };
  const from = ends ? 7 : -12, long = w - 2 * from, high = h - 15;
  const top = tear(long, seed + 5, 6), foot = tear(long, seed + 9, 6), left = ends ? tear(high, seed + 13, 5) : [], right = ends ? tear(high, seed + 17, 5) : [];
  // Going round it once, every side pulled in a little: what is left bare is white.
  const ring = (a: number, b: number) => {
    const bare = (i: number) => a + dice(seed, i) * b, inner = <T,>(p: readonly T[]) => p.slice(1, -1);
    const round: Dot[] = [
      ...top.map(([x, y], i): Dot => [from + (ends ? Math.min(long - a, Math.max(a, x)) : x), 7 + y + bare(i)]),
      ...inner(right).map(([s, d], i): Dot => [w - from + d - bare(i + 140), 7 + s]),
      ...[...foot].reverse().map(([x, y], i): Dot => [from + (ends ? Math.min(long - a, Math.max(a, x)) : x), h - 8 + y - bare(i + 70)]),
      ...inner([...left].reverse()).map(([s, d], i): Dot => [from + d + bare(i + 210), 7 + s]),
    ];
    return `M${line(round)}Z`;
  };
  return { paper: ring(0, 0), skin: ring(2.5, 3) };
}
