/** WHICH COINS HUNG BESIDE THIS ONE in the list it was opened from, so that the next one is one touch away. Kept for this visit, never written down. */
let trail: { ids: string[] } = { ids: [] };
export function leaveTrail(ids: readonly string[]) { trail = { ids: [...ids] }; }
/** `others`: the list to take when this coin was opened by its address, and not from a list. */
export function around(id: string, others: readonly string[] = []): { before: string | null; next: string | null; ids: readonly string[] } {
  const ids = trail.ids.includes(id) ? trail.ids : others, i = ids.indexOf(id); return { before: i > 0 ? ids[i - 1]! : null, next: i >= 0 ? ids[i + 1] ?? null : ids[0] ?? null, ids };
}
