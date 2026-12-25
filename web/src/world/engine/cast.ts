/** Fetches bodies and movements, each of them once however many people wear them. */
import { ART } from "./art";
import { Body, bytes, picture, type BodyName } from "./body";
import { Moves } from "./moves";

let moves: Promise<Moves> | null = null;
const bodies = new Map<BodyName, Promise<Body>>();
/** A failed fetch is forgotten, so the next asking tries again. */
export function theMoves(): Promise<Moves> { return (moves ??= bytes(ART.moves).then((b) => new Moves(b)).catch((e) => { moves = null; throw e; })); }
export function theBody(name: BodyName): Promise<Body> {
  let b = bodies.get(name);
  if (!b) { const a = ART[name]; b = Promise.all([bytes(a.shape), picture(a.paint, true), picture(a.parts, false), theMoves()]).then(([s, p, q, m]) => new Body(name, s, p, q, m)).catch((e) => { bodies.delete(name); throw e; }); bodies.set(name, b); }
  return b;
}
