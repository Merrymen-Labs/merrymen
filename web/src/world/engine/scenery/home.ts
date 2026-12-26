/** HOME: he stands on the path and the whole land is behind him. */
import { Group, Vector3, type Object3D } from "three";
import type { Pose } from "../api";
import type { Corner, Stand, Tools } from "../corner";
import type { Mood } from "../face";
import type { Move } from "../moves";
import type { Shot } from "../stage";
import { ground } from "./land";

/** How each state of his account looks when nothing happens. */
export const POSES: Record<Pose, { does: Move; mood?: Mood; once?: Move; sees?: [number, number, number] }> = {
  you: { does: "idle" }, up: { does: "idle", mood: "glad" }, wait: { does: "idle", mood: "wonder" }, think: { does: "think", mood: "think" }, talk: { does: "talk", mood: "bright" }, listen: { does: "listen", mood: "wonder" },
  fold: { does: "fold", mood: "firm" }, gate: { does: "fold", mood: "calm" }, wall: { does: "lean", mood: "calm" }, belt: { does: "idle", mood: "worry" }, bow: { does: "fold", mood: "firm" }, lantern: { does: "lantern", mood: "worry" }, dark: { does: "lantern", mood: "sad" },
  bag: { does: "idle", mood: "worry", once: "palms" }, count: { does: "sit", mood: "think", sees: [0.05, 0, 0.7] }, sit: { does: "sit", mood: "calm" }, asleep: { does: "sit", mood: "sleep", sees: [0, -0.2, 0.7] }, shade: { does: "idle", mood: "wonder", once: "peer" },
  shrug: { does: "idle", mood: "worry", once: "palms" }, empty: { does: "idle", mood: "sad", once: "palms" }, sky: { does: "idle", mood: "wonder", sees: [1.6, 3.4, 1.4] }, stone: { does: "idle", mood: "wonder" },
};

export class Home implements Corner {
  readonly group = new Group(); readonly box = { x: 0, y: 0.8, w: 3.4, h: 2.4 };
  readonly points = new Map<string, Object3D | Vector3>(); readonly touch = new Map<string, { at: Object3D | Vector3; r: number }>();
  constructor(private readonly t: Tools) { for (const s of t.land.spots) { this.points.set(s.id, s.at); this.touch.set(s.id, { at: s.at, r: s.r }); } }
  /** He fills the room between the words in the sky and the hill, with his boots just above it, and is never small nor a giant. */
  shot(spot: string): Shot {
    const { w, h } = this.t.stage.goal, wide = this.t.wide(), feet = h - 15, tall = Math.min(312, Math.max(148, (feet - Math.max(this.t.stage.words, h * 0.36) - 5) / 1.09));
    if (spot === "glass") return wide ? { at: [0, 0.5, 0], tall: h / 372, pitch: 0.09, low: 0.8, eager: 6 } : { at: [0, 0.5, 0], tall: h / 276, pitch: 0.085, low: Math.min(0.94, 1 - 154 / h + 0.17), eager: 6 };
    if (spot === "talk") return wide ? { at: [0, 0.62, 0], tall: h / 560, pitch: 0.06, low: 0.6 } : this.bust(h);
    // Where he is played with he stands large and near, with room over his head to be lifted into.
    if (spot === "play") return wide ? this.whole(h, 420, 52, 0.075) : { at: [0, 0.5, 0], tall: h / Math.min(330, h * 0.6), pitch: 0.075, low: 1 - (22 + Math.min(330, h * 0.6) / 2) / h };
    if (wide) return this.whole(h, Math.max(372, w / 5.16), Math.min(64, h * 0.13), 0.09);
    // In a low window the number has no room over him: he stands beside it, under the rope; in a very low one between the lantern and the rope. (frame.css has the same sums for the first picture.)
    const low = this.t.low(); if (low) { const by = Math.min(312, Math.max(low === 2 ? 120 : 150, (feet - (low === 2 ? 14 : 82)) / 1.09)); return { at: [0, 0.5, 0], tall: h / by, pitch: 0.085, low: (feet - by / 2) / h, side: low === 2 ? 0.59 : 0.7 }; }
    return { at: [0, 0.5, 0], tall: h / tall, pitch: 0.085, low: (feet - tall / 2) / h };
  }
  /** On a wide window: this large (and larger where the window is wider than the painted picture that stood there first), or as large as leaves his hood inside a picture that is not high. */
  private whole(h: number, most: number, foot: number, pitch: number): Shot { const u = Math.min(most, (h - foot - 14) / 1.09); return { at: [0, 0.5, 0], tall: h / u, pitch, low: 1 - (foot + u / 2) / h }; }
  /** He listens: from his chest to the tip of his hood, never cut off at the top, however little room there is. */
  private bust(h: number): Shot { const u = Math.min(400, (h - 14) / 0.54), y = Math.max(h - 118, 0) - 0.41 * u < 14 ? 14 + 0.41 * u : h - 118; return { at: [0, 0.68, 0], tall: h / u, pitch: 0.05, low: y / h }; }
  stand(): Stand { return { at: [0, 0.5 + ground(0, 0), 0], yaw: 0.3, does: "idle" }; }
  step() { /* the land moves by itself */ }
}
