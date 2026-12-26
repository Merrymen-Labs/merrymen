// MAKES EVERY SOUND OF THE THREE FIGURES: out of recordings, into web/src/world/voice.
//
//   node make.mjs                        cut, level and write everything again. Nothing is recorded, nothing is bought.
//   node make.mjs --figure john          the same for one of them
//   node make.mjs --take 5               give a figure another voice: number 5 on the page to listen on
//   node make.mjs --figure john --voice <voice id>   the same with any other voice
//   node make.mjs --lines                after lines.mjs was changed: take out what is gone from it, record what is new
//   node make.mjs --drop ask.aStop       the page says something else now: take that sentence out. Nobody speaks it then.
//
// Add --price to hear how many letters would be recorded, and nothing is done. The three that record ask ElevenLabs over
// the network and need a key in ELEVENLABS_API_KEY. It is read from there and from nowhere else, and never written down.
//
// The recordings themselves are too big for git. They lie in .claude/newlook/revamp/voices/recordings, or where --from
// says: one folder each, <id>/sound.mp3 with <id>/meta.json and, for sentences, <id>/heard.json: when each word was
// heard, by somebody who did not know what had been asked for.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { active, burst, db, heard, highpass, level, lufs, peak, RATE, read, soft, write } from "./wave.mjs";
import { cut, sentences, share, tight } from "./cut.mjs";
import { CANDIDATES, CAST, MODEL } from "./cast.mjs";
import { CHOSEN, SOUNDS } from "./sounds.mjs";
import { LINES, SAME, SHOUT, spoken } from "./lines.mjs";
import { TAKES } from "./takes.mjs";
import { lying, record, soundsOf } from "./record.mjs";

process.on("uncaughtException", (e) => { console.error(e.message); process.exit(1); });
const HERE = dirname(fileURLToPath(import.meta.url)), VOICE = process.env.VOICE_OUT ?? join(HERE, ".."), KBIT = 48, SAID = 40 /* a sentence needs less than a laugh */, HZ = 24000, LIST = join(VOICE, "manifest.json");
const arg = (n) => { const i = process.argv.indexOf("--" + n); return i < 0 ? null : process.argv[i + 1] === undefined || process.argv[i + 1].startsWith("--") ? true : process.argv[i + 1]; };
if (arg("help")) { const all = readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n"); console.log(all.slice(0, all.findIndex((l) => !l.startsWith("//"))).join("\n")); process.exit(0); }
const FROM = typeof arg("from") === "string" ? arg("from") : join(HERE, "../../../../../.claude/newlook/revamp/voices/recordings"), price = !!arg("price"), number = arg("take"), taken = number ? Object.entries(CANDIDATES).flatMap(([figure, l]) => l.map((c) => ({ figure, ...c }))).find((c) => c.n === Number(number)) : null;
if (number && !taken) throw new Error("which one? --take and a number from the page to listen on");
const who = taken?.figure ?? arg("figure"), swap = taken?.voice ?? arg("voice"); if ((swap || who) && !CAST[who]) throw new Error("which figure? --figure robin, john or wren"); if (swap === true) throw new Error("which voice? --voice and its id");
const today = new Date().toISOString().slice(0, 10), cache = new Map(), r3 = (v) => Math.round(v * 1000) / 1000, list = () => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")).files : []);

/** One recording, cut into what was asked for. */
function open(dir, id) {
  const at = join(dir, id); if (cache.has(at)) return cache.get(at); if (!existsSync(join(at, "meta.json"))) throw new Error(`the recording ${id} is not in ${dir}`);
  const meta = JSON.parse(readFileSync(join(at, "meta.json"), "utf8")), x = read(join(at, "sound.mp3")), said = existsSync(join(at, "heard.json")) ? JSON.parse(readFileSync(join(at, "heard.json"), "utf8")).say : null;
  const got = { meta, list: (said ? share(x, sentences(said, x.length / RATE)) : cut(x, meta.words)).map((p) => (said || meta.texts ? tight(p) : p)) }; cache.set(at, got); return got;
}
/** A piece, cleaned, so loud as it should be, without a click and without silence before it. */
function finish(x, { figure, want, begins = false }) {
  const parts = active(x, { quiet: 40, floor: -56, join: 0.35, least: 0.02 }); if (!parts.length) throw new Error("silence");
  const a = Math.max(0, parts[0][0] - Math.round(0.01 * RATE)), b = Math.min(x.length, parts[parts.length - 1][1] + Math.round(0.05 * RATE)), cutShort = b >= x.length - 200;
  const y = level(highpass(x.slice(a, b), figure === "john" ? 50 : 80), want), quiet = Math.max(0, Math.round((heard(y, RATE, 0.018) - 0.012) * RATE)); /* what nobody can hear before it begins is only a wait */
  return { sound: soft(y.slice(quiet), begins ? 0.03 : 0.004, cutShort ? 0.09 : 0.05), at: (a + quiet) / RATE };
}
/** The piece that is used when nobody chose by hand: by a simple rule for each sound. */
function byRule(p, s) {
  const x = p.sound, parts = active(x, { quiet: 34, floor: -54, join: 0.16, least: 0.05 }), sec = (v) => v / RATE; if (!parts.length) throw new Error("silence"); let a = 0, b = x.length / RATE; const last = parts[parts.length - 1];
  if (s.cut === "last") a = Math.max(0, sec(last[0]) - 0.03); if (s.cut === "first") b = Math.min(b, sec(parts[0][1]) + 0.05); if (s.cut === "end") { const q = parts.find(([v]) => b - sec(v) <= s.most); a = q ? sec(q[0]) - 0.03 : b - s.most; }
  return [Math.max(0, a), Math.min(b, a + s.most)];
}
/** Writes one file, and its row for the list. What is said about it comes from the finished file, read back as a player reads it. */
function put(into, figure, name, sound, row, want) {
  const path = join(into, `${name}.mp3`), save = (x) => { write(x, path, { to: HZ, kbit: row.kind === "line" ? SAID : KBIT }); return read(path); }; let y = save(sound);
  // A sharp s lies partly above what such a file can hold. Without it the sentence is quieter than it was, so its loudness is set by the file.
  for (let i = 0; want && i < 2 && Math.abs(lufs(y) - want) > 0.4; i++) { sound = level(sound, lufs(sound) + want - lufs(y)); y = save(sound); }
  const { words, hit, ...rest } = row; return { file: `files/${figure}/${name}.mp3`, figure, ...rest, secs: r3(y.length / RATE - heard(y)), lufs: +lufs(y).toFixed(1), peak: +db(peak(y)).toFixed(1), lead: Math.round(heard(y) * 1000), bytes: statSync(path).size, ...(hit ? { hit } : {}), ...(words ? { words } : {}) };
}

/** Where the recordings of a voice are: chosen by hand out of a folder for all, or one after the other in a folder of its own. */
const placeOf = (figure, voice) => join(FROM, `${figure}-${voice}`), byHand = (figure, voice) => voice === CAST[figure].chosen;
function wordless(figure, voice, into) {
  const own = byHand(figure, voice), there = own ? null : lying(placeOf(figure, voice)), rows = [];
  for (const key of soundsOf(figure)) {
    const s = SOUNDS[key], picks = own ? CHOSEN[figure][key].map(([id, n, a = 0, b]) => ({ id, n, a, b })) : (there.sounds[key] ?? []).slice(0, s.takes); if (!picks.length) throw new Error(`${figure}: nobody recorded "${key}"`);
    picks.forEach((pick, i) => {
      const { meta, list } = open(own ? FROM : there.at, pick.id), p = list[pick.n - 1]; if (!p?.sound.length) throw new Error(`${figure} ${key}: nothing at ${pick.id} ${pick.n}`);
      const [a, b] = own ? [pick.a, pick.b ?? p.sound.length / RATE] : byRule(p, s), { sound, at } = finish(p.sound.slice(Math.round(a * RATE), Math.round(b * RATE)), { figure, want: s.lufs }), from = p.at + a + at;
      rows.push(put(into, figure, `${key}-${i + 1}`, sound, { kind: "sound", key, says: s.is, asked: `${p.tags.join(" ")} ${p.text}`.trim(), model: meta.model, voice, generation: meta.id ?? pick.id, date: meta.made ?? today, from: r3(from), to: r3(from + sound.length / RATE), hit: key === "sneeze" ? r3(burst(sound, RATE)) : 0 }));
    });
  } return rows;
}
const textsOf = (figure) => Object.keys(LINES).filter((t) => !LINES[t].only || LINES[t].only.includes(figure));
function said(figure, voice, into, texts) {
  const takes = byHand(figure, voice) ? TAKES[figure] : {}, there = lying(placeOf(figure, voice));
  return texts.map((text) => {
    const l = LINES[text], pick = takes[text] ?? there.lines[text]; if (!pick) throw new Error(`${figure}: nobody said "${text}"`);
    const { meta, list } = open(takes[text] ? FROM : there.at, pick[0]), p = list[pick[1] - 1]; if (!p?.sound.length) throw new Error(`${figure}: nothing at ${pick} for "${text}"`); if (![text, spoken(text)].includes(p.text)) throw new Error(`${figure}: asked "${text}", recorded "${p.text}"`);
    const heardWords = p.words.filter((w) => /[\p{L}\p{N}]/u.test(w.text)), want = text.split(/\s+/); if (heardWords.length !== want.length || heardWords.some((w) => w.at === null)) throw new Error(`${figure}: not every word of "${text}" was heard`);
    const loud = SHOUT.has(text) ? -16.5 : -18, { sound, at } = finish(p.sound, { figure, want: loud, begins: p.begins }), lead = heard(sound), words = heardWords.map((w) => r3(Math.max(0, w.at - at - lead)));
    return put(into, figure, l.name, sound, { kind: "line", key: l.keys.join(" "), says: text, hash: hash(text), asked: `${l[figure] ?? l.say} ${spoken(text)}`, model: meta.model, voice, generation: meta.id ?? pick[0], date: meta.made ?? today, from: r3(p.at + at), to: r3(p.at + at + sound.length / RATE), words }, loud);
  });
}
const hash = (t) => createHash("sha256").update(t).digest("hex").slice(0, 12);

/** The list for people, the three tables for the app, and whose voice it is. All of them say what is in the list, and nothing else. */
function keep(rows) {
  rows = rows.sort((a, b) => (a.file < b.file ? -1 : 1));
  writeFileSync(LIST, JSON.stringify({ by: `ElevenLabs, ${MODEL}`, format: `mp3, one channel, ${HZ} Hz, ${KBIT} kbit/s without words, ${SAID} kbit/s for sentences`, files: rows }, null, 1).replace(/\n {3}"/g, ' "').replace(/\n {2}\}/g, " }").replace(/\[\s+([\d.,\s]+?)\s+\]/g, (_, l) => `[${l.replace(/\s+/g, " ")}]`) + "\n");
  const url = (r) => `new URL("./${r.file}", import.meta.url).href`, head = "// Made by make/make.mjs, together with the files it names. To change it, change what that reads and make it again.\n";
  for (const name of Object.keys(CAST)) {
    const own = rows.filter((r) => r.figure === name), sounds = Object.keys(SOUNDS).map((k) => [k, own.filter((r) => r.kind === "sound" && r.key === k)]).filter(([, l]) => l.length), lines = Object.keys(LINES).map((t) => own.find((r) => r.kind === "line" && r.says === t)).filter(Boolean);
    const early = { sounds: sounds.map(([k]) => k).filter((k) => SOUNDS[k].common).sort((a, b) => (SOUNDS[a].first ?? 9) - (SOUNDS[b].first ?? 9)), lines: lines.map((r) => r.says).filter((t) => LINES[t].early) };
    writeFileSync(join(VOICE, `${name}.ts`), `${head}import type { Voice } from "./types";\nexport const voice: Voice = {\n  sounds: {\n${sounds.map(([k, l]) => `    ${k}: [${l.map((r) => `[${url(r)}, ${r.secs}${r.hit ? `, ${r.hit}` : ""}]`).join(", ")}],\n`).join("")}  },\n  lines: {\n${lines.map((r) => `    ${JSON.stringify(r.says)}: [${url(r)}, ${r.secs}, ${JSON.stringify(r.words)}],\n`).join("")}  },\n  same: ${JSON.stringify(SAME)},\n  early: ${JSON.stringify(early)},\n};\n`);
  }
  const kb = (l) => Math.round(l.reduce((s, r) => s + r.bytes, 0) / 1000), line = (name, own) => { const sounds = own.filter((r) => r.kind === "sound"); console.log(`${name.padEnd(6)} ${String(own.length).padStart(4)} files ${String(kb(own)).padStart(5)} kB${name === "all" ? "" : `, wordless ${kb(sounds)} kB, of these the common ones ${kb(sounds.filter((r) => SOUNDS[r.key]?.common))} kB`}`); };
  for (const f of [...new Set(rows.map((r) => r.figure))]) line(f, rows.filter((r) => r.figure === f)); line("all", rows); for (const r of rows) if (r.peak > -1 || r.lead > 30 || r.secs < 0.12) console.log("LOOK AT", r.file, "peak", r.peak, "lead", r.lead, "ms, secs", r.secs);
}
/** Files that no row names any more go. */
const away = (gone) => { for (const r of gone) rmSync(join(VOICE, r.file), { force: true }); };
/** One place in a file of this folder, changed in exactly one way or not at all. */
function change(file, from, to) { const p = join(HERE, file), s = readFileSync(p, "utf8"); if (s.split(from).length !== 2) throw new Error(`${file}: cannot find ${JSON.stringify(from.slice(0, 60))}`); writeFileSync(p, s.replace(from, () => to)); }

const drop = arg("drop"), rows = list();
if (drop) {
  const [set, name] = String(drop).split("."), text = readFileSync(join(HERE, "lines.mjs"), "utf8"), a = text.indexOf(`\n  ${set}: [`), b = a < 0 ? -1 : text.indexOf(`["${name}", "`, a), end = text.indexOf("\n", b); if (a < 0 || b < 0) throw new Error(`there is no ${drop} in lines.mjs`); const l = text.slice(text.lastIndexOf("\n", b) + 1, end);
  if (text.slice(a, b).includes("\n  ],") || !l.startsWith("    [")) throw new Error(`there is no line of its own for ${drop} in lines.mjs: take it out by hand and use --lines`); change("lines.mjs", `${l}\n`, "");
  for (const [t, v] of Object.entries(LINES)) { v.keys = v.keys.filter((k) => k !== drop); if (!v.keys.length) delete LINES[t]; }
}
if (drop || arg("lines")) {
  const right = (r) => r.kind !== "line" || (LINES[r.says] && textsOf(r.figure).includes(r.says)), stay = rows.filter(right).map((r) => (r.kind === "line" ? { ...r, key: LINES[r.says].keys.join(" ") } : r)), more = [];
  if (!drop) for (const figure of Object.keys(CAST)) {
    const voice = CAST[figure].voice, takes = byHand(figure, voice) ? TAKES[figure] : {}, missing = textsOf(figure).filter((t) => !stay.some((r) => r.figure === figure && r.says === t)); await record(figure, voice, { keep: FROM, price, sounds: [], texts: missing.filter((t) => !takes[t]) });
    if (!price) more.push(...said(figure, voice, join(VOICE, "files", figure), missing));
  }
  if (price) process.exit(0); const names = new Set(more.map((r) => r.file)); away(rows.filter((r) => !right(r) && !names.has(r.file))); keep([...stay, ...more]);
} else {
  const mine = who ? [who] : Object.keys(CAST), fresh = [];
  for (const figure of mine) {
    const voice = swap || CAST[figure].voice; await record(figure, voice, { keep: FROM, price, sounds: byHand(figure, voice) ? [] : soundsOf(figure), texts: textsOf(figure).filter((t) => !byHand(figure, voice) || !TAKES[figure][t]) }); if (price) continue;
    // Nothing old is touched before all of it is there.
    const tmp = join(VOICE, "files", `.${figure}`), place = join(VOICE, "files", figure); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true }); fresh.push(...wordless(figure, voice, tmp), ...said(figure, voice, tmp, textsOf(figure))); rmSync(place, { recursive: true, force: true }); renameSync(tmp, place);
    if (voice !== CAST[figure].voice && !process.env.VOICE_OUT) { change("cast.mjs", `${figure}: { voice: "${CAST[figure].voice}"`, `${figure}: { voice: "${voice}"`); CAST[figure].voice = voice; }
  }
  if (!price) keep([...rows.filter((r) => !mine.includes(r.figure)), ...fresh]);
}
