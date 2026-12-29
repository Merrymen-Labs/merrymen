/**
 * WHAT SO MUCH ETH OR SOL WOULD BRING, asked of Relay with the server's key: GET ?source=eth-base&amount=<base units>.
 *
 * Relay closes the way a page could ask it without a key on 2027-02-23. The account is the session's own and never named
 * by the page. Nothing is made, sent or signed. { on: false } without a key; price: null where nobody could say one, and
 * then the page asks Relay itself for as long as that goes.
 */
import { DEPOSIT_SOURCES, type SourceId } from "@/lib/deposit-math";
import { priceOf } from "@/lib/deposits";
import { relayKey, whoseIs } from "@/lib/deposits-whose";
import { steadyPace } from "@/lib/pace";
import type { PriceAnswer } from "@/lib/relay-deposit";
import { ownAnswer, walletNotSupported } from "@/lib/route-guard";

export const dynamic = "force-dynamic";
const asked = steadyPace({ owner: 12 }), OFF: PriceAnswer = { on: false };

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const slow = asked(req);
  if (slow) return slow;
  const key = relayKey(); if (!key) return ownAnswer(OFF);
  const q = new URL(req.url).searchParams, id = q.get("source") ?? "", amount = q.get("amount") ?? "";
  const source = Object.hasOwn(DEPOSIT_SOURCES, id) ? DEPOSIT_SOURCES[id as SourceId] : null;
  if (!source || !/^[1-9]\d{0,29}$/.test(amount)) return ownAnswer({ error: "Which coin, and how much of it?", code: "price-of-what" }, { status: 400 });
  try {
    const whose = await whoseIs(req); if (!whose) return ownAnswer(OFF);
    return ownAnswer({ on: true, price: await priceOf(key, whose.account, source, BigInt(amount)) } satisfies PriceAnswer);
  } catch { return ownAnswer({ on: true, price: null } satisfies PriceAnswer); }
}
