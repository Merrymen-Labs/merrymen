/**
 * WHERE THINGS STAND on the fronts of the huts, in every window. Nothing lies over a face or a digit: the number has the
 * sky only where there is room for it between the lantern and the rope. Everywhere else it is the first line of the hill,
 * right over the sentence that speaks of it, and the picture belongs to your agent, the door and what hangs on it.
 */
type Seen = { wide: boolean; w: number; h: number; wall: number };
/** A phone on its side: there is sky beside your agent, but none above. */
export const flat = (f: Seen) => !f.wide && f.h < 480;
export const numberInSky = (f: Seen) => (f.wide ? f.w - f.wall >= 700 && f.h >= 560 : flat(f));
/** So little height that the board on the door would hang before a face: it is small there, and hangs beside the door. */
export const beside = (f: Seen) => f.h < (f.wide ? 540 : 480);
/** How high the hill stands. `at` is where it stands on a phone 844 high, as `OnHill` wants to hear it. The picture is never lower than your agent is, with the head beside the date and not under it. */
export const standAt = (f: Seen, at: number) => (f.wide ? at : Math.max(at, ((flat(f) ? 200 : f.w < 360 ? 240 : 218) * 844) / f.h));
