/** THE RECORDINGS: every one that is named is there, every one that is there is named, none is too big, too long or begins late, and what is spoken is what stands on the page. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ASK } from "../places/first/ask/words";
import { FIRST } from "../places/first/words";
import { PLAY } from "../places/home/play/words";
import { HOME } from "../places/home/words";
import { SHOW } from "../words-show";
import { WORLD } from "../words-world";
import { voice as john } from "./john";
import { voice as robin } from "./robin";
import { voice as wren } from "./wren";
import type { Body, Utter, Voice } from "./types";

type Row = { file: string; figure: Body; kind: "sound" | "line"; key: string; says: string; asked: string; model: string; voice: string; generation: string; date: string; secs: number; lufs: number; peak: number; lead: number; bytes: number; hit?: number; words?: number[]; hash?: string };
const HERE = fileURLToPath(new URL(".", import.meta.url)), ALL: Record<Body, Voice> = { robin, john, wren }, WHO = Object.keys(ALL) as Body[], rows = (JSON.parse(readFileSync(`${HERE}manifest.json`, "utf8")) as { files: Row[] }).files, path = (url: string) => fileURLToPath(url).slice(HERE.length);
const inside = (v: Voice) => [...Object.entries(v.sounds).flatMap(([k, l]) => l.map((c) => ({ kind: "sound", key: k, file: path(c[0]), secs: c[1] }))), ...Object.entries(v.lines).map(([text, l]) => ({ kind: "line", key: text, file: path(l[0]), secs: l[1] }))];
/** The frames of a file: how long it is, how fine, and in how many channels. */
function frames(b: Buffer): { secs: number; hz: number; kbit: number; mono: boolean } {
  const RATES = [22050, 24000, 16000], KBIT = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]; let i = 0, n = 0, hz = 0, kbit = 0, mono = true; if (b.toString("latin1", 0, 3) === "ID3") i = 10 + ((b[6]! << 21) | (b[7]! << 14) | (b[8]! << 7) | b[9]!);
  while (i + 4 <= b.length) { assert.ok(b[i] === 0xff && (b[i + 1]! & 0xf6) === 0xf2, `not a frame at ${i}`); hz = RATES[(b[i + 2]! >> 2) & 3]!; kbit = KBIT[b[i + 2]! >> 4]!; mono &&= b[i + 3]! >> 6 === 3; i += Math.floor((72 * kbit * 1000) / hz) + ((b[i + 2]! >> 1) & 1); n++; } return { secs: (n * 576) / hz, hz, kbit, mono };
}

test("every file has its row, its place in a table and its figure's folder, and nothing else lies about", () => {
  for (const who of WHO) {
    const here = readdirSync(`${HERE}files/${who}`).map((f) => `files/${who}/${f}`).sort(), named = inside(ALL[who]).map((x) => x.file).sort(), listed = rows.filter((r) => r.figure === who).map((r) => r.file).sort(); assert.deepEqual(named, here, `${who}: the table and the folder`); assert.deepEqual(listed, here, `${who}: the list and the folder`);
    for (const x of inside(ALL[who])) { const r = rows.find((q) => q.file === x.file)!; assert.equal(r.kind, x.kind); assert.equal(r.kind === "line" ? r.says : r.key, x.key, x.file); assert.equal(r.secs, x.secs, x.file); assert.ok(r.model && r.voice && r.generation && /^\d{4}-\d\d-\d\d$/.test(r.date) && r.asked, `${x.file}: nobody could make it again`); }
  }
  assert.deepEqual(readdirSync(`${HERE}files`).filter((f) => !WHO.includes(f as Body) && f !== "things"), []);
});

test("small enough to be fetched while somebody plays: six megabytes for all of them, 350 kB for what is heard most of one", () => {
  let all = 0; for (const who of WHO) { const v = ALL[who], size = (f: string) => readFileSync(HERE + path(f)).length, often = v.early.sounds.flatMap((k) => v.sounds[k] ?? []).reduce((n, c) => n + size(c[0]), 0); assert.ok(v.early.sounds.length >= 5); assert.ok(often <= 350_000, `${who}: ${often}`); all += inside(v).reduce((n, x) => n + readFileSync(HERE + x.file).length, 0); }
  try { for (const f of readdirSync(`${HERE}files/things`)) all += readFileSync(`${HERE}files/things/${f}`).length; } catch { /* there are none */ } assert.ok(all <= 6_000_000, `${all}`);
});

test("one voice in one channel, as loud as the others, never too loud, and it begins at once", () => {
  for (const r of rows) {
    const b = readFileSync(HERE + r.file), f = frames(b); assert.equal(b.length, r.bytes, r.file); assert.ok(f.mono && f.hz === 24000 && f.kbit >= 40 && f.kbit <= 48, `${r.file}: ${JSON.stringify(f)}`); assert.ok(f.secs >= r.secs - 0.03 && f.secs < r.secs + 0.2, `${r.file} is ${f.secs} long and not ${r.secs}`);
    assert.ok(r.lead < 30, `${r.file} begins after ${r.lead} ms`); assert.ok(r.peak <= -1, `${r.file}: ${r.peak} dB`); assert.ok(r.lufs > -30 && r.lufs < -14, `${r.file}: ${r.lufs}`); if (r.kind === "line") assert.ok(Math.abs(r.lufs + 18) < 2.6, `${r.file}: ${r.lufs}`);
  }
});

test("each of the three can make every sound, or has one that stands in for it, and of what is heard often there are several", () => {
  const NAMES: Utter[] = ["giggle", "laugh", "gasping", "chuckle", "whoa", "whoaoa", "yell", "oof", "hm", "huh", "mmm", "hmm", "oh", "joy", "aha", "sigh", "ow", "hup", "yawn", "hum", "sneeze", "dizzy", "groan", "phew", "pant", "nuh"], other: Partial<Record<Utter, Utter>> = { whoaoa: "whoa", yell: "whoa" };
  for (const who of WHO) { for (const k of NAMES) assert.ok(ALL[who].sounds[k]?.length || ALL[who].sounds[other[k]!]?.length, `${who} has no ${k}`); for (const k of ["laugh", "hm", "oof", "oh"] as const) assert.ok((ALL[who].sounds[k]?.length ?? 0) >= 2, `${who} always makes the same ${k}`); for (const c of ALL[who].sounds.sneeze ?? []) assert.ok((c[2] ?? 0) > 0 && c[2]! < c[1], `${who}: when does it burst?`); }
  assert.ok(john.sounds.strain?.length, "whoever lifts you groans");
});

test("a sentence has one beginning for each of its words, in order, and none after its end", () => {
  for (const who of WHO) for (const [text, [file, secs, words]] of Object.entries(ALL[who].lines)) { assert.equal(words.length, text.match(/\S+/g)?.length, `${who}: "${text}"`); assert.ok(words.every((w, i) => w >= (words[i - 1] ?? 0) && w < secs), `${who}: "${text}" ${words.join(" ")}`); assert.ok(words[0]! < 0.25, `${path(file)}: the first word comes after ${words[0]} s`); }
});

test("what was recorded is what stands on the page today, word for word: a voice that says something else than the page is worse than none", () => {
  const PAGES: Record<string, Record<string, unknown>> = { play: PLAY, world: WORLD, show: SHOW, home: HOME, first: FIRST, ask: ASK }, old = new Map<string, string>();
  for (const r of rows.filter((q) => q.kind === "line")) {
    assert.equal(r.hash, createHash("sha256").update(r.says).digest("hex").slice(0, 12), `${r.file}: the list was changed by hand`);
    // "show.lossStop+lossStopWhy" are two sentences of one page, said in one breath.
    for (const key of r.key.split(" ")) { const [page = "", names = ""] = key.split("."), now = names.split("+").map((n) => PAGES[page]?.[n]).join(" "); if (now !== r.says) old.set(key, `${key}: the page says "${now}", the recording "${r.says}"`); }
  }
  assert.deepEqual([...old.values()], [], "Nobody hears the old words: a small sound is played instead. Take the recording out with one command, node web/src/world/voice/make/make.mjs --drop <the key at the beginning of the line>, or change make/lines.mjs too and have it recorded again with --lines");
});
