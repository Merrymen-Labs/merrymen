// RECORDS: asks ElevenLabs for what one figure has to say, in one voice. The only file here that costs money.
//
// Everything that comes back is kept in one folder for each figure and voice, <recordings>/<figure>-<voice id>/, and what
// lies there is never asked for again: a run that broke off goes on where it stopped. Whoever has the recordings from
// somewhere else lays them there. One recording is one folder: sound.mp3, and meta.json with { model, words, and either
// texts (the sentences in it, in their order) or keys (the sounds in it) }.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MODEL, SETTINGS } from "./cast.mjs";
import { scripts } from "./lines.mjs";
import { SOUNDS } from "./sounds.mjs";

const PAUSE = "\n\n[long pause]\n\n", PER = 8;
/** Where the voices live. Another address is only for trying this out against a stand-in on this computer. */
export const address = (at) => (/^http:\/\/127\.0\.0\.1:\d+$/.test(at ?? "") ? at : "https://api.elevenlabs.io");

/** Which sounds without a word this figure makes. */
export const soundsOf = (figure) => Object.keys(SOUNDS).filter((k) => (!SOUNDS[k].only || SOUNDS[k].only.includes(figure)) && SOUNDS[k][figure] !== null);
/** The times of single letters, as the service gives them, as times of words. A direction in brackets keeps its brackets. */
export function wordsOf(a) {
  const out = []; let w = null; a.characters.forEach((c, i) => { if (/\s/.test(c)) { w = null; return; } if (!w) out.push((w = { text: "", start: a.character_start_times_seconds[i], end: 0 })); w.text += c; w.end = a.character_end_times_seconds[i]; }); return out;
}
/** What lies there: { sounds: { giggle: [{ id, n }] }, lines: { "Got it!": [id, n] } }, n counted from 1. */
export function lying(dir) {
  const got = { at: dir, sounds: {}, lines: {} }; if (!existsSync(dir)) return got;
  for (const id of readdirSync(dir).sort()) { const f = join(dir, id, "meta.json"); if (!existsSync(f) || !existsSync(join(dir, id, "sound.mp3"))) continue; const m = JSON.parse(readFileSync(f, "utf8")); (m.keys ?? []).forEach((k, i) => (got.sounds[k] ??= []).push({ id, n: i + 1 })); (m.texts ?? []).forEach((t, i) => (got.lines[t] ??= [id, i + 1])); } return got;
}

/** Everything this figure still lacks, as what has to be asked for: a few sounds or a dozen sentences to a recording. */
export function lacking(figure, have, { sounds, texts }) {
  const out = [], left = sounds.map((k) => [k, SOUNDS[k].takes - (have.sounds[k]?.length ?? 0)]);
  for (let take = 1; ; take++) { const now = left.filter(([, n]) => n >= take).map(([k]) => k); if (!now.length) break; for (let i = 0; i < now.length; i += PER) { const keys = now.slice(i, i + PER); out.push({ id: `sounds-${mark(keys.join())}-${take + Math.max(...keys.map((k) => have.sounds[k]?.length ?? 0))}`, keys, prompt: keys.map((k) => SOUNDS[k][figure] ?? SOUNDS[k].say).join(PAUSE) }); } }
  for (const s of scripts(figure, texts.filter((t) => !have.lines[t]))) out.push({ id: `lines-${mark(s.prompt)}`, texts: s.texts, prompt: s.prompt }); return out;
}
const mark = (s) => createHash("sha256").update(s).digest("hex").slice(0, 10);

/** Makes sure that all of it lies there, and says where. `price`: only says what would be asked for. */
export async function record(figure, voice, { keep, price = false, sounds = soundsOf(figure), texts, say = console.log }) {
  const dir = join(keep, `${figure}-${voice}`), list = lacking(figure, lying(dir), { sounds, texts }), letters = list.reduce((n, l) => n + [...l.prompt].length, 0);
  if (list.length) say(`${figure}: ${list.length} recordings, ${letters} letters${price ? "" : ", from ElevenLabs"}`); if (price || !list.length) return { ...lying(dir), letters };
  const key = process.env.ELEVENLABS_API_KEY?.trim(); if (!key) throw new Error("There is no key in ELEVENLABS_API_KEY. It has to belong to the workspace in which the voices were saved. Nothing was asked for and nothing was changed.");
  for (const l of list) {
    const r = await fetch(`${address(process.env.ELEVENLABS_AT)}/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": key, "content-type": "application/json" }, body: JSON.stringify({ text: l.prompt, model_id: MODEL, voice_settings: SETTINGS }), signal: AbortSignal.timeout(180_000) });
    if (!r.ok) { const why = await r.json().then((e) => e?.detail?.code ?? e?.detail?.status, () => null); throw new Error(`ElevenLabs answers ${r.status}${typeof why === "string" ? ` (${why})` : ""}. What came before that is kept; the same command goes on from there.`); }
    const got = await r.json(), at = join(dir, l.id); if (!got.audio_base64 || !got.alignment) throw new Error("ElevenLabs sent no sound, or no times for it"); mkdirSync(at, { recursive: true });
    writeFileSync(join(at, "sound.mp3"), Buffer.from(got.audio_base64, "base64")); writeFileSync(join(at, "meta.json"), JSON.stringify({ id: r.headers.get("request-id") ?? l.id, model: MODEL, voice, made: new Date().toISOString().slice(0, 10), keys: l.keys, texts: l.texts, prompt: l.prompt, words: wordsOf(got.alignment) }, null, 1)); say(`  ${l.id}: ${(l.keys ?? l.texts).length} of them`);
  }
  return { ...lying(dir), letters };
}
