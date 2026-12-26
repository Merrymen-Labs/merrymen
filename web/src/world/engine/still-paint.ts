/**
 * PAINTS ONE PERSON OF THE PAINTED WORLD. Somebody gets their body, their clothes and their face as in the drawn world,
 * takes up one moment of a movement, and the easel (`easel.ts`) makes a picture of it in the light of that corner. Then
 * the body goes away again and the picture stays.
 */
import { Color, Scene, Vector3, type Object3D, type WebGLRenderer } from "three";
import { drawn, lookOf } from "../look";
import type { Act, Pose } from "./api";
import { Actor, faceLines } from "./actor";
import { theBody } from "./cast";
import { easel, pageReader, type Painting, type Reader } from "./easel";
import { specks, type Speck } from "./easel-air";
import { Light } from "./ink";
import { Keep } from "./keep";
import { Air } from "./paper";
import type { Stage } from "./stage";
import { actOut, openHands } from "./still-acts";
import type { Folk } from "./still-folk";
import { lensOf, spotIn } from "./still-view";
import { EVENINGS, STILLS, type Still, type StillName } from "./stills";

/** A picture and where it lies in the empty one, in the empty one's own numbers. */
export type Sheet = { pic: HTMLCanvasElement; x: number; y: number; w: number; h: number };
export type Layer = {
  who: Sheet | null; /** Their shade on the ground. */ under: Sheet | null; /** What flies behind them, and before them. */ behind: Speck[]; before: Speck[];
  /** Real points for one of the empty picture's. */ fine: number; far: number; /** Where head, chest and hand are, and what an act shows. */ points: Map<string, Vector3>;
};
/** The body asks a graphics card to mix its dyes and is answered politely; the easel mixes them itself. */
const nobody = { autoClear: true, getRenderTarget: () => null, setRenderTarget() {}, render() {}, clear() {}, getClearColor: (c: Color) => c, getClearAlpha: () => 0, setClearColor() {} } as unknown as WebGLRenderer;

let reader: Reader | null = null;
/** The evening of a corner, or the fire's own light on whoever sits by it (`shine` in `scenery/fire.ts`). */
function lightOf(s: Still, fire?: readonly [number, number, number]): Light {
  const l = new Light(), u = l.u, e = EVENINGS[s.light]!; u.uSun.value.set(...e.sun); u.uLit.value.setRGB(...e.lit); u.uShade.value.setRGB(...e.shade); u.uRimTo.value.set(...e.to).normalize(); u.uRim.value.setRGB(...e.rim); u.uInk.value.setRGB(0.0103, 0.0052, 0.0144);
  if (fire) { const [dx, dz, b] = fire, d = Math.hypot(dx, dz) || 1; u.uSun.value.set((dx / d) * 0.8, 0.32, (dz / d) * 0.8 + 0.66).normalize(); u.uLit.value.setRGB(1.34 * b + 0.05, 1.02 * b + 0.05, 0.7 * b + 0.1); u.uShade.value.setRGB(0.5, 0.33, 0.6); u.uRimTo.value.set((-dx / d) * 0.7, 0.45, -0.6).normalize(); u.uRim.value.set("#a78bff"); u.uInk.value.set("#150c1f"); }
  return l;
}
function airOf(s: Still): Air { const a = new Air(), e = EVENINGS[s.light]!; a.u.uBack.value.set(...e.back).normalize(); a.u.uBackCol.value.setRGB(...e.glow); a.u.uLamp.value.set(...s.lamp); a.u.uLampCol.value.setRGB(...e.lamp); return a; }

const sheet = (p: Painting, fine: number, k = 1): Sheet => { const pic = document.createElement("canvas"); pic.width = p.w; pic.height = p.h; pic.getContext("2d")!.putImageData(new ImageData(p.d, p.w, p.h), 0, 0); return { pic, x: p.x / fine, y: p.y / fine, w: (p.w * k) / fine, h: (p.h * k) / fine }; };
export type Wish = {
  name: StillName; folk: Folk; /** Real points for one of the empty picture's, and the part of it anybody sees. */ fine: number; /** Real points for one of the page. */ pen: number; within?: { x: number; y: number; w: number; h: number };
  /** At Home: what they have with them in this state, or what has just happened. */ pose?: Pose; act?: Act; wide?: boolean; /** The land has lost its colour. */ grey?: boolean;
};
/** Works in short turns; ends with the picture, or with nothing when a body did not arrive. */
export async function paintOne(w: Wish): Promise<Generator<void, Layer>> {
  const d = drawn(w.folk.look ?? lookOf("")), body = await theBody(d.body, true), guest = w.act?.from ? drawn(w.act.from.look) : null, second = guest ? await theBody(guest.body, true) : null; return work(w, d, body, guest, second);
}
type Dressed = ReturnType<typeof drawn>;
function* work(w: Wish, d: Dressed, body: Awaited<ReturnType<typeof theBody>>, g: Dressed | null, gBody: Awaited<ReturnType<typeof theBody>> | null): Generator<void, Layer> {
  const s: Still = STILLS[w.name], f = w.folk, light = lightOf(s, f.fire), air = airOf(s), cam = lensOf(w.name), page = { w: s.w, h: s.h, ratio: w.fine }, gone: (() => void)[] = [], read = (reader ??= pageReader()); if (w.grey) air.u.uGrey.value = 1;
  const dress = (q: Dressed, b: typeof body, small: boolean): Actor => { const a = new Actor(nobody, b, { body: q.body, dyes: q.dyes, face: q.face, worn: q.worn } as ConstructorParameters<typeof Actor>[2], light, { lite: true, face: small ? 256 : 512, seed: (f.look?.seed ?? 1) % 97 }); a.headSize = 1.34; a.wind.set(f.fire ? 0.45 : 0.7, 0, 0.1); gone.push(() => a.dispose()); return a; };
  try {
    const unit = spotIn(w.name, ...f.at).unit * w.fine, me = dress(d, body, unit < 420), scene = new Scene(); me.root.position.set(...f.at); me.root.rotation.y = f.yaw; scene.add(me.root); yield;
    me.face.weight = f.small ? 1.35 : faceLines((0.16 * unit) / w.pen); void me.play("idle", { soft: 0.01 }); me.still(); me.step(0.016); yield;
    if (f.open && !w.act) openHands(me, f.mood); else { void me.play(f.does, { soft: 0.01, again: true }); me.feel(f.mood); } me.lookAt(f.sees ? new Vector3(...f.sees) : cam.position); if (/^(talk|sitTalk)$/.test(f.does)) me.face.say.to = 0.7;
    const go = function* (secs: number, also?: (dt: number) => void): Generator<void, void> { for (let i = 0; i < secs * 60; i++) { me.step(1 / 60); also?.(1 / 60); if (i % 6 === 5) yield; } };
    yield* go(f.t); const things: Object3D[] = [], points = new Map<string, Vector3>(); let other: Actor | null = null;
    if (w.act) { if (g && gBody) other = dress(g, gBody, false); const shown = actOut(w.act, { me, guest: other, light, air, scene, cam, wide: !!w.wide }); gone.push(shown.gone); yield* go(shown.secs, shown.step); shown.set(); things.push(...shown.things); for (const [id, p] of shown.points) points.set(id, p); }
    else if (w.pose) { const keep = new Keep({ light, air, scene } as unknown as Stage, me); keep.set(w.pose); gone.push(() => keep.clear()); yield* go(0.9, (dt) => keep.step(dt)); scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.parent === scene && o !== me.root) things.push(o); }); }
    me.settle(); me.step(0); scene.updateMatrixWorld(true); yield;
    for (const [id, q] of [["me", me.head], ["me:chest", me.chest], ["me:hand", me.grip.R]] as const) points.set(id, q.getWorldPosition(new Vector3()));
    const floor = f.at[1] - 0.5 + 0.005, order = { cam, light, page, read, pen: w.pen, ...(w.within ? { within: w.within } : {}) }, p = yield* easel({ ...order, who: me, dyes: d.dyes, things, ...(f.fire ? {} : { floor }) }), q = other && g ? yield* easel({ ...order, who: other, dyes: g.dyes, floor }) : null;
    const both = p && q ? join(p, q) : p, home = cam.position.distanceTo(me.root.position), all = specks({ cam, page }, [me.root, ...things, ...(other ? [other.root] : [])]);
    const layer: Layer = { who: both ? sheet(both, w.fine) : null, under: both?.under ? sheet(both.under, w.fine, both.under.k) : null, behind: all.filter((x) => x.far > home), before: all.filter((x) => x.far <= home), fine: w.fine, far: home, points };
    if (q?.under && layer.under && p?.under) { const a = layer.under, b = sheet(q.under, w.fine, q.under.k), x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), c = document.createElement("canvas"), r = (w.fine / 2) as number; c.width = Math.ceil((Math.max(a.x + a.w, b.x + b.w) - x) * r); c.height = Math.ceil((Math.max(a.y + a.h, b.y + b.h) - y) * r); const pen = c.getContext("2d")!; for (const l of [a, b]) pen.drawImage(l.pic, (l.x - x) * r, (l.y - y) * r); layer.under = { pic: c, x, y, w: c.width / r, h: c.height / r }; }
    return layer;
  } finally { for (const x of gone.reverse()) x(); }
}
/** Two people in one picture: whoever was painted second stands behind. */
function join(a: Painting, b: Painting): Painting {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.max(a.x + a.w, b.x + b.w) - x, h = Math.max(a.y + a.h, b.y + b.h) - y, d = new Uint8ClampedArray(w * h * 4);
  for (const p of [b, a]) for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const o = (j * p.w + i) * 4, k = p.d[o + 3]! / 255; if (!k) continue; const q = ((p.y - y + j) * w + p.x - x + i) * 4, was = (d[q + 3]! / 255) * (1 - k), all = k + was; for (let c = 0; c < 3; c++) d[q + c] = (p.d[o + c]! * k + d[q + c]! * was) / all; d[q + 3] = all * 255; }
  return { x, y, w, h, d, ...(a.under ? { under: a.under } : {}) };
}
