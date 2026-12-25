/**
 * A CORNER OF THE COUNTRY: the fire, the market up in the oak, the burrow, his tent. Each draws itself into its own
 * group, says how it wants to be looked at and where he stands in it, and is only drawn while it can be seen.
 */
import type { Group, Object3D, Vector3 } from "three";
import type { Actor } from "./actor";
import type { Work } from "./chores";
import type { Facts, Low, Seat } from "./api";
import type { Mood } from "./face";
import type { Move } from "./moves";
import type { Shot, Stage } from "./stage";
import type { Land } from "./scenery/land";

export type Stand = { at: [number, number, number]; /** Which way he faces: 0 looks at you, positive turns him to your right. */ yaw: number; does: Move; mood?: Mood; /** What he looks at; you, if nothing is said. */ sees?: Vector3 | null };
export type Tools = { stage: Stage; land: Land; /** The piece of the window is broader than it is high. */ wide: () => boolean; low: () => Low; calm: () => boolean; /** How far open the mouth is of whoever is heard now, 0 to 1. Below 0: nobody is heard. */ heard?: () => number };

export interface Corner {
  readonly group: Group;
  /** Where it lies, so that the camera can tell what it sees: middle and half its width and height. */
  readonly box: { x: number; y: number; w: number; h: number };
  shot(spot: string): Shot;
  stand(spot: string): Stand;
  /** He has just arrived, or goes. `me` may be given things to hold here; they are taken back in `leave`. */
  enter?(me: Actor, spot: string): void;
  leave?(me: Actor): void;
  tell?<K extends keyof Facts>(what: K, facts: Facts[K]): void;
  step(dt: number, t: number): void;
  /** Who is here. A corner that is fetched late hears it as soon as it stands. */
  cast?(seats: Seat[]): void;
  /** A finger or a pointer is on this one: it swings, or looks up. */
  poke?(id: string): void;
  /** This one stands up and holds the coin out. */
  show?(id: string, coin: { tag: string; seed: string } | null, practice: boolean): void;
  /** He leaps and catches this one. Always ends. */
  catch?(id: string): Promise<void>;
  /** What may still follow while the picture stands. `warm` gets a piece ready to be seen before it is shown. */
  rest?(warm: (piece: Object3D) => Work<void>): Work<void>;
  /** Points the page can hang words on, by name. */
  readonly points: Map<string, Object3D | Vector3>;
  /** What a finger may touch: by name, where, how far round. */
  readonly touch: Map<string, { at: Object3D | Vector3; r: number }>;
}
