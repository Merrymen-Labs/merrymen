// One recording holds several sounds with a long pause between them: that costs one call instead of twenty, and all of
// them sound like the same person on the same day. This finds each of them again, by the times the service gives for
// every word and by where it is really silent.
import { active, db, rms, RATE } from "./wave.mjs";

/** What was asked for, piece by piece: its directions, its words, and from when to when it can be. */
export function pieces(words, length) {
  const out = []; let now = null, tag = "", inTag = false, from = 0;
  const end = (at) => { if (now) { now.to = at; out.push(now); } now = null; };
  for (const w of words) {
    const t = w.text.trim(); if (!t) continue;
    if (!inTag && t.startsWith("[")) { inTag = true; tag = ""; w.first = true; if (!now) now = { tags: [], text: "", from, to: length, words: [] }; now.open = w.start; }
    if (inTag) {
      tag += (tag ? " " : "") + t;
      if (t.endsWith("]")) {
        inTag = false;
        if (/^\[(long )?pause\]$/.test(tag)) { const at = now.open; from = w.end; if (now.words.length || now.tags.length) end(at); else now = null; }
        else now.tags.push(tag);
      }
      continue;
    }
    if (!now) now = { tags: [], text: "", from, to: length, words: [] };
    now.text += (now.text ? " " : "") + t; now.words.push({ text: t, at: w.start, end: w.end });
  }
  end(length); return out;
}

/** The pieces with the samples that belong to them. A breath before a word belongs to it, the click of a mouth in a pause does not. */
export function cut(x, words, { rate = RATE, quiet = 40, join = 0.3, before = 0.012, after = 0.06 } = {}) {
  const list = pieces(words, x.length / rate), parts = active(x, { rate, quiet: 50, floor: -56, join: 0.1, least: 0.02 }).map(([a, b]) => [a / rate, b / rate]);
  for (const p of list) p.parts = [];
  for (const [a, b] of parts) {
    // Whoever it shares the most time with; and if nobody, whoever is nearest.
    let best = null, most = -1e9; for (const p of list) { const share = Math.min(b, p.to) - Math.max(a, p.from); if (share > most) { most = share; best = p; } }
    best.parts.push([a, b]);
  }
  for (const p of list) {
    if (!p.parts.length) { p.sound = new Float32Array(0); continue; }
    const loud = ([a, b]) => db(rms(x, Math.round(a * rate), Math.round(b * rate))), top = Math.max(...p.parts.map(loud));
    // Small noises far away from the sound itself are not part of it.
    let l = p.parts.findIndex((q) => loud(q) > top - 22), r = p.parts.findLastIndex((q) => loud(q) > top - 22);
    while (l > 0 && p.parts[l][0] - p.parts[l - 1][1] < join && loud(p.parts[l - 1]) > top - quiet) l--;
    while (r < p.parts.length - 1 && p.parts[r + 1][0] - p.parts[r][1] < join && loud(p.parts[r + 1]) > top - quiet) r++;
    p.at = Math.max(0, p.parts[l][0] - before); p.end = Math.min(x.length / rate, p.parts[r][1] + after);
    p.sound = x.slice(Math.round(p.at * rate), Math.round(p.end * rate)); p.words = p.words.map((w) => ({ text: w.text, at: +(w.at - p.at).toFixed(3), end: +(w.end - p.at).toFixed(3) }));
  }
  return list;
}
