/**
 * WHO TURNS AN OWNER'S VOICE INTO WORDS.
 *
 * One small interface with a name a screen can show, and two companies behind
 * it, both of which speak the same way (`/audio/transcriptions`). Off until the
 * operator names one: sending people's voices to a company is a decision, not
 * a default.
 *
 * WHOSE KEY. The server's own, and only a key that already goes to that same
 * company: Groq's key to Groq, OpenAI's to OpenAI. The addresses are fixed
 * here, never read from a setting, so no key can be sent anywhere new. A hosted
 * owner's private keys live in their sealed settings and are never read for
 * this. On a self-hosted machine the server's keys are the owner's.
 *
 * WHAT IS NEVER WRITTEN DOWN. The sound, the words, the hints, and whatever the
 * company says when it refuses, which can quote part of a key. A failure
 * carries a short code of our own and nothing else.
 */
import type { ResolvedConfig } from "../../../worker/src/settings";
import { readBounded } from "../../../worker/src/bounded-read";
import type { SoundKind } from "./sound-length";

export interface SpeechService {
  /** The company's name, as a screen may show it. */
  readonly name: string;
  /** The words in one recording, "" when there were none. Throws SpeechFailed. */
  words(sound: Uint8Array<ArrayBuffer>, kind: SoundKind, hints: string, signal: AbortSignal): Promise<string>;
}

/** Why no words came: the HTTP status, or "network", "timeout", "unreadable". Never the company's own text. */
export class SpeechFailed extends Error {
  constructor(readonly why: string) {
    super(why);
    this.name = "SpeechFailed";
  }
}

export type SpeechSetup =
  | { service: SpeechService }
  | { service: null; why: "voice-off" | "voice-not-configured" };

type Keys = Pick<
  ResolvedConfig,
  "groqApiKey" | "llmProvider" | "llmApiKey" | "llmBaseUrl" | "telegramTranscribeKey" | "telegramTranscribeBase"
>;

const COMPANIES = {
  groq: { name: "Groq", base: "https://api.groq.com/openai/v1", model: "whisper-large-v3-turbo" },
  openai: { name: "OpenAI", base: "https://api.openai.com/v1", model: "whisper-1" },
} as const;

/** The key this server already uses with that company, if it has one. */
function keyFor(id: keyof typeof COMPANIES, keys: Keys): string | undefined {
  // The model key counts only while it goes to that company's own address.
  const model = keys.llmProvider === id && !keys.llmBaseUrl ? keys.llmApiKey : undefined;
  if (id === "groq") return keys.groqApiKey ?? model;
  const notes = keys.telegramTranscribeBase.replace(/\/+$/, "") === COMPANIES.openai.base ? keys.telegramTranscribeKey : undefined;
  return model ?? notes;
}

/** MERRYMEN_VOICE names the company ("groq" or "openai"); anything else is off. */
export function speechSetup(env: Record<string, string | undefined>, keys: Keys): SpeechSetup {
  const id = env.MERRYMEN_VOICE?.trim().toLowerCase();
  if (id !== "groq" && id !== "openai") return { service: null, why: "voice-off" };
  const key = env.MERRYMEN_VOICE_KEY?.trim() || keyFor(id, keys);
  if (!key) return { service: null, why: "voice-not-configured" };
  return { service: transcriber(COMPANIES[id], key) };
}

function transcriber(company: (typeof COMPANIES)[keyof typeof COMPANIES], key: string): SpeechService {
  return {
    name: company.name,
    async words(sound, kind, hints, signal) {
      const form = new FormData();
      form.append("file", new Blob([sound], { type: `audio/${kind}` }), `voice.${kind}`);
      form.append("model", company.model);
      form.append("response_format", "verbose_json");
      if (hints) form.append("prompt", hints);
      let answer: unknown;
      try {
        const res = await fetch(`${company.base}/audio/transcriptions`, {
          method: "POST",
          headers: { authorization: `Bearer ${key}` },
          body: form,
          signal,
        });
        if (!res.ok) throw new SpeechFailed(String(res.status));
        const body = await readBounded(res, 500_000);
        if (!body.ok) throw new SpeechFailed("unreadable");
        answer = JSON.parse(body.text);
      } catch (e) {
        if (e instanceof SpeechFailed) throw e;
        throw new SpeechFailed(signal.aborted ? "timeout" : e instanceof SyntaxError ? "unreadable" : "network");
      }
      return wordsOf(answer);
    },
  };
}

/** Half a minute of the fastest speech is far below this. */
const MOST_CHARS = 2_000;

/**
 * The words in the company's answer.
 *
 * Whisper writes something even when nobody spoke ("Thank you." is its
 * favourite), and marks such a piece as probably not speech and as a poor
 * guess. A piece that is both is dropped, by the two limits the model's own
 * authors use, so silence comes back as no words and is never sent as some.
 */
export function wordsOf(answer: unknown): string {
  const a = answer as { text?: unknown; segments?: unknown } | null;
  if (typeof a?.text !== "string") throw new SpeechFailed("unreadable");
  let text = a.text;
  if (Array.isArray(a.segments) && a.segments.length > 0) {
    text = (a.segments as { text?: unknown; no_speech_prob?: unknown; avg_logprob?: unknown }[])
      .filter((s) => !(Number(s?.no_speech_prob) > 0.6 && Number(s?.avg_logprob) < -1))
      .map((s) => (typeof s?.text === "string" ? s.text : ""))
      .join(" ");
  }
  return text.replace(/\s+/g, " ").trim().slice(0, MOST_CHARS);
}
