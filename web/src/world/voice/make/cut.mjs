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

/** The same from a list of sentences of which somebody who only listened wrote down when each word was heard: [{ text, words: [{ text, at, end }] }]. */
export function sentences(say, length) {
  const edge = (s, last) => (last ? s?.words.findLast((w) => w.end !== null)?.end : s?.words.find((w) => w.at !== null)?.at);
  return say.map((s, i) => ({ tags: [], text: s.words.map((w) => w.text).join(" "), from: edge(say[i - 1], true) ?? 0, to: edge(say[i + 1], false) ?? length, words: s.words.map((w) => ({ ...w })) }));
}

export const cut = (x, words, o = {}) => share(x, pieces(words, x.length / (o.rate ?? RATE)), o);

/** The pieces with the samples that belong to them. A breath before a word belongs to it, the click of a mouth in a pause does not. */
export function share(x, list, { rate = RATE, quiet = 40, join = 0.3, before = 0.012, after = 0.06 } = {}) {
  const parts = active(x, { rate, quiet: 50, floor: -56, join: 0.1, least: 0.02 }).map(([a, b]) => [a / rate, b / rate]);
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

/** A sentence without what is heard long before its first word and long after its last one: it begins and ends where it is quietest near them. */
export function tight(p, { rate = RATE, lead = 0.24, tail = 0.42 } = {}) {
  const w = p.words.filter((q) => q.at !== null), length = p.sound.length / rate, hop = Math.round(rate * 0.01); if (!w.length || !p.sound.length) return p;
  const calm = (from, to) => { let best = from, least = Infinity; for (let a = Math.max(0, Math.round(from * rate)); a + hop <= Math.min(p.sound.length, to * rate); a += hop >> 1) { const e = rms(p.sound, a, a + hop); if (e < least) { least = e; best = (a + hop / 2) / rate; } } return best; };
  const first = w[0].at, last = w[w.length - 1].end, a = first > lead ? calm(first - lead, first - 0.03) : 0, b = length - last > tail ? calm(last + 0.04, last + tail) : length; if (!a && b === length) return p;
  return { ...p, at: p.at + a, end: p.at + b, sound: p.sound.slice(Math.round(a * rate), Math.round(b * rate)), words: p.words.map((q) => (q.at === null ? q : { ...q, at: +(q.at - a).toFixed(3), end: +(q.end - a).toFixed(3) })), begins: a > 0, stops: b < length };
}
