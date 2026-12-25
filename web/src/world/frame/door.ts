/**
 * THE DOOR TO THE WORLD. The page may speak to it from its first moment; the country behind it arrives when it arrives,
 * and is told everything it missed. If it is ever lost, the painted one steps in and hears the same. What was news in the
 * meantime is not acted out late: its words stood on the page.
 */
import type { Act, Facts, How, PlaceId, Point, Seat, ToyName, ToyNews, World } from "../engine/api";
import type { Look } from "../look";

export class Door implements World {
  private inner: World | null = null; private stop: (() => void) | null = null;
  private at: [PlaceId, string] = ["home", ""]; private who: [Look | null, How] | null = null; private seats: Seat[] | null = null; private facts = new Map<keyof Facts, unknown>(); private rect: { x: number; y: number; w: number; h: number } | null = null;
  private acting = 0; private may: "all" | "poke" | null = null; private readonly toyEars = new Set<(n: ToyNews) => void>(); private quit: (() => void) | null = null;
  private readonly after = new Set<() => void>(); private readonly rests = new Map<symbol, { why: string; go: (() => void) | null }>();
  get live() { return this.inner?.live ?? false; }
  get open() { return this.inner !== null; }
  /** Somebody stands behind the door now. */
  let(world: World) {
    this.stop?.(); this.quit?.(); this.inner?.dispose(); this.inner = world; world.toys(this.may); this.quit = world.onToy((n) => { for (const f of [...this.toyEars]) f(n); }); if (this.rect) world.room(this.rect, true); if (this.who) world.him(...this.who); for (const [k, v] of this.facts) world.data(k, v as never); if (this.seats) world.cast(this.seats);
    world.go(...this.at); for (const r of this.rests.values()) r.go = world.pause(r.why); this.stop = world.each(() => { for (const f of [...this.after]) f(); });
  }
  close() { this.stop?.(); this.quit?.(); this.stop = this.quit = null; this.inner?.dispose(); this.inner = null; }
  go(place: PlaceId, spot = "") { this.at = [place, spot]; this.inner?.go(place, spot); }
  him(look: Look | null, how: How) { this.who = [look, how]; this.inner?.him(look, how); }
  /** While he acts he may come to the front of the screen: the words in the sky step behind him. */
  act(a: Act) { const p = this.inner?.act(a) ?? Promise.resolve(), root = document.documentElement; this.acting++; root.setAttribute("data-acting", ""); const over = () => { if (--this.acting <= 0) { this.acting = 0; root.removeAttribute("data-acting"); } }; p.then(over, over); return p; }
  skip() { this.inner?.skip(); }
  cast(seats: Seat[]) { this.seats = seats; this.inner?.cast(seats); }
  data<K extends keyof Facts>(what: K, facts: Facts[K]) { this.facts.set(what, facts); this.inner?.data(what, facts); if (what === "words") document.documentElement.style.setProperty("--words", `${Number(facts) || 0}px`); /* the first picture makes room for them too */ }
  say(id: string, words: string | null) { this.inner?.say(id, words); }
  headAt(id: string, out?: Point) { return this.inner?.headAt(id, out) ?? null; }
  each(f: () => void) { this.after.add(f); return () => { this.after.delete(f); }; }
  poke(kind: "down" | "move" | "up" | "tap" | "off", x: number, y: number) { return this.inner?.poke(kind, x, y) ?? null; }
  toys(may: "all" | "poke" | null) { this.may = may; this.inner?.toys(may); }
  toy(name: ToyName) { return this.inner?.toy(name) ?? false; }
  onToy(f: (n: ToyNews) => void) { this.toyEars.add(f); return () => { this.toyEars.delete(f); }; }
  hold(id: string | null) { this.inner?.hold(id); }
  show(id: string, coin: { tag: string; seed: string } | null, practice?: boolean) { this.inner?.show(id, coin, practice); }
  touch(id: string) { this.inner?.touch(id); }
  catch(id: string) { return this.inner?.catch(id) ?? Promise.resolve(); }
  scrub(t: number) { this.inner?.scrub(t); }
  pause(why: string) { const key = Symbol(why), r = { why, go: this.inner?.pause(why) ?? null }; this.rests.set(key, r); return () => { if (this.rests.delete(key)) r.go?.(); }; }
  room(rect: { x: number; y: number; w: number; h: number }, now = false) { this.rect = rect; this.inner?.room(rect, now); }
  dispose() { this.close(); this.after.clear(); }
}
