/**
 * WHERE THE PAINTED WORLD IS LOOKED AT FROM. For a place and a window: which of the empty pictures (`stills.ts`) stands
 * there, and where on the page it lies, so that your agent is as large and as far down as in the drawn world. The sums are
 * those of its cameras (`shots.ts`), turned round: there a camera is moved, here a picture is.
 */
import { PerspectiveCamera, Vector3 } from "three";
import type { Low, PlaceId } from "./api";
import { BEFORE, DEEP, FIRE, fireShot, homeShot, MARKET, marketShot, moneyShot, SOIL, TENT_X, tentShot, type Pane } from "./shots";
import type { Shot } from "./stage";
import { STILLS, type Still, type StillName } from "./stills";

export type Box = { x: number; y: number; w: number; h: number };
export type Ask = {
  place: PlaceId; spot: string; room: Box; wide: boolean; low: Low; /** How far down the words in the sky reach. */ words: number;
  /** At the fire: how far the ring reaches to the left and to the right of it. */ ring?: readonly [number, number];
};
/** `x`, `y`: the picture's corner on the page. `k`: how many times larger it lies there than its own numbers say. In a window much wider than high it can end inside the room: there its own mirror image goes on. */
export type View = { name: StillName; still: Still; x: number; y: number; k: number };

/** Which picture, how the drawn world would look at it, and how high the ground is there. */
type Seen = readonly [StillName, Shot, number];
const has = (name: string): name is StillName => name in STILLS;
export function seenOf({ place, spot, room: { w, h }, wide, low, words, ring }: Ask): Seen {
  const g: Pane = { w, h, wide, low, words };
  if (place === "home") return [wide ? "home" : "home-s", homeShot(spot, g), 0];
  // Whatever coin it is, its land is the one that is seen; only over a list, and without any, it is their own ledge.
  if (place === "market") { const coin = spot !== "" && spot !== "list", q = marketShot(coin ? "coin" : spot, g); return coin ? ["coin", { ...q, at: [MARKET.coin, MARKET.floor, 0], low: 1 }, MARKET.floor] : ["market", q, MARKET.floor]; }
  if (place === "agents") return spot === "path" || spot === "page" || spot === "field" ? [spot, fireShot(spot, g), spot === "page" ? 0.646 : FIRE.ground] : [wide ? "fire" : "fire-s", fireShot("", g, ring), FIRE.ground];
  if (place === "money") { const at = DEEP[spot] ? spot : "", name = at ? `money-${at}` : "money"; return [has(name) ? name : "money", moneyShot(at, g), SOIL - 0.5]; }
  const glass = spot === "face" || spot === "dress", name = spot ? (glass ? "tent-mirror" : `tent-${spot}`) : "tent"; if (!spot || !has(name)) return ["tent", tentShot("", g, null), 0];
  const s: Still = STILLS[name]; return [name, tentShot(spot, g, { id: glass ? "mirror" : spot, x: TENT_X, mid: s.eye[0], him: TENT_X + BEFORE[glass ? spot : "mirror"]![0], yaw: s.turned }), 0];
}

const cams = new Map<StillName, PerspectiveCamera>(), V = new Vector3();
/** From where the empty picture was taken. */
export function lensOf(name: StillName): PerspectiveCamera {
  let c = cams.get(name); if (c) return c; const s: Still = STILLS[name], { cam } = s; c = new PerspectiveCamera(cam.fov, s.w / s.h, cam.near, 60); c.position.set(...cam.at); c.quaternion.set(...cam.turn).normalize(); const e = c.projectionMatrix.elements; e[8] = cam.shift[0]; e[9] = cam.shift[1]; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld(true); cams.set(name, c); return c;
}
export type Spot = { x: number; y: number; /** Points for one body height there. */ unit: number; /** In front of whoever looks. */ in: boolean };
/** Where a point of the country lies in a picture, in the picture's own numbers. */
export function spotIn(name: StillName, x: number, y: number, z: number): Spot {
  const c = lensOf(name), s: Still = STILLS[name], deep = -V.set(x, y, z).applyMatrix4(c.matrixWorldInverse).z; V.set(x, y, z).project(c); return { x: ((V.x + 1) / 2) * s.w, y: ((1 - V.y) / 2) * s.h, unit: ((s.h / 2) * c.projectionMatrix.elements[5]!) / Math.max(0.1, deep), in: V.z < 1 };
}
/** The same on the page. */
export function spotOn(v: View, x: number, y: number, z: number): Spot { const s = spotIn(v.name, x, y, z); return { x: v.x + s.x * v.k, y: v.y + s.y * v.k, unit: s.unit * v.k, in: s.in }; }

export function viewOf(a: Ask): View {
  const { room } = a, [slim, q, ground] = seenOf(a), u = room.h / q.tall, x = room.w * (q.side ?? 0.5), feet = room.h * (q.low ?? 0.5) + (q.at[1] - ground) * u;
  const lay = (name: StillName) => { const still: Still = STILLS[name], p = spotIn(name, ...q.at); return { name, still, p, want: u / p.unit, fill: Math.max(x / p.x, (room.w - x) / (still.w - p.x)) }; };
  // On a phone lying on its side the slim picture of Home would have to grow far too much: the broad one stands there.
  let l = lay(slim); if (slim === "home-s" && l.fill > l.want * 1.1) l = lay("home");
  // Never narrower than the room: a picture that ends beside somebody is a card, not a country. It grows about their feet, but never so far that the top of the window takes their head; what is missing then is its own mirror image.
  const { name, still, p, want, fill } = l, over = a.place === "agents" ? want * 1.04 : feet / (1.12 * p.unit), k = Math.max(want, Math.min(fill, over));
  return { name, still, x: room.x + x - p.x * k, y: room.y + room.h * (q.low ?? 0.5) + (q.at[1] - ground) * (u - k * p.unit) - p.y * k, k };
}
