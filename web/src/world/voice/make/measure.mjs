// node measure.mjs <folder with meta.json and a sound, or a sound>… : what a voice is like, in numbers.
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { active, at, colour, db, lufs, melody, peak, read, RATE, rms, syllables } from "./wave.mjs";

const SAID = "Hey! Go on, play with me. No, no, stop, stop it! I meant to land like that. I bought $5 of PEPE. More people came to buy it than to sell it. I sold it for less than I paid. That one is on me. Nobody caught me. Shall we go again?";

export function voiceOf(file, text = SAID) {
  const x = read(file), parts = active(x, { join: 0.18 }), long = parts.reduce((s, [a, b]) => s + b - a, 0) / RATE;
  const m = melody(x), f = m.f0.filter((v) => v > 0), c = m.clean.filter((v) => v !== 0), mid = at(f, 0.5);
  const semis = f.map((v) => 12 * Math.log2(v / mid));
  // What is left between the sentences: the room and the noise of the recording.
  const gaps = []; let p = 0; for (const [a, b] of parts) { if (a - p > 0.15 * RATE) gaps.push(db(rms(x, p + 1500, a - 1500))); p = b; }
  return { file, seconds: x.length / RATE, speaks: long, mid, low: at(f, 0.1), high: at(f, 0.9), swing: at(semis, 0.9) - at(semis, 0.1), hoarse: at(c, 0.5), voiced: f.length / Math.max(1, long * 100),
    tempo: syllables(text) / long, lufs: lufs(x), peak: db(peak(x)), noise: gaps.length ? at(gaps, 0.5) : NaN, parts: parts.length, colour: colour(x) };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const rows = [];
  for (const p of process.argv.slice(2)) {
    const dir = statSync(p).isDirectory(), file = dir ? join(p, readdirSync(p).find((n) => n.startsWith("sound."))) : p;
    const meta = dir && existsSync(join(p, "meta.json")) ? JSON.parse(readFileSync(join(p, "meta.json"), "utf8")) : null;
    rows.push({ name: meta?.voice_name ?? p.split("/").pop(), ...voiceOf(file) });
  }
  const f = (v, d = 0) => v.toFixed(d).padStart(6);
  console.log("voice".padEnd(44), "mid Hz", "   p10", "   p90", " swing", " clean", "syl/s ", "  LUFS", "  peak", " noise", "parts", "  sec");
  for (const r of rows) console.log(r.name.slice(0, 43).padEnd(44), f(r.mid), f(r.low), f(r.high), f(r.swing, 1), f(r.hoarse, 1), f(r.tempo, 2), f(r.lufs, 1), f(r.peak, 1), f(r.noise, 0), String(r.parts).padStart(5), f(r.seconds, 1));
  console.log("\ndistance of the colours (dB, mean over 13 bands)");
  rows.forEach((a, i) => console.log(String(i + 1).padStart(2), a.name.slice(0, 24).padEnd(25), rows.map((b) => (a.colour.reduce((s, v, k) => s + Math.abs(v - b.colour[k]), 0) / 13).toFixed(1).padStart(5)).join("")));
}
