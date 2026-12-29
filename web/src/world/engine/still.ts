/**
 * THE PAINTED WORLD, for where nothing can be drawn, where data is saved, or where drawing is too slow: the same evening,
 * land and places, standing still, and in them the same people, painted one picture at a time by the processor. It keeps
 * the promise of `api.ts`, so the page never asks which one it has.
 *
 * What takes part: `still-view` says which empty picture stands there and where, `still-folk` who is in it, `still-paint`
 * paints them, `still-acts` what has happened. Here it is put together and remembered.
 */
import type { Look } from "../look";
import { breathOf, ownLine, SMALL } from "../voice/small";
import type { Beat } from "./acts";
import { lowOf, wideOf, type Act, type Facts, type How, type PlaceId, type Point, type Seat, type ToyName, type ToyNews, type World } from "./api";
import { inTurns } from "./easel";
import { folkOf, ringOf, type Folk } from "./still-folk";
import type { Layer, Sheet, Wish } from "./still-paint";
import { FIRE } from "./shots";
import { spotOn, viewOf, type View } from "./still-view";
import type { StillName } from "./stills";
import type { SkyNow } from "./world";

export type Options = { calm?: () => boolean; onSky?: (s: SkyNow) => void; onBeat?: (b: Beat) => void; /** The first picture of the land is there. */ onReady?: () => void };
/** The colours of the ground until its picture has come, and where it never comes. */
const LAND: Record<PlaceId, { far: string; mid: string; near: string; up: number; down: number }> = {
  home: { far: "#75559c", mid: "#6b4a92", near: "#8a5a3c", up: 0, down: 0 }, agents: { far: "#4a3a78", mid: "#3d2c66", near: "#6d432f", up: 0, down: 0 }, market: { far: "#75559c", mid: "#6b4a92", near: "#6b4a92", up: 1, down: 0 },
  money: { far: "#5b3626", mid: "#4a2b20", near: "#3a2119", up: 0, down: 1 }, settings: { far: "#75559c", mid: "#5d3f86", near: "#8a5a3c", up: 0, down: 0 },
};
/** How near a finger has to be to a thing, in body heights. */
const NEAR: Record<PlaceId, number> = { home: 0.4, market: 0.8, agents: 0.6, money: 0.28, settings: 0.7 };
/** Nobody is painted finer than this: so many real points for one body height. More takes long and is hardly seen. */
const MOST = 1050;
type Ear = (n: ToyNews) => void;
/** Somebody in the picture: since when, and whom or what this one takes the place of. */
type Here = { f: Folk; l: Layer; came: number; was: { f: Folk; l: Layer } | null };
/** So long somebody takes to come up. */
const COMES = 170;

export class Painted implements World {
  readonly live = false;
  private place: PlaceId = "home"; private spot = ""; private rect = { x: 0, y: 0, w: 390, h: 500 }; private look: Look | null = null; private how: How = { pose: "you" }; private seats: Seat[] = []; private words = 0; private tent: Facts["tent"] | undefined; private asked = false; private says: { id: string; words: string } | null = null;
  private acting: { a: Act; end: () => void } | null = null; private view: View | null = null; private readonly subs = new Set<() => void>(); private readonly pen: CanvasRenderingContext2D | null; private off = false; private due = false; private turn = 0; private told = false;
  private readonly lands = new Map<string, HTMLImageElement | null>(); private readonly done = new Map<string, Layer>(); private grey: { name: string; pic: HTMLCanvasElement } | null = null; private shown: { name: StillName; all: Here[] } | null = null; /** Slower machines get a coarser picture. */ private rough = 1;
  constructor(private readonly canvas: HTMLCanvasElement, private readonly o: Options = {}) { this.pen = canvas.getContext("2d"); this.change(); }

  go(place: PlaceId, spot = "") { if (place === this.place && spot === this.spot && this.asked) return; this.place = place; this.spot = spot; this.asked = true; this.change(); }
  him(look: Look | null, how: How) { this.look = look; this.how = how; this.change(); }
  cast(seats: Seat[]) { this.seats = seats; if (this.place === "agents") this.change(); }
  data<K extends keyof Facts>(what: K, facts: Facts[K]) { if (what === "words") { const y = Number(facts) || 0; if (Math.abs(y - this.words) < 1.5) return; this.words = y; this.change(); } else if (what === "tent") { const was = this.tent?.turn ?? 0; this.tent = facts as Facts["tent"]; if (this.place === "settings" && Math.abs((this.tent?.turn ?? 0) - was) > 0.02) this.change(); } }
  say(id: string, words: string | null) { if (words === null ? this.says?.id !== id : this.says?.id === id && this.says.words === words) return; this.says = words === null ? null : { id, words }; this.change(); }
  room(rect: { x: number; y: number; w: number; h: number }) { const r = this.rect; if (r.x === rect.x && r.y === rect.y && r.w === rect.w && r.h === rect.h && this.canvas.width === Math.round(window.innerWidth * this.dots)) return; this.rect = { ...rect }; this.change(); }

  /** Shows the act's last picture for a moment. It always ends, and never says more than the words on the page. */
  act(a: Act): Promise<void> {
    this.acting?.end(); if (this.place !== "home" || this.off || !this.pen) { if (!a.from) this.say("me", a.line); return Promise.resolve(); }
    return new Promise((ok) => {
      const secs = a.short ? 1.4 : Math.min(7, 2.4 + a.line.length * 0.035); let left: ReturnType<typeof setTimeout> | undefined; const end = () => { clearTimeout(left); clearTimeout(late); if (this.acting !== mine) return; this.acting = null; this.o.onBeat?.({ kind: "clear" }); if (!this.off) this.change(); ok(); }, mine = { a, end, seen: () => { left ??= setTimeout(end, secs * 1000); } }, late = setTimeout(end, 11_000);
      this.acting = mine; const out = breathOf(a); if (out) this.o.onBeat?.({ kind: "voice", name: out }); if (ownLine(a)) this.o.onBeat?.({ kind: "line", text: a.line }); if (!a.from) this.says = { id: "me", words: a.line }; this.seen = mine.seen; this.change();
    });
  }
  private seen: (() => void) | null = null;
  skip() { this.acting?.end(); }

  headAt(id: string, out: Point = { x: 0, y: 0, in: false, unit: 0 }): Point | null {
    const v = this.view; if (!v) return null; const put = (x: number, y: number, z: number) => { const p = spotOn(v, x, y, z); out.x = p.x; out.y = p.y; out.unit = p.unit; out.in = p.in && p.x > -p.unit && p.x < window.innerWidth + p.unit && p.y > -p.unit && p.y < window.innerHeight + p.unit; return out; };
    for (const { l } of this.shown?.name === v.name ? this.shown.all : []) { const p = l.points.get(id); if (p) return put(p.x, p.y, p.z); }
    // Before they are painted it is known where they will be, near enough for whatever hangs on them.
    const f = this.folk.find((q) => q.id === id || q.seat === id || (id.startsWith("me") && q.id === "me")); if (f) { const sits = /^sit/.test(f.does) ? 0.19 : 0; return id.startsWith("me") ? put(f.at[0], f.at[1] + (id === "me" ? 0.3 : id === "me:chest" ? 0.13 : 0) - sits, f.at[2]) : put(f.at[0], f.at[1] + 0.36, f.at[2]); }
    if (this.place === "agents" && id === "fire" && !this.spot) return put(FIRE.x, FIRE.ground + 0.8, FIRE.z); const p = v.still.points?.[id]; return p ? put(...p) : null;
  }
  each(f: () => void) { this.subs.add(f); f(); return () => { this.subs.delete(f); }; }
  poke(kind: "down" | "move" | "up" | "tap" | "off", x: number, y: number): string | null {
    if (kind === "off") return null; const p: Point = { x: 0, y: 0, in: false, unit: 0 }; let best: string | null = null, near = 1;
    if (this.headAt("me:chest", p)?.in) { const d = Math.max(Math.abs(x - p.x) / (p.unit * 0.24), Math.abs(y - p.y - p.unit * 0.1) / (p.unit * 0.58)); if (d < near) { near = d * 0.8; best = "me"; } }
    const at = (id: string, r: number, dy = 0) => { if (!this.headAt(id, p)?.in) return; const d = Math.hypot(x - p.x, y - p.y - dy * p.unit) / Math.max(24, r * p.unit); if (d < near) { near = d; best = id; } };
    for (const f of this.folk) if (f.id !== "me") at(f.id, 0.3, 0.36); if (this.place === "agents" && !this.spot) at("fire", 0.34, 0.5); for (const id of Object.keys(this.view?.still.points ?? {})) at(id, NEAR[this.place]); return best;
  }
  /** Nobody is lifted or thrown in a picture. Whoever asks by a word is answered all the same, and the page says it. */
  toys(may: "all" | "poke" | null) { this.may = may; if (!may) clearTimeout(this.felt); }
  toy(name: ToyName) { if (!this.may || (this.may === "poke" && name !== "poke")) return false; const tell = (is: ToyNews["is"]) => { for (const f of [...this.ears]) f({ toy: name, is, still: true }); }; clearTimeout(this.felt); if (SMALL[name]) this.o.onBeat?.({ kind: "voice", name: SMALL[name] }); tell("on"); this.felt = setTimeout(() => tell("over"), 2400); return true; }
  onToy(f: Ear) { this.ears.add(f); return () => { this.ears.delete(f); }; }
  private may: "all" | "poke" | null = null; private readonly ears = new Set<Ear>(); private felt: ReturnType<typeof setTimeout> | undefined;
  hold() {}
  show() {}
  touch() {}
  catch() { return Promise.resolve(); }
  scrub() {}
  pause() { return () => {}; }
  dispose() { this.off = true; this.turn++; this.acting?.end(); clearTimeout(this.felt); this.ears.clear(); this.subs.clear(); this.done.clear(); this.lands.clear(); this.grey = null; this.shown = null; this.folk = []; }

  // ── one picture after the other ───────────────────────────────────────────
  private folk: Folk[] = [];
  private get dots() { return Math.min(2, window.devicePixelRatio || 1); }
  /** Much is told at once when a page opens: it is painted when all of it was said. */
  private change() { if (this.due || this.off || !this.pen) return; this.due = true; queueMicrotask(() => { this.due = false; if (!this.off) void this.work(++this.turn); }); }
  private async work(turn: number) {
    const on = () => turn === this.turn && !this.off, wide = wideOf(), { place, spot } = this, fire = place === "agents" && !spot, ring = fire ? ringOf(this.seats, wide) : undefined;
    const v = (this.view = viewOf({ place, spot, room: this.rect, wide, low: lowOf(), words: this.words, ...(ring ? { ring } : {}) })), act = place === "home" ? this.acting?.a : undefined; this.folk = folkOf({ place, spot, look: this.look, how: this.how, seats: this.seats, wide, tent: this.tent, says: act ? null : this.says, w: window.innerWidth }, v);
    if (this.shown && this.shown.name !== v.name) this.shown = null; this.draw(); const land = this.land(v.name); if (land instanceof Promise) { await land; if (!on()) return; this.draw(); }
    if (!this.told) { this.told = true; this.o.onReady?.(); }
    // The people, one after the other. What was painted before is found again, however the page has moved meanwhile.
    const dots = this.dots, old = this.shown?.all ?? [], all: Here[] = []; let paint: typeof import("./still-paint") | null = null;
    // Whoever is painted is seen at once; nobody waits for the others, and whoever was there stays until their new picture is.
    const seat = (rest: boolean) => { this.shown = { name: v.name, all: rest ? [...all, ...old.filter((q) => !all.some((o) => o.f.id === q.f.id) && this.folk.some((f) => f.id === q.f.id))] : [...all] }; this.draw(); };
    for (const f of this.folk) {
      const unit = spotOn(v, ...f.at).unit, fine = v.k * dots * Math.min(1, MOST / (unit * dots)) / this.rough, big = unit > window.innerHeight * 0.9, grey = place === "home" && !!this.how.grey, key = JSON.stringify([v.name, f, grey, place === "home" ? this.how.pose : 0, act?.key ?? 0, act ? act.kind : 0, big ? [Math.round(v.x / 8), Math.round(v.y / 8)] : 0]); let l = this.done.get(key);
      if (!l || l.fine < fine * 0.8) {
        const from = performance.now(), wish: Wish = { name: v.name, folk: f, fine, pen: dots / this.rough, wide, grey, ...(place === "home" ? { pose: this.how.pose } : {}), ...(act ? { act } : {}), ...(big ? { within: { x: -v.x / v.k - 20, y: -v.y / v.k - 20, w: window.innerWidth / v.k + 40, h: window.innerHeight / v.k + 40 } } : {}) };
        try { paint ??= await import("./still-paint"); const g = await paint.paintOne(wish); if (!on()) return; const got = await inTurns(g, on); if (!got) return; l = got; } catch { l = undefined; }
        // A body that did not arrive: whoever stood there stays as they were, and the next change asks again.
        if (!l) { const was = old.find((q) => q.f.id === f.id); if (was) all.push(was); continue; }
        this.done.delete(key); this.done.set(key, l); const took = performance.now() - from; if (took > 2600 && this.rough < 2) this.rough = Math.min(2, this.rough * 1.4);
      } else { this.done.delete(key); this.done.set(key, l); }
      const had = old.find((q) => q.f.id === f.id), moves = !this.o.calm?.(); all.push(had?.l === l ? { ...had, f } : { f, l, came: moves ? performance.now() : 0, was: moves && had ? { f: had.f, l: had.l } : null }); if (this.folk.length > 1) seat(true);
    }
    for (const k of this.done.keys()) { if (this.done.size <= 14) break; this.done.delete(k); }
    seat(false); if (act && this.acting?.a === act) this.seen?.();
  }
  /** The empty picture of a corner: at once when it is there, otherwise when it has come. Null when it cannot be read. */
  private land(name: StillName): HTMLImageElement | null | Promise<void> {
    const had = this.lands.get(name); if (had !== undefined) return had; const v = this.view!; return new Promise((ok) => { const im = new Image(), end = (q: HTMLImageElement | null) => { if (!this.off) { this.lands.set(name, q); for (const k of this.lands.keys()) { if (this.lands.size <= 4) break; if (k !== this.view?.name) this.lands.delete(k); } } ok(); }; im.decoding = "async"; im.onerror = () => end(null); im.onload = () => { void (im.decode?.() ?? Promise.resolve()).then(() => end(im), () => end(im)); }; im.src = v.still.src; });
  }

  private draw() {
    const p = this.pen, v = this.view, c = this.canvas, W = window.innerWidth, H = window.innerHeight, dots = this.dots; if (!p || !v || this.off) return; const L = LAND[this.place], r = this.rect;
    if (c.width !== Math.round(W * dots) || c.height !== Math.round(H * dots)) { c.width = Math.round(W * dots); c.height = Math.round(H * dots); } const page = () => p.setTransform(dots, 0, 0, dots, 0, 0), inside = () => p.setTransform(dots * v.k, 0, 0, dots * v.k, dots * v.x, dots * v.y); page(); p.globalAlpha = 1; p.globalCompositeOperation = "source-over"; p.clearRect(0, 0, W, H); p.imageSmoothingQuality = "high";
    const im = this.lands.get(v.name), { w, h } = v.still, end = r.y + r.h + 60, foot = v.y + h * v.k;
    if (!im) this.ridges(p, L); else {
      const pic = this.how.grey && this.place === "home" ? this.greyed(v.name, im) : im, short = foot < Math.min(H, end), sides = [...(v.x > r.x + 0.5 ? [-1] : []), ...(v.x + w * v.k < r.x + r.w - 0.5 ? [1] : []), 0];
      // Where the window reaches further than the picture, its own mirror image goes on: at the sides of a window much wider than high, and in the ground under its last line.
      for (const side of sides) for (const under of short ? [1, 0] : [0]) { inside(); p.transform(side ? -1 : 1, 0, 0, under ? -1 : 1, side < 0 ? 0.3 : side ? 2 * w - 0.3 : 0, under ? 2 * h - 0.6 : 0); p.drawImage(pic, 0, 0, w, h); }
      // Where it ends under the top of the window it fades into the evening.
      if (v.y > 0) { page(); const g = p.createLinearGradient(0, v.y, 0, v.y + Math.min(90, h * v.k * 0.3)); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); p.globalCompositeOperation = "destination-out"; p.fillStyle = g; p.fillRect(0, v.y - 1, W, Math.min(90, h * v.k * 0.3) + 1); p.globalCompositeOperation = "source-over"; }
      const s = this.shown; if (s && s.name === v.name) this.people(p, s.all, im, inside);
    }
    page(); const sun = v.still.sun; this.o.onSky?.({ sunX: sun ? v.x + sun[0] * v.k : r.x + r.w * 0.67, sunY: sun ? v.y + sun[1] * v.k : r.y + r.h * 0.52, up: L.up, down: L.down, side: 0 }); for (const f of [...this.subs]) f();
    if (this.shown?.all.some((q) => q.came)) requestAnimationFrame(() => { if (!this.off) this.draw(); });
  }
  private people(p: CanvasRenderingContext2D, all: readonly Here[], land: HTMLImageElement, inside: () => void) {
    const v = this.view!, { w, h, front } = v.still, put = (s: Sheet) => p.drawImage(s.pic, s.x, s.y, s.w, s.h), fire = this.place === "agents", now = performance.now(), here: { f: Folk; l: Layer; much: number }[] = []; inside();
    // Whoever changes is there all the while: the new picture comes up over the old one before that goes.
    for (const q of all) { const k = q.came ? Math.min(1, (now - q.came) / COMES) : 1; if (k >= 1) { q.came = 0; q.was = null; } if (q.was) here.push({ ...q.was, much: Math.min(1, 2 - 2 * k) }); here.push({ f: q.f, l: q.l, much: q.was ? Math.min(1, 2 * k) : k }); }
    // Shade first, for all of them, so that nobody's lies on somebody else.
    for (const { f, l, much } of here) {
      p.globalAlpha = much; p.globalCompositeOperation = "multiply"; if (l.under) put(l.under);
      else if (fire) { const [x, y, z] = f.at, a = spotOn({ ...v, x: 0, y: 0, k: 1 }, x, y - 0.5, z), rx = a.unit * (/^sit/.test(f.does) ? 0.3 : 0.2), g = p.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, "rgba(58,34,88,.62)"); g.addColorStop(0.55, "rgba(58,34,88,.4)"); g.addColorStop(1, "rgba(58,34,88,0)"); p.save(); p.translate(a.x, a.y); p.scale(rx, rx * 0.34); p.fillStyle = g; p.beginPath(); p.arc(0, 0, 1, 0, 7); p.fill(); p.restore(); }
      p.globalCompositeOperation = "source-over";
    }
    const one = ({ l, much }: (typeof here)[number]) => { p.globalAlpha = much; for (const q of l.behind) q.draw(p); if (l.who) put(l.who); for (const q of l.before) q.draw(p); }, far = [...here].sort((a, b) => b.l.far - a.l.far);
    for (const q of far) if (!q.f.front) one(q);
    // What stands nearer than they do is drawn once more over them: a rail, a basket, and at the fire the flame.
    if (front && here.length) { p.save(); p.globalAlpha = 1; p.beginPath(); for (const ring of front) { ring.forEach(([x, y], i) => { if (i) p.lineTo(x, y); else p.moveTo(x, y); }); p.closePath(); } p.clip("evenodd"); p.drawImage(land, 0, 0, w, h); p.restore(); }
    for (const q of far) if (q.f.front) one(q);
    p.globalAlpha = 1;
  }
  /** All colour gone from the land: whoever lives there was stopped. */
  private greyed(name: string, im: HTMLImageElement): HTMLCanvasElement {
    if (this.grey?.name === name) return this.grey.pic; const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d")!; g.drawImage(im, 0, 0); g.globalCompositeOperation = "saturation"; g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = "multiply"; g.fillStyle = "#f5f7ff"; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = "destination-in"; g.drawImage(im, 0, 0); this.grey = { name, pic: c }; return c;
  }
  private ridges(p: CanvasRenderingContext2D, L: (typeof LAND)[PlaceId]) {
    const r = this.rect, ridge = (y: number, amp: number, seed: number, fill: string) => { p.beginPath(); p.moveTo(r.x - 4, r.y + r.h + 60); for (let x = -4; x <= r.w + 4; x += 6) p.lineTo(r.x + x, y + Math.sin(x * 0.011 + seed) * amp + Math.sin(x * 0.027 + seed * 3) * amp * 0.45); p.lineTo(r.x + r.w + 4, r.y + r.h + 60); p.closePath(); p.fillStyle = fill; p.fill(); };
    if (L.down) { p.fillStyle = L.far; p.fillRect(r.x, r.y, r.w, r.h + 60); ridge(r.y + r.h * 0.42, 14, 2, L.mid); ridge(r.y + r.h * 0.8, 8, 5, L.near); } else if (!L.up) { ridge(r.y + r.h * 0.63, 16, 1, L.far); ridge(r.y + r.h * 0.76, 10, 3.4, L.mid); ridge(r.y + r.h * 0.9, 5, 6, L.near); }
  }
}
