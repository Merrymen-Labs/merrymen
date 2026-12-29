/**
 * THE HAND THAT DRAWS EVERYTHING HERE: no two corners alike, no line quite straight, and the same thing always
 * drawn the same way twice (a seed, never chance), so nothing flickers when a page is drawn again.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

export const INK = "#120f12";

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** One decimal is finer than a pen. */
export const f1 = (n: number) => String(Math.round(n * 10) / 10);
/** 0 to 1, always the same for the same seed. */
export const dice = (seed: number, k = 0) => { const s = Math.sin(seed * 127.1 + k * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };
/** A number from a word, so a thing with a name is always cut the same way. */
export function seedOf(text: string): number { let h = 7; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 99991; return h; }

/** A piece of paper cut out by hand: four sides that bow a little and four corners that differ. */
export function cut(w: number, h: number, seed = 1, r = 14): string {
  const c = [0, 1, 2, 3].map((i) => Math.min(h / 2, w / 2, r * (0.62 + dice(seed, i) * 0.76))), b = [4, 5, 6, 7].map((i) => (dice(seed, i) - 0.5) * 3.2), n = [8, 9, 10, 11].map((i) => (dice(seed, i) - 0.5) * 2.4);
  return `M${f1(c[0]!)} ${f1(n[0]!)}C${f1(w * 0.3)} ${f1(b[0]!)} ${f1(w * 0.7)} ${f1(-b[0]!)} ${f1(w - c[1]!)} ${f1(n[1]!)}Q${f1(w + n[1]!)} ${f1(-n[0]!)} ${f1(w + n[2]!)} ${f1(c[1]!)}`
    + `C${f1(w + b[1]!)} ${f1(h * 0.35)} ${f1(w - b[1]!)} ${f1(h * 0.65)} ${f1(w - n[2]!)} ${f1(h - c[2]!)}Q${f1(w - n[3]!)} ${f1(h + n[2]!)} ${f1(w - c[2]!)} ${f1(h - n[1]!)}`
    + `C${f1(w * 0.68)} ${f1(h + b[2]!)} ${f1(w * 0.32)} ${f1(h - b[2]!)} ${f1(c[3]!)} ${f1(h + n[3]!)}Q${f1(n[3]!)} ${f1(h - n[0]!)} ${f1(n[0]!)} ${f1(h - c[3]!)}C${f1(b[3]!)} ${f1(h * 0.65)} ${f1(-b[3]!)} ${f1(h * 0.35)} ${f1(-n[3]!)} ${f1(c[0]!)}Q${f1(-n[2]!)} ${f1(n[1]!)} ${f1(c[0]!)} ${f1(n[0]!)}Z`;
}

/** A round thing nobody turned on a wheel: a pebble, a coin, a lump of bread. */
export function blob(w: number, h: number, seed = 1, o: { n?: number; rough?: number; square?: number } = {}): string {
  const n = o.n ?? 11, k = o.rough ?? 0.055, e = 2 / (o.square ?? 2.5), P: [number, number][] = [];
  for (let i = 0; i < n; i++) { const a = ((i + (dice(seed, i) - 0.5) * 0.5) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = 1 - dice(seed, i + 60) * k * 2; P.push([(w / 2) * (1 + Math.sign(c) * Math.abs(c) ** e * r), (h / 2) * (1 + Math.sign(s) * Math.abs(s) ** e * r)]); }
  const at = (i: number) => P[(i + n) % n]!; let d = `M${f1(P[0]![0])} ${f1(P[0]![1])}`;
  for (let i = 0; i < n; i++) { const [a, b, c, z] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (z[0] - b[0]) / 6)} ${f1(c[1] - (z[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`; }
  return d + "Z";
}

/** The points of a tear, left to right: long waves, short bites, and now and then a nick. */
export function tear(w: number, seed = 1, depth = 7, step = 9): [number, number][] {
  const out: [number, number][] = []; const n = Math.max(2, Math.round(w / step));
  for (let i = 0; i <= n; i++) {
    const x = i === 0 ? 0 : i === n ? w : (i + (dice(seed, i) - 0.5) * 0.7) * (w / n), wave = Math.sin(x * 0.021 + seed) * 0.5 + Math.sin(x * 0.057 + seed * 2.3) * 0.28;
    out.push([x, (wave + (dice(seed, i + 500) - 0.5) * 0.62 + (dice(seed, i + 900) > 0.9 ? 0.45 : 0)) * depth]);
  }
  return out;
}
const run = (p: readonly (readonly [number, number])[]) => p.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

/** A sheet with cut sides and a torn foot (and, if asked, a torn head). `skin` is the paper, `fibre` the white the tear leaves. */
export function sheet(w: number, h: number, seed = 1, o: { head?: boolean; depth?: number } = {}): { skin: string; fibre: string } {
  const d = o.depth ?? 6, r = 5 + dice(seed, 1) * 7, q = 4 + dice(seed, 2) * 8, foot = tear(w, seed + 3, d).map(([x, y]) => [x, h - d + y] as [number, number]).reverse(), face = foot.map(([x, y], i) => [x, y - 3 - dice(seed, i + 40) * 4.5] as [number, number]);
  const top = o.head ? tear(w, seed + 11, d).map(([x, y]) => [x, d + y] as [number, number]) : null, topFace = top?.map(([x, y], i) => [x, y + 2.5 + dice(seed, i + 80) * 4] as [number, number]);
  // The scissors were not quite straight either: the head leans, and both sides bow a little.
  const a = (dice(seed, 5) - 0.5) * 5, b = (dice(seed, 6) - 0.5) * 4, side = (dice(seed, 7) - 0.5) * 4, other = (dice(seed, 8) - 0.5) * 4, low = h - d - 4;
  const headOf = (t: [number, number][] | null | undefined) => (t ? `M${run(t)}` : `M0 ${f1(r + 3)}Q${f1(-0.6)} ${f1(2.5 + a)} ${f1(r * 0.8)} ${f1(2.2 + a * 0.6)}C${f1(w * 0.3)} ${f1(0.4 - a)} ${f1(w * 0.66)} ${f1(3.4 + b)} ${f1(w - q)} ${f1(2 - b)}Q${f1(w + 0.8)} ${f1(2.4 - b)} ${f1(w)} ${f1(q + 3)}`);
  const down = `C${f1(w + side)} ${f1(h * 0.36)} ${f1(w - side)} ${f1(h * 0.68)} ${f1(w)} ${f1(low)}`, up = `C${f1(other)} ${f1(h * 0.68)} ${f1(-other)} ${f1(h * 0.36)} 0 ${f1(top ? top[0]![1] : r + 3)}`;
  return { fibre: `${headOf(top)}${down}L${run(foot)}L0 ${f1(low)}${up}Z`, skin: `${headOf(topFace)}${down}L${run(face)}L0 ${f1(low)}${up}Z` };
}

/** A line drawn along a ruler that slipped a little. Long enough for any page; whoever shows it clips it. */
export function ruled(w: number, seed = 1, amp = 1.5, y = 3): string {
  const p: string[] = []; for (let x = 0; x <= w; x += 22) p.push(`${f1(x)} ${f1(y + Math.sin(x * 0.013 + seed) * amp + Math.sin(x * 0.041 + seed * 2) * amp * 0.45)}`);
  return "M" + p.join("L");
}

/** A wave that repeats every `len`, for lines that will not lie still. */
export function wave(w: number, len = 37, amp = 4, y = 7): string {
  const p: string[] = []; for (let x = 0; x <= w; x += len / 8) p.push(`${f1(x)} ${f1(y + Math.sin((x / len) * Math.PI * 2) * amp)}`);
  return "M" + p.join("L");
}

/** One number on a spring. Everything that moves by hand moves on one of these. */
export class Bounce {
  v = 0;
  constructor(public x = 0, public to = x, public w = 14, public z = 0.45) {}
  step(dt: number): number { const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.to - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; }
  get still() { return Math.abs(this.v) < 0.05 && Math.abs(this.to - this.x) < 0.02; }
  jump(x = this.to) { this.x = this.to = x; this.v = 0; }
}

/** One clock for everything drawn here. It stops by itself as soon as nothing moves. */
type Mover = (dt: number) => boolean;
const movers = new Set<Mover>(); let ticking = false, last = 0;
function beat(t: number) {
  const dt = clamp((t - last) / 1000, 0, 0.034); last = t;
  for (const m of [...movers]) { let on = false; try { on = m(dt); } finally { if (!on) movers.delete(m); } }
  if (movers.size) requestAnimationFrame(beat); else ticking = false;
}
/** `m` is called every frame until it says it is still. */
export function move(m: Mover) { if (typeof requestAnimationFrame !== "function") return; movers.add(m); if (ticking) return; ticking = true; requestAnimationFrame((t) => { last = t - 16; beat(t); }); }
export function rest(m: Mover) { movers.delete(m); }

/** Again whenever the box changes, and when the letters themselves arrive: what was measured before was measured on other letters. */
export function onSize(el: Element, read: () => void): () => void {
  const o = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read), letters = el.ownerDocument.fonts as FontFaceSet | undefined;
  o?.observe(el); letters?.addEventListener("loadingdone", read); return () => { o?.disconnect(); letters?.removeEventListener("loadingdone", read); };
}
/** How big a thing came out on the page. 0 until it is known (on the server, and in a test, it stays 0). */
export function useSize<T extends Element>(): [RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null), [size, set] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current as unknown as HTMLElement | null; if (!el) return;
    const read = () => { const w = Math.round(el.offsetWidth || 0), h = Math.round(el.offsetHeight || 0); set((s) => (s.w === w && s.h === h ? s : { w, h })); };
    read(); return onSize(el, read);
  }, []);
  return [ref, size];
}
/** Always the newest version of a function, for things that live longer than one drawing. */
export function useLatest<T>(value: T): RefObject<T> { const r = useRef(value); useLayoutEffect(() => { r.current = value; }); return r; }
/** True once the page is alive: what only a browser knows must not be drawn before that. */
export function useAwake(): boolean { const [on, set] = useState(false); useEffect(() => set(true), []); return on; }

/** How wide each letter of the big face is, in ems: a word can then be fitted to its box before it is drawn. */
const WIDE: Record<string, number> = {};
for (const [w, letters] of [[0.6, "0"], [0.33, "1<>J×"], [0.51, "2hpq"], [0.5, "35b"], [0.62, "4P"], [0.56, "68Z"], [0.48, "7gy~"], [0.55, "9SL"], [0.17, " ’"], [0.25, "!l"], [0.19, "\""], [0.59, "#T"], [0.49, "$o"], [0.76, "%"], [0.73, "&HU"], [0.1, "'"], [0.28, "()j"], [0.21, "*,"], [0.36, "+="], [0.38, "-"], [0.22, ".:;·"], [0.39, "/rs\\"], [0.42, "?_"], [0.88, "@"], [0.67, "AV"], [0.64, "BXY"], [0.61, "C"], [0.71, "DOQ"], [0.57, "E"], [0.53, "F"], [0.66, "G"], [0.34, "I−t"], [0.7, "K"], [0.89, "M"], [0.74, "Nw"], [0.69, "R"], [1.04, "W"], [0.43, "ac"], [0.52, "dknu"], [0.45, "e"], [0.31, "f"], [0.27, "i"], [0.78, "m"], [0.47, "v"], [0.46, "x"], [0.4, "z"], [0.29, "“”"], [0.58, "–"], [0.68, "…"]] as const) for (const c of letters) WIDE[c] = w;
/** Letters the big face does not have come from another one, and are as wide there as they are: Cyrillic from the heavy hand face, the rest from the reader's own. */
const other = (c: string) => { const k = c.codePointAt(0)!; return k >= 0x0e00 && k < 0x0e80 ? 0.42 : k >= 0xac00 && k < 0xd7b0 ? 0.9 : k >= 0x2e80 ? 1 : 0.68; };
/** In two parts, for the stylesheet: `n` is made of letters of the big face, which grow by `--big-k` where another face stands in for it; `m` is made of all the others. */
export function wideOf(text: string): { n: number; m: number } {
  let n = 0, m = 0; for (const c of text) { const w = WIDE[c] ?? WIDE[c.normalize("NFD")[0]!]; if (w === undefined) m += /\p{M}/u.test(c) ? 0 : other(c); else n += w; } return { n, m };
}
export function widthOf(text: string): number { const { n, m } = wideOf(text); return n + m; }
/** The same as style: `calc(var(--n)*var(--big-k) + var(--m))` is how many ems it takes. */
export const wideStyle = (text: string, least = 0) => { const { n, m } = wideOf(text); return { "--n": Math.max(least - m, n).toFixed(2), "--m": m.toFixed(2) } as CSSProperties; };
