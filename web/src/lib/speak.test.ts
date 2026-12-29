/** THE COMPANY THAT GIVES A SENTENCE ITS VOICE: what it is sent, what is made of its answer, and what is never repeated. */
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { asSaid, SpeakFailed, speakSetup, spokenOf } from "./speak";

afterEach(() => mock.restoreAll());
const KEY = "a-key-for-tests-only", ON = { MERRYMEN_SPEAK: "elevenlabs", MERRYMEN_SPEAK_KEY: KEY };
const AUDIO = Buffer.alloc(1_200, 7).toString("base64");
/** An answer in which every letter takes a tenth of a second. */
const answer = (text: string) => ({ audio_base64: AUDIO, alignment: { characters: [...text], character_start_times_seconds: [...text].map((_, i) => i / 10) } });

test("off until the operator names the company, and not on without a key of its own", () => {
  for (const env of [{}, { MERRYMEN_SPEAK: "1" }, { MERRYMEN_SPEAK: "on", MERRYMEN_SPEAK_KEY: KEY }, { MERRYMEN_SPEAK_KEY: KEY }]) assert.deepEqual(speakSetup(env), { speaker: null, why: "speak-off" });
  for (const key of [undefined, "", "  "]) assert.deepEqual(speakSetup({ MERRYMEN_SPEAK: "elevenlabs", MERRYMEN_SPEAK_KEY: key, ELEVENLABS_API_KEY: "another-key", GROQ_API_KEY: "another-key" }), { speaker: null, why: "speak-not-configured" });
  assert.equal(speakSetup({ ...ON, MERRYMEN_SPEAK: " ElevenLabs " }).speaker?.name, "ElevenLabs");
});

test("one fixed address gets the sentence and the voice, and nothing about anybody", async () => {
  const sent: { url: string; init: RequestInit }[] = [];
  mock.method(globalThis, "fetch", async (url: unknown, init: RequestInit) => { sent.push({ url: String(url), init }); return Response.json(answer("Bought 5 dollars of PEPE.")); });
  const got = await speakSetup(ON).speaker!.say("Bought 5 dollars of $PEPE.", "voice/1", new AbortController().signal);
  assert.equal(sent[0]!.url, "https://api.elevenlabs.io/v1/text-to-speech/voice%2F1/with-timestamps?output_format=mp3_24000_48");
  assert.deepEqual(sent[0]!.init.headers, { "xi-api-key": KEY, "content-type": "application/json" });
  assert.deepEqual(JSON.parse(String(sent[0]!.init.body)), { text: "Bought 5 dollars of PEPE.", model_id: "eleven_v4_turbo", voice_settings: { stability: 0.5, similarity_boost: 0.85 } });
  assert.deepEqual(got.words, [0, 700, 900, 1700, 2000]); assert.equal(got.audio.byteLength, 1_200);
  await speakSetup({ ...ON, MERRYMEN_SPEAK_MODEL: "eleven_flash_v2_5" }).speaker!.say("Yes.", "v", new AbortController().signal); assert.equal(JSON.parse(String(sent[1]!.init.body)).model_id, "eleven_flash_v2_5");
  await speakSetup({ ...ON, MERRYMEN_SPEAK_MODEL: "x\"},{" }).speaker!.say("Yes.", "v", new AbortController().signal); assert.equal(JSON.parse(String(sent[2]!.init.body)).model_id, "eleven_v4_turbo");
});

test("a coin's name is said without its sign, a sum keeps it, and no word is lost", () => {
  assert.equal(asSaid("Sold $PEPE for $6.10, not €5."), "Sold PEPE for $6.10, not €5.");
});

test("each word has its moment, also with letters that count as two, and also when the company sends no times or somebody else's", () => {
  const text = "Up 🚀 it went.", got = spokenOf(answer(text), text); assert.deepEqual(got.words, [0, 300, 500, 800]);
  for (const alignment of [null, undefined, { characters: ["a"], character_start_times_seconds: [0] }, { characters: [...text], character_start_times_seconds: [0] }]) {
    const { words } = spokenOf({ audio_base64: AUDIO, alignment }, text); assert.equal(words.length, 4); assert.equal(words[0], 0); assert.deepEqual([...words].sort((a, b) => a - b), words); assert.ok(words[3]! < 200, "inside the sound, which is a fifth of a second long");
  }
});

test("a refusal is told by its number and never by its words, which may quote the key or the sentence", async () => {
  const why = async (make: () => Promise<Response> | Response, signal = new AbortController().signal) => {
    mock.method(globalThis, "fetch", async () => make()); try { await speakSetup(ON).speaker!.say("My secret plan.", "v", signal); return "said"; } catch (e) { assert.ok(e instanceof SpeakFailed); assert.doesNotMatch(`${e.message} ${e.stack}`, /secret plan|a-key-for/); return e.why; }
  };
  for (const status of [400, 401, 402, 404, 429, 500]) assert.equal(await why(() => Response.json({ detail: { message: `no to ${KEY}: My secret plan.` } }, { status })), String(status));
  assert.equal(await why(() => { throw new TypeError(`fetch failed ${KEY}`); }), "network"); assert.equal(await why(() => new Response("<html>")), "unreadable"); assert.equal(await why(() => Response.json({ audio_base64: "" })), "unreadable"); assert.equal(await why(() => { throw new Error("aborted"); }, AbortSignal.abort()), "timeout");
});
