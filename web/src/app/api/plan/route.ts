/**
 * AN OWNER'S PAGE HANDS IN THE TRANSACTION OF A PAYMENT, so that it counts a minute later and not at the next round of
 * the orchestrator, which finds it on the chain in any case (worker/src/plan).
 *
 * Nothing is believed here: the transaction is read from the chain, it has to be deep enough, and it counts for the
 * account the dollars came from, whoever hands it in. Handed in twice, or found by the round first, it is one payment.
 *
 * Without a flat price in force this route does not exist.
 */
import { NextResponse } from "next/server";
import { createPublicClient } from "viem";
import { isHostedMode, robinhoodChain } from "@merrymen/core";
import { tenantOf } from "@/lib/auth";
import { readBoundedBytes } from "@/lib/bounded-bytes";
import { webChainRead } from "@/lib/chain-read";
import { planInForce } from "@/lib/plan-answer";
import { NO_STORE_HEADERS, ownAnswer, perRouteLimiter, walletNotSupported } from "@/lib/route-guard";
import { smallTable } from "@/lib/small-table";
import { OUTSIDE_MS, tooLate, within } from "@/lib/within";
import type { RpcCall } from "../../../../../worker/src/chain-capital";
import { readHandedIn } from "../../../../../worker/src/plan/chain";
import { bookPayments, PLAN_DDL } from "../../../../../worker/src/plan/store";

export const dynamic = "force-dynamic";

const often = perRouteLimiter(12);
const books = smallTable({ file: "plan.db", schema: PLAN_DDL, lock: 1_297_692_171 });
const chain = createPublicClient({ chain: robinhoodChain, transport: webChainRead(process.env.MERRYMEN_RPC_MAINNET) });
const ask: RpcCall = (method, params) => chain.request({ method, params } as never) as Promise<unknown>;

export async function POST(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const plan = isHostedMode() ? planInForce() : null;
  if (!plan) return new NextResponse(null, { status: 404, headers: NO_STORE_HEADERS });
  const who = tenantOf(req);
  if (!who) return ownAnswer({ error: "Sign in first.", code: "signed-out" }, { status: 401 });
  const turn = often(who);
  if (!turn.ok) return ownAnswer({ error: "That was asked very often. Try again in a moment.", code: "plan-too-often", retryAfterSec: turn.retryAfterSec }, { status: 429, headers: { "Retry-After": String(turn.retryAfterSec) } });
  let tx: unknown;
  try {
    const raw = await readBoundedBytes(req, 500);
    tx = (JSON.parse(new TextDecoder().decode(raw as Uint8Array)) as { tx?: unknown }).tx;
  } catch { tx = null; }
  if (typeof tx !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(tx)) return ownAnswer({ error: "That is no transaction.", code: "plan-no-transaction" }, { status: 400 });
  try {
    const seen = await within(OUTSIDE_MS * 2, readHandedIn(ask, tx.toLowerCase(), plan.addresses), tooLate);
    if (seen.kind === "paid") await books.use((db) => bookPayments(db, seen.payments, "page", Math.floor(Date.now() / 1000)));
    return ownAnswer({ counted: seen.kind === "paid", seen: seen.kind });
  } catch {
    return ownAnswer({ error: "Nobody could look just now. It is counted later in any case.", code: "plan-unread" }, { status: 503 });
  }
}
