/**
 * WHAT HE HAS WITH HIM WHILE A STATE LASTS: a lantern that burns low because the permission is running out, the bow on
 * his back because he buys nothing more today, a gate because he is not let through yet. It stays as long as the state
 * does and is gone with it. The sentence below says the same in words.
 */
import { Group, Mesh, Vector3 } from "three";
import type { Actor } from "./actor";
import type { Pose } from "./api";
import { glow, inkLine, paint } from "./paper";
import { bow, gate, lamp, stump, wall } from "./props";
import { ground } from "./scenery/land";
import { Shape } from "./shape";
import type { Stage } from "./stage";
import { Spring } from "./turn";

const V = new Vector3(), much = (m: Mesh) => (m.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch;
const SITS = new Set<Pose>(["sit", "count", "asleep"]);
/** Where his seat comes down, from the middle of him: x, how high, z. */
export const SEAT = [-0.06, 0.27, -0.2] as const;
/** A stump comes up under him when he wants to sit, as a stage hand would push it there. */
export const seat = () => stump(new Shape(0.004), { h: SEAT[1], r: 0.15 });
export class Keep {
  private pose: Pose = "you"; private things: Group[] = []; private lights: { on: Mesh; fire: Mesh } | null = null; private swing = 0; private t = 0; private readonly up = new Spring(0, 0, 9, 0.8); private readonly gone: (() => void)[] = [];
  constructor(private readonly stage: Stage, private readonly me: Actor) {}
  private solid(s: Shape, ink = 1.4) { const g = s.geometry(), a = new Mesh(g, paint(this.stage.light, this.stage.air, { shadow: true })), b = new Mesh(g, inkLine(this.stage.light, this.stage.air, ink)), q = new Group(); q.add(a, b); q.traverse((o) => { o.frustumCulled = false; }); this.things.push(q); this.gone.push(() => { q.removeFromParent(); g.dispose(); a.material.dispose(); b.material.dispose(); }); return q; }
  set(pose: Pose) {
    if (pose === this.pose) return; this.clear(); this.pose = pose; const { me, stage } = this, r = me.root.position; this.up.jump(0); this.up.to = 1;
    if (pose === "lantern" || pose === "dark") {
      const g = this.solid(lamp(new Shape(0.001)), 1.3); g.scale.setScalar(1.35); stage.scene.add(g); me.close("R", 0.9); this.swing = 0.7; this.gone.push(() => { me.close("R", 0); me.hand("R", null); });
      if (pose === "lantern") { const fire = glow(stage.air, "#ffe6a8", 0.12, { flicker: 0.3, hard: 5 }), on = glow(stage.air, "#ffb347", 0.42, { flicker: 0.3, hard: 1.8 }); for (const m of [on, fire]) { g.add(m); m.position.set(0, -0.182, 0.06); } this.lights = { on, fire }; }
    } else if (pose === "bow") { const g = this.solid(bow(new Shape(0.0015)), 1.3); me.chest.add(g); g.position.set(0.02, 0.02, -0.16); g.rotation.set(0, 0, 0.75); }
    else if (SITS.has(pose)) { const g = this.solid(seat(), 1.2); g.position.set(r.x + SEAT[0], -9, r.z + SEAT[2]); stage.scene.add(g); }
    else if (pose === "wall") { const g = this.solid(wall(new Shape(0.004))); g.position.set(r.x - 0.06, -9, 0.34); g.rotation.y = 0.12; stage.scene.add(g); }
    else if (pose === "gate") { const g = this.solid(gate(new Shape(0.004).down(0.78, 0, 0))); g.scale.setScalar(0.68); g.position.set(r.x - 0.54, -9, 0.36); stage.scene.add(g); }
  }
  step(dt: number) {
    if (!this.things.length) return; this.t += dt; const { me, pose } = this, r = me.root.position, k = this.up.step(dt), g = this.things[0]!;
    if (pose === "lantern" || pose === "dark") {
      me.hand("R", V.set(r.x - 0.27, r.y + 0.16, r.z + 0.16), Math.min(1, k)); me.grip.R.getWorldPosition(g.position); g.position.y -= 0.01; this.swing *= Math.exp(-dt * 0.9); g.rotation.z = Math.sin(this.t * 5.2) * (this.swing * 0.4 + 0.02);
      if (this.lights) { const low = 0.34 + 0.1 * Math.sin(this.t * 2.3) + 0.06 * Math.sin(this.t * 7.1); much(this.lights.on).value = low * k; much(this.lights.fire).value = Math.min(1, low * 1.7) * k; }
    } else if (SITS.has(pose)) g.position.y = ground(g.position.x, g.position.z) - 0.02 - 0.36 * (1 - Math.min(1, k)); else if (pose === "wall") g.position.y = r.y - 0.5 - 0.27 - 1 * (1 - Math.min(1, k)); else if (pose === "gate") g.position.y = r.y - 0.5 - 0.9 * (1 - Math.min(1, k));
  }
  clear() { for (const f of this.gone.splice(0).reverse()) f(); this.things = []; this.lights = null; this.pose = "you"; }
}
