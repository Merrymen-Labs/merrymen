/**
 * MONEY FROM ANOTHER NETWORK: the address an owner sends it to, and what became of it.
 *
 *   GET  what came, and with ?network= the address there is and what Relay says about that network.
 *   POST { network, refundTo? } the address, made if there is none yet.
 *
 * WHOSE IT IS comes from the session and the grant that is kept for it, never from the request: the only thing a page may
 * choose is the network and, on Solana, the wallet of the owner's own that money goes back to. On the other networks that
 * is the wallet they are signed in with. Nothing here moves money, signs, or writes in the agent's books.
 *
 * Without MERRYMEN_RELAY_KEY it answers { on: false } and asks nobody anything. The key is in no answer and in no log.
 */
import { createPublicClient } from "viem";
import { robinhoodChain } from "@merrymen/core";
import { readBoundedBytes } from "@/lib/bounded-bytes";
import { webChainRead } from "@/lib/chain-read";
import { isAddressOf, isNetwork, NETWORKS, type DepositAnswer, type NetworkId } from "@/lib/deposit-networks";
import { addressOf, arrivedIn, depositsOf, follow, makeAddress, termsBy, type SeenArrive } from "@/lib/deposits";
import { relayKey, whoseIs } from "@/lib/deposits-whose";
import { steadyPace } from "@/lib/pace";
import { ownAnswer, walletNotSupported } from "@/lib/route-guard";
import { OUTSIDE_MS, tooLate, within } from "@/lib/within";

export const dynamic = "force-dynamic";

const looked = steadyPace({ owner: 60 }), made = steadyPace({ owner: 12 });
const chain = createPublicClient({ chain: robinhoodChain, transport: webChainRead(process.env.MERRYMEN_RPC_MAINNET) });
const seenArrive: SeenArrive = async (tx, account, expected) => arrivedIn(await chain.getTransactionReceipt({ hash: tx as `0x${string}` }), account, expected);
let terms: { key: string; of: ReturnType<typeof termsBy> } | null = null;
const termsOf = async (key: string, id: NetworkId) => { if (terms?.key !== key) terms = { key, of: termsBy(key) }; return (await terms.of.get(id)).value; };

const OFF: DepositAnswer = { on: false };
const UNREAD = { error: "We couldn't read your deposits just now. Your money hasn't moved.", code: "deposits-unread" };

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const slow = looked(req);
  if (slow) return slow;
  const key = relayKey(); if (!key) return ownAnswer(OFF);
  try {
    const whose = await whoseIs(req); if (!whose) return ownAnswer(OFF);
    const asked = new URL(req.url).searchParams.get("network"), id = isNetwork(asked) ? asked : null;
    const [address, said] = await Promise.all([
      id && addressOf(whose, NETWORKS[id].kind), id ? termsOf(key, id) : null,
      // Whoever looks waits a little for the news and is shown what is known already where it is late. It is written down all the same.
      within(OUTSIDE_MS, follow(key, whose, id !== null, seenArrive), tooLate).catch(() => {}),
    ]);
    const rows = await depositsOf(whose).catch(() => null);
    return ownAnswer({ on: true, account: whose.account, rows, ...(id ? { address: address?.address ?? null, refundTo: address?.refundTo ?? null, terms: said } : {}) } satisfies DepositAnswer);
  } catch { return ownAnswer(UNREAD, { status: 503 }); }
}

export async function POST(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const slow = made(req);
  if (slow) return slow;
  const key = relayKey(); if (!key) return ownAnswer(OFF);
  let body: { network?: unknown; refundTo?: unknown };
  try { body = Object(JSON.parse(new TextDecoder().decode((await readBoundedBytes(req, 500)) as Uint8Array))); } catch { body = {}; }
  if (!isNetwork(body.network)) return ownAnswer({ error: "Which network?", code: "deposits-no-network" }, { status: 400 });
  try {
    const whose = await whoseIs(req); if (!whose) return ownAnswer(OFF);
    const network = NETWORKS[body.network], back = network.kind === "evm" ? whose.tenant : typeof body.refundTo === "string" ? body.refundTo.trim() : "";
    if (!isAddressOf(network.kind, back)) return ownAnswer({ error: "That is not a whole address of a wallet there.", code: "deposits-no-wallet" }, { status: 400 });
    const one = await makeAddress(key, whose, network, back);
    if (one === "enough") return ownAnswer({ error: "There are enough addresses for this account.", code: "deposits-enough" }, { status: 409 });
    if (!one) return ownAnswer({ error: "Relay gave us no address just now. Nothing was sent.", code: "deposits-none" }, { status: 502 });
    return ownAnswer({ on: true, account: whose.account, address: one.address, refundTo: one.refundTo } satisfies DepositAnswer);
  } catch { return ownAnswer(UNREAD, { status: 503 }); }
}
