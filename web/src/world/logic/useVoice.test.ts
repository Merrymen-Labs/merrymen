import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { ear, insideAnApp, resetEarForTest } from "./useVoice";

/** A microphone, a recorder and a server made of nothing, with everything they were asked for written down. */
interface Track { stopped: boolean; onended: (() => void) | null; stop(): void }
class Recorder {
  static all: Recorder[] = []; static can: (t: string) => boolean = (t) => t === "audio/mp4"; static isTypeSupported(t: string) { return Recorder.can(t); }
  state = "inactive"; mimeType: string; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor(readonly stream: { tracks: Track[] }, readonly how: { mimeType?: string }) { this.mimeType = how.mimeType ?? ""; Recorder.all.push(this); }
  start() { this.state = "recording"; }
  stop() { this.state = "inactive"; queueMicrotask(() => { this.ondataavailable?.({ data: new Blob(["sound"], { type: this.mimeType }) }); this.onstop?.(); }); }
}
const HORN = { on: true, why: null, service: "Groq", maxSeconds: 30, maxBytes: 1_500_000, types: ["audio/webm;codecs=opus", "audio/mp4", "audio/wav"] };
const globals = ["navigator", "MediaRecorder", "localStorage", "document", "fetch"] as const, before = new Map<string, PropertyDescriptor | undefined>();
let store: Map<string, string>, tracks: Track[], opened: number, posted: { type: string; size: number }[], open: () => Promise<{ tracks: Track[]; getTracks(): Track[]; getAudioTracks(): Track[] }>, answer: () => Response | Promise<Response>, horn: unknown, hide: (() => void)[], hidden: boolean;
const put = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
const rest = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const stream = () => { const t: Track = { stopped: false, onended: null, stop() { this.stopped = true; } }; tracks.push(t); return { tracks: [t], getTracks: () => [t], getAudioTracks: () => [t] }; };
const kind = () => ear.now().kind;

beforeEach(() => {
  for (const g of globals) before.set(g, Object.getOwnPropertyDescriptor(globalThis, g));
  store = new Map([["merrymen.voice", "Groq"]]); tracks = []; opened = 0; posted = []; horn = HORN; hide = []; hidden = false; Recorder.all = []; Recorder.can = (t) => t === "audio/mp4";
  open = async () => stream(); answer = () => Response.json({ text: " buy five dollars\n of pepe " });
  put("navigator", { userAgent: "Mozilla/5.0 (Macintosh) Safari/605", mediaDevices: { getUserMedia: () => { opened++; return open(); } } });
  put("MediaRecorder", Recorder); put("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  put("document", { get hidden() { return hidden; }, addEventListener: (_: string, f: () => void) => hide.push(f) });
  put("fetch", async (url: string, init?: RequestInit) => { assert.equal(url, "/api/voice"); if (init?.method !== "POST") return Response.json(horn); const b = init.body as Blob; posted.push({ type: b.type, size: b.size }); assert.equal((init.headers as Record<string, string>)["content-type"], b.type); return answer(); });
  resetEarForTest();
});
afterEach(() => { resetEarForTest(); for (const [g, d] of before) { if (d) Object.defineProperty(globalThis, g, d); else Reflect.deleteProperty(globalThis, g); } });

/** Held long enough to be a word. */
async function heldAndLetGo() { ear.start("hold"); await rest(); assert.equal(kind(), "listening"); await rest(360); ear.finish(); await rest(5); }

describe("who can be heard", () => {
  it("claims nothing before the server answered, and asks it once", async () => {
    let asked = 0; const real = globalThis.fetch; put("fetch", async (u: string, i?: RequestInit) => { asked++; return real(u, i); });
    assert.equal(kind(), "unknown"); await Promise.all([ear.find(), ear.find()]); await ear.find(); assert.equal(kind(), "ready"); assert.equal(asked, 1);
  });
  it("an answer that never came claims nothing, and is asked for again", async () => {
    const real = globalThis.fetch; put("fetch", async () => { throw new TypeError("lost"); }); await ear.find(); assert.equal(kind(), "unknown"); put("fetch", real); await ear.find(); assert.equal(kind(), "ready");
  });
  it("is off with the server's own reason, or where nothing we can send can be recorded", async () => {
    horn = { ...HORN, on: false, why: "voice-off", service: null }; await ear.find(); assert.deepEqual(ear.now(), { kind: "off", why: "voice-off" });
    resetEarForTest(); horn = HORN; Recorder.can = () => false; await ear.find(); assert.deepEqual(ear.now(), { kind: "off", why: "no-microphone" });
  });
  it("is off without a microphone or a recorder, and inside another app, without asking the server", async () => {
    put("MediaRecorder", undefined); await ear.find(); assert.deepEqual(ear.now(), { kind: "off", why: "no-microphone" });
    assert.ok(insideAnApp("Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36")); assert.ok(insideAnApp("Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile Safari/537.36 MerrymenAndroid/1"));
    assert.ok(insideAnApp("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148")); assert.ok(!insideAnApp("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1"));
    assert.ok(!insideAnApp("Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36"));
  });
  it("our own phone apps hand the microphone over", async () => {
    for (const userAgent of ["Mozilla/5.0 (Linux; Android 15; wv) Chrome/144 Mobile Safari/537.36 MerrymenAndroid/1 MerrymenShell/1 (android; 1.0.0)", "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MerrymenShell/1 (ios; 1.0.0)"]) { assert.ok(!insideAnApp(userAgent)); resetEarForTest(); put("navigator", { ...navigator, userAgent, mediaDevices: { getUserMedia: () => open() } }); await ear.find(); assert.equal(kind(), "ready", userAgent); }
  });
});

describe("the first time", () => {
  it("says what happens to a voice before the browser asks and before anything is heard", async () => {
    store.clear(); await ear.find(); ear.start("hold"); assert.equal(kind(), "consent"); assert.equal(opened, 0);
    await ear.agree(); assert.equal(kind(), "ready"); assert.equal(opened, 1); assert.ok(tracks.every((t) => t.stopped), "asking the browser records nothing"); assert.equal(Recorder.all.length, 0); assert.equal(store.get("merrymen.voice"), "Groq");
  });
  it("I'll write opens nothing and remembers nothing", async () => { store.clear(); await ear.find(); ear.start("tap"); ear.rest(); assert.equal(kind(), "ready"); assert.equal(opened, 0); assert.equal(store.size, 0); });
  it("a yes to one company is not a yes to another", async () => { store.set("merrymen.voice", "OpenAI"); await ear.find(); ear.start("hold"); assert.equal(kind(), "consent"); });
  it("the browser's no is said as that, and the yes is not kept", async () => {
    store.clear(); open = async () => { throw Object.assign(new Error("no"), { name: "NotAllowedError" }); }; await ear.find(); ear.start("hold"); await ear.agree(); assert.equal(kind(), "refused"); assert.equal(store.size, 0);
  });
});

describe("being heard", () => {
  it("held and let go: the words come back, once, and the microphone is shut before they do", async () => {
    let wait!: (r: Response) => void; answer = () => new Promise<Response>((r) => { wait = r; });
    await ear.find(); await heldAndLetGo(); assert.equal(kind(), "getting"); assert.ok(tracks[0]!.stopped); assert.equal(Recorder.all[0]!.how.mimeType, "audio/mp4"); assert.deepEqual(posted, [{ type: "audio/mp4", size: 5 }]);
    wait(Response.json({ text: " buy five dollars\n of pepe " })); await rest(5); assert.equal(kind(), "heard"); assert.equal(ear.takeWords(), "buy five dollars of pepe"); assert.equal(ear.takeWords(), null); assert.equal(kind(), "ready");
  });
  it("thrown away: nothing leaves this device", async () => { await ear.find(); ear.start("hold"); await rest(); await rest(360); ear.drop(); await rest(5); assert.equal(kind(), "ready"); assert.deepEqual(posted, []); assert.ok(tracks[0]!.stopped); });
  it("thrown away while the last bits still come: they are not sent either", async () => { await ear.find(); ear.start("hold"); await rest(); await rest(360); ear.finish(); ear.drop(); await rest(5); assert.deepEqual(posted, []); assert.equal(kind(), "ready"); });
  it("let go before the microphone was open: it shuts again and nothing was heard", async () => {
    let give!: (s: ReturnType<typeof stream>) => void; open = () => new Promise((r) => { give = r; }); await ear.find(); ear.start("hold"); assert.equal(kind(), "asking"); ear.finish(); assert.equal(kind(), "short"); give(stream()); await rest(); assert.ok(tracks[0]!.stopped); assert.equal(Recorder.all.length, 0); assert.equal(kind(), "short");
  });
  it("a slip of the finger is not sent", async () => { await ear.find(); ear.start("hold"); await rest(); ear.finish(); await rest(5); assert.equal(kind(), "short"); assert.deepEqual(posted, []); assert.ok(tracks[0]!.stopped); });
  it("a hidden page hears nothing", async () => { await ear.find(); ear.start("tap"); await rest(); assert.equal(kind(), "listening"); await rest(360); hidden = true; for (const f of hide) f(); await rest(5); assert.equal(kind(), "ready"); assert.deepEqual(posted, []); assert.ok(tracks[0]!.stopped); });
  it("ends by itself at the server's longest", async () => { horn = { ...HORN, maxSeconds: 0.5 }; await ear.find(); ear.start("tap"); await rest(); assert.equal(kind(), "listening"); await rest(560); assert.equal(kind(), "heard"); assert.ok(tracks[0]!.stopped); });
  it("never listens twice at once", async () => { await ear.find(); ear.start("hold"); ear.start("tap"); await rest(); ear.start("hold"); assert.equal(opened, 1); ear.drop(); });
  it("words nobody has taken yet are not lost to a new press", async () => { await ear.find(); await heldAndLetGo(); assert.equal(kind(), "heard"); ear.start("hold"); await rest(); assert.equal(kind(), "heard"); assert.equal(ear.takeWords(), "buy five dollars of pepe"); });
  it("a headset pulled out ends it, and what was said still counts", async () => { await ear.find(); ear.start("hold"); await rest(); await rest(360); tracks[0]!.onended!(); await rest(5); assert.equal(kind(), "heard"); });
});

describe("when it does not work", () => {
  it("nobody spoke is an answer, not a failure", async () => { answer = () => Response.json({ text: "" }); await ear.find(); await heldAndLetGo(); assert.equal(kind(), "nothing"); ear.rest(); assert.equal(kind(), "ready"); });
  it("the server's reason stays its reason, and only what may pass can be tried again with the same recording", async () => {
    answer = () => Response.json({ code: "voice-day-owner" }, { status: 429 }); await ear.find(); await heldAndLetGo(); assert.deepEqual(ear.now(), { kind: "failed", code: "voice-day-owner", again: false }); ear.tryAgain(); await rest(5); assert.equal(posted.length, 1); ear.rest();
    answer = () => Response.json({ code: "voice-busy" }, { status: 503 }); await heldAndLetGo(); assert.deepEqual(ear.now(), { kind: "failed", code: "voice-busy", again: true }); answer = () => Response.json({ text: "sell half" }); ear.tryAgain(); await rest(5); assert.equal(ear.takeWords(), "sell half"); assert.equal(posted.length, 3);
  });
  it("a lost line is said as lost, and the recording is forgotten when the page moves on", async () => { answer = () => { throw new TypeError("gone"); }; await ear.find(); await heldAndLetGo(); assert.deepEqual(ear.now(), { kind: "failed", code: "voice-lost", again: true }); ear.rest(); ear.tryAgain(); await rest(5); assert.equal(posted.length, 1); assert.equal(kind(), "ready"); });
  it("a device without a microphone has no horn from then on", async () => { open = async () => { throw Object.assign(new Error("none"), { name: "NotFoundError" }); }; await ear.find(); ear.start("hold"); await rest(); assert.deepEqual(ear.now(), { kind: "off", why: "none-found" }); });
});

it("a voice only ever becomes words: this file knows no order, no card and no signature", () => {
  const code = readFileSync(new URL("./useVoice.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
  assert.deepEqual([...code.matchAll(/from "([^"]+)"/g)].map((m) => m[1]), ["react", "@/lib/shell"]); assert.ok(code.includes('import { shellOf } from "@/lib/shell"'), "only whose app this is");
  for (const word of ["/api/chat", "/api/orders", "/api/grants", "confirm", "setProposal", "send("]) assert.ok(!code.includes(word), word);
  assert.deepEqual([...new Set([...code.matchAll(/fetch\("([^"]+)"/g)].map((m) => m[1]))], ["/api/voice"]);
});
