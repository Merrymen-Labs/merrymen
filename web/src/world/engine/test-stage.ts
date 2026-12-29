/** FOR TESTS ONLY. The real stage without its canvas: its camera, its light and its sums, and the place at Home where he stands. */
import { PerspectiveCamera, Scene, Vector3 } from "three";
import type { Actor } from "./actor";
import { Light } from "./ink";
import { Air } from "./paper";
import { ground } from "./scenery/land";
import { Stage } from "./stage";
import { Spring } from "./turn";

export const HOME = new Vector3(0, 0.5 + ground(0, 0), 0), YAW = 0.3;
export function bareStage(w: number, h: number): Stage {
  const s = Object.create(Stage.prototype) as Record<string, unknown>, on = (o: Record<string, number>, k: number) => Object.fromEntries(Object.entries(o).map(([n, v]) => [n, new Spring(v, v, k)]));
  Object.assign(s, { scene: new Scene(), cam: new PerspectiveCamera(28, 1, 0.05, 120), light: new Light(), air: new Air(), words: 0, strip: null, shakeBy: 0, clock: 0, s: on({ x: 0, y: 0.5, z: 0, tall: 1.8, yaw: 0, pitch: 0.13, low: 0.5, side: 0.5, roll: 0 }, 5), r: on({ x: 0, y: 0, w, h }, 9) }); return s as unknown as Stage;
}
/** What nobody outside needs to know of him: every small bend, where his hands are sent, and where each joint is. */
export type Inside = { bends: Map<string, Record<"x" | "y" | "z", Spring>>; reach: Record<"L" | "R", { at: Vector3; w: Spring }>; hold: Record<"L" | "R", Spring>; wp: Float32Array; at: Record<string, number> };
export const inside = (me: Actor) => me as unknown as Inside;
export const jointOf = (me: Actor, bone: string) => { const s = inside(me), i = s.at[bone]; if (i === undefined) throw new Error(`no bone called ${bone}`); return me.root.localToWorld(new Vector3().fromArray(s.wp, i * 3)); };
