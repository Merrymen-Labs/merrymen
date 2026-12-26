/**
 * NAMES OVER FLAGS, AND FIGURES UNDER THEM, SO THAT NONE LIES ON ANOTHER. The first ones keep their place just above their
 * flag; whoever would cover one goes up a line. What cannot be read there any more is left out: the table has it. Pure.
 */
export interface Label { id: string; x: number; y: number; w: number }
export interface Laid { id: string; /** The middle of the words, and their foot. */ x: number; y: number; /** How far it was moved up. */ up: number }

export function layLabels(labels: readonly Label[], o: { line: number; left: number; right: number; top: number; gap?: number }): Laid[] {
  const gap = o.gap ?? 5, out: (Laid & { w: number })[] = [];
  for (const l of labels) {
    const x = Math.max(o.left + l.w / 2, Math.min(o.right - l.w / 2, l.x));
    let y = l.y; for (let hit; (hit = out.find((q) => Math.abs(q.x - x) < (q.w + l.w) / 2 + gap && Math.abs(q.y - y) < o.line)); ) y = hit.y - o.line;
    if (y - o.line >= o.top) out.push({ id: l.id, x, y, up: l.y - y, w: l.w });
  }
  return out.map(({ id, x, y, up }) => ({ id, x, y, up }));
}
/** Which figures of the scale are written: always 0, then the furthest ones, then those between that still have room. */
export function layMarks(marks: readonly { at: number; x: number }[], room: number): number[] {
  const byFar = [...marks].sort((a, b) => (a.at === 0 ? -1 : b.at === 0 ? 1 : Math.abs(b.at) - Math.abs(a.at) || b.at - a.at)), out: { at: number; x: number }[] = [];
  for (const m of byFar) if (out.every((q) => Math.abs(q.x - m.x) >= room)) out.push(m); return out.map((m) => m.at).sort((a, b) => a - b);
}
/** The scene's own scale: five even steps on each side of the chalk, found by the points it names. Null: no field is drawn. */
export function stepOf(known: (at: number) => boolean): number | null { for (const s of [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]) if (known(s) && known(s * 5)) return s; return null; }
