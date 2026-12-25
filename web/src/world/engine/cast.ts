/** Fetches bodies and movements, each of them once however many people wear them. */
import { wideOf } from "./api";
import { ART } from "./art";
import { Body, sheet, type BodyName } from "./body";
import { Moves } from "./moves";
import { bytes, filesOf, points } from "./post";

let moves: Promise<Moves> | null = null;
const bodies = new Map<BodyName, Promise<Body>>(), whole = new Map<BodyName, Promise<Body>>(), painted = new Map<BodyName, string>();
const paper = async (url: string, colour: boolean) => sheet(await points(url), colour);
/** A failed fetch is forgotten, so the next asking tries again. */
export function theMoves(): Promise<Moves> { return (moves ??= bytes(ART.moves).then((b) => new Moves(b)).catch((e) => { moves = null; throw e; })); }
/**
 * A body, for as many people as have it. `lite` is for whoever stands small in the picture: a third of the triangles in a
 * third of the bytes. Whoever asks for the whole of it later gets the same body, grown.
 */
export function theBody(name: BodyName, lite = false): Promise<Body> {
  const f = filesOf(name, lite), here = bodies.get(name), first = () => { painted.set(name, f.paint); const b = Promise.all([bytes(f.shape), paper(f.paint, true), paper(f.parts, false), theMoves()]).then(([s, p, q, m]) => new Body(name, s, p, q, m)).catch((e) => { bodies.delete(name); throw e; }); bodies.set(name, b); return b; };
  if (here && f.paint === ART[name].paint && painted.get(name) !== f.paint) { painted.set(name, f.paint); void Promise.all([here, paper(f.paint, true)]).then(([b, p]) => { b.paint = p; }, () => { painted.delete(name); }); } /* the window has become wide: whoever is dressed next is mixed from the large paint */
  if (lite) return here ?? first();
  let w = whole.get(name);
  if (!w) { w = (here ? Promise.all([here, bytes(f.shape)]).then(([b, s]) => b.grow(s)) : first()).catch((e) => { whole.delete(name); throw e; }); whole.set(name, w); }
  return w;
}
/** Before somebody steps into the picture: as much of them as this window will show. On a phone that is the light one, a third of the bytes. */
export const bodyAhead = (name: BodyName): Promise<Body> => theBody(name, !wideOf());
