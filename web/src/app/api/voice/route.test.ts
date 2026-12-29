/**
 * THE HORN, THROUGH THE REAL ROUTE. Only the speech company is a stand-in: what
 * it was sent, and that nothing it should never see was sent, is half the test.
 */
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import { getSettingsStore } from "../../../../../worker/src/settings-store";
import { ACCOUNT_A, ACCOUNT_B, insertHolding, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { CHROME_WEBM, CHROME_WEBM_EMPTY, SAFARI_MP4, mp4, wav, webm } from "@/lib/sound-fixture";
import { GET, POST } from "./route";

const HOUSE = "gsk_house_key_for_the_horn_0123456789";
const OWNERS_OWN = "gsk_private_key_of_one_owner_9876543210";
const VOICE_KEYS = ["MERRYMEN_VOICE", "MERRYMEN_VOICE_KEY", "MERRYMEN_VOICE_PER_DAY", "GROQ_API_KEY", "MERRYMEN_LLM_PROVIDER", "MERRYMEN_LLM_API_KEY",
  "MERRYMEN_LLM_BASE_URL", "MERRYMEN_TELEGRAM_TRANSCRIBE_KEY", "MERRYMEN_TELEGRAM_TRANSCRIBE_BASE"];
const SPOKEN = "sell half of the pepe";

let it: TestInstall;
let logged: string[] = [];
let sent: { url: string; key: string; form: FormData }[] = [];
let company: (signal: AbortSignal) => Promise<Response> | Response;
/** Six a minute is the limit, so each test speaks as somebody the limit has not met. */
let speaker = 0;
const someone = () => `0x${(++speaker).toString(16).padStart(40, "e")}` as `0x${string}`;

before(async () => {
  it = await openTestInstall(VOICE_KEYS);
  insertHolding(it.ledger, ACCOUNT_A, "GOBLIN", `0x${"1".repeat(40)}`, 9);
  insertHolding(it.ledger, ACCOUNT_A, "TA1B2C3D4E5F", `0x${"2".repeat(40)}`, 8);
  insertHolding(it.ledger, ACCOUNT_B, "SECRETCOIN", `0x${"3".repeat(40)}`, 9);
  mock.method(console, "warn", (...args: unknown[]) => { logged.push(args.map(String).join(" ")); });
  mock.method(console, "error", (...args: unknown[]) => { logged.push(args.map(String).join(" ")); });
  mock.method(console, "log", (...args: unknown[]) => { logged.push(args.map(String).join(" ")); });
  mock.method(globalThis, "fetch", async (input: unknown, init: RequestInit) => {
    sent.push({ url: String(input), key: String((init.headers as Record<string, string>).authorization), form: init.body as FormData });
    return company(init.signal!);
  });
});
beforeEach(() => {
  for (const key of VOICE_KEYS) delete process.env[key];
  process.env.MERRYMEN_VOICE = "groq";
  process.env.GROQ_API_KEY = HOUSE;
  it.hosted(true);
  rmSync(path.join(it.home, "voice-days.sqlite"), { recursive: true, force: true });
  logged = [];
  sent = [];
  company = () => Response.json({ text: ` ${SPOKEN} ` });
});
after(() => {
  mock.restoreAll();
  it.close();
});

const speak = (as: `0x${string}` | null, sound: Uint8Array<ArrayBuffer> = CHROME_WEBM, type = "audio/webm;codecs=opus", url = "/api/voice") =>
  POST(it.request(url, as, { method: "POST", body: sound, headers: { "content-type": type } }));
const answer = async (res: Response) => ({ status: res.status, body: (await res.json()) as { text?: string; code?: string; error?: string }, retry: Number(res.headers.get("retry-after")) });

test("an owner's recording comes back as its words, and as nothing else", async () => {
  const res = await speak(OWNER_A);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await answer(res), { status: 200, body: { text: SPOKEN }, retry: 0 });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.url, "https://api.groq.com/openai/v1/audio/transcriptions");
  assert.equal(sent[0]!.key, `Bearer ${HOUSE}`);
  assert.equal(sent[0]!.form.get("model"), "whisper-large-v3-turbo");
  const file = sent[0]!.form.get("file") as File;
  assert.equal(file.name, "voice.webm");
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), CHROME_WEBM);
});

test("a recording from an iPhone and a plain WAV are taken too", async () => {
  const who = someone();
  assert.equal((await answer(await speak(who, SAFARI_MP4, "audio/mp4"))).body.text, SPOKEN);
  assert.equal((await answer(await speak(who, wav(2), "audio/wav"))).body.text, SPOKEN);
  assert.deepEqual(sent.map((s) => (s.form.get("file") as File).name), ["voice.mp4", "voice.wav"]);
});

test("nobody speaks without signing in, and nothing of theirs is sent on", async () => {
  assert.deepEqual((await answer(await speak(null))).body.code, "signed-out");
  assert.equal((await speak(null)).status, 401);
  assert.equal(sent.length, 0);
});

test("on an owner's own machine there is nobody to sign in", async () => {
  it.hosted(false);
  assert.deepEqual(await answer(await speak(null)), { status: 200, body: { text: SPOKEN }, retry: 0 });
});

test("the other wallet's request is refused before anything is read", async () => {
  const got = await answer(await speak(OWNER_A, CHROME_WEBM, "audio/webm", "/api/voice?wallet=perps"));
  assert.equal(got.status, 400);
  assert.equal(got.body.code, "wallet-not-supported");
  assert.equal((await GET(it.request("/api/voice?wallet=perps", OWNER_A))).status, 400);
  assert.equal(sent.length, 0);
});

test("off until the operator names a company, and off for any other word", async () => {
  for (const set of [undefined, "", "1", "true", "on", "whisper"]) {
    if (set === undefined) delete process.env.MERRYMEN_VOICE;
    else process.env.MERRYMEN_VOICE = set;
    const got = await answer(await speak(someone()));
    assert.equal(got.status, 503, String(set));
    assert.equal(got.body.code, "voice-off", String(set));
    const told = (await (await GET(it.request("/api/voice", null))).json()) as Record<string, unknown>;
    assert.deepEqual([told.on, told.why, told.service], [false, "voice-off", null], String(set));
  }
  assert.equal(sent.length, 0);
});

test("on with no key is said to be not configured, never tried without one", async () => {
  delete process.env.GROQ_API_KEY;
  const got = await answer(await speak(someone()));
  assert.equal(got.status, 503);
  assert.equal(got.body.code, "voice-not-configured");
  assert.equal(((await (await GET(it.request("/api/voice", null))).json()) as { on: boolean }).on, false);
  assert.equal(sent.length, 0);
});

test("anybody may ask whether it is on, and is told the limits and the company's name but no key", async () => {
  const res = await GET(it.request("/api/voice", null));
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), {
    on: true, why: null, service: "Groq", maxSeconds: 30, maxBytes: 1_500_000,
    types: ["audio/webm;codecs=opus", "audio/mp4", "audio/wav"],
  });
  assert.ok(!text.includes(HOUSE));
  process.env.MERRYMEN_VOICE = "OpenAI";
  process.env.MERRYMEN_VOICE_KEY = "sk-a-key-of-its-own";
  assert.equal(((await (await GET(it.request("/api/voice", null))).json()) as { service: string }).service, "OpenAI");
});

test("an owner's private key is never used for this", async () => {
  await getSettingsStore("spot").put(OWNER_A, { groqApiKey: OWNERS_OWN, llmProvider: "groq", llmApiKey: OWNERS_OWN } as never);
  delete process.env.GROQ_API_KEY;
  assert.equal((await answer(await speak(OWNER_A))).body.code, "voice-not-configured");
  process.env.GROQ_API_KEY = HOUSE;
  await speak(OWNER_A);
  assert.deepEqual(sent.map((s) => s.key), [`Bearer ${HOUSE}`]);
});

test("the names of the owner's own coins go along as spelling help: no other owner's, no address, no amount", async () => {
  await speak(OWNER_A);
  const hints = String(sent[0]!.form.get("prompt"));
  assert.match(hints, /Merrymen/);
  assert.match(hints, /GOBLIN/);
  assert.ok(!hints.includes("SECRETCOIN"));
  assert.ok(!hints.includes("TA1B2C3D4E5F"));
  assert.ok(!/0x[0-9a-f]/i.test(hints));
  await speak(OWNER_NONE);
  assert.ok(!String(sent[1]!.form.get("prompt")).includes("GOBLIN"));
});

test("only sound we can measure, and only what it says it is", async () => {
  const page = new TextEncoder().encode("<!doctype html><title>hello</title> and more");
  for (const [what, sound, type, status, code] of [
    ["a page as text", page, "text/html", 415, "sound-type"],
    ["no type at all", CHROME_WEBM, "", 415, "sound-type"],
    ["an mp3", page, "audio/mpeg", 415, "sound-type"],
    ["a page called webm", page, "audio/webm", 415, "sound-unreadable"],
    ["an mp4 called webm", SAFARI_MP4, "audio/webm", 415, "sound-type"],
    ["a film called webm", webm(50, { codec: "V_VP8" }), "audio/webm", 415, "sound-unreadable"],
  ] as const) {
    const got = await answer(await speak(someone(), sound as Uint8Array<ArrayBuffer>, type));
    assert.deepEqual([got.status, got.body.code], [status, code], what);
  }
  assert.equal(sent.length, 0);
});

test("thirty seconds and a breath, and not a second more, however small the file is", async () => {
  assert.equal((await speak(someone(), webm(1_540))).status, 200);
  for (const [sound, type] of [[webm(1_560), "audio/webm"], [mp4({ samples: 1_600 }), "audio/mp4"], [wav(32, { rate: 8_000 }), "audio/wav"]] as const) {
    const got = await answer(await speak(someone(), sound, type));
    assert.deepEqual([got.status, got.body.code], [413, "sound-too-long"], type);
  }
  assert.equal(sent.length, 1);
});

test("a body over the limit is refused by its declared size, and by its real one when it declares none", async () => {
  const big = wav(20, { rate: 48_000 });
  assert.ok(big.byteLength > 1_500_000);
  let read = 0;
  const declared = it.request("/api/voice", someone(), { method: "POST", headers: { "content-type": "audio/wav", "content-length": String(big.byteLength) },
    body: new ReadableStream({ pull(c) { read++; c.enqueue(big.slice(0, 1000)); } }, { highWaterMark: 0 }), duplex: "half" } as RequestInit);
  assert.equal((await answer(await POST(declared))).body.code, "sound-too-big");
  assert.equal(read, 0, "not a byte of it was read");
  let given = 0;
  const silent = it.request("/api/voice", someone(), { method: "POST", headers: { "content-type": "audio/wav" },
    body: new ReadableStream({ pull(c) { given++; c.enqueue(new Uint8Array(100_000)); } }, { highWaterMark: 0 }), duplex: "half" } as RequestInit);
  assert.equal((await answer(await POST(silent))).status, 413);
  assert.ok(given <= 17, `stopped reading after ${given} pieces`);
  assert.equal(sent.length, 0);
});

test("a press with nobody speaking is no words, and costs nothing", async () => {
  for (const sound of [new Uint8Array(0), CHROME_WEBM_EMPTY, webm(10)]) {
    assert.deepEqual(await answer(await speak(someone(), sound)), { status: 200, body: { text: "" }, retry: 0 });
  }
  assert.equal(sent.length, 0);
});

test("six a minute for one owner, and the next owner is not held up by it", async () => {
  const one = someone();
  for (let i = 0; i < 6; i++) assert.equal((await speak(one)).status, 200);
  const got = await answer(await speak(one));
  assert.deepEqual([got.status, got.body.code], [429, "voice-too-often"]);
  assert.ok(got.retry >= 1 && got.retry <= 60);
  assert.equal((await speak(someone())).status, 200);
});

test("everybody's day has an end, and the wait until midnight is said", async () => {
  process.env.MERRYMEN_VOICE_PER_DAY = "2";
  assert.equal((await speak(someone())).status, 200);
  assert.equal((await speak(someone())).status, 200);
  const got = await answer(await speak(someone()));
  assert.deepEqual([got.status, got.body.code], [429, "voice-day-everyone"]);
  assert.ok(got.retry >= 1 && got.retry <= 86_400);
  assert.equal(sent.length, 2);
  // A number nobody can read is the usual limit: not none, and not "no limit".
  process.env.MERRYMEN_VOICE_PER_DAY = "lots";
  assert.equal((await speak(someone())).status, 200);
});

test("a day's count that cannot be read stops it, and is never taken for a fresh day", async () => {
  mkdirSync(path.join(it.home, "voice-days.sqlite"));
  const got = await answer(await speak(someone()));
  assert.deepEqual([got.status, got.body.code], [503, "voice-count-unread"]);
  assert.equal(sent.length, 0);
});

test("whatever goes wrong at the company has a code of ours, and none of its words", async () => {
  const secret = `Invalid API Key provided: ${HOUSE}`;
  for (const [what, reply, status, code] of [
    ["refused key", () => Response.json({ error: { message: secret } }, { status: 401 }), 502, "voice-failed"],
    ["too many", () => Response.json({ error: { message: secret } }, { status: 429 }), 503, "voice-busy"],
    ["broken", () => new Response(secret, { status: 500 }), 502, "voice-failed"],
    ["not JSON", () => new Response("<html>"), 502, "voice-failed"],
    ["no text in it", () => Response.json({ ok: true }), 502, "voice-failed"],
    ["no line", () => { throw new TypeError(secret); }, 502, "voice-failed"],
  ] as const) {
    company = reply as typeof company;
    const res = await speak(someone());
    const raw = await res.clone().text();
    assert.deepEqual([(await answer(res)).body.code, res.status], [code, status], what);
    assert.ok(!raw.includes(HOUSE), what);
  }
  assert.equal(logged.length, 6);
  assert.deepEqual(logged.slice(0, 3), ["[voice] Groq gave no words: 401", "[voice] Groq gave no words: 429", "[voice] Groq gave no words: 500"]);
  assert.ok(!logged.join("\n").includes(HOUSE));
});

test("whoever closes the page stops the work", async () => {
  const leave = new AbortController();
  let stopped = false;
  company = (signal) => new Promise((_, no) => signal.addEventListener("abort", () => { stopped = true; no(signal.reason); }));
  const began = Date.now();
  const pending = POST(it.request("/api/voice", someone(), { method: "POST", body: CHROME_WEBM, headers: { "content-type": "audio/webm" }, signal: leave.signal }));
  setTimeout(() => leave.abort(), 30);
  assert.equal((await answer(await pending)).body.code, "voice-slow");
  assert.equal(stopped, true);
  assert.ok(Date.now() - began < 5_000, "stopped at once, not when the twenty seconds were up");
});

test("neither the sound nor the words are kept or logged anywhere", async () => {
  await speak(OWNER_A);
  await speak(OWNER_B);
  assert.deepEqual(logged, []);
  const files = readdirSync(it.home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
  assert.ok(files.some((f) => f.endsWith("voice-days.sqlite")));
  for (const file of files) {
    const held = readFileSync(file);
    assert.equal(held.indexOf(SPOKEN), -1, file);
    assert.equal(held.indexOf(Buffer.from(CHROME_WEBM.slice(300, 400))), -1, file);
  }
});
