/**
 * WHO PAYS THE NETWORK FEE OF A WITHDRAWAL.
 *
 * GET  whether the house does, for this login's account today, and to which addresses; or why not, so that the page can
 *      say what to do instead of only asking for ETH: "signin", "wallet", "today", "account", or "unread": nobody knows.
 * POST takes one thing, the call, and answers the whole operation with the fee paid for, for its owner to sign. What has
 *      to be true for that, and in which order it is put together: lib/sponsored-withdrawal.ts.
 *
 * TWO PROOFS, because it is the house's money: the ticket says that whoever asks signed with the key of this account
 * (it lies here, under the relay's path, for the ticket's cookie to come along), and the session says whose login it
 * is. The relay itself still needs only the ticket: whoever is signed out takes their money home with their own ETH.
 *
 * NOT THERE unless this is the hosted service and it has a policy for withdrawals.
 */
import { pimlicoBundlerUrl, robinhoodChain, robinhoodTestnet } from "@merrymen/core";
import type { Hex } from "viem";
import { tenantOf } from "@/lib/auth";
import { steadyPace } from "@/lib/pace";
import { readTicket } from "@/lib/recovery-ticket";
import { redactUrls } from "../../../../../../../worker/src/redact-urls";
import { ownAnswer, walletNotSupported } from "@/lib/route-guard";
import { paidWallets, payWithdrawal, whyNotPaid } from "@/lib/sponsored-withdrawal";
import { withdrawalPolicy } from "@/lib/sponsored-withdrawal-store";

export const runtime = "nodejs";

const KNOWN_CHAINS = new Set<number>([robinhoodChain.id, robinhoodTestnet.id]);
/** As much as the relay takes: the call is the larger part of an operation. */
const MAX_BODY = 48 * 1024;
/** Each is several questions to the bundler. A person needs one or two. */
const pace = steadyPace({ owner: 6 });
type Ctx = { params: Promise<{ chainId: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const chainId = Number((await ctx.params).chainId), tenant = tenantOf(req), account = new URL(req.url).searchParams.get("account") ?? "";
  if (!withdrawalPolicy() || !KNOWN_CHAINS.has(chainId)) return ownAnswer({ error: "nobody pays here" }, { status: 404 });
  if (!tenant) return ownAnswer({ pays: false, why: "signin" });
  return ownAnswer(await paidWallets(tenant, account, chainId).catch(() => ({ pays: false, why: "unread" })));
}

export async function POST(req: Request, ctx: Ctx) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const chainId = Number((await ctx.params).chainId), policy = withdrawalPolicy(), no = (status: number, error: string) => ownAnswer({ error }, { status });
  if (!policy || !KNOWN_CHAINS.has(chainId)) return no(404, "nobody pays here");
  const tenant = tenantOf(req);
  if (!tenant) return no(401, "sign in first");
  const slow = pace(req, tenant);
  if (slow) return slow;
  const ticket = readTicket(req.headers.get("cookie")?.match(/(?:^|;\s*)merrymen_recovery=([^;]+)/)?.[1]);
  if (!ticket || (ticket.purpose ?? "spot") !== "spot" || ticket.chainId !== chainId) return no(401, "no valid recovery ticket for this account");

  const raw = await req.text();
  let body: unknown;
  try { body = raw.length > MAX_BODY ? null : JSON.parse(raw); } catch { body = null; }
  const callData = body && typeof body === "object" && Object.keys(body).join() === "callData" ? (body as { callData: unknown }).callData : null;
  if (typeof callData !== "string" || !/^0x([0-9a-f]{2})+$/i.test(callData)) return no(400, "say what is to be sent, and nothing else");
  try {
    return ownAnswer({ op: await payWithdrawal({ tenant, account: ticket.smartAccount, chainId, callData: callData as Hex, policy, url: pimlicoBundlerUrl(chainId, process.env.MERRYMEN_BUNDLER_API_KEY!) }) });
  } catch (e) {
    const { status, error } = whyNotPaid(e);
    console.warn(`[withdraw-fee] not paid: ${error}${status === 503 ? ` (${redactUrls(e instanceof Error ? e.message : String(e)).slice(0, 300)})` : ""}`);
    return no(status, error);
  }
}
