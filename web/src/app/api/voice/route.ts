/**
 * THE HORN: AN OWNER'S VOICE, ONCE, INTO WORDS.
 *
 * POST takes one recording (the body IS the sound) and answers with its words
 * and nothing else. GET says whether that works on this server, how long a
 * recording may be, and which company turns voice into words, so the screen can
 * name it before anybody speaks.
 *
 * Nothing is sent to the agent from here. The words go back to the owner, who
 * sees them and sends them, or does not.
 *
 * Kept: a number per owner per day (lib/voice-count-store.ts). Not kept, and not
 * logged: the sound, the words, the names sent along as spelling help, and the
 * company's own error text (lib/speech.ts).
 *
 * Every refusal has a `code` for the screen and a sentence for whoever reads
 * the answer raw. "Nobody spoke" is an answer, `{ text: "" }`, not a refusal.
 */
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
import { resolveConfig } from "../../../../../worker/src/settings";
import { diskAgent, hostedAgentFor } from "@/lib/agent-for";
import { tenantOf } from "@/lib/auth";
import { readBoundedBytes } from "@/lib/bounded-bytes";
import { withReadDb } from "@/lib/ledger";
import { NO_STORE_HEADERS, perRouteLimiter, walletNotSupported } from "@/lib/route-guard";
import { measureSound, type SoundKind } from "@/lib/sound-length";
import { SpeechFailed, speechSetup } from "@/lib/speech";
import { takeVoiceTurn } from "@/lib/voice-count-store";
import { heldCoinNames, voiceHints } from "@/lib/voice-hints";

export const dynamic = "force-dynamic";

const MAX_SECONDS = 30;
/** A recorder told to stop at thirty seconds stops a little after. */
const SPARE_SECONDS = 1;
/** Less than this is a press and not a word. The company bills ten seconds for it all the same. */
const SHORTEST_SECONDS = 0.3;
const MAX_BYTES = 1_500_000;
const PER_MINUTE = 6;
const OWNER_PER_DAY = 100;
const EVERYONE_PER_DAY = 2_000;
const ANSWER_WITHIN_MS = 20_000;

/** What a browser calls the three recordings we can measure. */
const KINDS: Record<string, SoundKind> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
  "audio/m4a": "mp4",
  "audio/x-m4a": "mp4",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/vnd.wave": "wav",
};

const often = perRouteLimiter(PER_MINUTE);

const setup = () => speechSetup(process.env, resolveConfig());

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const speech = setup();
  return NextResponse.json(
    {
      on: speech.service !== null,
      why: speech.service ? null : speech.why,
      service: speech.service?.name ?? null,
      maxSeconds: MAX_SECONDS,
      maxBytes: MAX_BYTES,
      // In the order a page should try them with MediaRecorder.isTypeSupported.
      types: ["audio/webm;codecs=opus", "audio/mp4", "audio/wav"],
    },
    { headers: NO_STORE_HEADERS },
  );
}

export async function POST(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const who = isHostedMode() ? tenantOf(req)?.toLowerCase() : "local";
  if (!who) return refuse(401, "signed-out", "Sign in to talk to your agent.");

  const speech = setup();
  if (!speech.service) {
    return refuse(503, speech.why, speech.why === "voice-off"
      ? "This server does not turn voice into words. Write instead."
      : "This server has no key for its speech service. Write instead.");
  }

  const kind = KINDS[(req.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase()];
  if (!kind) return refuse(415, "sound-type", "That kind of recording can't be used. Send webm, mp4 or wav.");
  const turn = often(who);
  if (!turn.ok) return refuse(429, "voice-too-often", "That was a lot at once. Try again in a moment.", turn.retryAfterSec);

  let sound: Uint8Array<ArrayBuffer> | "too-big";
  try {
    sound = await readBoundedBytes(req, MAX_BYTES);
  } catch {
    return refuse(400, "sound-cut-off", "The recording didn't arrive whole. Nothing was sent.");
  }
  if (sound === "too-big") return refuse(413, "sound-too-big", "That recording is too big.");
  if (sound.byteLength === 0) return words("");
  const measured = measureSound(sound);
  if (!measured) return refuse(415, "sound-unreadable", "That recording can't be read. Nothing was sent.");
  if (measured.kind !== kind) return refuse(415, "sound-type", "That recording is not what it says it is.");
  if (measured.seconds > MAX_SECONDS + SPARE_SECONDS) {
    return refuse(413, "sound-too-long", `A recording can be ${MAX_SECONDS} seconds at most.`);
  }
  if (measured.seconds < SHORTEST_SECONDS) return words("");

  try {
    const day = await takeVoiceTurn(who, { owner: OWNER_PER_DAY, everyone: everyonePerDay() });
    if (!day.ok) {
      return day.full === "owner"
        ? refuse(429, "voice-day-owner", "That is all the talking for today. You can still write.", untilTomorrow())
        : refuse(429, "voice-day-everyone", "Merrymen has reached its limit for voice today. You can still write.", untilTomorrow());
    }
  } catch {
    console.warn("[voice] today's count could not be read or written");
    return refuse(503, "voice-count-unread", "Voice can't be used right now. You can still write.");
  }

  const hints = voiceHints(await coinNames(req));
  const wait = new AbortController();
  const late = setTimeout(() => wait.abort(), ANSWER_WITHIN_MS);
  // Whoever closes the page stops the work, and stops paying for it.
  const gone = () => wait.abort();
  req.signal.addEventListener("abort", gone, { once: true });
  if (req.signal.aborted) gone();
  try {
    return words(await speech.service.words(sound, kind, hints, wait.signal));
  } catch (e) {
    const why = e instanceof SpeechFailed ? e.why : "error";
    console.warn(`[voice] ${speech.service.name} gave no words: ${why}`);
    if (why === "429") return refuse(503, "voice-busy", "Too many voices at once. Try again in a moment.", 15);
    if (why === "timeout") return refuse(504, "voice-slow", "That took too long. Nothing was sent.");
    return refuse(502, "voice-failed", "The recording could not be turned into words. Nothing was sent.");
  } finally {
    clearTimeout(late);
    req.signal.removeEventListener("abort", gone);
  }
}

const words = (text: string) => NextResponse.json({ text }, { headers: NO_STORE_HEADERS });

function refuse(status: number, code: string, error: string, retryAfterSec?: number) {
  return NextResponse.json(
    { error, code },
    { status, headers: { ...NO_STORE_HEADERS, ...(retryAfterSec ? { "Retry-After": String(retryAfterSec) } : {}) } },
  );
}

/** MERRYMEN_VOICE_PER_DAY: recordings for all owners together. Unreadable is the usual number, never none and never no limit. */
function everyonePerDay(): number {
  const set = (process.env.MERRYMEN_VOICE_PER_DAY ?? "").trim();
  return /^\d{1,7}$/.test(set) ? Number(set) : EVERYONE_PER_DAY;
}

/** Days are counted from midnight to midnight in UTC. */
const untilTomorrow = () => 86_400 - (Math.floor(Date.now() / 1000) % 86_400);

/** The names of what this owner's own agent holds, or none: they help the spelling and nothing waits on them. */
async function coinNames(req: Request): Promise<string[]> {
  try {
    const account = isHostedMode() ? await hostedAgentFor(req, "spot") : await diskAgent("spot");
    return account ? await withReadDb((db) => heldCoinNames(db, account), "spot") : [];
  } catch {
    return [];
  }
}
