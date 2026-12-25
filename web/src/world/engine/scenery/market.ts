/** THE MARKET: a platform high up in the oak, and its sky of lanterns. */
import { Group, Vector3, type Object3D } from "three";
import type { Corner, Stand, Tools } from "../corner";
import type { Shot } from "../stage";
import { ground } from "./land";

class Market implements Corner {
  readonly group = new Group(); readonly box = { x: 0, y: 8.6, w: 4, h: 2.6 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  constructor(private readonly t: Tools) {}
  shot(): Shot { return { at: [0, 8.6, 0], tall: this.t.wide() ? 2.4 : 1.9, pitch: 0.09 }; }
  stand(): Stand { return { at: [0, 8.5, 0], yaw: 0.3, does: "idle" }; }
  step() { /* nothing moves yet */ }
}
export const make = (t: Tools): Corner => new Market(t);
void ground;
