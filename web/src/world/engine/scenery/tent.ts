/** HIS TENT: everything about him that can be changed. */
import { Group, Vector3, type Object3D } from "three";
import type { Corner, Stand, Tools } from "../corner";
import type { Shot } from "../stage";
import { ground } from "./land";

class Tent implements Corner {
  readonly group = new Group(); readonly box = { x: 9, y: 0.5, w: 4, h: 2.6 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  constructor(private readonly t: Tools) {}
  shot(): Shot { return { at: [9, 0.5, 0], tall: this.t.wide() ? 2.4 : 1.9, pitch: 0.09 }; }
  stand(): Stand { return { at: [9, 0.5 + ground(9, 0), 0], yaw: 0.3, does: "idle" }; }
  step() { /* nothing moves yet */ }
}
export const make = (t: Tools): Corner => new Tent(t);
void ground;
