/**
 * THE PAINTED WORLD, for where nothing can be drawn: the same evening, land and places, standing still. It keeps the
 * promise of `api.ts`, so the page never asks which one it has.
 */
import type { Act, Facts, How, PlaceId, Point, Seat, ToyName, ToyNews, World } from "./api";
import type { Beat } from "./acts";
import type { Look } from "../look";
import type { SkyNow } from "./world";

export type Options = { calm?: () => boolean; onSky?: (s: SkyNow) => void; onBeat?: (b: Beat) => void };
const LAND: Record<PlaceId, { far: string; mid: string; near: string; up: number; down: number }> = {
  home: { far: "#75559c", mid: "#6b4a92", near: "#8a5a3c", up: 0, down: 0 }, agents: { far: "#4a3a78", mid: "#3d2c66", near: "#6d432f", up: 0, down: 0 }, market: { far: "#75559c", mid: "#6b4a92", near: "#6b4a92", up: 1, down: 0 },
  money: { far: "#5b3626", mid: "#4a2b20", near: "#3a2119", up: 0, down: 1 }, settings: { far: "#75559c", mid: "#5d3f86", near: "#8a5a3c", up: 0, down: 0 },
};

export class Painted implements World {
  readonly live = false;
  private place: PlaceId = "home"; private rect = { x: 0, y: 0, w: 390, h: 500 }; private subs = new Set<() => void>(); private readonly pen: CanvasRenderingContext2D | null;
  constructor(private readonly canvas: HTMLCanvasElement, private readonly o: Options = {}) { this.pen = canvas.getContext("2d"); this.paint(); }
  go(place: PlaceId) { this.place = place; this.paint(); }
  him(look: Look | null, how: How) { void look; void how; this.paint(); }
  act(a: Act) { void a; return Promise.resolve(); }
  skip() {}
  cast(seats: Seat[]) { void seats; }
  data<K extends keyof Facts>(what: K, facts: Facts[K]) { void what; void facts; }
  say() {}
  headAt(id: string, out: Point = { x: 0, y: 0, in: false, unit: 0 }): Point | null { if (!id.startsWith("me")) return null; const r = this.rect; out.unit = Math.min(300, r.h * 0.56); out.x = r.x + r.w / 2; out.y = r.y + r.h - 20 - out.unit * (id === "me" ? 0.92 : 0.6); out.in = true; return out; }
  each(f: () => void) { this.subs.add(f); f(); return () => { this.subs.delete(f); }; }
  poke() { return null; }
  /** Nobody is drawn who could be played with. Whoever asks by a word is answered all the same, and the page says it. */
  toys(may: "all" | "poke" | null) { this.may = may; if (!may) clearTimeout(this.felt); }
  toy(name: ToyName) { if (!this.may || (this.may === "poke" && name !== "poke")) return false; const tell = (is: ToyNews["is"]) => { for (const f of [...this.ears]) f({ toy: name, is, still: true }); }; clearTimeout(this.felt); tell("on"); this.felt = setTimeout(() => tell("over"), 2400); return true; }
  onToy(f: (n: ToyNews) => void) { this.ears.add(f); return () => { this.ears.delete(f); }; }
  private may: "all" | "poke" | null = null; private readonly ears = new Set<(n: ToyNews) => void>(); private felt: ReturnType<typeof setTimeout> | undefined;
  hold() {}
  show() {}
  touch() {}
  catch() { return Promise.resolve(); }
  scrub() {}
  pause() { return () => {}; }
  room(rect: { x: number; y: number; w: number; h: number }) { this.rect = rect; this.paint(); }
  dispose() { clearTimeout(this.felt); this.ears.clear(); this.subs.clear(); }
  private paint() {
    const c = this.canvas, p = this.pen, W = window.innerWidth, H = window.innerHeight, k = Math.min(2, window.devicePixelRatio || 1), r = this.rect, L = LAND[this.place]; if (!p) return;
    if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); } p.setTransform(k, 0, 0, k, 0, 0); p.clearRect(0, 0, W, H);
    const ridge = (y: number, amp: number, seed: number, fill: string) => { p.beginPath(); p.moveTo(r.x - 4, r.y + r.h + 60); for (let x = -4; x <= r.w + 4; x += 6) p.lineTo(r.x + x, y + Math.sin(x * 0.011 + seed) * amp + Math.sin(x * 0.027 + seed * 3) * amp * 0.45); p.lineTo(r.x + r.w + 4, r.y + r.h + 60); p.closePath(); p.fillStyle = fill; p.fill(); };
    if (L.down) { p.fillStyle = L.far; p.fillRect(r.x, r.y, r.w, r.h + 60); ridge(r.y + r.h * 0.42, 14, 2, L.mid); ridge(r.y + r.h * 0.8, 8, 5, L.near); } else if (!L.up) { ridge(r.y + r.h * 0.63, 16, 1, L.far); ridge(r.y + r.h * 0.76, 10, 3.4, L.mid); ridge(r.y + r.h * 0.9, 5, 6, L.near); }
    this.o.onSky?.({ sunX: r.x + r.w * 0.67, sunY: r.y + r.h * 0.52, up: L.up, down: L.down, side: 0 }); for (const f of this.subs) f();
  }
}
