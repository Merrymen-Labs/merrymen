/**
 * AN AGENT'S SENTENCE, SAID OUT LOUD.
 *
 * POST takes one sentence that this owner's agent has said, and whose body
 * stands there, and answers with the sound of it and when each word begins.
 * GET says whether that works on this server and which company does it, so the
 * screen can name it before the first sentence leaves.
 *
 * Only an owner may ask, and only for what their own agent has said to them in
 * the talk (lib/speak-said.ts), has written down as the reason of a decision,
 * or says anyway because the app has it say so (world/voice/own.ts). So this is
 * no machine that reads anything out for anybody.
 *
 * A sentence is paid for once: the sound is kept in memory while there is room,
 * and two who ask for the same one at the same moment share one answer. After
 * the company has refused the key or the bill, it is left alone for a while.
 *
 * Kept: a number of letters per owner per day (lib/speak-count-store.ts). Not
 * kept beyond this process, and never logged: the sentences and their sound.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
import { diskAgent, hostedAgentFor } from "@/lib/agent-for";
import { tenantOf } from "@/lib/auth";
import { readBoundedBytes } from "@/lib/bounded-bytes";
import { withReadDb } from "@/lib/ledger";
import { NO_STORE_HEADERS, perRouteLimiter, walletNotSupported } from "@/lib/route-guard";
import { SpeakFailed, speakSetup, type Speaker, type Spoken } from "@/lib/speak";
import { takeLetters } from "@/lib/speak-count-store";
import { saidTo } from "@/lib/speak-said";
import { CAST } from "@/world/voice/make/cast.mjs";
import { isOwn } from "@/world/voice/own";

export const dynamic = "force-dynamic";

/** One piece. A longer answer is asked for sentence by sentence, so that its beginning is heard at once. */
const MOST_LETTERS = 300;
const MOST_BODY = 4_000;
const PER_MINUTE = 24;
/** About twenty trades with their reasons, or seven whole answers. */
const OWNER_PER_DAY = 3_000;
const EVERYONE_PER_DAY = 100_000;
const ANSWER_WITHIN_MS = 12_000;
/** The company said no to the key or the bill: every sentence would be turned back the same way. */
const REFUSED = new Set(["401", "402", "403", "404"]);
const REST_MS = 5 * 60_000;
/** About a hundred sentences. */
const KEEP_BYTES = 8_000_000;
/** The reasons of so many decisions: more than the tape on the page goes back. */
const REASONS = 60;

const often = perRouteLimiter(PER_MINUTE);
const kept = new Map<string, Spoken>();
const coming = new Map<string, Promise<Spoken>>();
let restsUntilMs = 0;

const restSec = () => Math.max(0, Math.ceil((restsUntilMs - Date.now()) / 1000));

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const { speaker, ...no } = speakSetup(process.env);
  const why = "why" in no ? no.why : restSec() ? "speak-resting" : null;
  return NextResponse.json(
    { on: why === null, why, service: speaker?.name ?? null, maxLetters: MOST_LETTERS },
    { headers: NO_STORE_HEADERS },
  );
}

export async function POST(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const who = isHostedMode() ? tenantOf(req)?.toLowerCase() : "local";
  if (!who) return refuse(401, "signed-out", "Sign in to hear your agent.");

  const setup = speakSetup(process.env);
  if (!setup.speaker) {
    return refuse(503, setup.why, setup.why === "speak-off"
      ? "This server gives no voice to sentences. They stand on the page."
      : "This server has no key for its voices. The words stand on the page.");
  }

  const asked = await sentenceOf(req);
  if (asked === "unreadable") return refuse(400, "speak-unreadable", "Send one sentence and whose voice it is.");
  if (asked === "too-long") return refuse(413, "speak-too-long", `At most ${MOST_LETTERS} letters at a time.`);
  const turn = often(who);
  if (!turn.ok) return refuse(429, "speak-too-often", "That was a lot at once. Try again in a moment.", turn.retryAfterSec);
  // What was just said is in memory. The ledger is asked only when that is not where the words come from.
  if (!isOwn(asked.text, saidTo(who)) && !isOwn(asked.text, [...saidTo(who), ...(await reasonsOf(req))])) {
    return refuse(403, "speak-not-said", "I only say out loud what I have said or written myself.");
  }

  const voice = CAST[asked.figure].voice;
  const key = createHash("sha256").update(`${setup.speaker.name}\n${voice}\n${process.env.MERRYMEN_SPEAK_MODEL ?? ""}\n${asked.text}`).digest("hex");
  const had = kept.get(key);
  if (had) {
    kept.delete(key);
    kept.set(key, had);
    return sound(had);
  }
  try {
    let one = coming.get(key);
    if (!one) {
      if (restSec()) return refuse(503, "speak-resting", "My voice is resting. The words stand on the page.", restSec());
      one = make(setup.speaker, asked.text, voice, who);
      coming.set(key, one);
      const gone = () => coming.delete(key);
      one.then((s) => { keep(key, s); gone(); }, gone);
    }
    return sound(await one);
  } catch (e) {
    if (e instanceof Full) {
      return e.whose === "owner"
        ? refuse(429, "speak-day-owner", "I've said enough out loud for today. The words stand on the page.", untilTomorrow())
        : refuse(429, "speak-day-everyone", "Merrymen has reached its limit for voices today. The words stand on the page.", untilTomorrow());
    }
    if (e instanceof Uncounted) return refuse(503, "speak-count-unread", "I can't speak right now. The words stand on the page.");
    const why = e instanceof SpeakFailed ? e.why : "error";
    if (why === "429") return refuse(503, "speak-busy", "Too many voices at once. Try again in a moment.", 10);
    if (why === "timeout") return refuse(504, "speak-slow", "My voice took too long. The words stand on the page.");
    if (REFUSED.has(why)) return refuse(503, "speak-resting", "My voice is resting. The words stand on the page.", restSec());
    return refuse(502, "speak-failed", "I couldn't say that out loud. The words stand on the page.");
  }
}

/** The day had no room for these letters. */
class Full extends Error {
  constructor(readonly whose: "owner" | "everyone") { super(whose); }
}
/** Today's count could not be read or written, so nothing is spent. */
class Uncounted extends Error {}

/**
 * Counts the letters, then asks the company. Whoever closes the page does not
 * stop it: the letters are billed from the moment they were sent, and the next
 * one to ask gets the sound for nothing.
 */
async function make(speaker: Speaker, text: string, voice: string, who: string): Promise<Spoken> {
  const day = await takeLetters(who, text.length, { owner: OWNER_PER_DAY, everyone: everyonePerDay() }).catch(() => {
    console.warn("[speak] today's count could not be read or written");
    throw new Uncounted();
  });
  if (!day.ok) throw new Full(day.full);
  const wait = new AbortController();
  const late = setTimeout(() => wait.abort(), ANSWER_WITHIN_MS);
  try {
    return await speaker.say(text, voice, wait.signal);
  } catch (e) {
    const why = e instanceof SpeakFailed ? e.why : "error";
    if (REFUSED.has(why)) restsUntilMs = Date.now() + REST_MS;
    console.warn(`[speak] ${speaker.name} gave no voice: ${why}${REFUSED.has(why) ? ", left alone for five minutes" : ""}`);
    throw e;
  } finally {
    clearTimeout(late);
  }
}

function keep(key: string, s: Spoken) {
  kept.set(key, s);
  let bytes = 0;
  for (const [k, v] of [...kept].reverse()) if ((bytes += v.audio.byteLength) > KEEP_BYTES) kept.delete(k);
}

const sound = (s: Spoken) =>
  new Response(s.audio, { headers: { ...NO_STORE_HEADERS, "Content-Type": "audio/mpeg", "X-Words": s.words.join(",") } });

function refuse(status: number, code: string, error: string, retryAfterSec?: number) {
  return NextResponse.json(
    { error, code },
    { status, headers: { ...NO_STORE_HEADERS, ...(retryAfterSec ? { "Retry-After": String(retryAfterSec) } : {}) } },
  );
}

async function sentenceOf(req: Request): Promise<{ text: string; figure: keyof typeof CAST } | "unreadable" | "too-long"> {
  try {
    const raw = await readBoundedBytes(req, MOST_BODY);
    if (raw === "too-big") return "too-long";
    const body = JSON.parse(new TextDecoder().decode(raw)) as { text?: unknown; figure?: unknown } | null;
    if (typeof body?.text !== "string" || typeof body.figure !== "string" || !Object.hasOwn(CAST, body.figure)) return "unreadable";
    const text = body.text.replace(/\s+/g, " ").trim();
    if (!text) return "unreadable";
    return text.length > MOST_LETTERS ? "too-long" : { text, figure: body.figure as keyof typeof CAST };
  } catch {
    return "unreadable";
  }
}

/** What this owner's own agent wrote down as its reasons, the newest. None when that cannot be read: then they are not spoken. */
async function reasonsOf(req: Request): Promise<string[]> {
  try {
    const account = isHostedMode() ? await hostedAgentFor(req, "spot") : await diskAgent("spot");
    if (!account) return [];
    return await withReadDb(async (db) => {
      if (!db) return [];
      const rows = (await db
        .prepare("SELECT reason FROM decisions WHERE LOWER(agent_id) = ? AND reason IS NOT NULL ORDER BY at DESC LIMIT ?")
        .all(account.toLowerCase(), REASONS)) as { reason: string }[];
      return rows.map((r) => r.reason);
    }, "spot");
  } catch {
    return [];
  }
}

/** MERRYMEN_SPEAK_PER_DAY: letters for all owners together. Unreadable is the usual number, never none and never no limit. */
function everyonePerDay(): number {
  const set = (process.env.MERRYMEN_SPEAK_PER_DAY ?? "").trim();
  return /^\d{1,8}$/.test(set) ? Number(set) : EVERYONE_PER_DAY;
}

/** Days are counted from midnight to midnight in UTC. */
const untilTomorrow = () => 86_400 - (Math.floor(Date.now() / 1000) % 86_400);
