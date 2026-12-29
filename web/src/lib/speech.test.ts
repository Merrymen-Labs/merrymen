import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { SpeechFailed, speechSetup, wordsOf } from "./speech";

type Keys = Parameters<typeof speechSetup>[1];
const NONE: Keys = { groqApiKey: undefined, llmProvider: undefined, llmApiKey: undefined, llmBaseUrl: undefined, telegramTranscribeKey: undefined, telegramTranscribeBase: "https://api.openai.com/v1" };
afterEach(() => mock.restoreAll());

/** Where the setup would send a recording, and with which key. */
async function goesTo(env: Record<string, string>, keys: Partial<Keys>): Promise<string> {
  const setup = speechSetup(env, { ...NONE, ...keys });
  if (!setup.service) return setup.why;
  let seen = "";
  mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    seen = `${setup.service!.name} ${new URL(url).host} ${(init.headers as Record<string, string>).authorization}`;
    return Response.json({ text: "x" });
  });
  await setup.service.words(new Uint8Array(1), "webm", "", new AbortController().signal);
  mock.restoreAll();
  return seen;
}

test("a key goes only to the company it already goes to", async () => {
  const groq = { MERRYMEN_VOICE: "groq" }, openai = { MERRYMEN_VOICE: "openai" };
  assert.equal(await goesTo(groq, { groqApiKey: "g" }), "Groq api.groq.com Bearer g");
  assert.equal(await goesTo(groq, { llmProvider: "groq", llmApiKey: "m" }), "Groq api.groq.com Bearer m");
  assert.equal(await goesTo(openai, { llmProvider: "openai", llmApiKey: "m" }), "OpenAI api.openai.com Bearer m");
  assert.equal(await goesTo(openai, { telegramTranscribeKey: "t" }), "OpenAI api.openai.com Bearer t");
  assert.equal(await goesTo(openai, { telegramTranscribeKey: "t", telegramTranscribeBase: "https://api.openai.com/v1/" }), "OpenAI api.openai.com Bearer t");

  // Another company's key, or one that goes to an address of the owner's own choosing.
  assert.equal(await goesTo(openai, { groqApiKey: "g" }), "voice-not-configured");
  assert.equal(await goesTo(groq, { telegramTranscribeKey: "t" }), "voice-not-configured");
  assert.equal(await goesTo(groq, { llmProvider: "openai", llmApiKey: "m" }), "voice-not-configured");
  assert.equal(await goesTo(openai, { telegramTranscribeKey: "t", telegramTranscribeBase: "https://whisper.example.test/v1" }), "voice-not-configured");
  assert.equal(await goesTo(openai, { llmProvider: "openai", llmApiKey: "m", llmBaseUrl: "https://proxy.example.test/v1" }), "voice-not-configured");
});

test("a key set for this alone comes first", async () => {
  assert.equal(await goesTo({ MERRYMEN_VOICE: " Groq ", MERRYMEN_VOICE_KEY: " own " }, { groqApiKey: "g" }), "Groq api.groq.com Bearer own");
  assert.equal(await goesTo({ MERRYMEN_VOICE: "groq", MERRYMEN_VOICE_KEY: "  " }, { groqApiKey: "g" }), "Groq api.groq.com Bearer g");
});

test("off is the answer until a company is named, whatever keys there are", async () => {
  for (const env of [{}, { MERRYMEN_VOICE: "" }, { MERRYMEN_VOICE: "yes" }, { MERRYMEN_VOICE_KEY: "k" }] as Record<string, string>[]) {
    assert.equal(await goesTo(env, { groqApiKey: "g", telegramTranscribeKey: "t" }), "voice-off");
  }
});

const piece = (text: string, no_speech_prob: number, avg_logprob: number) => ({ text, no_speech_prob, avg_logprob });

test("what the model makes up out of silence is not taken for words", () => {
  assert.equal(wordsOf({ text: "Thank you.", segments: [piece(" Thank you.", 0.93, -1.2)] }), "");
  assert.equal(wordsOf({ text: "sell it. Thank you.", segments: [piece(" sell it.", 0.01, -0.2), piece(" Thank you.", 0.93, -1.2)] }), "sell it.");
  // Doubtful in one way only is still a person speaking.
  assert.equal(wordsOf({ text: "a", segments: [piece("quiet voice", 0.9, -0.3), piece("mumbled", 0.1, -1.4)] }), "quiet voice mumbled");
});

test("words are tidied and bounded, and an answer without any text is a failure and not silence", () => {
  assert.equal(wordsOf({ text: "  what   about\n $PEPE? " }), "what about $PEPE?");
  assert.equal(wordsOf({ text: "a".repeat(9_000) }).length, 2_000);
  assert.equal(wordsOf({ text: "" }), "");
  for (const bad of [null, {}, { text: 5 }, { error: { message: "no" } }, "text"]) {
    assert.throws(() => wordsOf(bad), (e) => e instanceof SpeechFailed && e.why === "unreadable");
  }
});
