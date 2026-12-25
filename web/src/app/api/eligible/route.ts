/**
 * MAY THIS OWNER'S AGENT BUY THESE COINS NOW? One sentence each, and the one
 * thing that would change it.
 *
 * Only the asker's own agent: whose it is comes from the session, and the
 * request names coins and nothing else. It places, quotes and simulates
 * nothing. An answer here lets nothing through: the worker and the chain judge
 * every order again.
 */
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
import { tenantOf } from "@/lib/auth";
import { LOCAL, readOwnAgent, type Asker } from "@/lib/own-agent";
import { NO_STORE_HEADERS, perRouteLimiter, walletNotSupported } from "@/lib/route-guard";
import { readCanBuy } from "@/lib/services/can-buy";
import { PART_MS, tooLate, whileItAnswers } from "@/lib/within";

export const dynamic = "force-dynamic";

const MAX_COINS = 20;
const PER_MINUTE = 20;
const often = perRouteLimiter(PER_MINUTE);

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const asker: Asker | null = isHostedMode() ? tenantOf(req) : LOCAL;
  if (!asker) return refuse(401, "signed-out", "Sign in to ask about your own agent.");
  const coins = coinsIn(new URL(req.url).searchParams.get("addresses"));
  if (!coins) return refuse(400, "addresses-not-right", `Name one to ${MAX_COINS} coins by their addresses, with commas between them.`);
  const turn = often(asker);
  if (!turn.ok) return refuse(429, "eligible-too-often", "That was asked a lot. Try again in a moment.", turn.retryAfterSec);

  try {
    const now = Math.floor(Date.now() / 1000);
    const agent = await whileItAnswers(PART_MS, readOwnAgent(asker), tooLate);
    return NextResponse.json({ asOf: now, coins: await readCanBuy(agent, coins, now) }, { headers: NO_STORE_HEADERS });
  } catch {
    console.warn("[eligible] the records could not be read");
    return refuse(503, "eligible-unread", "Your agent's permission or records could not be read. Try again.", 5);
  }
}

function coinsIn(raw: string | null): string[] | null {
  const coins = [...new Set((raw ?? "").split(",").map((a) => a.trim().toLowerCase()))];
  return coins.length <= MAX_COINS && coins.every((a) => /^0x[0-9a-f]{40}$/.test(a)) ? coins : null;
}

function refuse(status: number, code: string, error: string, retryAfterSec?: number) {
  return NextResponse.json({ error, code }, { status, headers: { ...NO_STORE_HEADERS, ...(retryAfterSec ? { "Retry-After": String(retryAfterSec) } : {}) } });
}
