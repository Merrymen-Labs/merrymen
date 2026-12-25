/**
 * WHY THIS OWNER'S AGENT IS QUIET: one reason, whose job it is, and since when.
 *
 * Only the owner's own agent, and the request names nobody: whose it is comes
 * from the session alone. The reason is found in services/why-quiet.ts, from
 * records.
 *
 * "Nothing was recorded" is an answer. "We could not read the records" is not,
 * and is a 503: a screen must not tell somebody that nothing is written about
 * their money because a database was away for a second.
 */
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
import { readAgentEnergy } from "@/lib/agent-energy";
import { tenantOf } from "@/lib/auth";
import { withReadDb } from "@/lib/ledger";
import { accountsIn, LOCAL, readOwnAgent, type Asker } from "@/lib/own-agent";
import { NO_STORE_HEADERS, perRouteLimiter, walletNotSupported } from "@/lib/route-guard";
import { readWhyQuiet, whyWithoutLedger } from "@/lib/services/why-quiet";

export const dynamic = "force-dynamic";

/** About twenty small reads each time: plenty for a person, a brake on a loop. */
const PER_MINUTE = 10;
const often = perRouteLimiter(PER_MINUTE);

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const asker: Asker | null = isHostedMode() ? tenantOf(req) : LOCAL;
  if (!asker) return refuse(401, "signed-out", "Sign in to ask about your own agent.");
  const turn = often(asker);
  if (!turn.ok) return refuse(429, "why-too-often", "That was asked a lot. Try again in a moment.", turn.retryAfterSec);

  try {
    const agent = await readOwnAgent(asker);
    const now = Math.floor(Date.now() / 1000);
    const account = agent.grant?.smartAccount ?? null;
    const energy = await readAgentEnergy(account);
    const question = {
      tenant: asker, account, chainId: agent.grant?.chainId ?? null, grantedAt: agent.grant?.grantedAt ?? null, expiresAt: agent.grant?.expiresAt ?? null,
      settings: agent.settings, ownKey: agent.ownKey, ownMachine: asker === LOCAL, now,
      energySpent: !!energy && energy.gated && energy.level !== "full" && energy.spent && now < energy.resetsAt,
    };
    const answer = await withReadDb(
      async (db) => (db ? readWhyQuiet(db, { ...question, accounts: await accountsIn(db, agent) }) : whyWithoutLedger(question)),
      "spot",
    );
    return NextResponse.json(answer, { headers: NO_STORE_HEADERS });
  } catch {
    console.warn("[why-quiet] the records could not be read");
    return refuse(503, "why-unread", "Your agent's records could not be read. Try again.");
  }
}

function refuse(status: number, code: string, error: string, retryAfterSec?: number) {
  return NextResponse.json({ error, code }, { status, headers: { ...NO_STORE_HEADERS, ...(retryAfterSec ? { "Retry-After": String(retryAfterSec) } : {}) } });
}
