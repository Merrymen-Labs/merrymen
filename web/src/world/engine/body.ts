/**
 * ONE BODY: its points, its bones, its paint, and the notes our tools wrote about it.
 * Nothing here knows who is wearing it or what they are doing.
 */
import { BufferAttribute, BufferGeometry, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Texture, Vector3 } from "three";
import { Fitted, type Moves } from "./moves";
import { open, unpackPoints, unpackTriangles } from "./unpack";

export type BodyName = "robin" | "wren" | "john";
export type Chain = { b: string; p: string; k: number; d: number; g: number; r: number; tip: [number, number, number] };
type Notes = {
  nv: number; nvLite: number; ni: number; niLite: number; /** Only in a light file. */ niFar?: number; ix: 2 | 4; lo: number[]; hi: number[]; s: [number, number][];
  names: string[]; par: number[]; pos: number[][]; fix: Record<string, number[]>; ends: Record<string, number[]>;
  /** The eyes, the mouth, and the head they sit on: middle, height of the eyes, half its width, the plane of the eyes, where its sides end, the tip of the nose. */
  face: { eR: [number, number]; eL: [number, number]; m: [number, number]; chin: number; top: number; cx: number; eye: number; a: number; z: number; z0: number; nose: number };
  swing: Chain[];
  /** For each of the eight regions: its middle brightness, then its middle colour. */
  ref: [number, number, number, number][];
};
/** The order of `ref`, and of the colours a look gives. */
export const REGIONS = ["keep", "hair", "tips", "skin", "cloth", "accent", "legs", "light"] as const;

/** The triangles in a file: all of them, and the few for whoever stands small in the picture. A light file has only those, once, and the least, for whoever is not taller than a thumb. */
function shapes(file: ArrayBuffer): { n: Notes; full: BufferGeometry; lite: BufferGeometry; far: BufferGeometry } {
  const { notes: n, from, bytes } = open<Notes>(file, "BOD1"), sec = (i: number) => bytes.subarray(from + n.s[i]![0], from + n.s[i]![0] + n.s[i]![1]);
  const st = 24, pts = unpackPoints(sec(0), n.nv, st), v = new DataView(pts.buffer);
  const make = (count: number, tris: Uint32Array) => {
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = n.lo[k]! + (v.getUint16(i * st + k * 2, true) / 65535) * (n.hi[k]! - n.lo[k]!);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(p, 3));
    const nor = new Int8Array(count * 4), uv = new Uint16Array(count * 2), ji = new Uint8Array(count * 4), jw = new Uint8Array(count * 4), on = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const o = i * st;
      for (let k = 0; k < 3; k++) nor[i * 4 + k] = v.getInt8(o + 8 + k);
      on[i] = v.getInt8(o + 11) > 60 ? 255 : 0;
      uv[i * 2] = v.getUint16(o + 12, true); uv[i * 2 + 1] = v.getUint16(o + 14, true);
      for (let k = 0; k < 4; k++) { ji[i * 4 + k] = pts[o + 16 + k]!; jw[i * 4 + k] = pts[o + 20 + k]!; }
    }
    g.setAttribute("normal", new BufferAttribute(nor, 4, true));
    g.setAttribute("aFace", new BufferAttribute(on, 1, true));
    g.setAttribute("uv", new BufferAttribute(uv, 2, true));
    g.setAttribute("skinIndex", new BufferAttribute(ji, 4, false));
    g.setAttribute("skinWeight", new BufferAttribute(jw, 4, true));
    g.setIndex(new BufferAttribute(count < 65536 ? new Uint16Array(tris) : tris, 1));
    g.computeBoundingSphere();
    return g;
  };
  const lite = make(n.nvLite, unpackTriangles(sec(2), n.niLite)), once = n.nv === n.nvLite && n.ni === n.niLite;
  // The least of them stand on the same points, so the card keeps those once.
  const least = () => { const g = new BufferGeometry(); for (const k in lite.attributes) g.setAttribute(k, lite.getAttribute(k)); g.setIndex(new BufferAttribute(new Uint16Array(unpackTriangles(sec(3), n.niFar!)), 1)); g.boundingSphere = lite.boundingSphere; return g; };
  return { n, lite, full: once ? lite : make(n.nv, unpackTriangles(sec(1), n.ni)), far: n.niFar ? least() : lite };
}

export class Body {
  readonly names: string[];
  readonly par: number[];
  /** Where every joint rests, three numbers each. */
  readonly pos: Float32Array;
  readonly index = new Map<string, number>();
  readonly face: Notes["face"];
  readonly swing: Chain[];
  readonly ref: Notes["ref"];
  /** The same as `lite` until the whole of it has been fetched. */
  full: BufferGeometry;
  readonly lite: BufferGeometry;
  /** For whoever sits at the fire of a phone: a third of `lite`. The same as that where the file has none. */
  readonly far: BufferGeometry;
  readonly fitted: Fitted;
  /** The length of a leg: movements are written in legs. */
  readonly leg: number;
  /** Which of this body's bones each bone of the library is. */
  readonly map: number[];

  constructor(readonly name: BodyName, file: ArrayBuffer, /** Larger once a wide window has asked for it. */ public paint: Texture, readonly parts: Texture, readonly moves: Moves) {
    const { n, full, lite, far } = shapes(file); this.full = full; this.lite = lite; this.far = far;
    this.names = n.names; this.par = n.par; this.face = n.face; this.swing = n.swing; this.ref = n.ref;
    this.pos = new Float32Array(n.pos.flat());
    n.names.forEach((x, i) => this.index.set(x, i));
    const len = (a: string, b: string) => new Vector3(...n.pos[this.index.get(a)!]!).distanceTo(new Vector3(...n.pos[this.index.get(b)!]!));
    this.leg = len("thighL", "shinL") + len("shinL", "footL");
    this.map = moves.bones.map((b) => this.index.get(b) ?? -1);
    const fix = (b: string | undefined) => (b && n.fix[b] ? new Float32Array(n.fix[b]!) : null);
    this.fitted = new Fitted(moves, moves.bones.map((b) => fix(b)), moves.bones.map((b) => fix(n.names[n.par[this.index.get(b)!]!])), this.leg);
  }
  /** Takes the whole shape from its file, where only the light one was here so far. */
  grow(file: ArrayBuffer): this { if (this.full === this.lite) this.full = shapes(file).full; return this; }
  at(bone: string): number { const i = this.index.get(bone); if (i === undefined) throw new Error(`${this.name} has no bone called ${bone}`); return i; }
}

/** Paint, or the map of its parts, as the graphics card takes it. */
export function sheet(im: ImageBitmap | HTMLImageElement, colour: boolean): Texture {
  const t = new Texture(im); t.flipY = false; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = colour ? 4 : 1; if (colour) t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t;
}
