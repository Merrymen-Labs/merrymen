/**
 * RELAY'S PRICE AND WHAT A WALLET HOLDS, ANSWERED IN A TEST in the shapes both returned live on 2026-11-19. Relay is asked for
 * a price and nothing else; a public node of the chain is asked for one balance. Not used by the app.
 */
import { CASH } from "@merrymen/core";
import { SOURCE_RPC } from "@/lib/source-balance";

export const ETH = 10n ** 18n;
/** Relay's /price answer for exactly the request it was sent. */
function priceFor(body: Record<string, unknown>, over: { recipient?: string } = {}) {
  const sol = body.originChainId === 792703809;
  const currency = { chainId: body.originChainId, address: body.originCurrency, symbol: sol ? "SOL" : "ETH", decimals: sol ? 9 : 18 };
  const amount = BigInt(String(body.amount));
  // $1,796 per ETH and $74.56 per SOL, as on the day; USDG out is 99.8% of that.
  const usdMicros = sol ? (amount * 74_560_000n) / 10n ** 9n : (amount * 1_796_000_000n) / ETH;
  const out = (usdMicros * 998n) / 1000n;
  const bps = BigInt(String(body.slippageTolerance));
  return {
    fees: {
      gas: { currency, amount: sol ? "8975" : "211615385242", amountUsd: "0.000398" },
      relayer: { currency, amount: sol ? "851245" : "26897566254439", amountUsd: "0.048310" },
      app: { currency, amount: "0", amountUsd: "0" },
    },
    details: {
      recipient: over.recipient ?? body.recipient,
      currencyIn: { currency, amount: String(body.amount), amountUsd: `${usdMicros / 1_000_000n}.${String(usdMicros % 1_000_000n).padStart(6, "0")}` },
      currencyOut: {
        currency: { chainId: 4663, address: CASH.USDG.toLowerCase(), symbol: "USDG", decimals: 6 },
        amount: String(out),
        minimumAmount: String((out * (10_000n - bps)) / 10_000n),
      },
      totalImpact: { percent: "-0.25" },
      slippageTolerance: { total: String(body.slippageTolerance) },
      timeEstimate: 1,
    },
  };
}

export type Balance = bigint | "fail";
export interface Answers { /** What the sending wallet holds: one ETH, or the same number of lamports, unless it is said. */ balance?: Balance | (() => Balance); relay?: "ok" | "refuse" | "wrong-recipient" }
/** Null for a request that is neither. */
export function relayAnswer(options: Answers = {}) {
  const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
  return (url: string, init?: RequestInit): Response | null => {
    const body = () => JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    if (url === "https://api.relay.link/price") {
      if (options.relay === "refuse") return json({ message: "Amount too low", errorCode: "AMOUNT_TOO_LOW" }, 400);
      return json(priceFor(body(), options.relay === "wrong-recipient" ? { recipient: "0x2222222222222222222222222222222222222222" } : {}));
    }
    if (Object.values(SOURCE_RPC).includes(url)) {
      const balance = typeof options.balance === "function" ? options.balance() : options.balance;
      if (balance === "fail") return json({ error: { code: 403, message: "Access forbidden" } }, 403);
      const value = balance ?? ETH;
      return body().method === "getBalance"
        ? json({ jsonrpc: "2.0", id: 1, result: { context: { slot: 1 }, value: Number(value) } })
        : json({ jsonrpc: "2.0", id: 1, result: `0x${value.toString(16)}` });
    }
    return null;
  };
}
