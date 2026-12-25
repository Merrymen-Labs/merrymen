/**
 * SOMEBODY'S PICTURE, PAINTED WHERE THERE IS NO SCREEN. The body, dyes, face and worn things of the country, by the easel
 * that also paints for browsers without a graphics card, in the light of the same evening. A server has other people to
 * answer meanwhile, so all of it is done in short turns.
 *
 * Only for the server: nothing a browser loads may import this file (`server-only.test.ts`).
 */
import { Box3, Color, PerspectiveCamera, Scene, Texture, Vector3, type WebGLRenderer } from "three";
import sharp from "sharp";
import { Actor } from "../engine/actor";
import { Body, sheet as paperOf, type BodyName } from "../engine/body";
import { easel, type Painting, type Reader } from "../engine/easel";
import { specks } from "../engine/easel-air";
import type { Pix } from "../engine/easel-ink";
import type { Mood } from "../engine/face";
import { Light } from "../engine/ink";
import { Moves, type Move } from "../engine/moves";
import { cut } from "../engine/worn";
import { drawn, WORN, type Look } from "../look";
import { artFile, artPoints, pointsOf } from "./art-files";
import { Pen, Sheet } from "./pen";

/** The evening over Home, as `EVENINGS` in `engine/stills.ts` has it (a test holds the two together). */
export const EVENING = { sun: [-0.4508, 0.6211, 0.6411], lit: [1.1, 1.04, 0.97], shade: [0.3916, 0.3095, 0.6724], to: [0.7011, 0.3505, -0.621], rim: [1, 0.4342, 0.162] } as const;
/** The body asks a graphics card to mix its dyes and is answered politely; the easel mixes them itself. */
const nobody = { autoClear: true, getRenderTarget: () => null, setRenderTarget() {}, render() {}, clear() {}, getClearColor: (c: Color) => c, getClearAlpha: () => 0, setClearColor() {} } as unknown as WebGLRenderer;

type Read = { pix?: Pix };
const texture = (pix: Pix, colour: boolean): Texture => paperOf({ pix } as unknown as ImageBitmap, colour);
const reader: Reader = (picture) => { const p = (picture as Read).pix; if (!p) throw new Error("a sheet was not read in time"); return p; };

let moves: Promise<Moves> | null = null; const bodies = new Map<BodyName, Promise<Body>>();
const theMoves = () => (moves ??= artFile("moves.bin").then((b) => new Moves(b)).catch((e) => { moves = null; throw e; }));
function theBody(name: BodyName): Promise<Body> {
  let b = bodies.get(name); if (b) return b;
  b = Promise.all([artFile(`${name}.bin`), artPoints(`${name}.webp`, 1024), artPoints(`${name}-parts.webp`, 512), theMoves()]).then(([shape, paint, parts, m]) => new Body(name, shape, texture(paint, true), texture(parts, false), m)).catch((e) => { bodies.delete(name); throw e; });
  bodies.set(name, b); return b;
}

/** What they do in their picture, in one moment of it, and how they look at us. */
export type Pose = { does: Move; at: number; mood: Mood; yaw: number; /** Small turns of single bones on top of it, in radians. */ bends?: Readonly<Record<string, readonly [number, number, number]>> };
/** A wave, with the palm to us. */
const HELLO: Pose = { does: "wave", at: 1, mood: "glad", yaw: 0.3, bends: { handR: [0, 1.3, 0] } };
/** Who has something in their hands keeps hold of it, for a hand that waves has to be empty. */
const CALM: Pose = { does: "idle", at: 0.8, mood: "glad", yaw: 0.3 };
export const poseOf = (look: Look): Pose => (look.worn.some((w) => (WORN.hand as readonly string[]).includes(w)) ? CALM : HELLO);
/** The picture they stand in, how many points of it one body height is, and where the middle of their head is meant to be. */
export type Frame = { w: number; h: number; unit: number; x: number; top: number };
/** They, and what flies behind and before them, as a drawing. */
export type Figure = Painting & { behind: string; before: string };

/** They are painted this many times larger than they are shown, so that every line on them is smooth. */
const FINER = 2;
/** Four points become one. A point nobody stands in adds no colour. */
function* half(p: Painting): Generator<void, Painting> {
  const x = p.x >> 1, y = p.y >> 1, w = ((p.x + p.w + 1) >> 1) - x, h = ((p.y + p.h + 1) >> 1) - y, d = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let r = 0, g = 0, b = 0, a = 0; for (let k = 0; k < 4; k++) { const sx = (x + i) * 2 + (k & 1) - p.x, sy = (y + j) * 2 + (k >> 1) - p.y; if (sx < 0 || sy < 0 || sx >= p.w || sy >= p.h) continue; const o = (sy * p.w + sx) * 4, s = p.d[o + 3]!; r += p.d[o]! * s; g += p.d[o + 1]! * s; b += p.d[o + 2]! * s; a += s; }
      if (a) { const o = (j * w + i) * 4; d[o] = r / a; d[o + 1] = g / a; d[o + 2] = b / a; d[o + 3] = a / 4; }
    }
    if (j % 48 === 47) yield;
  }
  return { x, y, w, h, d };
}

const FOV = 24;
/** Runs what cannot wait in short turns, and lets the server answer others in between. */
export type Turns = <T>(work: Generator<void, T>) => Promise<T>;

export async function figure(look: Look, frame: Frame, turns: Turns, pose: Pose = poseOf(look)): Promise<Figure | null> {
  const d = drawn(look), body = await theBody(d.body), sheets: Sheet[] = [];
  const light = new Light(), u = light.u, e = EVENING; u.uSun.value.set(...e.sun); u.uLit.value.setRGB(...e.lit); u.uShade.value.setRGB(...e.shade); u.uRimTo.value.set(...e.to).normalize(); u.uRim.value.setRGB(...e.rim); u.uInk.value.setRGB(0.0103, 0.0052, 0.0144);
  let me: Actor | null = null;
  try {
    const { cam, scene } = await turns(function* (): Generator<void, { cam: PerspectiveCamera; scene: Scene }> {
      // What they wear is cut out the first time that anybody wears it: each thing in a turn of its own.
      for (const w of d.worn) { cut(w, body); yield; }
      me = new Actor(nobody, body, { body: d.body, dyes: d.dyes, face: d.face, worn: d.worn }, light, { face: 512, seed: look.seed % 97, sheet: () => { const s = new Sheet(); sheets.push(s); return s as unknown as HTMLCanvasElement; } }); yield;
      const a = me, scene = new Scene(), cam = new PerspectiveCamera(FOV, frame.w / frame.h, 0.05, 60), f = 1 / Math.tan((FOV * Math.PI) / 360), far = (frame.h / 2) * f / frame.unit; a.headSize = 1.34; a.wind.set(0.7, 0, 0.1); a.root.position.set(0, 0.5, 0); a.root.rotation.y = pose.yaw; scene.add(a.root);
      // The lens slides instead of turning, so that whoever stands at the side of the picture still stands upright.
      cam.position.set(0, 0.86, far); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = 1 - (2 * frame.x) / frame.w; cam.updateMatrixWorld(true);
      const go = function* (secs: number): Generator<void, void> { for (let i = 0; i < secs * 60; i++) { a.step(1 / 60); if (i % 3 === 2) yield; } };
      void a.play("idle", { soft: 0.01 }); a.still(); a.step(0.016); void a.play(pose.does, { soft: 0.01, again: true }); a.feel(pose.mood); a.lookAt(cam.position); for (const [bone, by] of Object.entries(pose.bends ?? {})) a.bend(bone, ...by, 40); yield* go(pose.at); a.settle(); a.step(0); scene.updateMatrixWorld(true); yield;
      // How high they reach, with whatever is on their head, decides how far down they stand.
      const over = a.worn.over(new Box3()), high = Math.max(a.crown + 0.5 + 0.06, over.isEmpty() ? 0 : over.max.y), Y = (y: number) => (1 - (((y - 0.86) / far) * f)) * (frame.h / 2); const down = frame.top - Y(high); cam.projectionMatrix.elements[9] = (2 * down) / frame.h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      return { cam, scene };
    }());
    const a = me!, face = a.face.canvas as unknown as Sheet & Read; face.pix = await pointsOf(sharp(Buffer.from(face.svg))); void scene;
    const page = { w: frame.w, h: frame.h, ratio: FINER }, whole = await turns(easel({ who: a, dyes: d.dyes, cam, light, page, read: reader, paint: 1024, pen: FINER * 1.5, short: { rows: 6, triangles: 80 } })); if (!whole) return null; const p = await turns(half(whole));
    const air = specks({ cam, page: { w: frame.w, h: frame.h } }, [a.root]), home = cam.position.distanceTo(a.root.position), drawnBy = (all: typeof air, mark: string) => { const pen = new Pen(mark); for (const s of all) s.draw(pen as unknown as CanvasRenderingContext2D); return pen.drawing; };
    return { ...p, behind: drawnBy(air.filter((s) => s.far > home), "b"), before: drawnBy(air.filter((s) => s.far <= home), "a") };
  } finally { (me as Actor | null)?.dispose(); }
}
