/** What the picture of the tent has to know, in one place: the thing in front, the two locks, how far the bow is drawn, how he is turned. Whoever knows one of them tells it here; the others stay as they were. */
import type { Facts, World } from "../../engine/api";

type Tent = Facts["tent"];
let now: Tent = { front: "mirror", locks: [null, null] };
export function scene(world: Pick<World, "data">, more: Partial<Tent>): void { now = { ...now, ...more }; world.data("tent", now); }
/** Counted up each time: the bell rings, the arrow flies. */
let n = 0;
export const ring = (world: Pick<World, "data">): void => scene(world, { ring: ++n });
export const shoot = (world: Pick<World, "data">): void => scene(world, { shot: ++n, draw: null });
/** After a bow the picture is what counts: a page that was read down goes back up, so that the gate is seen opening. */
export const lookUp = (calm: boolean): void => { document.querySelector(".fhill")?.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); };
/** So much of the picture is out of sight that it has to come back first. */
export const lookedAway = (): boolean => (document.querySelector(".fhill")?.scrollTop ?? 0) > 60;
