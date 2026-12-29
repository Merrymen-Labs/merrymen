/**
 * A PLACE GROWS IN SMALL PIECES. Whoever taps on the row, or plays with him while the rest of the country is being built, must
 * not lose a picture to it. Time is measured by nobody here: a busy machine would lie. Counted is what one step puts into
 * the world, and how many steps there are.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BufferGeometry, Mesh, Object3D } from "three";
import { atOnce, type Work } from "./chores";
import type { Corner, Tools } from "./corner";
import { make as fire } from "./scenery/fire";
import { Land } from "./scenery/land";
import { make as market } from "./scenery/market";
import { make as soil } from "./scenery/soil";
import { make as tent, ROW } from "./scenery/tent";
import { Shape } from "./shape";
import { paper } from "./test-body";
import { bareStage } from "./test-stage";

paper(); Object.defineProperty(globalThis, "window", { value: { innerWidth: 390, innerHeight: 664, devicePixelRatio: 2 }, configurable: true });
const stage = bareStage(390, 330), warmed: Object3D[] = [], warm = function* (g: Object3D): Work<void> { warmed.push(g); yield; };
/** Points laid down by every step: each shape counts what is put into it. */
let laid = 0; const add = Shape.prototype.add; Shape.prototype.add = function (this: Shape, g: BufferGeometry, ...rest: unknown[]) { laid += g.getAttribute("position").count; return (add as (...a: unknown[]) => Shape).call(this, g, ...rest); } as typeof add;
function walk<T>(work: Work<T>): { steps: number; most: number; all: number; what: T } { let steps = 0, most = 0, all = 0; for (;;) { laid = 0; const r = work.next(); steps++; most = Math.max(most, laid); all += laid; if (r.done) return { steps, most, all, what: r.value }; } }

test("the land and every place are built in many steps, and none of them does much of the work", () => {
  const land = walk(Land.make(stage.light, stage.air)), t = { stage, land: land.what, wide: () => false, low: () => 0, calm: () => false } as unknown as Tools, said: string[] = [];
  const all: [string, ReturnType<typeof walk>, number][] = [["land", land, 25]]; for (const [name, make, least] of [["fire", fire, 120], ["market", market, 18], ["soil", soil, 40], ["tent", tent, 60]] as [string, (t: Tools) => Work<Corner>, number][]) all.push([name, walk(make(t)), least]);
  for (const [name, w, least] of all) { said.push(`${name} ${w.steps}`); assert.ok(w.steps >= least, `${name} is built in ${w.steps} steps, ${least} at least`); assert.ok(w.most <= Math.max(5200, w.all * 0.17), `one step of ${name} lays ${w.most} points of ${w.all}`); }
});

test("what follows later is made ready before it is shown, and nothing of it is missing", () => {
  const land = atOnce(Land.make(stage.light, stage.air)), whole = new Land(stage.light, stage.air), count = (l: Land) => { let n = 0; l.group.traverse((q) => { const g = (q as Mesh).geometry; if (g) n += g.getAttribute("position").count; }); return n; };
  warmed.length = 0; assert.ok(count(land) < count(whole)); const seen: boolean[] = []; for (const _ of land.rest(warm)) if (warmed.length) seen.push(warmed.at(-1)!.visible); assert.equal(count(land), count(whole)); assert.ok(warmed.length >= 3); assert.equal(seen[0], false, "it was shown before the card had it"); land.see(0, 0.5, 40); assert.ok(warmed.every((g) => g.visible));
  const t = { stage, land, wide: () => false, low: () => 0, calm: () => false } as unknown as Tools, camp = atOnce(tent(t)) as Corner & { stops: Map<string, { g: Object3D }> }, before = camp.stops.size; warmed.length = 0;
  const work = camp.rest!(warm); for (let i = 0; i < 9; i++) work.next(); camp.shot(ROW.at(-1)!); /* somebody goes to the last one while the third is being built */ assert.ok(camp.stops.has(ROW.at(-1)!)); atOnce(work);
  assert.equal(camp.stops.size, ROW.length); assert.ok(before < ROW.length); for (const s of camp.stops.values()) assert.ok(s.g.visible); assert.ok(warmed.length >= ROW.length - before - 1);
});
