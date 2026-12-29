/**
 * THE HOUSE'S MODEL HOST, AND THE ONE THAT STANDS IN FOR IT.
 *
 * Every agent without a key of its own thinks on one host, with one key and one
 * bill. The day that host refuses, none of them has a model. So:
 *
 * A HOST THAT REFUSED IS LEFT ALONE for a while and then asked once more, by
 * itself: a bill, a key or a missing model does not mend within a tick, and a
 * host that answers nothing costs its whole patience every time. Until then
 * whoever asks hears at once what it said last, in the same words, so that
 * the owner is told the same thing (llm-failure.ts).
 *
 * A SECOND HOST STANDS IN, if the operator names one: MERRYMEN_LLM_SECOND_URL
 * (an OpenAI-compatible address, …/v1), MERRYMEN_LLM_SECOND_MODEL and
 * MERRYMEN_LLM_SECOND_KEY. It is asked the same question with the same tools,
 * and its answer goes through the same checks: a model proposes, whichever it
 * is.
 *
 * ONLY FOR WHAT IS ASKED ON THE HOUSE'S KEY. An owner's own key is asked every
 * time: its refusal is theirs to read, a key they have mended works at once,
 * and what they chose to tell one host is not told to another. Nor for the
 * writers of public lines (xpost, groupchat): they name their one model
 * themselves and never come through resolveLlm.
 *
 * Whether the first, the second or nobody answers is in the heartbeat
 * (fleet-wrong.ts), with the reason.
 */
import { outside, type WrongWhy } from "./fleet-wrong";
import type { LlmCreds } from "./llm";
import { describeLlmFailure, type LlmFailureKind } from "./llm-failure";
import { modelWaitMs } from "./model-wait";

type Env = Readonly<Record<string, string | undefined>>;

const HOUSE_KEYS = ["GROQ_API_KEY", "MERRYMEN_LLM_API_KEY", "ANTHROPIC_API_KEY"] as const;

/** An address a question may be sent to: https, or this machine. */
function addressOk(raw: string): boolean {
  try {
    const u = new URL(raw);
    return !u.username && !u.password && (u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)));
  } catch {
    return false;
  }
}

/** The host that stands in, or null when the operator named none (or half of one). */
export function secondHost(env: Env = process.env): LlmCreds | null {
  const baseUrl = env.MERRYMEN_LLM_SECOND_URL?.trim() ?? "", model = env.MERRYMEN_LLM_SECOND_MODEL?.trim() ?? "";
  if (!model || !addressOk(baseUrl)) return null;
  return { provider: "second", transport: "openai", baseUrl, apiKey: env.MERRYMEN_LLM_SECOND_KEY?.trim() ?? "", model, vision: false };
}

/** Marks what is asked on one of the house's own keys (llm.ts resolveLlm), which the house pays for too; anything else is given back as it came. */
export function onTheHouse(creds: LlmCreds, env: Env = process.env): LlmCreds {
  return creds.apiKey && HOUSE_KEYS.some((name) => env[name]?.trim() === creds.apiKey)
    ? { ...creds, house: { second: secondHost(env) }, bill: { what: "talks" } }
    : creds;
}

/** What a refusal says of the host, in the heartbeat's words. No word: it was about this one question. */
const WORD: Partial<Record<LlmFailureKind, WrongWhy<"model">>> = {
  billing: "billing",
  "key-rejected": "key",
  "model-missing": "missing",
  "rate-limited": "limit",
  "provider-down": "unreachable",
  unreachable: "unreachable",
};

/** After a refusal that waiting does not mend. */
export const REFUSED_REST_MS = 10 * 60_000;
/** After the second failure in a row to answer at all; doubled with each further one. */
export const SILENT_REST_MS = 60_000;
const SILENT_REST_MAX_MS = 15 * 60_000;
/** After a rate limit, and only while somebody else can answer: alone, a host is asked again as before. */
const LIMIT_REST_MS = 30_000;
/** How long the first host is waited for when a second one stands by. A healthy one needs seconds. */
export const FIRST_WAITS_MS = 25_000;

interface Rest {
  until: number;
  /** Failures to answer, one after another. */
  silent: number;
  said: unknown;
}

const kindOf = (error: unknown): LlmFailureKind => describeLlmFailure(error instanceof Error ? error.message : String(error)).kind;

export class ModelHosts {
  private readonly rests = new Map<string, Rest>();
  constructor(
    private readonly now: () => number = Date.now,
    private readonly log: (line: string) => void = (line) => console.warn(line),
  ) {}

  /**
   * `call` asks one host, with the time it may take. `own` is the caller's own
   * patience: when that has ended, it says nothing of the host and nobody else
   * is asked. `begun` says that part of an answer has been handed on already,
   * after which no other host may begin a second one.
   */
  async ask<T>(creds: LlmCreds, call: (host: LlmCreds, waitMs: number) => Promise<T>, own?: AbortSignal, begun: () => boolean = () => false): Promise<T> {
    if (!creds.house) return call(creds, modelWaitMs(creds));
    const second = creds.house.second, waitMs = modelWaitMs(creds);
    try {
      const value = await this.on(creds, second ? Math.min(FIRST_WAITS_MS, waitMs) : waitMs, second !== null, call, own);
      outside.uses({ model: "first" });
      outside.well("model");
      return value;
    } catch (error) {
      const why = WORD[kindOf(error)];
      if (!why || own?.aborted) throw error;
      if (second && !begun()) {
        try {
          const value = await this.on(second, modelWaitMs(second), false, call, own);
          outside.uses({ model: "second" });
          outside.wrong("model", "on-reserve");
          return value;
        } catch { /* the first one's reason is the one that somebody can mend */ }
      }
      outside.uses({ model: "none" });
      outside.wrong("model", why);
      throw error;
    }
  }

  private async on<T>(host: LlmCreds, waitMs: number, standIn: boolean, call: (host: LlmCreds, waitMs: number) => Promise<T>, own?: AbortSignal): Promise<T> {
    const key = JSON.stringify([host.provider, host.baseUrl, host.model, host.apiKey]), before = this.rests.get(key);
    if (before && before.until > this.now()) throw before.said;
    try {
      const value = await call(host, waitMs);
      if (this.rests.delete(key) && before!.until > 0) this.log(`[model] ${host.provider} answers again`);
      return value;
    } catch (error) {
      if (own?.aborted) throw error;
      const kind = kindOf(error);
      const silent = kind === "unreachable" || kind === "provider-down" ? (before?.silent ?? 0) + 1 : 0;
      const ms =
        kind === "billing" || kind === "key-rejected" || kind === "model-missing" ? REFUSED_REST_MS
        : silent > 1 ? Math.min(SILENT_REST_MS * 2 ** (silent - 2), SILENT_REST_MAX_MS)
        : kind === "rate-limited" && standIn ? LIMIT_REST_MS
        : 0;
      if (ms === 0 && silent === 0) this.rests.delete(key);
      else this.rests.set(key, { until: ms > 0 ? this.now() + ms : 0, silent, said: error });
      // The kind, never the message: that one may quote what was asked.
      if (ms >= SILENT_REST_MS) this.log(`[model] ${host.provider} is left alone for ${Math.round(ms / 60_000)} min: ${kind}${standIn ? "; the second host is asked meanwhile" : ""}`);
      throw error;
    }
  }
}

/** This process's own. */
export const modelHosts = new ModelHosts();
