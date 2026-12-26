/** The characters' own files, read by our own decoder: it has to give what the reference decoder gives, to the last bit, and refuse what is not ours. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { file, NAMES } from "./test-body";
import { open, unpackPoints, unpackTriangles } from "./unpack";

type Notes = { nv: number; nvLite: number; ni: number; niLite: number; s: [number, number][] };
const FILES = NAMES.flatMap((n) => [`${n}.bin`, `${n}-lite.bin`]), STRIDE = 24;

test("points and triangles come out of all six bodies as the reference decoder has them", async () => {
  await MeshoptDecoder.ready;
  for (const name of FILES) {
    const { notes: n, from, bytes } = open<Notes>(file(name), "BOD1"), part = (i: number) => bytes.slice(from + n.s[i]![0], from + n.s[i]![0] + n.s[i]![1]);
    const mine = unpackPoints(part(0), n.nv, STRIDE), theirs = new Uint8Array(n.nv * STRIDE); MeshoptDecoder.decodeVertexBuffer(theirs, n.nv, STRIDE, part(0)); assert.deepEqual(Buffer.from(mine.buffer), Buffer.from(theirs.buffer), `${name}: points`);
    for (const [i, count] of [[1, n.ni], [2, n.niLite]] as const) {
      const src = part(i); if (!src.length) { assert.equal(i, 1, `${name}: only a light file goes without the whole shape`); continue; }
      const got = unpackTriangles(src, count), want = new Uint8Array(count * 4); MeshoptDecoder.decodeIndexBuffer(want, count, 4, src); assert.deepEqual(Buffer.from(got.buffer), Buffer.from(want.buffer), `${name}: triangles ${i}`);
      let most = 0; for (const p of got) most = Math.max(most, p); assert.ok(most < n.nv, `${name}: no triangle asks for a point that is not there`);
    }
  }
});

test("a file that is not ours is refused at once, not drawn as a heap of splinters", () => {
  const body = file("robin.bin"), moves = file("moves.bin");
  assert.throws(() => open(moves, "BOD1"), /expected BOD1, found MOV1/); assert.throws(() => open(body, "MOV1"), /expected MOV1/);
  // What a server sends in place of a file it does not have.
  assert.throws(() => open(new TextEncoder().encode("<!doctype html><title>404</title>").buffer as ArrayBuffer, "BOD1"), /expected BOD1/);
  assert.throws(() => unpackPoints(new Uint8Array(64), 1, STRIDE), /not a packing/); assert.throws(() => unpackTriangles(new Uint8Array(64), 3), /not a packing/);
});
