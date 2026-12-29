/**
 * WHERE THEY HANG WHEN THE PAGE HANGS THEM ITSELF. The same promise as the drawn sky: the higher, the more it went up; the
 * rope is "no change". One row of them over it and one under it, each with a column of its own, so that no name is ever
 * covered; whoever finds no column is in the list. What nobody knows hangs in rows that mean nothing.
 */
export type Hung = { id: string; x: number; y: number };
export type Box = { w: number; h: number; top: number; /** Room for a name under it. */ name: number; /** How large a thing is, without its string and tassel. */ size: number };
/** One per cent is a tenth of the way, ten a third, a hundred two thirds, a thousand all of it. */
export const step = (up: number) => Math.sign(up) * Math.min(1, Math.log(1 + Math.abs(up) * 100) / Math.log(1001));

export function hang(things: readonly { id: string; up: number | null }[], b: Box): { line: number | null; at: Hung[] } {
  const known = things.filter((t) => t.up !== null), cols = Math.max(1, Math.floor(b.w / Math.max(b.size, b.name))), x = (i: number, n: number) => (b.w * (i + 0.5)) / n, over = b.size * 0.8, under = b.size * 0.8 + 22;
  if (!known.length) { const rows = Math.max(1, Math.min(Math.ceil(things.length / cols), Math.floor((b.h - b.top) / (over + under)))), high = Math.min(over + under + 14, (b.h - b.top) / rows); return { line: null, at: things.slice(0, rows * cols).map((t, i) => { const r = Math.floor(i / cols), n = Math.min(cols, things.length - r * cols); return { id: t.id, x: x(i - r * cols, n), y: b.top + high * r + over }; }) }; }
  // Two rows need their height. In a strip of sky there is one: whatever went up a little higher, whatever fell a little lower.
  if (b.h - b.top < 1.7 * (over + under)) { const list = known.slice(0, cols), from = b.top + over, to = Math.max(from, b.h - under), mid = (from + to) / 2; return { line: null, at: list.map((t, i) => ({ id: t.id, x: x(i, list.length), y: mid - ((to - from) / 2) * step(t.up!) })) }; }
  const ups = known.filter((t) => t.up! >= 0).slice(0, cols), downs = known.filter((t) => t.up! < 0).slice(0, cols), from = b.top + over, to = b.h - under, line = !downs.length ? to + under - 6 : !ups.length ? b.top + 14 : (b.top + b.h) / 2;
  const put = (list: typeof known, near: number, far: number) => list.map((t, i) => ({ id: t.id, x: x(i, list.length), y: near + (far - near) * Math.abs(step(t.up!)) }));
  return { line, at: [...put(ups, Math.max(from, line - under), from), ...put(downs, Math.min(to, line + over), to)] };
}
