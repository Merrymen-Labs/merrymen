/** Fetches bodies and movements, each of them once however many people wear them. */
import { ART } from "./art";
import { Body, bytes, picture, type BodyName } from "./body";
import { Moves } from "./moves";

let moves: Promise<Moves> | null = null;
const bodies = new Map<BodyName, Promise<Body>>(), whole = new Map<BodyName, Promise<Body>>();
/** A failed fetch is forgotten, so the next asking tries again. */
export function theMoves(): Promise<Moves> { return (moves ??= bytes(ART.moves).then((b) => new Moves(b)).catch((e) => { moves = null; throw e; })); }
/**
 * A body, for as many people as have it. `lite` is for whoever stands small in the picture: a third of the triangles in a
 * third of the bytes. Whoever asks for the whole of it later gets the same body, grown.
 */
export function theBody(name: BodyName, lite = false): Promise<Body> {
  const a = ART[name], here = bodies.get(name), first = (from: string) => { const b = Promise.all([bytes(from), picture(a.paint, true), picture(a.parts, false), theMoves()]).then(([s, p, q, m]) => new Body(name, s, p, q, m)).catch((e) => { bodies.delete(name); throw e; }); bodies.set(name, b); return b; };
  if (lite) return here ?? first(a.lite);
  let w = whole.get(name);
  if (!w) { w = (here ? Promise.all([here, bytes(a.shape)]).then(([b, s]) => b.grow(s)) : first(a.shape)).catch((e) => { whole.delete(name); throw e; }); whole.set(name, w); }
  return w;
}
