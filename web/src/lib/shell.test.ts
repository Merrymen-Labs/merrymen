/**
 * THE PAGE AND THE SHELL AROUND IT. Whatever a phone answers, and also when it says nothing, a question gets its answer:
 * nobody waits for ever before a bow, and a browser never notices that anything was asked.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { JSDOM } from "jsdom";
import { ask, canShare, feel, inOurApp, knowsOwner, shareOut, shellOf } from "./shell";

const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Chrome/144 Mobile Safari/537.36 MerrymenAndroid/1 MerrymenShell/1 (android; 1.0.0)";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MerrymenShell/1 (ios; 1.0.0)", BROWSER = "Mozilla/5.0 (Macintosh) Safari/605";
type Asked = Record<string, unknown> & { id: number };
const names = ["window", "navigator", "FileReader"], was = new Map(names.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]));
const put = (n: string, value: unknown) => Object.defineProperty(globalThis, n, { configurable: true, writable: true, value });
let asked: Asked[], ears: Set<(e: { data: unknown }) => void>;
const say = (data: unknown) => { for (const f of [...ears]) f({ data }); }, soon = () => new Promise<void>((ok) => setImmediate(ok));
/** Android answers later, by a message that every listener hears. */
const android = () => { put("navigator", { userAgent: ANDROID }); put("window", { merrymenShell: { postMessage: (t: string) => void asked.push(JSON.parse(t)), addEventListener: (_: string, f: never) => ears.add(f), removeEventListener: (_: string, f: never) => ears.delete(f) } }); };
const iphone = (answer: (q: Asked) => unknown) => { put("navigator", { userAgent: IPHONE }); put("window", { webkit: { messageHandlers: { merrymenShell: { postMessage: async (t: string) => { const q = JSON.parse(t) as Asked; asked.push(q); return answer(q); } } } } }); };
const yes = (q: Asked) => JSON.stringify({ id: q.id, ok: true });
beforeEach(() => { asked = []; ears = new Set(); put("navigator", { userAgent: BROWSER }); put("window", {}); });
afterEach(() => { mock.timers.reset(); for (const [n, d] of was) { if (d) Object.defineProperty(globalThis, n, d); else Reflect.deleteProperty(globalThis, n); } });

describe("which app this is", () => {
  it("is known by the mark alone, wherever it stands, and by the whole of it", () => {
    assert.equal(shellOf(ANDROID), "android"); assert.equal(shellOf(IPHONE), "ios"); assert.equal(shellOf(`${IPHONE} Safari/605.1.15`), "ios"); assert.equal(shellOf(IPHONE.replace("iPhone;", "Macintosh;")), "ios");
    for (const ua of ["", BROWSER, "x MerrymenShell/10 (ios; 1.0.0)", "x MerrymenShell/1 (other; 1.0.0)", "xMerrymenShell/1 (ios; 1.0.0)", "Mozilla/5.0 MerrymenAndroid/1"]) assert.equal(shellOf(ua), null, ua);
  });
  it("the older Android app is one of ours too, somebody else's is not", () => { for (const ua of [ANDROID, IPHONE, "Mozilla/5.0 MerrymenAndroid/1"]) assert.ok(inOurApp(ua), ua); for (const ua of [BROWSER, "Mozilla/5.0 (Linux; wv) Chrome/140"]) assert.ok(!inOurApp(ua), ua); });
});

describe("a question", () => {
  it("in a browser is answered at once, and so is one where the shell has no ear", async () => {
    for (const q of [{ ask: "ready" }, { ask: "face", why: "x" }, { ask: "buzz", kind: "tap" }, { ask: "share", text: "x" }] as const) assert.deepEqual(await ask(q), { ok: false, why: "none" });
    // The mark without the thing itself, and the thing without the mark.
    android(); put("window", {}); assert.deepEqual(await ask({ ask: "ready" }), { ok: false, why: "none" }); iphone(yes); put("navigator", { userAgent: BROWSER }); assert.deepEqual(await ask({ ask: "ready" }), { ok: false, why: "none" }); assert.deepEqual(asked, []);
  });
  it("on the server too, where there is no page", async () => { put("window", undefined); put("navigator", undefined); assert.deepEqual(await ask({ ask: "ready" }), { ok: false, why: "none" }); });
  it("each gets its own answer, in whatever order they come", async () => {
    android(); const face = ask({ ask: "face", why: "Money leaves." }), buzz = ask({ ask: "buzz", kind: "good" }), other = ask({ ask: "ready" });
    assert.deepEqual(asked.map(({ id: _, ...q }) => q), [{ ask: "face", why: "Money leaves." }, { ask: "buzz", kind: "good" }, { ask: "ready" }]); assert.equal(new Set(asked.map((q) => q.id)).size, 3); const [f, b, r] = asked.map((q) => q.id);
    for (const nothing of ["", "no", "null", "7", undefined, {}, JSON.stringify({ ok: true }), JSON.stringify({ id: 999, ok: true })]) say(nothing);
    say(JSON.stringify({ id: r, ok: false, why: "unknown" })); say(JSON.stringify({ id: b, ok: true })); say(JSON.stringify({ id: f, ok: false, why: "no" }));
    assert.deepEqual(await Promise.all([face, buzz, other]), [{ ok: false, why: "no" }, { ok: true }, { ok: false, why: "unknown" }]); assert.equal(ears.size, 0, "nobody goes on listening");
  });
  it("on an iPhone: its answer, and no for whatever cannot be understood", async () => {
    iphone(yes); assert.deepEqual(await ask({ ask: "ready" }), { ok: true }); iphone((q) => JSON.stringify({ id: q.id, ok: false, why: "none" })); assert.deepEqual(await ask({ ask: "face", why: "x" }), { ok: false, why: "none" });
    for (const odd of [() => "", () => undefined, (q: Asked) => JSON.stringify({ id: q.id + 1, ok: true }), (q: Asked) => JSON.stringify({ id: q.id, ok: "true" }), () => { throw new Error("no"); }]) { iphone(odd); assert.deepEqual(await ask({ ask: "face", why: "x" }), { ok: false, why: "no" }); }
  });
  it("a bridge that breaks is a no and nothing worse", async () => { android(); (globalThis.window as unknown as { merrymenShell: { postMessage(): void } }).merrymenShell.postMessage = () => { throw new Error("gone"); }; assert.deepEqual(await ask({ ask: "buzz", kind: "tap" }), { ok: false, why: "no" }); assert.equal(ears.size, 0); assert.doesNotThrow(() => feel("tap")); });
  it("silence is a no: after five seconds, and after two minutes where somebody has to be recognised", async () => {
    mock.timers.enable({ apis: ["setTimeout"] }); android(); const got: string[] = [], tell = (n: string, p: Promise<unknown>) => void p.then((a) => got.push(`${n} ${JSON.stringify(a)}`)), no = '{"ok":false,"why":"no"}';
    tell("share", ask({ ask: "share", text: "x" })); tell("face", ask({ ask: "face", why: "x" })); mock.timers.tick(4_999); await soon(); assert.deepEqual(got, []); mock.timers.tick(1); await soon(); assert.deepEqual(got, [`share ${no}`]);
    mock.timers.tick(114_999); await soon(); assert.equal(got.length, 1); mock.timers.tick(1); await soon(); assert.deepEqual(got[1], `face ${no}`); assert.equal(ears.size, 0);
    // Whoever comes too late changes nothing.
    say(yes(asked[1]!)); await soon(); assert.equal(got.length, 2);
  });
});

it("a face: yes, and a phone without a lock is no reason to stop; anything else is; a browser asks nobody", async () => {
  assert.equal(knowsOwner("x"), null); iphone(yes); assert.equal(await knowsOwner("x"), true);
  for (const [why, goes] of [["none", true], ["no", false], ["unknown", false]] as const) { iphone((q) => JSON.stringify({ id: q.id, ok: false, why })); assert.equal(await knowsOwner("x"), goes, why); }
});

describe("handing something on", () => {
  const { window: w } = new JSDOM(""), file = (type = "image/png", size = 4) => new w.File([new Uint8Array(size).fill(137)], "a.png", { type }) as unknown as File;
  it("in a browser is the browser's own, whatever comes of it", async () => {
    assert.equal(canShare(), false); assert.equal(canShare(file()), false); const got: unknown[] = []; let can: () => boolean = () => true;
    put("navigator", { userAgent: BROWSER, share: async (d: unknown) => { got.push(d); } }); assert.equal(canShare(), true); assert.equal(canShare(file()), false, "it never said that it takes files");
    put("navigator", { userAgent: BROWSER, share: async (d: unknown) => { got.push(d); }, canShare: () => can() }); assert.equal(canShare(file()), true); can = () => { throw new TypeError("no files"); }; assert.equal(canShare(file()), false);
    const f = file(); await shareOut({ title: "A", url: "https://a.test/" }); await shareOut({ title: "B", files: [f] }); assert.deepEqual(got, [{ title: "A", url: "https://a.test/" }, { files: [f], title: "B" }]);
    put("navigator", { userAgent: BROWSER, share: async () => { throw new DOMException("closed", "AbortError"); } }); await assert.rejects(shareOut({ text: "x" }), { name: "AbortError" });
  });
  it("in the shell is the phone's sheet, with the picture written out", async () => {
    put("FileReader", w.FileReader); iphone(yes); assert.equal(canShare(), true); assert.equal(canShare(file()), true); assert.equal(canShare(file("image/jpeg")), false); assert.equal(canShare(file("image/png", 3 * 1024 * 1024 + 1)), false);
    await shareOut({ title: "A", text: "b", url: "https://a.test/" }); await shareOut({ title: "P", files: [file()] }); assert.deepEqual(asked.map(({ id: _, ...q }) => q), [{ ask: "share", title: "A", text: "b", url: "https://a.test/" }, { ask: "share", title: "P", picture: "data:image/png;base64,iYmJiQ==" }]);
    iphone((q) => JSON.stringify({ id: q.id, ok: false, why: "no" })); await assert.rejects(shareOut({ text: "x" }), (e: Error) => e.name !== "AbortError");
  });
});
