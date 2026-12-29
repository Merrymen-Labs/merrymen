/**
 * AN AGENT'S LOOK: ANYBODY MAY SEE IT, ONLY ITS OWNER MAY CHANGE IT.
 *
 * GET ?slugs=a,b,c   the looks chosen by the owners of up to sixty agents
 * GET                the asker's own, which no browser keeps
 * PUT {owner, look}  the owner dresses their own agent
 *
 * An agent that is not in the answer has not been dressed. That is not a gap:
 * it has the look its address grows, and the page works that out by itself
 * (`lookOf` in world/look.ts). So a table we could not read is a 503 and never
 * an empty answer, which would put everybody back in the clothes they were
 * born with.
 *
 * The PUT takes no address. Whose agent it is comes from the session alone, so
 * there is no way even to name somebody else's. `owner` is who the page was
 * showing: a tab left open while another wallet signed in must not dress the
 * other one's agent.
 */
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
import { getIdentityStore, SLUG_RE } from "@merrymen/identity-store";
import { tenantOf } from "@/lib/auth";
import { readBoundedBytes } from "@/lib/bounded-bytes";
import { readLooks, saveLook } from "@/lib/look-store";
import { OWNER_CHANGED_SETTING, ownerMismatch } from "@/lib/order-owner";
import { NO_STORE_HEADERS, perRouteLimiter, walletNotSupported } from "@/lib/route-guard";
import { PART_MS, tooLate, whileItAnswers } from "@/lib/within";
import { checkLook } from "@/world/look";

export const dynamic = "force-dynamic";

const MOST_AT_ONCE = 60;
/** A whole look is about half a kilobyte. */
const MAX_BYTES = 4_000;
const PER_MINUTE = 20;
/** As the picture route: a new look shows within a minute, and a crowd costs one question. */
const PUBLIC_CACHE = "public, max-age=60, stale-while-revalidate=300";
/** On an owner's own machine there is one agent and no public address. No address can be this word. */
const THE_ONE_HERE = "local";

const often = perRouteLimiter(PER_MINUTE);

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const asked = new URL(req.url).searchParams.get("slugs");
  if (asked === null) return ownLook(req);
  const slugs = [...new Set(asked.split(","))];
  if (slugs.length > MOST_AT_ONCE || !slugs.every((s) => SLUG_RE.test(s))) {
    return refuse(400, "slugs-not-right", `Name one to ${MOST_AT_ONCE} agents by their public address, with commas between.`);
  }
  try {
    return NextResponse.json({ looks: await whileItAnswers(PART_MS, readLooks(slugs), tooLate) }, { headers: { "Cache-Control": PUBLIC_CACHE } });
  } catch {
    return unread();
  }
}

async function ownLook(req: Request) {
  const who = whoAsks(req);
  if (!who) return refuse(401, "signed-out", "Sign in to see your own agent's look.");
  try {
    const read = addressOf(who).then(async (at) => ({ slug: at === THE_ONE_HERE ? null : at, look: at ? ((await readLooks([at]))[at] ?? null) : null }));
    return NextResponse.json(await whileItAnswers(PART_MS, read, tooLate), { headers: NO_STORE_HEADERS });
  } catch {
    return unread();
  }
}

export async function PUT(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const who = whoAsks(req);
  if (!who) return refuse(401, "signed-out", "Sign in to dress your agent.");
  const turn = often(who);
  if (!turn.ok) return refuse(429, "look-too-often", "That was a lot of clothes at once. Try again in a moment.", { retryAfterSec: turn.retryAfterSec });

  const body = await bodyOf(req);
  if (body === "too-big") return refuse(413, "look-too-big", "That is more than a look. Nothing was changed.");
  if (!body) return refuse(400, "look-not-json", "That did not arrive whole. Nothing was changed.");
  if (who !== THE_ONE_HERE && (typeof body.owner !== "string" || ownerMismatch(body.owner, who))) {
    return refuse(409, "owner-changed", OWNER_CHANGED_SETTING);
  }
  const checked = checkLook(body.look);
  if (!checked.ok) return refuse(400, "look-not-right", `That look can't be worn: ${checked.field}. Nothing was changed.`, { field: checked.field });

  try {
    // Only this wait may be given up: once a look is on its way to the table, "nothing was changed" is for the table to say.
    const at = await whileItAnswers(PART_MS, addressOf(who), tooLate);
    if (!at) return refuse(404, "no-agent", "There is no agent to dress yet. Nothing was changed.");
    await saveLook(at, checked.look);
    return NextResponse.json({ slug: at === THE_ONE_HERE ? null : at, look: checked.look }, { headers: NO_STORE_HEADERS });
  } catch {
    console.warn("[look] a look could not be saved");
    return refuse(503, "look-not-saved", "The look could not be saved. Nothing was changed. Try again.");
  }
}

type Who = `0x${string}` | typeof THE_ONE_HERE;
const whoAsks = (req: Request): Who | null => (isHostedMode() ? tenantOf(req) : THE_ONE_HERE);
const addressOf = async (who: Who) => (who === THE_ONE_HERE ? who : ((await getIdentityStore().get(who))?.slug ?? null));

async function bodyOf(req: Request): Promise<{ owner?: unknown; look?: unknown } | "too-big" | null> {
  try {
    const bytes = await readBoundedBytes(req, MAX_BYTES);
    if (bytes === "too-big") return bytes;
    const said: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return said && typeof said === "object" ? said : null;
  } catch {
    return null;
  }
}

function unread() {
  console.warn("[look] the looks could not be read");
  return refuse(503, "look-unread", "The looks could not be read. Try again.", { retryAfterSec: 5 });
}

function refuse(status: number, code: string, error: string, more: { field?: string; retryAfterSec?: number } = {}) {
  return NextResponse.json(
    { error, code, ...(more.field ? { field: more.field } : {}) },
    { status, headers: { ...NO_STORE_HEADERS, ...(more.retryAfterSec ? { "Retry-After": String(more.retryAfterSec) } : {}) } },
  );
}
