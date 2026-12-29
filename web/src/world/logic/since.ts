/**
 * SINCE WHEN THIS BROWSER KNOWS THE APP AS IT LOOKS NOW. Whoever signed before that knew it as it was before, and is told
 * once that it is still the same agent and the same money. Whoever made their agent here is not told that all is new.
 */
const KEY = "merrymen.world.since";

/** The first call writes it down. Null: this browser remembers nothing, and then nobody is told anything. */
export function knownSince(nowMs = Date.now()): number | null {
  try { const had = Number(localStorage.getItem(KEY)); if (had > 0) return had; localStorage.setItem(KEY, String(nowMs)); return nowMs; } catch { return null; }
}
