/**
 * HOW A LINE FOLLOWS A FINGER. Pure. Nobody knows at first whether a finger wants to scroll or to pull, so nothing moves
 * until it says so. Then the line goes along to the left, heavier and heavier, and past a point letting go means it.
 */
export type Tug = { readonly x0: number; readonly y0: number; /** Null: not known yet. False: it scrolls, and that is none of ours. */ readonly on: boolean | null; /** Where the line is, never right of its place. */ readonly x: number; /** Letting go now means it. */ readonly far: boolean };
/** It has to go this far before we believe that it moves at all; and `FAR` to mean it. A finger that trembles there does not change its mind before `NEAR`. */
const SAYS = 9, FAR = 84, NEAR = 64, MOST = 132;
export const grab = (x: number, y: number): Tug => ({ x0: x, y0: y, on: null, x: 0, far: false });
export function drag(t: Tug, x: number, y: number): Tug {
  if (t.on === false) return t; const left = t.x0 - x, down = Math.abs(y - t.y0);
  // To the right goes the way back of many a phone, and up and down goes the page. Neither turns into a pull later on.
  if (t.on === null) { if (Math.max(Math.abs(left), down) < SAYS) return t; if (left < down * 1.3) return { ...t, on: false }; }
  return { ...t, on: true, x: left > 0 ? -MOST * (1 - Math.exp(-left / MOST)) : 0, far: left > (t.far ? NEAR : FAR) };
}
