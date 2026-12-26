/**
 * WHO CALLS HIM ON. One for the whole app: it is told what was read and where somebody is, and has him act one thing after
 * the other. It holds no clock of its own; `tick` is called twice a second while the page can be seen, so a page in the
 * background plays nothing and a page that comes back knows that it was away.
 *
 * WHAT IS SERIOUS COMES FIRST. While something is signed, confirmed, written or answered nothing starts, and what plays
 * is cut off; it comes back afterwards if hardly anything of it was seen.
 */
import type { Act } from "../engine/api";
import type { Look as Face } from "../look";
import type { OwnerTrade } from "./owner-feed";
import { actOf, AWAY_MS, inTrouble, isShort, itemOf, line, look, next, PEEK_MS, played, recall, toldNow, type Item, type Look, type Memory } from "./show";

export const SHOW_KEY = "merrymen.show.v1:";
/** Somebody who has just come home sees him arrive first. */
export const ARRIVE_MS = 700;
export interface Hand { act(a: Act): Promise<void>; skip(): void; /** He stands there and can be seen. */ here(): boolean }
export interface Drawer { get(key: string): string | null; set(key: string, text: string): void }
export interface Playing { n: number; item: Item; replay: boolean; short: boolean; sinceMs: number }
export interface Snap { playing: Playing | null; /** He looks in from the row with this. */ peek: Item | null; missed: number; moved: Memory["moved"] }
const EMPTY: Snap = { playing: null, peek: null, missed: 0, moved: null };

export class Director {
  /** The sentence he says, for his mouth and for a screen reader. The page sets it. */
  words: (it: Item, replay: boolean) => string = () => "";
  /** What somebody else's agent looks like. The page sets it. */
  face: (by: { slug: string | null; name: string }) => Face | null = () => null;
  snap: Snap = EMPTY;
  private readonly ears = new Set<() => void>(); private readonly quiets = new Map<symbol, string>(); private readonly orders = new Set<number>(); private readonly peeked = new Set<string>();
  private owner: string | null = null; private mem: Memory | null = null; private waiting: Item[] = []; private again0: { item: Item; short: boolean } | null = null;
  private place: "home" | "talk" | "away" = "away"; private n = 0; private ended = -Infinity; private peekAt = -Infinity; private ticked = -Infinity; private back = 0; private since = 0; private overAt: number | null = null; private cameAt = -Infinity; private trouble = false;

  constructor(private readonly hand: Hand, private readonly drawer: Drawer, private readonly now: () => number) {}

  hearIt = (f: () => void) => { this.ears.add(f); return () => { this.ears.delete(f); }; };
  private tell(over: Partial<Snap>) { this.snap = { ...this.snap, ...over }; for (const f of [...this.ears]) f(); }
  private keep() { if (this.owner && this.mem) this.drawer.set(SHOW_KEY + this.owner, JSON.stringify(this.mem)); }

  /** Whose agent this is. Somebody else's news is nobody's here. */
  sit(owner: string | null) {
    if (owner === this.owner) return; this.cut(); this.owner = owner; this.mem = owner ? recall(this.drawer.get(SHOW_KEY + owner)) : null; this.waiting = []; this.again0 = null; this.orders.clear(); this.peeked.clear(); this.back = this.now() + 90_000; this.tell({ ...EMPTY, moved: this.mem?.moved ?? null });
  }
  hear(r: Look) {
    if (!this.owner) return; this.trouble = inTrouble(r); const { mem, items, silent } = look(this.mem, r, this.orders); if (!mem) return;
    // Another window of the same browser may have told some of it.
    const told = new Set(recall(this.drawer.get(SHOW_KEY + this.owner))?.told ?? []), on = this.snap.playing?.item.key, l = line(this.waiting.filter((i) => !told.has(i.key)), items.filter((i) => i.key !== on && !told.has(i.key)), r.nowMs < this.back);
    this.waiting = l.waiting; this.mem = toldNow({ ...mem, told: [...new Set([...mem.told, ...told])] }, [...silent, ...l.counted]); this.keep(); this.tell({ missed: this.snap.missed + l.counted.length, moved: this.mem.moved });
  }
  at(place: "home" | "talk" | "away") { if (place === this.place) return; this.place = place; this.since = 0; this.cameAt = this.now(); if (place === "away" && this.snap.playing) this.cut(); if (place !== "away" && this.snap.peek) this.tell({ peek: null }); }
  quiet(why: string): () => void { const k = Symbol(why); this.quiets.set(k, why); this.cut(true); if (this.snap.peek) this.tell({ peek: null }); return () => { this.quiets.delete(k); }; }
  /** This trade was asked for by its owner: it goes first, whole, and is no second piece of news. */
  ordered(id: number) { this.orders.add(id); this.waiting = this.waiting.map((i) => (i.trade?.id === id && i.rank === 2 ? { ...i, rank: 1 } : i)); }

  /** Once more, because somebody asked for it. That is never news and is not counted. */
  again(t: OwnerTrade, short = false) { const item = itemOf(t); if (!item) return; this.again0 = { item, short }; this.cut(); this.tick(); }
  /** Said beside his face, wherever we are: it was kept. */
  kept(text: string) { const item: Item = { key: `kept:${this.now()}`, kind: "kept", rank: 4, atMs: this.now(), text }; this.peekAt = this.now(); this.tell({ peek: item }); void this.hand.act(actOf(item, { line: text, nowMs: this.now() })); }
  /** A page saw dollars arrive on the chain. */
  came(usd: number) { const now = this.now(); if (!this.mem || !(usd > 0)) return; this.mem = { ...this.mem, came: { usd, atMs: now } }; this.waiting = line(this.waiting, [{ key: `came:${now}`, kind: "moneyIn", rank: 3, atMs: now, usd }], false).waiting; this.keep(); }
  /** It was read. */
  seen(what: "missed" | "came" | "left") { if (what === "missed") { this.tell({ missed: 0 }); return; } if (this.mem) { this.mem = { ...this.mem, moved: null }; this.keep(); } this.tell({ moved: null }); }
  /** A touch anywhere ends it; every word stands on the page. */
  skip() { if (this.snap.playing) this.cut(); }
  away() { if (this.snap.peek) this.tell({ peek: null }); }
  /** Somebody touched him while he looked in: at Home it plays at once, without the pause between two. */
  summon() { const key = this.snap.peek?.key; if (key) { this.waiting = [...this.waiting.filter((i) => i.key === key), ...this.waiting.filter((i) => i.key !== key)]; this.ended = -Infinity; } this.away(); }

  tick() {
    const now = this.now(); if (now - this.ticked > AWAY_MS) this.back = now + 90_000; this.ticked = now;
    if (this.snap.peek && now - this.peekAt > PEEK_MS) this.tell({ peek: null });
    if (this.snap.playing) { if (this.overAt !== null && now >= this.overAt) this.finish(); return; }
    // He may still be on his way onto the page. After a while the words have to do.
    const ready = () => { if (this.hand.here()) return true; this.since ||= now; return now - this.since > 9000; };
    if (this.place !== "away" && now - this.cameAt < ARRIVE_MS) return;
    if (this.again0) { if (this.place === "away" || !ready()) return; const a = this.again0; this.again0 = null; this.play(a.item, true, a.short); return; }
    const n = next(this.waiting, { nowMs: now, endedMs: this.ended, peekedMs: this.peekAt, peeked: this.peeked, at: this.place, quiet: this.quiets.size > 0, trouble: this.trouble }); if (!n) return;
    if ("peek" in n) { this.peeked.add(n.peek.key); this.peekAt = now; this.tell({ peek: n.peek }); return; }
    if (ready()) this.play(n.play, false, isShort(this.mem, n.play));
  }
  private play(item: Item, replay: boolean, short: boolean) {
    const now = this.now(), text = this.words(item, replay), p: Playing = { n: ++this.n, item, replay, short, sinceMs: now }; this.since = 0; this.overAt = null; this.waiting = this.waiting.filter((i) => i.key !== item.key);
    if (!replay && this.mem) { this.mem = played(toldNow(this.mem, [item.key]), item.kind); this.keep(); } this.tell({ playing: p, peek: null });
    // What is said about a trade stays on the page. Everything else has to be readable while it is there.
    const least = item.trade && !item.first ? 0 : 2400 + text.length * 50, over = () => { if (this.snap.playing !== p) return; this.overAt = Math.max(this.now(), now + least); if (this.overAt <= this.now()) this.finish(); };
    this.hand.act(actOf(item, { line: text, short, replay, nowMs: now, face: item.answer ? this.face(item.answer.by) : null })).then(over, over);
  }
  private finish() { this.overAt = null; this.ended = this.now(); this.tell({ playing: null }); }
  /** Ends what plays. `unseen`: something serious came in between, so what had hardly begun comes back. */
  private cut(unseen = false) {
    const p = this.snap.playing; if (!p) return; this.finish(); this.hand.skip();
    if (unseen && !p.replay && this.now() - p.sinceMs < (p.short ? 1000 : 4500)) { this.waiting = line([p.item], this.waiting, false).waiting; this.ended = -Infinity; }
  }
}
