/**
 * ONLY WHAT IS IN THE PICTURE. The land is far wider than any window. Its flowers, its stones and its layers of earth are
 * each one long piece, because one piece is one order to the card; but then the card works out all of it, also the nine
 * tenths that lie beside the picture. So a long piece keeps its triangles from left to right in slices that know how much
 * room they take, and what is ordered is the run of slices the camera can see.
 */
import { Box3, Sphere, Vector3, type BufferGeometry, type Frustum, type FrustumArray, type Mesh, type Object3D } from "three";

/** Who is on which layer: 0 is seen, 1 casts a shadow, 2 is he and what he wears, for the second look at his eyes. */
export const SHADE = 1, HIM = 2;
/** Where the middle of a person is. three would work it out from every single corner, bones and all, and that takes longer than a whole picture. */
export const MIDDLE = new Sphere(new Vector3(), 0.8);

/** He and all he wears are seen by the sun and by the second camera. His line has the shape of his body: the sun would only count him twice. */
export function himself(me: { root: Object3D; line: Object3D }) { me.root.traverse((q) => { q.layers.enable(SHADE); q.layers.enable(HIM); }); me.line.layers.disable(SHADE); }

type Eye = Frustum | FrustumArray;
type Slices = { /** Where each slice begins in the list of corners, and where the last one ends. */ from: number[]; room: Box3[] };
const V = new Vector3(), B = new Box3();

/** Puts the triangles of a shape in order from left to right, `wide` units to a slice. Which of two things in one slice comes first stays as it was. */
export function slices(g: BufferGeometry, wide = 1): Slices {
  const pos = g.getAttribute("position"), ix = g.index!, n = ix.count / 3, a = ix.array, mid = new Float32Array(n); let x0 = Infinity, x1 = -Infinity;
  for (let t = 0; t < n; t++) { const x = (mid[t] = (pos.getX(a[t * 3]!) + pos.getX(a[t * 3 + 1]!) + pos.getX(a[t * 3 + 2]!)) / 3); if (x < x0) x0 = x; if (x > x1) x1 = x; }
  const many = Math.max(1, Math.ceil((x1 - x0) / wide)), of = (t: number) => Math.max(0, Math.min(many - 1, Math.floor((mid[t]! - x0) / wide))), from = new Array<number>(many + 1).fill(0), room = Array.from({ length: many }, () => new Box3());
  for (let t = 0; t < n; t++) from[of(t) + 1]! += 3; for (let s = 0; s < many; s++) from[s + 1]! += from[s]!;
  const next = from.slice(), out = a.slice(); for (let t = 0; t < n; t++) { const s = of(t), box = room[s]!; for (let k = 0; k < 3; k++) { const i = a[t * 3 + k]!; out[next[s]!] = i; next[s]!++; box.expandByPoint(V.fromBufferAttribute(pos, i)); } }
  a.set(out); ix.needsUpdate = true; return { from, room };
}

/** `edge` is how far wind and ink reach beyond the shape itself. These pieces must stand where they were built. */
export function long(all: Mesh[], o: { wide?: number; edge?: number } = {}) {
  const g = all[0]!.geometry, { from, room } = slices(g, o.wide); for (const b of room) if (!b.isEmpty()) b.expandByScalar(o.edge ?? 0.05);
  const see = (eye: Eye) => { let i = 0, j = room.length - 1; while (i <= j && !seen(eye, room[i]!)) i++; while (j > i && !seen(eye, room[j]!)) j--; if (i > j) return false; g.setDrawRange(from[i]!, from[j + 1]! - from[i]!); return true; };
  for (const m of all) { m.intersectsFrustum = see; m.frustumCulled = true; }
}
const seen = (eye: Eye, b: Box3) => !b.isEmpty() && eye.intersectsBox(b);

/** Grass, leaves and petals get their places from the card, so three cannot know how much room they take: it is told. */
export function roomy(m: Mesh, box: Box3) { m.intersectsFrustum = (eye: Eye) => eye.intersectsBox(B.copy(box).applyMatrix4(m.matrixWorld)); m.frustumCulled = true; return m; }

/** How much room a place takes, from its middle. `far`: from how far beside it anybody sees it at most, for a place that grows out of its room. */
export type Room = { x: number; y: number; w: number; h: number; far?: number };
/**
 * Whether another place comes into the picture while the camera is at `x` and looks at the height `y`; `half` is half of what
 * the window shows. A window that lies on its side shows so much that from Home it reached the wood round the fire, and that
 * wood grows far out of its room: a trunk stood in front of whoever stands at Home.
 */
export const within = (r: Room, x: number, y: number, half: number, tall: number) => Math.abs(r.x - x) < r.w + Math.min(half, r.far ?? Infinity) && Math.abs(r.y - y) < r.h + tall;
