/**
 * The painted world from end to end, on a page made of paper: the real bodies are fetched from disk, the processor paints
 * them, and every pose and everything that can happen comes out as a picture with somebody in it. And where nothing
 * arrives, the evening still stands there and nobody waits for ever.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { lookFrom } from "../look";
import type { Act, ActKind, Pose, Seat, World } from "./api";
import { Painted, type Options } from "./still";
import { MOMENTS } from "./still-folk";
import { paper, type Sheet } from "./test-body";
import { breathOf, ownLine } from "../voice/small";

const page = globalThis as unknown as Record<string, unknown>, W = 390, H = 844; let online = true, pictures = true, asked: string[] = [];
page.window = { innerWidth: W, innerHeight: H, devicePixelRatio: 1 }; page.getComputedStyle = () => ({ getPropertyValue: () => "" }); page.requestAnimationFrame = (f: () => void) => setTimeout(f, 4);
page.ImageData = class { constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {} };
page.Image = class { onload: (() => void) | null = null; onerror: (() => void) | null = null; naturalWidth = 600; naturalHeight = 400; width = 600; height = 400; decode() { return Promise.resolve(); } set src(url: string) { asked.push(url); queueMicrotask(() => { if (pictures) this.onload?.(); else this.onerror?.(); }); } };
page.fetch = async (url: string) => { asked.push(url); if (!online) throw new TypeError("offline"); const b = readFileSync(new URL(url)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
/** Every canvas of this page gives back a grey field when it is read. */
const doc = () => { paper(); const make = (page.document as { createElement: () => HTMLCanvasElement }).createElement; page.document = { createElement: () => { const c = make(), g = c.getContext("2d")!; g.getImageData = ((_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(140) })) as never; return c; } }; return make; };

const make = doc(), me = lookFrom(7), rest = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms); });
beforeEach(() => { online = pictures = true; asked = []; });
function world(o: Options = {}) { const canvas = make(), w = new Painted(canvas, { calm: () => true, ...o }); w.room({ x: 0, y: 0, w: W, h: 520 }); return { w, strokes: () => (canvas as unknown as Sheet).strokes }; }
/** Waits until as many people as that are in the picture. */
async function people(w: World, n = 1) { const all = () => (w as unknown as { shown: { all: { l: { who: { w: number; h: number } | null } }[] } | null }).shown?.all.filter((q) => q.l.who) ?? []; for (let i = 0; i < 1500 && all().length !== n; i++) await rest(4); assert.equal(all().length, n); return all().map((q) => q.l.who!); }

test("the land comes first, then whoever lives there, and what the page hangs on them finds their head", async () => {
  let ready = 0, sky = 0; const { w, strokes } = world({ onReady: () => { ready++; }, onSky: () => { sky++; } }); let told = 0; const off = w.each(() => { told++; }); w.go("home"); w.him(me, { pose: "you" });
  const early = w.headAt("me") ?? null; const [who] = await people(w); assert.equal(ready, 1); assert.ok(sky > 0 && told > 1); assert.ok(who!.h > 100 && who!.h < H); assert.ok(strokes().filter(([k]) => k === "drawImage").length >= 2, "the land and somebody in it");
  const head = w.headAt("me")!, chest = w.headAt("me:chest", { x: 0, y: 0, in: false, unit: 0 })!; assert.ok(head.in && head.x > 40 && head.x < W - 40 && head.y > 60 && head.y < 520); assert.ok(chest.y > head.y); if (early) assert.ok(Math.hypot(early.x - head.x, early.y - head.y) < head.unit * 0.5, "it was known before, near enough");
  assert.equal(w.headAt("nobody"), null); assert.equal(w.poke("tap", chest.x, chest.y), "me"); assert.equal(w.poke("tap", 3, 3), null); assert.equal(asked.filter((u) => u.endsWith("-lite.bin")).length, 1, "the light body is enough"); assert.ok(!asked.some((u) => /(robin|wren|john)\.bin$/.test(u))); off(); w.dispose();
});

test("every pose there is can be painted", async () => { const { w } = world(); w.go("home"); for (const pose of Object.keys(MOMENTS) as Pose[]) { w.him(me, { pose, grey: pose === "sit" }); await rest(0); (w as unknown as { shown: null }).shown = null; const [who] = await people(w); assert.ok(who!.w > 60 && who!.h > 90, `${pose}: ${who!.w.toFixed(0)} by ${who!.h.toFixed(0)}`); } w.dispose(); });

const coin = { tag: "PEPE", seed: "pepe" }, ACTS: Record<ActKind, Partial<Act>[]> = {
  buy: [{ coin }, { coin, practice: true }], sell: [{ coin, cost: 20, back: 34 }, { coin, back: 34 }, { coin }], sent: [{ coin }], failed: [{ coin }], dropped: [{ coin }], looked: [{ coin }], refused: (["wall", "gate", "belt", "smoke", "nail", "bag", "mist"] as const).map((by) => ({ by, coin })),
  renewed: [{}], expiring: [{}], expired: [{}], moneyIn: [{ usd: 100 }], moneyOut: [{ usd: 50 }], lossStop: [{}], stopped: [{}], started: [{}], woke: [{}], energy: [{}], kept: [{}], hello: [{}], said: [{ from: { id: "x", look: lookFrom(41) } }, {}],
} as Record<ActKind, Partial<Act>[]>;
test("whatever happens is painted as its last moment, once, and ends by itself", async () => {
  const beats: unknown[] = [], breaths: unknown[] = [], lines: unknown[] = [], { w } = world({ onBeat: (b) => { (b.kind === "voice" ? breaths : b.kind === "line" ? lines : beats).push(b); } }); w.go("home"); w.him(me, { pose: "you" }); await people(w); let n = 0;
  for (const [kind, all] of Object.entries(ACTS)) for (const a of all) {
    (w as unknown as { shown: null }).shown = null; breaths.length = lines.length = 0; const before = beats.length, act: Act = { key: `k${n++}`, kind: kind as ActKind, line: "Something happened.", at: 0, short: false, ...a }, over = w.act(act); const [who] = await people(w); assert.ok(who!.h > 90, kind);
    if (kind === "buy") assert.ok(w.headAt("act:coin"), "the page knows where the coin is"); if (kind === "sell" && a.cost) assert.ok(w.headAt("act:cost")!.x < w.headAt("act:back")!.x, "first what it cost, then what came back"); w.skip(); await over; assert.equal(beats.length, before + 1, kind); const breath = breathOf(act); assert.deepEqual(breaths, breath ? [{ kind: "voice", name: breath }] : [], `${kind}: what is heard with it`);
    assert.deepEqual(lines, ownLine(act) ? [{ kind: "line", text: act.line }] : [], `${kind}: his own sentence is said once, and nobody else's is`);
  }
  const from = performance.now(); await w.act({ key: "last", kind: "hello", line: "Hello.", at: 0, short: true }); const took = performance.now() - from; assert.ok(took > 1300 && took < 4000, `left alone it ends after ${took.toFixed(0)} ms`); w.dispose();
});

test("at the fire they come one after the other, and whoever leaves is gone", async () => {
  const seats = (n: number): Seat[] => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, look: lookFrom(60 + i), doing: i === 3 ? "asleep" : "awake", mine: i === 0 })), { w } = world(); w.cast(seats(4)); w.go("agents"); w.him(me, { pose: "you" }); let most = 0; const stop = w.each(() => { if (w.headAt("s1")) most++; }); await people(w, 4); assert.ok(most > 1); for (const id of ["me", "s1", "s2", "s3"]) assert.ok(w.headAt(id)!.in, id); assert.ok(w.headAt("fire")!.in);
  w.cast(seats(2)); await people(w, 2); assert.equal(w.headAt("s3"), null); stop(); w.dispose();
});

test("somewhere else in the app nothing is acted out, and nobody waits for it", async () => { const { w } = world(); w.go("market"); w.him(me, { pose: "you" }); const from = performance.now(); await w.act({ key: "a", kind: "buy", coin, line: "Bought PEPE.", at: 0 }); assert.ok(performance.now() - from < 50); w.dispose(); });

test("where no picture arrives the evening still stands there, the page is told, and what happened still ends", async () => {
  pictures = false; online = false; let ready = 0; const { w, strokes } = world({ onReady: () => { ready++; } }); w.go("money"); w.him(lookFrom(2), { pose: "you" }); await rest(40); assert.equal(ready, 1); assert.ok(strokes().some(([k]) => k === "fill" || k === "fillRect"), "the colours of the ground"); assert.ok(w.headAt("me"), "the page can still hang something where they would be");
  w.go("home"); const from = performance.now(); await w.act({ key: "b", kind: "sell", coin, line: "Sold.", at: 0, short: true }); assert.ok(performance.now() - from < 4000); w.dispose();
});

test("somebody who is there already does not vanish because a file is missing", async () => {
  const { w } = world(), other = [...Array(40).keys()].map((i) => lookFrom(200 + i)).find((q) => q.body === "john")!; assert.notEqual(me.body, "john"); w.go("home"); w.him(me, { pose: "you" }); const [before] = await people(w); online = false; const bodies = asked.length;
  w.him(other, { pose: "you" }); await rest(80); const [after] = await people(w); if (asked.length > bodies) assert.equal(after, before, "they stay as they were"); online = true; w.dispose();
});

test("put away in the middle of a picture it stops, and says nothing more", async () => { const { w, strokes } = world(); let told = 0; w.go("home"); w.him(me, { pose: "talk" }); w.each(() => { told++; }); await rest(6); const over = w.act({ key: "c", kind: "hello", line: "Hello.", at: 0 }); w.dispose(); await over; const n = told, s = strokes().length; await rest(300); assert.equal(told, n); assert.equal(strokes().length, s); });
