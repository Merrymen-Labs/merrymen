/**
 * WHAT HAPPENED, AS ONE PICTURE: the last pose of every act in `acts.ts`, with what belongs in it. The same honesty holds:
 * the words stand on the page; two piles are only shown when both sums are proven; practice is wood; what was only sent
 * is a star and no coin.
 */
import { Mesh, Vector3, type Group, type Object3D, type PerspectiveCamera, type Scene } from "three";
import type { Actor } from "./actor";
import type { Act, ActKind } from "./api";
import { Coin } from "./coin";
import type { Mood } from "./face";
import { Stack } from "./fx";
import type { Light } from "./ink";
import { SEAT, seat } from "./keep";
import type { Move } from "./moves";
import { glow, inkLine, paint, type Air } from "./paper";
import { bow, gate, lamp, leaf, sack, wall } from "./props";
import { ground } from "./scenery/land";
import { Shape } from "./shape";

export type Set = { me: Actor; /** Who came over from the fire. */ guest: Actor | null; light: Light; air: Air; scene: Scene; cam: PerspectiveCamera; wide: boolean };
export type Shown = {
  things: Object3D[]; points: Map<string, Vector3>; /** How long until he stands as he should, and what moves with him until then. */ secs: number; step(dt: number): void;
  /** Puts everything where his hands are now. */ set(): void; gone(): void;
};
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Both hands open: there is nothing in them, and nothing to be done. */
export function openHands(me: Actor, mood: Mood) { const r = me.root.position; void me.play("palms", { soft: 0.01, again: true, from: 0.2, speed: 0.35 }); me.feel(mood); me.hand("R", V(r.x - 0.25, r.y, r.z + 0.16), 1); me.hand("L", V(r.x + 0.25, r.y, r.z + 0.16), 1); }
const SMALL: Partial<Record<ActKind, [Move, Mood, number]>> = { stopped: ["sit", "calm", 0.8], started: ["idle", "glad", 0.8], woke: ["stretch", "sleepy", 0.9], energy: ["mend", "sleepy", 0.9], kept: ["idle", "glad", 0.8], hello: ["wave", "bright", 0.42], moneyOut: ["idle", "calm", 0.8], said: ["listen", "wonder", 0.8] };

export function actOut(a: Act, s: Set): Shown {
  const { me, scene } = s, r = me.root.position.clone(); me.hand("L", null); me.hand("R", null); me.close("R", 0);
  const things: Object3D[] = [], points = new Map<string, Vector3>(), gone: (() => void)[] = [], sets: (() => void)[] = []; let secs = 0.8, step: (dt: number) => void = () => {};
  const put = <T extends Object3D>(o: T, to: Object3D = scene): T => { to.add(o); if (to === scene) things.push(o); gone.push(() => o.removeFromParent()); return o; };
  const solid = (shape: Shape, ink = 1.4): Group => { const g = shape.geometry(), fill = paint(s.light, s.air, { shadow: true }), line = inkLine(s.light, s.air, ink), q = new Mesh(g, fill) as unknown as Group; q.add(new Mesh(g, line)); gone.push(() => { g.dispose(); fill.dispose(); line.dispose(); }); return q; };
  const coin = (usd: boolean, size: number, px = 256) => { const c = new Coin(s.light, s.air, usd ? { tag: "$", seed: "usd", kind: "usd", wood: !!a.practice } : { tag: a.coin?.tag ?? "?", seed: a.coin?.seed ?? "", wood: !!a.practice }, size, px); gone.push(() => c.dispose()); return put(c.root); };
  const pose = (does: Move, mood: Mood, o: { from?: number; speed?: number } = {}) => { void me.play(does, { soft: 0.01, again: true, ...o }); me.feel(mood); }, sees = (p: Vector3 | null) => me.lookAt(p ?? s.cam.position);
  /** Between his fingertips, its face to whoever looks. */
  const holds = (c: Group, size: number, lift = 0.8, z = -0.02) => { sets.push(() => { const at = me.grip.R.getWorldPosition(V(0, 0, 0)); c.position.set(at.x, at.y + size * lift, at.z + z); c.rotation.set(-0.08, Math.atan2(s.cam.position.x - at.x, s.cam.position.z - at.z) * 0.8, 0.06, "YXZ"); }); };
  const raised = (c: Group, size: number) => { me.close("R", 0.7); me.hand("R", V(r.x - 0.225, r.y + 0.155, r.z + 0.17), 1); holds(c, size); return V(r.x - 0.225, r.y + 0.155 + size * 0.8, r.z + 0.17); };
  const lit = (much: number) => { const g = put(solid(lamp(new Shape(0.001)), 1.3)); g.scale.setScalar(1.35); me.close("R", 0.9); me.hand("R", V(r.x - 0.27, r.y + 0.17, r.z + 0.16), 1); if (much) for (const [c, size, hard, k] of [["#ffb347", 0.5, 1.8, much], ["#ffe6a8", 0.12, 5, Math.min(1, much * 1.6)]] as const) { const q = glow(s.air, c, size, { hard }); (q.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = k; q.position.set(0, -0.182, 0.06); g.add(q); } sets.push(() => { me.grip.R.getWorldPosition(g.position); g.position.y -= 0.01; }); };
  switch (a.kind) {
    case "buy": case "sell": {
      const both = a.kind === "sell" && !a.short && !a.practice && typeof a.cost === "number" && typeof a.back === "number" && a.cost > 0 && a.back >= 0;
      if (a.kind === "sell" && !a.short && !a.practice) {
        // Seen from the front his right hand is on the left: first the cost, then what came back, as one reads.
        pose("palms", "glad", { from: 0.2, speed: 0.4 }); const most = both ? Math.max(a.cost!, a.back!) : 1, hand = (x: number) => V(r.x + x, r.y + 0.13, r.z + 0.24); me.hand("R", hand(-0.2), 1); me.hand("L", hand(0.2), 1);
        const pile = (n: number, x: number, id: string) => { const p = new Stack(s.light, s.air, Math.max(1, n), { tag: "$", seed: "usd", kind: "usd" }, 0.05); put(p.root); gone.push(() => p.dispose()); p.grow(1); const side = x < 0 ? me.grip.R : me.grip.L; sets.push(() => { side.getWorldPosition(p.root.position); p.root.position.y += 0.02; p.root.position.z += 0.02; points.set(id, V(p.root.position.x, p.root.position.y + p.tall + 0.05, p.root.position.z)); }); };
        if (both) { pile(Math.round((a.cost! / most) * 13), -0.2, "act:cost"); pile(Math.round((a.back! / most) * 13), 0.2, "act:back"); } else pile(9, -0.2, "act:back"); break;
      }
      const c = coin(a.kind === "sell", 0.115); pose("idle", a.practice ? "calm" : a.kind === "buy" ? "bright" : "glad"); raised(c, 0.115); sets.push(() => { points.set("act:coin", c.position.clone()); }); break;
    }
    case "sent": {
      // It went up into the evening and nobody knows yet: a star and no coin.
      const at = V(r.x + 0.5, r.y + 0.74, 0.1), n = new Shape(0); n.plate((o) => { for (let i = 0; i <= 10; i++) { const q = (i * Math.PI) / 5, k = i % 2 ? 0.032 : 0.07, x = Math.sin(q) * k, y = Math.cos(q) * k; if (i) o.lineTo(x, y); else o.moveTo(x, y); } }, 0.012, "#ffd23c", 0.004); const g = put(solid(n, 1.3)); g.position.copy(at); g.rotation.set(0, -0.2, 0.18);
      pose("idle", "wonder"); sees(at); const light = put(glow(s.air, "#ffd27a", 0.34, { hard: 2.2 })); light.position.set(at.x, at.y, at.z - 0.02); break;
    }
    case "failed": case "dropped": { const c = coin(true, 0.085); pose("idle", "worry"); sees(raised(c, 0.085)); break; }
    case "looked": { const c = coin(false, 0.1); pose("idle", "think"); sees(raised(c, 0.1)); break; }
    case "refused": {
      const by = a.by ?? "belt";
      if (by === "wall") { const g = put(solid(wall(new Shape(0.004)))); g.position.set(r.x - 0.06, r.y - 0.77, 0.34); g.rotation.y = 0.12; pose("lean", "calm"); }
      else if (by === "gate") { const g = put(solid(gate(new Shape(0.004).down(0.78, 0, 0)))); g.scale.setScalar(0.68); g.position.set(r.x - 0.54, r.y - 0.5, 0.36); pose("fold", "calm"); }
      else if (by === "belt") {
        // The rope round his waist goes to a peg in the ground, and it is as long as he was told it may be.
        pose("ponder", "calm"); const h = new Shape(0.001), x = r.x - (s.wide ? 1.05 : 0.6), y = ground(x, 0.1); h.down(x, y, 0.1, 0, 0, 0.22).stick(0.035, 0.018, 0.2, "#8a5038", 8).up(); const from = V(r.x - 0.1, r.y - 0.02, r.z + 0.09), to = V(x, y + 0.12, 0.1); h.rope(Array.from({ length: 11 }, (_, i) => { const k = i / 10; return [from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k - Math.sin(Math.PI * k) * 0.09, from.z + (to.z - from.z) * k] as [number, number, number]; }), 0.012, "#e8b070", 7, 26); put(solid(h, 1.2));
      }
      else if (by === "nail") { const c = coin(false, 0.13), at = V(r.x + 0.24, ground(r.x + 0.24, 0.34) + 0.17, 0.34); c.position.copy(at); c.rotation.set(-0.35, 0, -0.08); const n = new Shape(0.001); n.down(0, 0, 0, 1.05, 0, 0).stick(0.014, 0.014, 0.12, "#8a8fa3", 7).down(0, 0.12, 0).stick(0.036, 0.036, 0.014, "#c4c9da", 9).up().up(); const g = put(solid(n, 1.2)); g.position.set(at.x + 0.008, at.y + 0.098, at.z); g.scale.setScalar(0.8); pose("fold", "firm"); sees(at); }
      else if (by === "bag") { openHands(me, "worry"); const l = put(solid(leaf(new Shape(0)), 1)); l.position.set(r.x + 0.14, r.y - 0.12, 0.4); l.rotation.set(0.5, 0.6, 0.6); sees(l.position); }
      else if (by === "smoke") { openHands(me, "wonder"); for (const [x, y, size, much] of [[-0.02, 0.5, 0.2, 0.34], [0.1, 0.6, 0.16, 0.3], [-0.13, 0.62, 0.14, 0.26]] as const) { const g = put(glow(s.air, "#d9c8f0", size, { hard: 0.7 })); (g.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = much; g.position.set(r.x + 0.3 + x, r.y + y - 0.12, 0.2); } }
      else { pose("peer", "wonder"); for (const [x, y, z, size] of [[-0.5, -0.36, 0.42, 0.34], [0.5, -0.32, 0.36, 0.3], [0, -0.4, 0.46, 0.32], [-0.6, 0, -0.5, 0.3], [0.6, -0.04, -0.5, 0.28]] as const) { const g = put(glow(s.air, "#c3aede", size, { hard: 0.8 })); (g.material as unknown as { uniforms: { uMuch: { value: number } } }).uniforms.uMuch.value = 0.42; g.position.set(r.x + x, r.y + y, z); } } break;
    }
    case "renewed": pose("idle", "glad"); lit(0.9); break;
    case "expiring": pose("idle", "worry"); lit(0.35); break;
    case "expired": pose("idle", "sad"); lit(0); break;
    case "moneyIn": { const g = put(solid(sack(new Shape(0.004)), 1.6)); g.scale.setScalar(s.wide ? 1 : 0.86); g.position.set(r.x - 0.43, ground(r.x - 0.43, 0.12), 0.12); pose("idle", "glad"); break; }
    case "lossStop": { const g = put(solid(bow(new Shape(0.0015)), 1.3), me.chest); g.position.set(0.02, 0.02, -0.16); g.rotation.set(0, 0, 0.75); pose("fold", "calm"); break; }
    case "said": if (s.guest) {
      // On a phone he makes room, so that nobody is cut in two by the edge.
      if (!s.wide) { me.root.position.x += 0.33; r.x += 0.33; } const g = s.guest, x = r.x - 0.76, z = r.z + 0.04; g.root.position.set(x, 0.5 + ground(x, z), z); g.root.rotation.y = 0.62; scene.add(g.root); gone.push(() => g.root.removeFromParent()); void g.play("talk", { soft: 0.01, again: true }); g.feel("bright"); g.still(); g.face.say.to = 0.7; const him = V(0, 0, 0); pose("idle", "wonder"); me.root.rotation.y -= 0.55; sees(V(x, r.y + 0.36, z)); secs = 1.1;
      step = (dt) => { g.lookAt(me.head.getWorldPosition(him)); g.step(dt); }; sets.push(() => { g.settle(); points.set("act:guest", g.head.getWorldPosition(V(0, 0, 0))); }); break;
    } // whoever could not come is only heard
    default: { const [does, mood, t] = SMALL[a.kind] ?? ["idle", "calm", 0.8]; pose(does, mood); secs = t; if (does === "sit") { const g = put(solid(seat(), 1.2)), x = r.x + SEAT[0], z = r.z + SEAT[2]; g.position.set(x, ground(x, z) - 0.02, z); } }
  }
  return { things, points, secs, step, set: () => { me.settle(); scene.updateMatrixWorld(true); for (const f of sets) f(); }, gone: () => { for (const f of gone.reverse()) f(); } };
}
