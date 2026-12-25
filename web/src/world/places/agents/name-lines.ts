/**
 * A LONG NAME IN LINES. The big letters fit one line to the page, and a name of forty letters would come out too small to
 * be anybody's. It is cut between words only, into as few lines as keep it large, and so that they are about equally long.
 */
const letters = (words: readonly string[]) => [...words.join(" ")].length;
/** The most even way to put these words, in their order, into so many lines. */
function even(words: readonly string[], lines: number): string[][] {
  if (lines <= 1 || words.length <= 1) return [[...words]];
  let best: string[][] | null = null, least = Infinity;
  for (let i = 1; i <= words.length - lines + 1; i++) { const all = [words.slice(0, i), ...even(words.slice(i), lines - 1)], longest = Math.max(...all.map(letters)); if (longest < least) { least = longest; best = all as string[][]; } }
  return best ?? [[...words]];
}
export function nameLines(name: string, most = 14, lines = 4): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean); if (!words.length) return []; const max = Math.min(lines, words.length);
  for (let n = 1; n < max; n++) { const all = even(words, n); if (all.every((l) => letters(l) <= most)) return all.map((l) => l.join(" ")); }
  return even(words, max).map((l) => l.join(" "));
}
