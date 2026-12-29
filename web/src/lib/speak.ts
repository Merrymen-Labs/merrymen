/**
 * WHO GIVES AN AGENT'S SENTENCE A VOICE.
 *
 * The other half of speech.ts: there an owner's voice becomes words, here an
 * agent's words become its voice. One company, ElevenLabs, because the three
 * voices were made there and exist nowhere else. Off until the operator names
 * it: sending people's news to a company is a decision, not a default.
 *
 * WHOSE KEY. One of its own, used for nothing else and sent to one fixed
 * address. A hosted owner's private keys are never read for this.
 *
 * WHAT THE COMPANY GETS. The sentence and the number of the voice. No name, no
 * address, no account.
 *
 * WHAT IS NEVER WRITTEN DOWN. The sentence, and whatever the company says when
 * it refuses, which can quote part of either. A failure carries a short code of
 * our own and nothing else.
 */
import { readBounded } from "../../../worker/src/bounded-read";
import { SETTINGS } from "../world/voice/make/cast.mjs";

export interface Spoken {
  /** An mp3 of one channel. */
  audio: Uint8Array<ArrayBuffer>;
  /** When each word of the sentence begins, in milliseconds from the start of the file. */
  words: number[];
}

export interface Speaker {
  /** The company's name, as a screen may show it. */
  readonly name: string;
  /** This sentence in this voice. Throws SpeakFailed. */
  say(text: string, voice: string, signal: AbortSignal): Promise<Spoken>;
}

/** Why there is no voice: the HTTP status, or "network", "timeout", "unreadable". Never the company's own text. */
export class SpeakFailed extends Error {
  constructor(readonly why: string) {
    super(why);
    this.name = "SpeakFailed";
  }
}

export type SpeakSetup =
  | { speaker: Speaker }
  | { speaker: null; why: "speak-off" | "speak-not-configured" };

const ADDRESS = "https://api.elevenlabs.io/v1/text-to-speech";
/** The quick one: it answers in a fraction of a second and costs half of what the recordings were made with. */
const MODEL = "eleven_v4_turbo";
/** The same kind of file as the recordings: 48,000 bits a second. */
const FORMAT = "mp3_24000_48";
const BYTES_PER_SECOND = 6_000;
/** Three hundred letters are about twenty seconds, 120 kB of sound and a third more on its way. */
const MOST_BYTES = 2_000_000;

/** MERRYMEN_SPEAK names the company ("elevenlabs"); anything else is off. */
export function speakSetup(env: Record<string, string | undefined>): SpeakSetup {
  if (env.MERRYMEN_SPEAK?.trim().toLowerCase() !== "elevenlabs") return { speaker: null, why: "speak-off" };
  const key = env.MERRYMEN_SPEAK_KEY?.trim();
  if (!key) return { speaker: null, why: "speak-not-configured" };
  const model = env.MERRYMEN_SPEAK_MODEL?.trim() ?? "";
  return { speaker: elevenLabs(key, /^[a-z0-9_]{3,40}$/.test(model) ? model : MODEL) };
}

/** "$PEPE" is a name with a sign before it, not dollars. As many words as before. */
export const asSaid = (text: string): string => text.replace(/\$(?=\p{L})/gu, "");

function elevenLabs(key: string, model: string): Speaker {
  return {
    name: "ElevenLabs",
    async say(text, voice, signal) {
      const said = asSaid(text);
      let answer: unknown;
      try {
        const res = await fetch(`${ADDRESS}/${encodeURIComponent(voice)}/with-timestamps?output_format=${FORMAT}`, {
          method: "POST",
          headers: { "xi-api-key": key, "content-type": "application/json" },
          body: JSON.stringify({ text: said, model_id: model, voice_settings: SETTINGS }),
          signal,
        });
        if (!res.ok) {
          await res.body?.cancel().catch(() => {});
          throw new SpeakFailed(String(res.status));
        }
        const body = await readBounded(res, MOST_BYTES);
        if (!body.ok) throw new SpeakFailed("unreadable");
        answer = JSON.parse(body.text);
      } catch (e) {
        if (e instanceof SpeakFailed) throw e;
        throw new SpeakFailed(signal.aborted ? "timeout" : e instanceof SyntaxError ? "unreadable" : "network");
      }
      return spokenOf(answer, said);
    },
  };
}

/** The sound and its words in the company's answer. */
export function spokenOf(answer: unknown, said: string): Spoken {
  const a = answer as { audio_base64?: unknown; alignment?: { characters?: unknown; character_start_times_seconds?: unknown } | null } | null;
  if (typeof a?.audio_base64 !== "string") throw new SpeakFailed("unreadable");
  const audio = new Uint8Array(Buffer.from(a.audio_base64, "base64"));
  if (audio.byteLength < 200) throw new SpeakFailed("unreadable");
  const at = [...said.matchAll(/\S+/g)].map((m) => m.index);
  const signs = a.alignment?.characters;
  const times = a.alignment?.character_start_times_seconds;
  // The times belong to this sentence only if its letters are these letters.
  if (Array.isArray(signs) && Array.isArray(times) && times.length === signs.length && signs.join("") === said) {
    const starts: number[] = [];
    let index = 0;
    let word = 0;
    for (let i = 0; i < signs.length && word < at.length; i++) {
      if (index >= at[word]!) {
        starts.push(Math.max(starts.at(-1) ?? 0, Math.round(Number(times[i]) * 1000) || 0));
        word++;
      }
      index += (signs[i] as string).length;
    }
    if (starts.length === at.length) return { audio, words: starts };
  }
  // Without them the words are spread over the sound by their place in the sentence.
  const ms = (audio.byteLength / BYTES_PER_SECOND) * 1000;
  return { audio, words: at.map((i) => Math.round((i / said.length) * ms)) };
}
