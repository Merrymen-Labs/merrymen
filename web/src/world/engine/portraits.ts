/**
 * WHAT THERE IS TO KNOW ABOUT PORTRAITS without drawing one: which piece of somebody a picture of a size shows, which
 * two are the same picture, and the ones that were drawn already. Every row of the app may read this. The drawing itself
 * is in faces.ts and is fetched only when the first portrait is wanted.
 */
import { WORN, type Look } from "../look";
import type { Mood } from "./face";

/** The page has a few words of its own for how somebody looks, and every mood of the big one works too. */
const SAYS: Record<string, { mood: Mood; say?: number }> = { asleep: { mood: "sleep" }, stopped: { mood: "sleep" }, talk: { mood: "glad", say: 0.85 }, up: { mood: "glad" }, down: { mood: "worry" }, wait: { mood: "wonder" } };
const MOODS: readonly string[] = ["calm", "glad", "bright", "proud", "sly", "wonder", "shock", "think", "sad", "worry", "cross", "sleepy", "sleep", "laugh", "hurt", "wink", "star", "firm"] satisfies Mood[];
export const moodOf = (word: string | undefined): { mood: Mood; say?: number } => (word && Object.hasOwn(SAYS, word) ? SAYS[word]! : { mood: word && MOODS.includes(word) ? (word as Mood) : "calm" });

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** How many real pixels a picture of this size needs. More than three to one nobody can see. */
export const pixels = (size: number, ratio = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1) => Math.round(clamp(size * clamp(ratio, 1, 3), 16, 720));

/** What of their things a portrait shows: nothing in the hand or in the air, and no pack, of which there is only the straps from here. */
export const SEEN: ReadonlySet<string> = new Set<string>([...WORN.head, ...WORN.face, "quiver", "wings", "owl", "frog"]);
/** One picture for everything that looks the same at this size. */
export const keyOf = (look: Look, size: number, px: number, mood = "calm", shut = false) => [size, px, moodOf(mood).mood, moodOf(mood).say ?? 0, shut ? 1 : 0, look.body, look.seed, look.worn.filter((w) => SEEN.has(w)).join("+"), JSON.stringify(look.dyes), JSON.stringify(look.face)].join("|");

/**
 * The square piece of them a picture shows, in body heights: its middle, and how much of them it holds from top to
 * bottom. The smaller the picture, the closer. Something high or wide on the head moves it back, but never so far that
 * the face gets lost under a hat.
 */
export function frame(size: number, crown: number, chin: number, mid: number, over?: { min: { x: number }; max: { x: number; y: number } }): { x: number; y: number; tall: number } {
  const far = clamp((size - 22) / 90), low = chin - (0.034 + 0.1 * far); let high = crown + 0.014; const plain = high - low; let left = mid - plain / 2, right = mid + plain / 2;
  if (over) { high = Math.max(high, over.max.y + 0.012); left = Math.min(left, over.min.x - 0.006); right = Math.max(right, over.max.x + 0.006); }
  const tall = Math.min(Math.max(high - low, right - left), plain * (1.24 + 0.2 * far)); high = Math.min(high, low + tall); return { x: clamp((left + right) / 2, mid - (tall - plain) / 2, mid + (tall - plain) / 2), y: high - tall / 2, tall: tall / 0.92 };
}

/** The pictures drawn so far, by key. The one nobody asked for the longest goes first. */
export class Album {
  private readonly made = new Map<string, string>();
  constructor(private readonly most: number, private readonly gone: (url: string) => void) {}
  get size() { return this.made.size; }
  get(key: string): string | null { const u = this.made.get(key); if (u === undefined) return null; this.made.delete(key); this.made.set(key, u); return u; }
  put(key: string, url: string) { const old = this.made.get(key); if (old !== undefined && old !== url) this.gone(old); this.made.delete(key); this.made.set(key, url); while (this.made.size > this.most) { const [k, u] = this.made.entries().next().value!; this.made.delete(k); this.gone(u); } }
}
export const album = new Album(420, (u) => { try { URL.revokeObjectURL(u); } catch { /* it was no address of ours */ } });

/** Turns for whoever wants something drawn: at most two between two frames, and one if one took long. Whoever asks for the same twice gets the same. */
export class Turns {
  private readonly line: { key: string; run: () => Promise<string>; ok: (x: string) => void; no: (e: unknown) => void }[] = []; private readonly asked = new Map<string, Promise<string>>(); private busy = false;
  constructor(private readonly frame: () => Promise<void>, private readonly clock: () => number, private readonly rest: () => void, readonly most = 2, readonly slow = 9) {}
  get waiting() { return this.line.length; }
  get working() { return this.busy; }
  ask(key: string, run: () => Promise<string>): Promise<string> {
    const had = this.asked.get(key); if (had) return had; const p = new Promise<string>((ok, no) => { this.line.push({ key, run, ok, no }); }); this.asked.set(key, p); void this.work(); return p;
  }
  private async work() {
    if (this.busy) return; this.busy = true;
    while (this.line.length) {
      await this.frame(); let spent = 0;
      for (let i = 0; i < this.most && this.line.length && spent < this.slow; i++) { const t = this.line.shift()!, t0 = this.clock(); try { t.ok(await t.run()); } catch (e) { t.no(e); } this.asked.delete(t.key); spent += this.clock() - t0; }
    }
    this.busy = false; this.rest();
  }
}
