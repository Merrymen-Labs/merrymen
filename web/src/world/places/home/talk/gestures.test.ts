/**
 * THE HORN, THE QUILL, HIS FACE AND TWO KEYS. What a finger does with them decides whether somebody is heard at all, so
 * every way of holding, sliding and letting go is done here with a microphone made of nothing.
 */
import "../../../kit/test-window";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement as h, useState, type ReactNode } from "react";
import { json, testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../../../frame/frame";
import { NowIs } from "../../../frame/now";
import { key, pointer, tap, typed, wait } from "../../../kit/test-hand";
import { ear, resetEarForTest } from "../../../logic/useVoice";
import { Speak } from "../../../words";
import { Dock } from "./dock";
import { Middle, useHoldToTalk } from "./Middle";

interface Track { stopped: boolean; stop(): void; onended: null }
class Recorder {
  static isTypeSupported(t: string) { return t === "audio/mp4"; } state = "inactive"; mimeType = "audio/mp4"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null; onerror = null;
  start() { this.state = "recording"; } stop() { this.state = "inactive"; queueMicrotask(() => { this.ondataavailable?.({ data: new Blob(["sound"], { type: "audio/mp4" }) }); this.onstop?.(); }); }
}
let ui: ReturnType<typeof testDom>, posted: string[], tracks: Track[], on: boolean, holdFace: () => void; const originalFetch = globalThis.fetch;
const agent = { name: "Robin", slug: "0123456789abcdef" };
function Row() { holdFace = useHoldToTalk(); return h("div", {}, h("button", { id: "face" }, "Home"), h("textarea", { id: "field" }), h(Middle)); }
/** What is known of an owner without an agent: that there is none, or not yet. */
let owner = "live";
const page = (mine: unknown = agent, what: ReactNode = h(Row)): ReactNode => h(Speak, { tongue: null, children: h(Framed, { solana: false, perps: false, children: h(OwnerIs, { shell: { mine, owner: { kind: owner }, mineSlug: "0123456789abcdef", chat: { proposal: null, sending: false } } as never, children: h(NowIs, { value: { s: { kind: "quiet" } } as never }, what) }) }) });

beforeEach(async () => {
  ui = testDom(); posted = []; tracks = []; on = true; owner = "live"; localStorage.setItem("merrymen.voice", "Groq"); ui.dom.window.history.replaceState(null, "", "/home");
  Object.defineProperty(ui.dom.window.navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => { const t: Track = { stopped: false, onended: null, stop() { this.stopped = true; } }; tracks.push(t); return { getTracks: () => [t], getAudioTracks: () => [t] }; } } }); Object.defineProperty(ui.dom.window.navigator, "userAgent", { configurable: true, value: "Mozilla/5.0 (Macintosh) Safari/605" });
  (globalThis as { MediaRecorder?: unknown }).MediaRecorder = Recorder; ui.dom.window.HTMLElement.prototype.setPointerCapture = () => {};
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => { const url = String(input), method = init?.method ?? "GET"; if (method !== "GET") { posted.push(url); return json({ text: "how are you" }); } return url === "/api/voice" ? json({ on, why: on ? null : "voice-off", service: "Groq", maxSeconds: 30, maxBytes: 1_500_000, types: ["audio/mp4"] }) : json({}, 404); }) as typeof fetch;
  resetEarForTest();
});
afterEach(async () => { resetEarForTest(); await ui.close(); globalThis.fetch = originalFetch; Reflect.deleteProperty(globalThis, "MediaRecorder"); });

const draw = async (mine: unknown = agent) => { await ui.render(page(mine)); await wait(20); }, horn = () => ui.container.querySelector<HTMLButtonElement>(".t-horn"), quill = () => ui.container.querySelector<HTMLButtonElement>(".t-write")!, at = () => ui.dom.window.location.pathname + ui.dom.window.location.hash, heard = () => ear.now().kind;
/** Until the microphone is open, and then long enough for a word: a busy machine is late with everything. */
const listens = async () => { for (let i = 0; i < 200 && heard() !== "listening"; i++) await wait(10); await wait(420); };
const quiet = () => { assert.deepEqual(posted, [], "nothing was sent"); assert.ok(tracks.every((t) => t.stopped), "and the microphone is off"); };

describe("the horn", () => {
  it("held, it listens; let go, the recording goes to the speech service and the talk opens", async () => {
    await draw(); await pointer(ui.dom, horn()!, "pointerdown", { kind: "touch" }); await listens(); assert.equal(heard(), "listening"); assert.match(ui.container.textContent!, /I'm listening\..*Let go to send\. Slide away to throw it away\./); assert.deepEqual(posted, []); assert.equal(at(), "/home", "nobody is moved while they speak");
    await pointer(ui.dom, horn()!, "pointerup", { kind: "touch" }); await wait(20); assert.deepEqual(posted, ["/api/voice"]); assert.equal(at(), "/agent"); assert.equal(heard(), "heard"); assert.ok(tracks[0]!.stopped);
  });
  it("tapped, it opens the talk ready to write, and the microphone never opens", async () => { await draw(); await tap(ui.dom, horn()!, "touch"); await wait(30); assert.equal(at(), "/agent"); assert.equal(tracks.length, 0); quiet(); });
  it("slid away, what was said is thrown away", async () => {
    await draw(); await pointer(ui.dom, horn()!, "pointerdown", { x: 100, y: 100, kind: "touch" }); await listens(); await pointer(ui.dom, horn()!, "pointermove", { x: 100, y: 40, kind: "touch" }); assert.match(ui.container.textContent!, /Let go to throw it away\./);
    await pointer(ui.dom, horn()!, "pointerup", { x: 100, y: 40, kind: "touch" }); await wait(20); assert.equal(at(), "/home"); quiet(); assert.equal(heard(), "ready");
  });
  it("slid back before letting go, it is sent after all; slid all the way, it is gone at once", async () => {
    await draw(); await pointer(ui.dom, horn()!, "pointerdown", { x: 100, y: 100 }); await listens(); await pointer(ui.dom, horn()!, "pointermove", { x: 100, y: 40 }); await pointer(ui.dom, horn()!, "pointermove", { x: 100, y: 96 }); await pointer(ui.dom, horn()!, "pointerup", { x: 100, y: 96 }); await wait(20); assert.deepEqual(posted, ["/api/voice"]);
    posted = []; ear.takeWords(); await act(async () => { ui.dom.window.history.replaceState(null, "", "/home"); }); await pointer(ui.dom, horn()!, "pointerdown", { x: 100, y: 100 }); await wait(420); await pointer(ui.dom, horn()!, "pointermove", { x: 100, y: -20 }); quiet(); assert.equal(heard(), "ready"); await pointer(ui.dom, horn()!, "pointerup", { x: 100, y: -20 }); quiet();
  });
  it("taken away by the system, it never sends", async () => { await draw(); await pointer(ui.dom, horn()!, "pointerdown", { kind: "touch" }); await wait(420); await pointer(ui.dom, horn()!, "pointercancel", { kind: "touch" }); await wait(20); quiet(); assert.equal(at(), "/home"); });
  it("Enter and a screen reader begin with one press and end with the next; Escape throws it away", async () => {
    await draw(); await act(async () => { horn()!.click(); }); await listens(); assert.equal(heard(), "listening"); assert.equal(horn()!.getAttribute("aria-pressed"), "true"); assert.match(horn()!.getAttribute("aria-label")!, /Press to send/); await act(async () => { horn()!.click(); }); await wait(20); assert.deepEqual(posted, ["/api/voice"]);
    posted = []; ear.takeWords(); await act(async () => { horn()!.click(); }); await wait(360); await key(ui.dom, ui.dom.window.document.body, "keydown", "Escape"); await wait(10); quiet(); assert.equal(heard(), "ready");
  });
  it("the first time, what happens to a voice is read before anything is heard", async () => { localStorage.clear(); resetEarForTest(); await draw(); await pointer(ui.dom, horn()!, "pointerdown", { kind: "touch" }); await wait(420); await pointer(ui.dom, horn()!, "pointerup", { kind: "touch" }); await wait(20); assert.equal(heard(), "consent"); assert.equal(tracks.length, 0); assert.equal(at(), "/agent"); quiet(); });
  it("is not there where nobody can be heard: then the quill is the big thing", async () => { on = false; await draw(); assert.equal(horn(), null); assert.ok(quill().classList.contains("is-big")); await tap(ui.dom, quill()); assert.equal(at(), "/agent"); });
  for (const [kind, to] of [["none", "/create#ask"], ["perps-only", "/create#ask"], ["checking", "/agent"], ["stopped-stored", "/agent"]] as const) it(`without an agent (${kind}) it only leads to ${to}, and opens no microphone`, async () => {
    owner = kind; await draw(null); await pointer(ui.dom, horn()!, "pointerdown"); await wait(420); await pointer(ui.dom, horn()!, "pointerup"); await wait(20); assert.equal(at(), to); assert.equal(tracks.length, 0); quiet();
    await act(async () => { ui.dom.window.history.replaceState(null, "", "/home"); }); await key(ui.dom, ui.dom.window.document.body, "keydown", "w"); await wait(10); assert.equal(at(), to, "and so does W");
  });
});

describe("his face, and the keys", () => {
  const face = () => ui.container.querySelector("#face")!;
  /** The first finger on the glass, as a phone says it. */
  const finger = (type: string, x = 50, y = 50) => act(async () => { const e = new ui.dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }); for (const [k, v] of [["pointerId", 7], ["pointerType", "touch"], ["isPrimary", true]] as const) Object.defineProperty(e, k, { value: v }); face().dispatchEvent(e); });
  it("a face held long enough listens until the finger leaves", async () => { await draw(); await finger("pointerdown"); await act(async () => { holdFace(); }); await listens(); assert.equal(heard(), "listening"); assert.equal(at(), "/agent"); await finger("pointerup"); await wait(20); assert.deepEqual(posted, ["/api/voice"]); });
  it("slid away from it, or taken away, nothing is sent", async () => { for (const how of ["slid", "cancelled"]) { await draw(); await finger("pointerdown"); await act(async () => { holdFace(); }); await listens(); assert.equal(heard(), "listening"); if (how === "slid") { await finger("pointermove", 50, -80); await finger("pointerup", 50, -80); } else await finger("pointercancel"); await wait(20); quiet(); assert.equal(heard(), "ready"); } });
  it("T held down talks, W writes, and in a field both are letters", async () => {
    await draw(); const body = ui.dom.window.document.body, field = ui.container.querySelector("#field")!; await key(ui.dom, field, "keydown", "t"); await key(ui.dom, field, "keydown", "w"); await wait(320); await key(ui.dom, field, "keyup", "t"); assert.equal(at(), "/home"); assert.equal(tracks.length, 0);
    await key(ui.dom, body, "keydown", "t"); await listens(); assert.equal(heard(), "listening"); await key(ui.dom, body, "keydown", "t", true); assert.equal(heard(), "listening", "a key that repeats is the same press"); await key(ui.dom, body, "keyup", "t"); await wait(20); assert.deepEqual(posted, ["/api/voice"]);
    posted = []; ear.takeWords(); await act(async () => { ui.dom.window.history.replaceState(null, "", "/home"); }); await key(ui.dom, body, "keydown", "w"); assert.equal(at(), "/agent"); quiet();
  });
});
describe("the line at the foot of the talk", () => {
  let sent: string[]; function Foot() { const [value, set] = useState(""); return h(Dock, { box: { current: null }, name: "Robin", value, onChange: set, onSend: () => { sent.push(value); set(""); }, onEnd() {}, onGoing() {}, going: false, busy: false, onTyping() {}, lifted: null }); }
  it("Enter sends what is written; where nothing is, it neither sends nor starts a second line; Escape leaves the line, not the page", async () => {
    sent = []; await ui.render(page(agent, h(Foot))); await wait(20); const line = ui.container.querySelector<HTMLTextAreaElement>(".t-dock textarea")!, press = (k: string) => key(ui.dom, line, "keydown", k); line.focus();
    for (const nothing of ["", "   "]) { await typed(ui.dom, line, nothing); assert.equal((await press("Enter")).defaultPrevented, true, JSON.stringify(nothing)); assert.ok(horn(), "the horn lies where nothing is written"); } assert.deepEqual(sent, []);
    await typed(ui.dom, line, "how are you"); assert.equal(horn(), null, "and the arrow where something is"); assert.ok(ui.container.querySelector(".mw-send")); await press("Enter"); assert.deepEqual(sent, ["how are you"]); assert.equal(line.value, "");
    line.focus(); let above = 0; const count = () => { above++; }; ui.dom.window.document.body.addEventListener("keydown", count); await press("Escape"); ui.dom.window.document.body.removeEventListener("keydown", count); assert.equal(above, 0); assert.notEqual(ui.dom.window.document.activeElement, line); quiet();
  });
});
