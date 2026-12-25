/** THE BURROW: under the grass, where the money is. */
import { Group, Vector3, type Object3D } from "three";
import type { Corner, Stand, Tools } from "../corner";
import type { Shot } from "../stage";
import { ground } from "./land";

class Soil implements Corner {
  readonly group = new Group(); readonly box = { x: 0, y: -5.4, w: 4, h: 2.6 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  constructor(private readonly t: Tools) {}
  shot(): Shot { return { at: [0, -5.4, 0], tall: this.t.wide() ? 2.4 : 1.9, pitch: 0.09 }; }
  stand(): Stand { return { at: [0, -6, 0], yaw: 0.3, does: "idle" }; }
  step() { /* nothing moves yet */ }
}
export const make = (t: Tools): Corner => new Soil(t);
void ground;
