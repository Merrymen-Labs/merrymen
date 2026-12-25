// Everything we do to a sound with numbers: read it, measure it, clean it, write it. No packages; ffmpeg only
// opens and writes the files. Nobody who made these files could hear them, so what is said about a recording
// in NOTES.md comes from here.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const RATE = 44100;

/** Samples go to ffmpeg and back in files. Through a pipe it once waited for ever for an end that never came. */
let desk = null; const table = () => { if (!desk) { desk = mkdtempSync(join(tmpdir(), "voices-")); process.on("exit", () => rmSync(desk, { recursive: true, force: true })); } return join(desk, "x.f32"); };
function ffmpeg(args, what) { const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"], timeout: 60_000 }); if (r.status !== 0) throw new Error(`cannot ${what}: ${r.stderr || r.error?.message}`); }

/** A file as mono samples between -1 and 1. */
export function read(file, rate = RATE) {
  const t = table(); ffmpeg(["-i", file, "-ac", "1", "-ar", String(rate), "-f", "f32le", t], `read ${file}`); const b = readFileSync(t);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3)));
}

/** Samples as an mp3: mono, constant bit rate, nothing in the head of the file but sound. */
export function write(x, file, { rate = RATE, to = 24000, kbit = 48 } = {}) {
  const t = table(); writeFileSync(t, Buffer.from(x.buffer, x.byteOffset, x.byteLength));
  ffmpeg(["-f", "f32le", "-ar", String(rate), "-ac", "1", "-i", t, "-ar", String(to), "-c:a", "libmp3lame", "-b:a", `${kbit}k`, "-compression_level", "0", "-map_metadata", "-1", "-id3v2_version", "0", file], `write ${file}`);
}

export const db = (v) => 20 * Math.log10(Math.max(v, 1e-9));
export const peak = (x) => { let p = 0; for (const v of x) { const a = Math.abs(v); if (a > p) p = a; } return p; };
export const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };

/** What the ear takes for loud (ITU-R BS.1770: a shelf for the head, then everything under 38 Hz away). */
export function weighted(x, rate = RATE) {
  const biquad = (y, [b0, b1, b2, a1, a2]) => {
    const o = new Float32Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; }
    return o;
  };
  const shelf = (() => {
    const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196, K = Math.tan(Math.PI * f0 / rate), Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416;
    const a0 = 1 + K / Q + K * K; return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  })();
  const low = (() => {
    const f0 = 38.13547087602444, Q = 0.5003270373238773, K = Math.tan(Math.PI * f0 / rate), a0 = 1 + K / Q + K * K;
    return [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  })();
  return biquad(biquad(x, shelf), low);
}

/** Loudness in LUFS. Blocks of 0.4 s, quiet ones left out as the rule says; a sound shorter than a block is one block. */
export function lufs(x, rate = RATE) {
  const k = weighted(x, rate), n = Math.round(0.4 * rate), hop = Math.round(0.1 * rate), power = [];
  if (k.length <= n) { let s = 0; for (const v of k) s += v * v; return -0.691 + 10 * Math.log10(s / k.length + 1e-12); }
  for (let a = 0; a + n <= k.length; a += hop) { let s = 0; for (let i = a; i < a + n; i++) s += k[i] * k[i]; power.push(s / n); }
  const loud = (p) => -0.691 + 10 * Math.log10(p + 1e-12), mean = (l) => l.reduce((s, v) => s + v, 0) / Math.max(1, l.length);
  const first = power.filter((p) => loud(p) > -70); if (!first.length) return -99;
  const gate = loud(mean(first)) - 10, kept = first.filter((p) => loud(p) > gate);
  return loud(mean(kept.length ? kept : first));
}

/** Where something sounds: [from, to] in samples. `quiet` is how far under the loudest 10 ms still counts, in dB. */
export function active(x, { rate = RATE, quiet = 38, floor = -58, join = 0.12, least = 0.03 } = {}) {
  const hop = Math.round(rate * 0.005), win = Math.round(rate * 0.01), e = [];
  for (let a = 0; a + win <= x.length; a += hop) e.push(db(rms(x, a, a + win)));
  const top = Math.max(-90, ...e), at = Math.max(top - quiet, floor), out = [];
  let from = -1;
  for (let i = 0; i <= e.length; i++) {
    const on = i < e.length && e[i] > at;
    if (on && from < 0) from = i;
    if (!on && from >= 0) { out.push([from * hop, Math.min(x.length, (i - 1) * hop + win)]); from = -1; }
  }
  const joined = [];
  for (const s of out) { const l = joined[joined.length - 1]; if (l && s[0] - l[1] < join * rate) l[1] = s[1]; else joined.push([...s]); }
  return joined.filter(([a, b]) => b - a >= least * rate);
}

/** The melody of a voice: one value every 10 ms, 0 where there is none; and how clean the tone is (dB, a hoarse voice has less). */
export function melody(x, { rate = RATE, lo = 65, hi = 900 } = {}) {
  const step = Math.max(1, Math.floor(rate / 14700)), r = rate / step, y = new Float32Array(Math.floor(x.length / step));
  for (let i = 0; i < y.length; i++) { let s = 0; for (let j = 0; j < step; j++) s += x[i * step + j]; y[i] = s / step; }
  const n = Math.round(r * 0.045), hop = Math.round(r * 0.01), minLag = Math.floor(r / hi), maxLag = Math.ceil(r / lo), w = new Float32Array(n), rw = new Float32Array(maxLag + 2);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  let w0 = 0; for (const v of w) w0 += v * v;
  for (let l = 0; l <= maxLag + 1; l++) { let s = 0; for (let i = 0; i + l < n; i++) s += w[i] * w[i + l]; rw[l] = s / w0; }
  const top = Math.max(1e-6, peak(y)), frames = [], buf = new Float32Array(n);
  for (let a = 0; a + n <= y.length; a += hop) {
    let m = 0; for (let i = 0; i < n; i++) m += y[a + i]; m /= n;
    let p = 0; for (let i = 0; i < n; i++) { const v = y[a + i] - m; if (Math.abs(v) > p) p = Math.abs(v); buf[i] = v * w[i]; }
    if (p < top * 0.02) { frames.push([]); continue; }
    let r0 = 0; for (let i = 0; i < n; i++) r0 += buf[i] * buf[i];
    const ac = new Float32Array(maxLag + 2);
    for (let l = minLag - 1; l <= maxLag + 1; l++) { let s = 0; for (let i = 0; i + l < n; i++) s += buf[i] * buf[i + l]; ac[l] = rw[l] > 0.05 ? s / r0 / rw[l] : 0; }
    const cand = [];
    for (let l = minLag; l <= maxLag; l++) if (ac[l] > 0.4 && ac[l] >= ac[l - 1] && ac[l] > ac[l + 1]) {
      const d = (ac[l - 1] - ac[l + 1]) / (2 * (ac[l - 1] - 2 * ac[l] + ac[l + 1]) || 1e-9);
      cand.push({ f: r / (l + d), s: Math.min(0.9999, ac[l]) });
    }
    cand.sort((p1, p2) => (p2.s + 0.02 * Math.log2(p2.f / lo)) - (p1.s + 0.02 * Math.log2(p1.f / lo)));
    frames.push(cand.slice(0, 6));
  }
  // The path with the fewest jumps (an octave up and back again is a mistake of the measure, not a voice).
  const none = { f: 0, s: 0 }, cost = [], back = [];
  frames.forEach((c, i) => {
    const opts = [none, ...c]; frames[i] = opts; const here = [], from = [];
    opts.forEach((o) => {
      const own = o.f ? -(o.s + 0.02 * Math.log2(o.f / lo)) : -0.55; let best = 1e9, arg = 0;
      if (i === 0) { best = own; } else frames[i - 1].forEach((q, j) => {
        const jump = !o.f && !q.f ? 0 : !o.f || !q.f ? 0.12 : 0.45 * Math.abs(Math.log2(o.f / q.f)); const t = cost[i - 1][j] + jump + own; if (t < best) { best = t; arg = j; }
      });
      here.push(best); from.push(arg);
    });
    cost.push(here); back.push(from);
  });
  const f0 = new Array(frames.length).fill(0), clean = new Array(frames.length).fill(0);
  if (frames.length) {
    let j = cost[frames.length - 1].indexOf(Math.min(...cost[frames.length - 1]));
    for (let i = frames.length - 1; i >= 0; i--) { const o = frames[i][j]; f0[i] = o.f; clean[i] = o.f ? 10 * Math.log10(o.s / (1 - o.s)) : 0; j = back[i][j]; }
  }
  return { f0, clean, every: 0.01 };
}

export const at = (list, q) => { if (!list.length) return 0; const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };

/** The colour of a voice: how strong it is in 13 bands of the ear, as the level of each against their mean (dB). */
export function colour(x, rate = RATE) {
  const n = 2048, hop = 1024, edges = [120, 200, 300, 420, 570, 760, 1000, 1300, 1700, 2250, 3000, 4000, 5500, 8000], sum = new Float64Array(edges.length - 1); let used = 0;
  const top = peak(x), re = new Float64Array(n), im = new Float64Array(n);
  for (let a = 0; a + n <= x.length; a += hop) {
    if (rms(x, a, a + n) < top * 0.05) continue; used++;
    for (let i = 0; i < n; i++) { re[i] = x[a + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))); im[i] = 0; }
    fft(re, im);
    for (let b = 0; b < sum.length; b++) { const lo = Math.floor(edges[b] * n / rate), hi = Math.max(lo + 1, Math.floor(edges[b + 1] * n / rate)); let s = 0; for (let i = lo; i < hi; i++) s += re[i] * re[i] + im[i] * im[i]; sum[b] += s / (hi - lo); }
  }
  const l = [...sum].map((v) => 10 * Math.log10(v / Math.max(1, used) + 1e-12)), m = l.reduce((s, v) => s + v, 0) / l.length;
  return l.map((v) => v - m);
}

export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) {
      const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}

/** Syllables of an English sentence, near enough to compare tempos. */
export function syllables(text) {
  let n = 0;
  for (const w of text.toLowerCase().replace(/\$(\d+)/g, "$1 dollars").replace(/\d+/g, "five").match(/[a-z']+/g) ?? []) {
    let s = (w.replace(/'/g, "").match(/[aeiouy]+/g) ?? []).length; if (/[^aeiouyl]e$/.test(w) && s > 1) s--; n += Math.max(1, s);
  }
  return n;
}

/** The length of the throat a voice sounds like, from its formants, in Hz between them: about 1000 for a man, 1150 for a woman, more for a child. */
export function throat(x, m, rate = RATE) {
  const r = 11025, step = rate / r, y = new Float32Array(Math.floor(x.length / step));
  // A plain low pass before we take every fourth sample.
  const taps = 63, h = Array.from({ length: taps }, (_, i) => { const t = i - (taps - 1) / 2, c = 5000 / rate; return (t === 0 ? 2 * c : Math.sin(2 * Math.PI * c * t) / (Math.PI * t)) * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (taps - 1))); });
  for (let i = 0; i < y.length; i++) { let s = 0; const c = Math.floor(i * step); for (let k = 0; k < taps; k++) { const j = c + k - (taps - 1) / 2; if (j >= 0 && j < x.length) s += h[k] * x[j]; } y[i] = s; }
  const n = Math.round(r * 0.025), order = 12, got = [[], [], [], []];
  for (let f = 0; f < m.f0.length; f += 2) {
    if (!m.f0[f] || m.f0[f] > 330 || m.clean[f] < 4) continue;
    const a0 = Math.round((f * m.every + 0.01) * r); if (a0 + n >= y.length) break;
    const b = new Float64Array(n); for (let i = 0; i < n; i++) b[i] = (y[a0 + i] - 0.95 * (y[a0 + i - 1] ?? 0)) * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1)));
    const ac = new Float64Array(order + 1); for (let l = 0; l <= order; l++) for (let i = 0; i + l < n; i++) ac[l] += b[i] * b[i + l];
    if (ac[0] < 1e-7) continue; ac[0] *= 1.0001;
    const a = new Float64Array(order + 1); a[0] = 1; let e = ac[0];
    for (let i = 1; i <= order; i++) { let k = ac[i]; for (let j = 1; j < i; j++) k += a[j] * ac[i - j]; k = -k / e; const t = a.slice(); for (let j = 1; j < i; j++) a[j] = t[j] + k * t[i - j]; a[i] = k; e *= 1 - k * k; }
    const fs = roots(a).filter((z) => z[1] > 0).map(([re, im]) => ({ f: (Math.atan2(im, re) * r) / (2 * Math.PI), w: (-Math.log(Math.hypot(re, im)) * r) / Math.PI })).filter((q) => q.f > 220 && q.f < 5000 && q.w < 500).sort((p, q) => p.f - q.f);
    if (fs.length < 4) continue; for (let i = 0; i < 4; i++) got[i].push(fs[i].f);
  }
  const F = got.map((l) => at(l, 0.5)); if (!F[3]) return { spacing: 0, F };
  let num = 0, den = 0; F.forEach((v, i) => { const k = (2 * i + 1) / 2; num += v * k; den += k * k; });
  return { spacing: num / den, F };
}
function roots(a) {
  const n = a.length - 1, z = Array.from({ length: n }, (_, i) => [0.9 * Math.cos(0.4 + (2 * Math.PI * i) / n), 0.9 * Math.sin(0.4 + (2 * Math.PI * i) / n)]);
  for (let it = 0; it < 60; it++) { let move = 0; for (let i = 0; i < n; i++) {
    let pr = 1, pi = 0; for (let k = 1; k <= n; k++) { const t = pr * z[i][0] - pi * z[i][1] + a[k]; pi = pr * z[i][1] + pi * z[i][0]; pr = t; }
    let dr = 1, di = 0; for (let j = 0; j < n; j++) if (j !== i) { const xr = z[i][0] - z[j][0], xi = z[i][1] - z[j][1], t = dr * xr - di * xi; di = dr * xi + di * xr; dr = t; }
    const d = dr * dr + di * di || 1e-18, qr = (pr * dr + pi * di) / d, qi = (pi * dr - pr * di) / d; z[i][0] -= qr; z[i][1] -= qi; move += Math.abs(qr) + Math.abs(qi); }
    if (move < 1e-9) break; }
  return z;
}

/** Everything under `hz` away, gently (12 dB an octave): a voice has nothing there, a microphone does. */
export function highpass(x, hz = 70, rate = RATE) {
  const w = (2 * Math.PI * hz) / rate, c = Math.cos(w), a = Math.sin(w) / Math.SQRT2, a0 = 1 + a, b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, a1 = (-2 * c) / a0, a2 = (1 - a) / a0, y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y;
}

/** So loud as asked, and no single wave higher than `top` (dB): what would be higher is turned down in time and comes back softly. */
export function level(x, want, { rate = RATE, top = -2.2, most = 24 } = {}) {
  let y = x, back = 0; const lid = 10 ** (top / 20);
  // Turning down the peaks makes it a little quieter, so it is done until both are right.
  for (let round = 0; round < 6; round++) {
    const g = 10 ** (Math.min(most, want - lufs(x, rate) + back) / 20), look = Math.round(rate * 0.0025), fall = Math.exp(-1 / (rate * 0.05)), need = new Float32Array(x.length), out = new Float32Array(x.length); let hold = 1, min = 1;
    for (let i = 0; i < x.length; i++) need[i] = Math.min(1, lid / Math.max(1e-9, Math.abs(x[i] * g)));
    // The lowest of what comes in the next moments, reached in a straight line, then let go slowly.
    const ahead = new Float32Array(x.length); for (let i = x.length - 1, q = []; i >= 0; i--) { while (q.length && need[q[q.length - 1]] >= need[i]) q.pop(); q.push(i); while (q[0] > i + look) q.shift(); ahead[i] = need[q[0]]; }
    for (let i = 0; i < x.length; i++) { hold = ahead[i] < hold ? Math.max(ahead[i], hold - (hold - ahead[i]) * (6 / look)) : ahead[i] + (hold - ahead[i]) * fall; const k = Math.min(hold, need[i]); if (k < min) min = k; out[i] = x[i] * g * k; }
    y = out; const off = want - lufs(y, rate); if (Math.abs(off) < 0.15 || min < 0.4) break; back += off;
  }
  return y;
}

/** From nothing and to nothing, so that neither end clicks. Seconds. */
export function soft(x, into = 0.004, away = 0.05, rate = RATE) {
  const y = x.slice(), a = Math.min(y.length >> 1, Math.round(into * rate)), b = Math.min(y.length >> 1, Math.round(away * rate));
  for (let i = 0; i < a; i++) y[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a); for (let i = 0; i < b; i++) y[y.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b); return y;
}

/** The first moment that can be heard. The player in the app looks for it by the same rule, because decoders add a little silence of their own, each as much as it likes. */
export const HEARD = 0.012;
export function heard(x, rate = RATE, least = HEARD) { for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > least) return i / rate; return 0; }

/** Where it bursts: the steepest rise to the loudest place. A sneeze has a breath before that, a jump a gathering. */
export function burst(x, rate = RATE) {
  const hop = Math.round(rate * 0.01), e = []; for (let a = 0; a + hop <= x.length; a += hop) e.push(rms(x, a, a + hop)); const top = Math.max(...e); let i = e.findIndex((v) => v > top * 0.7); while (i > 0 && e[i - 1] > top * 0.3) i--; return Math.max(0, i) * 0.01;
}
