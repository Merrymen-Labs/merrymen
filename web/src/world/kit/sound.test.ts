import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { act, createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { wait } from "./test-hand";
import { babble, forgetSoundForTest, hush, isSoundOn, play, setSound, syllables, useSound, type SoundName } from "./sound";

const NAMES: SoundName[] = ["tick", "clack", "creak", "twang", "paper", "knock", "stamp", "scratch", "whoosh", "bell", "thud", "boots", "wood", "dull", "leaf", "stone", "flint", "rustle", "snap", "cloth"];
/** A sound engine that makes no sound, and is as strict as a real one about what it is told. */
function engine(state: "running" | "suspended" = "running", wakeAfter = 0) {
  const made = { engines: 0, started: 0 };
  const param = () => { let last = -1; const at = (t: number) => { assert.ok(Number.isFinite(t) && t >= 0, "a time that is a time"); last = Math.max(last, t); }; return { value: 0, setValueAtTime(v: number, t: number) { assert.ok(Number.isFinite(v)); at(t); }, linearRampToValueAtTime(v: number, t: number) { assert.ok(Number.isFinite(v)); assert.ok(t >= last); at(t); }, cancelScheduledValues(t: number) { last = Math.min(last, t); }, exponentialRampToValueAtTime(v: number, t: number) { assert.ok(v > 0, "a ramp of this kind can never reach nought"); assert.ok(t >= last, "a ramp goes forward"); at(t); } }; };
  const node = () => ({ connect() {}, disconnect() {}, gain: param(), frequency: param(), Q: param(), delayTime: param(), type: "", buffer: null as unknown, loop: false, start(t = 0) { assert.ok(t >= 0); made.started++; }, stop() {} });
  class Fake { state: string = state; currentTime = 1; sampleRate = 800; destination = {}; constructor() { made.engines++; } createGain = node; createOscillator = node; createBufferSource = node; createBiquadFilter = node; createDelay = node; createDynamicsCompressor = node; createBuffer(_c: number, n: number) { const d = new Float32Array(n); return { getChannelData: () => d }; } resume() { return new Promise<void>((r) => setTimeout(() => { this.state = "running"; r(); }, wakeAfter)); } }
  Object.defineProperty(globalThis, "AudioContext", { configurable: true, writable: true, value: Fake }); return made;
}
const touch = (dom: { window: unknown }, yes = true) => Object.defineProperty((dom.window as { navigator: object }).navigator, "userActivation", { configurable: true, value: { hasBeenActive: yes, isActive: yes } });
afterEach(() => { hush(); forgetSoundForTest(); delete (globalThis as Record<string, unknown>).AudioContext; });

test("nothing is heard until the owner asks for it, and then the choice is kept where it always was", async () => {
  const page = await testDom(), made = engine(); try {
    touch(page.dom); assert.equal(isSoundOn(), false); assert.equal(play("tick"), false); assert.equal(made.engines, 0);
    assert.equal(setSound(true), true); assert.equal(page.dom.window.localStorage.getItem("merrymen.sound"), "on"); assert.equal(isSoundOn(), true); assert.equal(play("tick"), true); assert.equal(made.engines, 1);
    assert.equal(setSound(false), true); assert.equal(page.dom.window.localStorage.getItem("merrymen.sound"), null); const n = made.started; assert.equal(play("bell"), false); assert.equal(made.started, n);
    page.dom.window.localStorage.setItem("merrymen.sound", "yes please"); assert.equal(isSoundOn(), false, "anything but on is off");
  } finally { await page.close(); }
});

test("a browser that keeps nothing, or throws when it is asked, has no sound and says that the choice was not kept", async () => {
  const page = await testDom(), made = engine(), was = Object.getOwnPropertyDescriptor(globalThis, "localStorage"), no = () => { throw new Error("denied"); }, put = (d: PropertyDescriptor) => Object.defineProperty(globalThis, "localStorage", { configurable: true, ...d }); try {
    touch(page.dom); for (const d of [{ get: no }, { value: { getItem: no, setItem: no, removeItem: no } }, { value: undefined }, { value: { getItem: () => null, setItem: no, removeItem: no } }]) { put(d); assert.equal(isSoundOn(), false); assert.equal(setSound(true), false); assert.equal(setSound(false), false); assert.equal(isSoundOn(), false); assert.equal(play("bell"), false); } assert.equal(made.started, 0);
  } finally { if (was) Object.defineProperty(globalThis, "localStorage", was); else delete (globalThis as Record<string, unknown>).localStorage; await page.close(); }
});

test("never before somebody touched the page, not even when it is on", async () => {
  const page = await testDom(), made = engine(); try {
    touch(page.dom, false); page.dom.window.localStorage.setItem("merrymen.sound", "on"); for (const n of NAMES) assert.equal(play(n), false); assert.equal(made.engines, 0);
    touch(page.dom); assert.equal(play("knock"), true); assert.equal(made.engines, 1);
  } finally { await page.close(); }
});

test("each thing has a sound the engine can really make, soft and hard", async () => {
  const page = await testDom(), made = engine(); try {
    touch(page.dom); page.dom.window.localStorage.setItem("merrymen.sound", "on");
    for (const n of NAMES) for (const k of [0, 0.5, 1]) { const before = made.started; assert.equal(play(n, k), true, n); assert.ok(made.started > before, n); }
  } finally { await page.close(); }
});

test("a sound that comes late is not made at all, and a broken engine breaks nothing", async () => {
  const page = await testDom(); try {
    touch(page.dom); page.dom.window.localStorage.setItem("merrymen.sound", "on");
    let made = engine("suspended", 260); assert.equal(play("tick"), false); await wait(320); assert.equal(made.started, 0, "the finger is long gone");
    forgetSoundForTest(); made = engine("suspended", 5); assert.equal(play("tick"), false); await wait(40); assert.ok(made.started > 0, "the first one waits a blink");
    forgetSoundForTest(); Object.defineProperty(globalThis, "AudioContext", { configurable: true, writable: true, value: class { constructor() { throw new Error("no"); } } }); assert.equal(play("tick"), false);
  } finally { await page.close(); }
});

test("whoever shows the switch sees it change, and a browser that keeps nothing says so", async () => {
  const page = await testDom(); try {
    const See = () => h("p", null, useSound() ? "on" : "off"); await page.render(h(See)); assert.equal(page.container.textContent, "off");
    await act(async () => { setSound(true); }); assert.equal(page.container.textContent, "on"); await act(async () => { setSound(false); }); assert.equal(page.container.textContent, "off");
    const kept = Object.getOwnPropertyDescriptor(globalThis, "localStorage"); Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("private window"); } });
    try { assert.equal(setSound(true), false); assert.equal(isSoundOn(), false); } finally { if (kept) Object.defineProperty(globalThis, "localStorage", kept); }
  } finally { await page.close(); }
});

test("words are cut into mouthfuls: every letter once, in order, a breath after a sentence, up at the end of a question", () => {
  const text = "I bought $5 of PEPE. Shall I look for more?", s = syllables(text), letters = [...text].filter((c) => /[\p{L}\p{N}]/u.test(c)).join("");
  assert.equal(s.map((x) => text.slice(x.at, x.at + x.len)).join(""), letters); assert.ok(s.every((x, i) => !i || x.at >= s[i - 1]!.at + s[i - 1]!.len));
  const stop = s.find((x) => x.at + x.len === text.indexOf(".")); assert.ok(stop && stop.rest > 200); assert.ok(s.at(-1)!.up && !s[0]!.up); assert.deepEqual(syllables(" … "), []); assert.ok(syllables("Я купил немного").length >= 4); assert.ok(syllables("我买了一点").length >= 1);
});

test("the voice moves the letters with it, also in silence, and it stops when it is told", async () => {
  const page = await testDom(), made = engine(); try {
    const heard: number[] = []; let ended = 0; babble("Good evening", { pace: 0.02, onSyllable: (at) => heard.push(at), onEnd: () => { ended++; } }); await wait(420); assert.deepEqual(heard, syllables("Good evening").map((x) => x.at)); assert.equal(ended, 1); assert.equal(made.engines, 0, "silent, because it is off");
    const first: number[] = [], stop = babble("one two three four five six seven", { onSyllable: (at) => first.push(at) }); await wait(20); const n = first.length; assert.ok(n >= 1); stop(); stop(); await wait(260); assert.equal(first.length, n);
    let cut = 0; babble("and then a long story about nothing", { onSyllable: () => { cut++; } }); await wait(20); let other = 0; babble("me now", { pace: 0.02, onSyllable: () => { other++; } }); const at = cut; await wait(260); assert.equal(cut, at, "one voice at a time"); assert.ok(other >= 2);
    babble("hush now please", { onSyllable: () => { cut++; } }); await wait(10); const k = cut; hush(); await wait(200); assert.equal(cut, k);
  } finally { await page.close(); }
});

test("the same one always writes at the same pace, and with sound on nobody beeps where nobody has a voice", async () => {
  const page = await testDom(), made = engine(); try {
    const took = async (seed: string) => { const at: number[] = [], t0 = performance.now(); await new Promise<void>((r) => { babble("one two three four five", { seed, onSyllable: () => at.push(performance.now() - t0), onEnd: () => r() }); }); assert.equal(at.length, syllables("one two three four five").length); return at.at(-1)!; };
    // The five paces are 78, 82, 86, 90 and 94 thousandths of a second: over five words that is a tenth of a second from end to end.
    const a = await took("robin"), b = await took("robin"); assert.ok(Math.abs(a - b) < 45, `${a.toFixed(0)} and ${b.toFixed(0)}`);
    touch(page.dom); page.dom.window.localStorage.setItem("merrymen.sound", "on"); play("tick"); const before = made.started; let ended = 0; babble("Hello there", { seed: "robin", pace: 0.02, onEnd: () => { ended++; } }); await wait(300); assert.equal(made.started, before, "a voice is recorded, never made up"); assert.equal(ended, 1);
  } finally { await page.close(); }
});
