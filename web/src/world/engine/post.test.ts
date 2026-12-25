/** What the country needs is asked for before anything can draw it: once, in the size this window needs, and again if it got lost. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { WIDE } from "./api";
import { ART } from "./art";
import { bytes, filesOf, points, soon } from "./post";

const g = globalThis as { window?: unknown; fetch: unknown; createImageBitmap?: unknown }, asked: string[] = []; let lost = new Set<string>(), broken = false;
const width = (w: number) => { g.window = { innerWidth: w }; };
beforeEach(() => { asked.length = 0; lost = new Set(); broken = false; width(390); g.createImageBitmap = async (b: { url: string }) => { if (broken) throw new Error("not in this browser"); return { pic: b.url }; }; });
g.fetch = async (url: string) => { asked.push(url); if (lost.delete(url)) throw new Error("the line was cut"); return { ok: true, arrayBuffer: async () => url, blob: async () => ({ url }) }; };
const tick = () => new Promise((ok) => setTimeout(ok, 5));

test("a phone is sent the light body and paint at half the side, a wide window the whole of both", () => {
  assert.deepEqual(filesOf("wren", true), { shape: ART.wren.lite, paint: ART.wren.small, parts: ART.wren.parts }); assert.deepEqual(filesOf("wren", false), { shape: ART.wren.shape, paint: ART.wren.small, parts: ART.wren.parts });
  width(WIDE); assert.deepEqual(filesOf("wren", false), { shape: ART.wren.shape, paint: ART.wren.paint, parts: ART.wren.parts });
});

test("what was asked for early is on the line once, whoever takes it and whenever", async () => {
  soon("robin"); soon("robin"); assert.deepEqual([...asked].sort(), [ART.moves, ART.robin.lite, ART.robin.parts, ART.robin.small].sort());
  assert.equal(await bytes(ART.robin.lite), ART.robin.lite); assert.deepEqual(await points(ART.robin.small), { pic: ART.robin.small }); assert.deepEqual(await points(ART.robin.parts), { pic: ART.robin.parts }); assert.equal(await bytes(ART.moves), ART.moves); assert.equal(asked.length, 4);
  await bytes(ART.moves); assert.equal(asked.length, 5, "handed over once: whoever comes later asks for themselves");
});

test("a file that got lost on the way is asked for again, and nobody hears of it before they need it", async () => {
  lost.add(ART.john.lite); soon("john"); await tick(); assert.equal(await bytes(ART.john.lite), ART.john.lite); assert.equal(asked.filter((u) => u === ART.john.lite).length, 2);
  for (const u of [ART.john.small, ART.john.parts]) await points(u); await bytes(ART.moves);
});

test("a browser that cannot unpack a picture beside the page shows it all the same", async () => {
  class Slow { onload: (() => void) | null = null; onerror: (() => void) | null = null; decoding = ""; private at = ""; set src(u: string) { this.at = u; setTimeout(() => this.onload?.(), 0); } get src() { return this.at; } } (globalThis as { Image?: unknown }).Image = Slow;
  broken = true; assert.equal(((await points(ART.john.parts)) as unknown as Slow).src, ART.john.parts); delete g.createImageBitmap; assert.equal(((await points(ART.john.parts)) as unknown as Slow).src, ART.john.parts);
});
