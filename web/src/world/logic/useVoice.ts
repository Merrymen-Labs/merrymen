"use client";
/**
 * THE EAR: what is said while the horn is held, turned into words.
 *
 * There is one for the whole app and it lives outside the screens, because a hold can begin on one page and end on
 * another. It only ever gives back words. It sends nothing to the agent, and it cannot say yes, sign, spend or stop:
 * whoever takes the words sends them the same way as written ones.
 *
 * The microphone is open only while somebody is being heard. It is let go the moment that ends, also when the page is
 * hidden, and the sound is thrown away as soon as its words are there.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { shellOf } from "@/lib/shell";

export type VoiceState =
  /** Not known yet whether anybody can be heard here. */
  | { kind: "unknown" }
  /** Nobody can: the server's reason, "no-microphone" where a page can never have one, "none-found" where this device has none. Then there is no horn, only the quill. */
  | { kind: "off"; why: string }
  | { kind: "ready" }
  /** The first time: what happens to a voice is said before anything is heard. */
  | { kind: "consent" }
  /** The microphone is being opened, or the browser asks its own question. Nothing is heard yet. */
  | { kind: "asking" }
  /** The browser was told no. Only its owner can change that. */
  | { kind: "refused" }
  | { kind: "listening"; sinceMs: number; how: How }
  | { kind: "getting" }
  | { kind: "heard"; text: string; atMs: number }
  /** Let go before anything could be heard. */
  | { kind: "short" }
  /** It listened, and nobody spoke. */
  | { kind: "nothing" }
  /** `again`: the same recording can be tried once more. */
  | { kind: "failed"; code: string; again: boolean };
/** Held down, or tapped once to begin and once more to end, for whoever cannot hold. */
export type How = "hold" | "tap";

interface Can { on: boolean; why: string | null; service: string | null; maxSeconds: number; types: string[] }
interface Take { how: How; rec: MediaRecorder | null; stream: MediaStream | null; bits: Blob[]; thrown: boolean; sinceMs: number; end: ReturnType<typeof setTimeout> | null; meter: (() => void) | null }

const AGREED = "merrymen.voice", TAPS = "merrymen.voice.tap";
/** Shorter than this is a slip of the finger, and the server would answer that nobody spoke. */
const SHORTEST_MS = 350;
/** The server gives up after twenty seconds and says so itself. */
const ANSWER_WITHIN_MS = 25_000;
/** These may pass by themselves, so the same recording is worth another try. */
const PASSES = new Set(["voice-busy", "voice-slow", "voice-failed", "voice-lost", "voice-count-unread"]);

const NOTHING = { kind: "unknown" } as const;
let state: VoiceState = NOTHING, can: Can | null = null, type: string | undefined, asking: Promise<void> | null = null, watching = false;
/** The one that is being heard; the one whose last bits are still coming; the one whose words are on their way; and a sound that may be tried once more. */
let take: Take | null = null, ending: Take | null = null, sending: AbortController | null = null, kept: Blob | null = null;
const hearers = new Set<() => void>(), levels = new Set<(level: number) => void>();
const set = (next: VoiceState) => { state = next; for (const f of [...hearers]) f(); };
/** Asked again after every wait: by then it may be something else. */
const is = (kind: VoiceState["kind"]) => state.kind === kind;
const read = (key: string) => { try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; } };
const keep = (key: string, value: string | null) => { try { if (value === null) globalThis.localStorage?.removeItem(key); else globalThis.localStorage?.setItem(key, value); } catch { /* a private window: asked again next time */ } };

/** A page inside another app hears nothing: Android's hands the microphone to nobody, and an iPhone's leaves it to the app around it. Our own shells do hand it over. */
export const insideAnApp = (agent: string) => shellOf(agent) === null && (/; wv\)|\bMerrymenAndroid\//.test(agent) || (/\b(iPhone|iPad|iPod)\b/.test(agent) && !/\bSafari\//.test(agent)));
function hasEar(): boolean {
  const n = globalThis.navigator; return typeof globalThis.MediaRecorder === "function" && typeof n?.mediaDevices?.getUserMedia === "function" && !insideAnApp(n.userAgent ?? "");
}

function canOf(body: unknown): Can | null {
  const b = body as Record<string, unknown> | null; if (!b || typeof b.on !== "boolean") return null;
  const seconds = Number(b.maxSeconds); return { on: b.on, why: typeof b.why === "string" ? b.why : null, service: typeof b.service === "string" ? b.service : null, maxSeconds: seconds > 0 && seconds <= 30 ? seconds : 30, types: Array.isArray(b.types) ? b.types.filter((t) => typeof t === "string") : [] };
}
/** Asked once. An answer that never came is asked for again by the next page that wants to know. */
function find(): Promise<void> {
  if (asking) return asking; if (!is("unknown")) return Promise.resolve();
  if (!hasEar()) { set({ kind: "off", why: "no-microphone" }); return Promise.resolve(); }
  return (asking = (async () => {
    try {
      const r = await fetch("/api/voice", { signal: AbortSignal.timeout(8_000) }), got = r.ok ? canOf(await r.json()) : null; if (!got) return;
      can = got; type = got.types.find((t) => MediaRecorder.isTypeSupported(t));
      if (is("unknown")) set(!got.on ? { kind: "off", why: got.why ?? "voice-off" } : type ? { kind: "ready" } : { kind: "off", why: "no-microphone" });
    } catch { /* not read: no horn is drawn, and nothing is claimed */ } finally { asking = null; }
  })());
}

const shut = (stream: MediaStream | null) => { for (const t of stream?.getTracks() ?? []) { t.onended = null; t.stop(); } };
/** The microphone goes first, whatever else still has to be tidied. */
function close(t: Take) { shut(t.stream); if (t.end) clearTimeout(t.end); t.end = null; t.meter?.(); t.meter = null; for (const f of levels) f(0); }

/** How loud it is right now, for the horn. Told to whoever listens, sixty times a second, never through the page's state. */
function meter(stream: MediaStream): (() => void) | null {
  try {
    const w = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }, C = w.AudioContext ?? w.webkitAudioContext; if (!C) return null;
    const ctx = new C(), look = ctx.createAnalyser(), from = ctx.createMediaStreamSource(stream); look.fftSize = 512; from.connect(look); void ctx.resume?.().catch(() => {});
    const wave = new Uint8Array(look.fftSize); let raf = 0, soft = 0;
    const tick = () => { look.getByteTimeDomainData(wave); let sum = 0; for (const v of wave) sum += ((v - 128) / 128) ** 2; const loud = Math.min(1, Math.max(0, Math.sqrt(sum / wave.length) - 0.012) * 5.5); soft += (loud - soft) * (loud > soft ? 0.5 : 0.18); for (const f of levels) f(soft); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => { cancelAnimationFrame(raf); from.disconnect(); void ctx.close().catch(() => {}); };
  } catch { return null; }
}

/** What the browser's own no means. */
function refusalOf(e: unknown): VoiceState {
  const name = (e as { name?: unknown } | null)?.name;
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") return { kind: "refused" };
  if (name === "NotReadableError" || name === "AbortError" || name === "TrackStartError") return { kind: "failed", code: "microphone-busy", again: false };
  return { kind: "off", why: "none-found" };
}
const open = () => navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
/** Asked for again whenever the company is another one: they agreed to that one and to no other. */
const agreed = () => { const a = read(AGREED); return a !== null && a === (can?.service ?? ""); };

function start(how: How) {
  // Words nobody has taken yet are not thrown away for new ones.
  if (take || ending || sending || !can?.on || is("off") || is("unknown") || is("heard")) return;
  kept = null; if (!agreed()) { set({ kind: "consent" }); return; }
  watch(); const t: Take = (take = { how, rec: null, stream: null, bits: [], thrown: false, sinceMs: 0, end: null, meter: null }); set({ kind: "asking" });
  open().then((stream) => {
    // Let go before the ear was open: then it closes again and nothing was heard.
    if (take !== t) { shut(stream); return; }
    try {
      t.stream = stream; const rec = (t.rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 48_000 }));
      rec.ondataavailable = (e) => { if (!t.thrown && e.data.size) t.bits.push(e.data); };
      rec.onstop = () => { const bits = t.bits; t.bits = []; if (t.thrown) return; if (take === t) take = null; if (ending === t) ending = null; close(t); void wordsOf(new Blob(bits, { type: rec.mimeType || type })); };
      rec.onerror = () => broke(t);
      // A headset pulled out ends it, and what was said until then still counts.
      for (const track of stream.getTracks()) track.onended = () => finish();
      rec.start(); t.sinceMs = Date.now(); t.end = setTimeout(finish, can!.maxSeconds * 1000); t.meter = meter(stream); set({ kind: "listening", sinceMs: t.sinceMs, how });
    } catch { broke(t); }
  }, (e: unknown) => { if (take !== t) return; take = null; set(refusalOf(e)); });
}

/** The recorder gave up in the middle. */
function broke(t: Take) {
  if (take !== t && ending !== t) return; t.thrown = true; t.bits = []; take = ending = null; close(t); set({ kind: "failed", code: "microphone-busy", again: false });
}

/** Let go: what was said becomes words. */
function finish() {
  const t = take; if (!t) return;
  if (!t.rec || Date.now() - t.sinceMs < SHORTEST_MS) { drop(); set({ kind: "short" }); return; }
  take = null; ending = t; set({ kind: "getting" }); try { if (t.rec.state !== "inactive") t.rec.stop(); } catch { /* it has stopped by itself */ } close(t);
  // A recorder that never hands over its last bits must not leave the page waiting for ever.
  t.end = setTimeout(() => broke(t), 4_000);
}

/** Thrown away. Nothing of it leaves this device, and words still on their way are not waited for. */
function drop() {
  const t = take ?? ending; take = ending = null; if (t) { t.thrown = true; t.bits = []; try { if (t.rec && t.rec.state !== "inactive") t.rec.stop(); } catch { /* already still */ } close(t); }
  const c = sending; sending = null; c?.abort(); kept = null;
  if (is("asking") || is("listening") || is("getting")) set({ kind: "ready" });
}

async function wordsOf(sound: Blob) {
  const c = (sending = new AbortController()); let late = false; const stop = setTimeout(() => { late = true; c.abort(); }, ANSWER_WITHIN_MS); set({ kind: "getting" });
  const end = (next: VoiceState) => { if (sending !== c) return; sending = null; kept = next.kind === "failed" && next.again ? sound : null; set(next); };
  const failed = (code: string): VoiceState => ({ kind: "failed", code, again: PASSES.has(code) });
  try {
    const r = await fetch("/api/voice", { method: "POST", headers: { "content-type": sound.type }, body: sound, signal: c.signal }), b = (await r.json().catch(() => null)) as { text?: unknown; code?: unknown } | null;
    if (r.ok && typeof b?.text === "string") { const text = b.text.replace(/\s+/g, " ").trim(); end(text ? { kind: "heard", text, atMs: Date.now() } : { kind: "nothing" }); }
    else end(failed(typeof b?.code === "string" ? b.code : "voice-failed"));
  } catch { end(failed(late ? "voice-slow" : "voice-lost")); } finally { clearTimeout(stop); }
}
function tryAgain() { const sound = kept; kept = null; if (sound && !take && !ending && !sending) void wordsOf(sound); }

/** "All right": now the browser asks its own question, while nobody has to hold anything. */
async function agree() {
  if (!is("consent")) return; set({ kind: "asking" });
  try { shut(await open()); keep(AGREED, can?.service ?? ""); if (is("asking")) set({ kind: "ready" }); }
  catch (e) { const no = refusalOf(e); if (is("asking")) set(no); }
}
/** Back to waiting, once what happened has been read. */
function rest() { kept = null; if (!take && !ending && !sending && can?.on && !is("off")) set({ kind: "ready" }); }
/** The words, once. Whoever takes them sends them. */
function takeWords(): string | null { if (state.kind !== "heard") return null; const { text } = state; set({ kind: "ready" }); return text; }

/** A page nobody looks at hears nothing. */
function watch() {
  if (watching || typeof document === "undefined") return; watching = true; const gone = () => { if (take) drop(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) gone(); }); globalThis.window?.addEventListener?.("pagehide", gone);
}

/** Told how loud it is, 0 to 1, for as long as it listens. */
function onLevel(f: (level: number) => void): () => void { levels.add(f); return () => { levels.delete(f); }; }
const tapTalks = () => read(TAPS) === "on";
/** From now on one tap on the horn begins to listen, and the next one ends it. */
function setTapTalks(on: boolean) { keep(TAPS, on ? "on" : null); set({ ...state }); }

export const ear = { find, start, finish, drop, tryAgain, agree, rest, takeWords, onLevel, setTapTalks, now: () => state };
export function resetEarForTest() { drop(); state = NOTHING; can = null; type = undefined; asking = null; watching = false; hearers.clear(); levels.clear(); }

export interface Voice extends Omit<typeof ear, "now" | "find"> {
  state: VoiceState;
  /** Who turns the voice into words. Said on the page before the first time. */
  service: string | null;
  /** The longest one may talk. */
  maxSeconds: number;
  tapTalks: boolean;
  /** Is there a horn to draw? */
  canHear: boolean;
}
export function useVoice(): Voice {
  const s = useSyncExternalStore((f) => { hearers.add(f); return () => { hearers.delete(f); }; }, () => state, () => NOTHING);
  useEffect(() => { void find(); }, []);
  return useMemo(() => ({ ...ear, state: s, service: can?.service ?? null, maxSeconds: can?.maxSeconds ?? 30, tapTalks: tapTalks(), canHear: s.kind !== "unknown" && s.kind !== "off" }), [s]);
}
