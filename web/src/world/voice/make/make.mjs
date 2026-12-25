// MAKES EVERY SOUND OF THE THREE FIGURES: out of recordings, into web/src/world/voice.
//
//   node make.mjs --from <folder of recordings>             cut, level and write everything again (nothing is bought)
//   node make.mjs --from <folder of recordings> --figure john   the same for one of them
//   node make.mjs --figure wren --voice <voice id>          record wren again with another voice, and write it all
//   node make.mjs --figure wren --voice <voice id> --price  say how many letters that would be, and do nothing
//
// The third one asks ElevenLabs over the network and needs a key in ELEVENLABS_API_KEY. It is read from there and from
// nowhere else, and never written down. A folder of recordings holds one folder for each: <id>/meta.json, <id>/sound.mp3
// and, for sentences, <id>/heard.json: when each word was heard, by somebody who did not know what had been asked for.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { active, burst, db, heard, highpass, level, lufs, peak, RATE, read, soft, write } from "./wave.mjs";
import { cut, sentences, share, tight } from "./cut.mjs";
import { CAST, MODEL } from "./cast.mjs";
import { CHOSEN, SOUNDS } from "./sounds.mjs";
import { LINES, SAME, SHOUT, spoken } from "./lines.mjs";
import { TAKES } from "./takes.mjs";
import { record } from "./record.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), VOICE = process.env.VOICE_OUT ?? join(HERE, ".."), KBIT = 48, SAID = 40 /* a sentence needs less than a laugh */, HZ = 24000;
const arg = (n) => { const i = process.argv.indexOf("--" + n); return i < 0 ? null : process.argv[i + 1]?.startsWith("--") || process.argv[i + 1] === undefined ? true : process.argv[i + 1]; };
if (arg("help")) { const all = readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n"); console.log(all.slice(0, all.findIndex((l) => !l.startsWith("//"))).join("\n")); process.exit(0); }
const from = arg("from"), swap = arg("voice"), who = arg("figure"), price = !!arg("price"); if ((swap || who) && !CAST[who]) throw new Error("which figure? --figure robin, john or wren"); if (!from && !swap) throw new Error("where are the recordings? --from <folder>");
const today = new Date().toISOString().slice(0, 10), cache = new Map(), r3 = (v) => Math.round(v * 1000) / 1000;

/** One recording, cut into what was asked for. */
function open(dir, id) {
  const at = `${dir}/${id}`; if (cache.has(at)) return cache.get(at); if (!existsSync(`${at}/meta.json`)) throw new Error(`the recording ${id} is not in ${dir}`);
  const meta = JSON.parse(readFileSync(`${at}/meta.json`, "utf8")), x = read(`${at}/sound.mp3`), said = existsSync(`${at}/heard.json`) ? JSON.parse(readFileSync(`${at}/heard.json`, "utf8")).say : null;
  const got = { meta, list: (said ? share(x, sentences(said, x.length / RATE)) : cut(x, meta.words)).map((p) => (said ? tight(p) : p)) }; cache.set(at, got); return got;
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
  const x = p.sound, parts = active(x, { quiet: 34, floor: -54, join: 0.16, least: 0.05 }), sec = (v) => v / RATE; if (!parts.length) return null; let a = 0, b = x.length / RATE; const last = parts[parts.length - 1];
  if (s.cut === "last") a = Math.max(0, sec(last[0]) - 0.03); if (s.cut === "first") b = Math.min(b, sec(parts[0][1]) + 0.05); if (s.cut === "end") { const q = parts.find(([v]) => b - sec(v) <= s.most); a = q ? sec(q[0]) - 0.03 : b - s.most; }
  return [Math.max(0, a), Math.min(b, a + s.most)];
}

/** One figure, whole: its files, its table for the app, its rows for the list. Nothing old is touched before all of it is there. */
async function figure(name) {
  const cast = CAST[name], voice = swap || cast.voice, own = voice === cast.voice && !swap, dir = own ? from : await record(name, voice, { price }); if (price) return null;
  const fresh = join(VOICE, "files", `.${name}`), rows = [], t = { sounds: {}, lines: {} }; rmSync(fresh, { recursive: true, force: true }); mkdirSync(fresh, { recursive: true });
  const put = (file, sound, row, extra, want) => {
    const path = join(fresh, `${file}.mp3`), save = (x) => { write(x, path, { to: HZ, kbit: row.kind === "line" ? SAID : KBIT }); return read(path); }; let y = save(sound);
    // A sharp s lies partly above what such a file can hold. Without it the sentence is quieter than it was, so its loudness is set by the file.
    for (let i = 0; want && i < 2 && Math.abs(lufs(y) - want) > 0.4; i++) { sound = level(sound, lufs(sound) + want - lufs(y)); y = save(sound); }
    // What is said about it comes from the finished file, read back as a player reads it.
    const secs = r3(y.length / RATE - heard(y)), l = lufs(y), p = db(peak(y)); rows.push({ file: `files/${name}/${file}.mp3`, figure: name, ...row, secs, lufs: +l.toFixed(1), peak: +p.toFixed(1), lead: Math.round(heard(y) * 1000), bytes: statSync(path).size, ...extra }); return [`files/${name}/${file}.mp3`, secs];
  };
  for (const [key, s] of Object.entries(SOUNDS)) {
    if ((s.only && !s.only.includes(name)) || s[name] === null) continue; const chosen = own ? CHOSEN[name][key] : null, picks = chosen ? chosen.map(([id, n, a, b]) => ({ id, n: n - 1, a, b })) : dir.sounds[key].map(({ id, n }) => ({ id, n: n - 1 }));
    t.sounds[key] = picks.map((pick, i) => {
      const { meta, list } = open(own ? from : dir.at, pick.id), p = list[pick.n]; if (!p?.sound.length) throw new Error(`${name} ${key}: nothing at ${pick.id} ${pick.n + 1}`);
      const rule = chosen ? [pick.a ?? 0, pick.b ?? p.sound.length / RATE] : byRule(p, s), { sound, at } = finish(p.sound.slice(Math.round(rule[0] * RATE), Math.round(rule[1] * RATE)), { figure: name, want: s.lufs }), begins = p.at + rule[0] + at, hit = key === "sneeze" ? r3(burst(sound, RATE)) : 0;
      const got = put(`${key}-${i + 1}`, sound, { kind: "sound", key, says: s.is, asked: `${p.tags.join(" ")} ${p.text}`.trim(), model: meta.model, voice, generation: pick.id, date: meta.made ?? today, from: r3(begins), to: r3(begins + sound.length / RATE) }, hit ? { hit } : {}); return hit ? [...got, hit] : got;
    });
  }
  const takes = own ? TAKES[name] ?? {} : dir.lines;
  for (const [text, l] of Object.entries(LINES)) {
    if (l.only && !l.only.includes(name)) continue; const pick = takes[text]; if (!pick) throw new Error(`${name}: nobody said "${text}"`);
    const { meta, list } = open(own ? from : dir.at, pick[0]), p = list[pick[1] - 1]; if (!p?.sound.length) throw new Error(`${name}: nothing at ${pick} for "${text}"`); if (![text, spoken(text)].includes(p.text)) throw new Error(`${name}: asked "${text}", recorded "${p.text}"`);
    const said = p.words.filter((w) => /[\p{L}\p{N}]/u.test(w.text)), want = text.split(/\s+/); if (said.length !== want.length || said.some((w) => w.at === null)) throw new Error(`${name}: not every word of "${text}" was heard`);
    const loud = SHOUT.has(text) ? -16.5 : -18, { sound, at } = finish(p.sound, { figure: name, want: loud, begins: p.begins }), lead = heard(sound), words = said.map((w) => r3(Math.max(0, w.at - at - lead)));
    t.lines[text] = [...put(l.name, sound, { kind: "line", key: l.keys.join(" "), says: text, hash: createHash("sha256").update(text).digest("hex").slice(0, 12), asked: `${l[name] ?? l.say} ${spoken(text)}`, model: meta.model, voice, generation: pick[0], date: meta.made ?? today, from: r3(p.at + at), to: r3(p.at + at + sound.length / RATE) }, { words }, loud), words];
  }
  const url = (f) => `new URL("./${f}", import.meta.url).href`, early = { sounds: Object.keys(t.sounds).filter((k) => SOUNDS[k].common).sort((a, b) => (SOUNDS[a].first ?? 9) - (SOUNDS[b].first ?? 9)), lines: Object.keys(t.lines).filter((k) => LINES[k].early) };
  const code = `// Made by make/make.mjs, together with the files it names. To change it, change what that reads and make it again.\nimport type { Voice } from "./types";\nexport const voice: Voice = {\n  sounds: {\n${Object.entries(t.sounds).map(([k, l]) => `    ${k}: [${l.map(([f, s, h]) => `[${url(f)}, ${s}${h ? `, ${h}` : ""}]`).join(", ")}],`).join("\n")}\n  },\n  lines: {\n${Object.entries(t.lines).map(([k, [f, s, w]]) => `    ${JSON.stringify(k)}: [${url(f)}, ${s}, ${JSON.stringify(w)}],\n`).join("")}  },\n  same: ${JSON.stringify(SAME)},\n  early: ${JSON.stringify(early)},\n};\n`;
  const place = join(VOICE, "files", name); rmSync(place, { recursive: true, force: true }); renameSync(fresh, place); writeFileSync(join(VOICE, `${name}.ts`), code); return rows;
}

const LIST = join(VOICE, "manifest.json"), mine = who ? [who] : Object.keys(CAST), before = existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")).files.filter((r) => !mine.includes(r.figure)) : [], rows = [...before];
for (const name of mine) { const got = await figure(name); if (got) rows.push(...got); } if (price) process.exit(0);
rows.sort((a, b) => (a.file < b.file ? -1 : 1));
writeFileSync(LIST, JSON.stringify({ by: `ElevenLabs, ${MODEL}`, format: `mp3, one channel, ${HZ} Hz, ${KBIT} kbit/s without words, ${SAID} kbit/s for sentences`, files: rows }, null, 1).replace(/\n {3}"/g, ' "').replace(/\n {2}\}/g, " }").replace(/\[\s+([\d.,\s]+?)\s+\]/g, (_, l) => `[${l.replace(/\s+/g, " ")}]`) + "\n");
const kb = (l) => Math.round(l.reduce((s, r) => s + r.bytes, 0) / 1000);
for (const f of [...new Set(rows.map((r) => r.figure))]) { const own = rows.filter((r) => r.figure === f), sounds = own.filter((r) => r.kind === "sound"); console.log(f.padEnd(6), String(own.length).padStart(4), "files", String(kb(own)).padStart(5), "kB, wordless", kb(sounds), "kB, of these the common ones", kb(sounds.filter((r) => SOUNDS[r.key]?.common)), "kB"); }
console.log("all".padEnd(6), String(rows.length).padStart(4), "files", String(kb(rows)).padStart(5), "kB"); for (const r of rows) if (r.peak > -1 || r.lead > 30 || r.secs < 0.12) console.log("LOOK AT", r.file, "peak", r.peak, "lead", r.lead, "ms, secs", r.secs);
