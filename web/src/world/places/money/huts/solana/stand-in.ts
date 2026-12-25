/** WHAT THE SERVER SAYS ABOUT A SOLANA ACCOUNT, put together by hand for the tests, with transactions made by the app's own builders so that the page's own check of them is the real one. Not used by the app. */
import { address, appendTransactionMessageInstructions, compileTransaction, createTransactionMessage, getBase64EncodedWireTransaction, setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash, type Blockhash, type Instruction } from "@solana/kit";
import { CHAINS, SOLANA_USDG_MINT as USDG, TOKEN_2022_PROGRAM } from "../../../../../../../packages/core/src/ids";
import { buildCreateSolanaSessionInstruction, buildRevokeSolanaSessionsInstruction, buildWithdrawSolanaNativeInstruction, deriveSolanaAta, deriveSolanaVaultAddress, SOLANA_VAULT_LOCAL_TEST_PROGRAM as PROGRAM, SOLANA_WRAPPED_SOL_MINT as WSOL } from "../../../../../../../packages/core/src/solana-live";
import { DAY, json, ME, NOW, type Server } from "../stand-in";

type Any = Record<string, unknown>;
export { PROGRAM, USDG, WSOL };
export const OWNER = "7nYBvJ3xQd4mW6kPzTqLr2sUeHc9aFgX5tVbRjKoMn1D", SIG = "3xLh8pQ5vYc2nRkT7mWdJ9eAf4uZs6bGgXoV1iCtHqPzN5yKwMrE2jDaB8tU7sFvQ3kL9nRx6cWpYh4GmTeZa1Vd", DUST = "4kXqD9sR2nVb7wYt5PmLc3HgJ8eZaQf6UxTo1KiNsWvA";
export const LIMITS = { perTradeUsdg: "10000000", dailyUsdg: "50000000", maxOpsPerDay: 20, maxDrawdownBps: 2000, expiresAtMs: NOW + 5 * DAY }, REAL = { ...LIMITS, dailyUsdg: "25000000", perTradeWsol: "100000000", dailyWsol: "250000000", expiresAtMs: NOW + DAY };
const CAPS = { perTradeUsdg: "10000000", dailyUsdg: "25000000", perTradeWsol: "100000000", dailyWsol: "250000000" };
export const PAPER = (more: Any = {}): Any => ({ owner: OWNER, version: 9, initialCashRaw: "1000000000", cashRaw: "981420000", hwmRaw: "1003000000", realizedPnlRaw: "1240000", positions: [{ mint: WSOL, amountRaw: "98700000", decimals: 9 }], trades: [], ...more });
/** Where USDG for this wallet's vault goes, as the page works it out too. */
export const cashAccount = async () => String(await deriveSolanaAta(await deriveSolanaVaultAddress(PROGRAM, OWNER), USDG, TOKEN_2022_PROGRAM));
/** Real money in it, and all is well. */
export const LIVE = (more: Any = {}): Any => ({ ready: true, canExit: true, blockers: [], warnings: [], programId: PROGRAM, vault: null, session: "9mQpZr4LkVt7sNcXy2WbHd6JfGa8Ue3RoTi5KvBx1PzM", pending: [], balances: { slot: 1, cashUsdg: "41200000", wsolRaw: "61200000" }, tradable: { cashUsdg: "41200000", wsolRaw: "61200000", quarantinedWsolRaw: "0" }, book: { realizedPnlUsdgRaw: "-420000", networkFeesLamports: "185000", unresolvedFeeCount: 0, quarantinedWsolRaw: "0" }, history: [], ownerTransaction: null, feePayer: { lamports: "2140000000", level: "ok" }, ownerWallet: { lamports: "31200000", revokeLamports: "15000", withdrawLamports: "2060000" }, recoverable: { nativeLamports: "1500000", unsyncedWsolLamports: "0" }, ...more });
const NOTHING: Any = { ready: false, blockers: [], programId: PROGRAM, vault: null, session: null, pending: [], balances: null, tradable: null, book: null, history: [], ownerTransaction: null, warnings: [], feePayer: null, ownerWallet: null, recoverable: null };

const wire = (instruction: Instruction) => getBase64EncodedWireTransaction(compileTransaction(setTransactionMessageLifetimeUsingBlockhash({ blockhash: address("11111111111111111111111111111111") as unknown as Blockhash, lastValidBlockHeight: 1n }, setTransactionMessageFeePayer(address(OWNER), appendTransactionMessageInstructions([instruction], createTransactionMessage({ version: 0 }))))));
/** The permission a server prepares. `wrong` lets one more dollar a day into the bytes than was saved. */
export async function permission(body: Any | null, l: typeof REAL, wrong = false) {
  const vault = await deriveSolanaVaultAddress(PROGRAM, OWNER), session = String(body!.sessionPublicKey);
  return json({ setup: { vault, programId: PROGRAM, session, expiresAtMs: l.expiresAtMs, requiredLamports: "9120000", ownerLamports: "31200000", transactionBase64: wire(buildCreateSolanaSessionInstruction({ programAddress: PROGRAM, vault, owner: OWNER, session, perTrade: BigInt(l.perTradeUsdg), daily: BigInt(l.dailyUsdg) + (wrong ? 1_000_000n : 0n), perTradeWsol: BigInt(l.perTradeWsol), dailyWsol: BigInt(l.dailyWsol), maxOps: l.maxOpsPerDay, expiresAt: BigInt(Math.floor(l.expiresAtMs / 1000)) })) } });
}
/** What a server prepares for the owner's own wallet: taking everything back, or SOL out. */
export async function ownerDoes(body: Any | null) { const vault = await deriveSolanaVaultAddress(PROGRAM, OWNER); return json({ prepared: { transactionBase64: wire(body!.action === "revoke" ? buildRevokeSolanaSessionsInstruction({ programAddress: PROGRAM, vault, owner: OWNER }) : buildWithdrawSolanaNativeInstruction({ programAddress: PROGRAM, vault, owner: OWNER, amount: BigInt(String(body!.amountRaw)) })), requiredLamports: "15000", ownerLamports: "31200000" } }); }

export interface Room { mode?: "paper" | "live"; none?: boolean; limits?: Any | null; paper?: Any | null; live?: Any; strategy?: Any | null; onList?: boolean; worker?: boolean; status?: () => Response | Promise<Response>; /** How much a preview promises, one after another. */ least?: string[] }
/** Twenty seconds long is every price of this server. */
export function solana(w: Room = {}, more: Server = {}): Server {
  const mode = w.mode ?? "paper", limits = w.limits === undefined ? (mode === "live" ? REAL : LIMITS) : w.limits, leasts = [...(w.least ?? ["9950000"])]; let binding: Any | null = w.none ? null : { tenant: ME.toLowerCase(), did: "did:privy:t", chain: CHAINS.solana, owner: OWNER, requestedMode: mode, limits, strategy: w.strategy ?? null, revision: 4, createdAtMs: NOW - 9 * DAY, updatedAtMs: NOW - DAY };
  const status = () => json(!binding ? { binding: null, runtime: null } : { binding, runtime: { owner: OWNER, requestedMode: binding.requestedMode, paper: w.paper === undefined ? PAPER() : w.paper, live: w.live ?? (mode === "live" ? LIVE() : NOTHING), limits: binding.limits, automation: { workerOnline: w.worker ?? false, lastSeenAtMs: null }, liveAccess: { onList: w.onList ?? mode === "live", misconfigured: false, caps: CAPS } } });
  return {
    "GET /api/auth/session": () => json({ hosted: true, address: ME }), "GET /api/solana/status": w.status ?? status,
    "POST /api/solana/intent": ({ body }) => { const i = body!.intent as Any, least = leasts.length > 1 ? leasts.shift()! : leasts[0]!, quote = { source: "jupiter", inputMint: i.inputMint, outputMint: i.outputMint, inAmount: i.amountRaw, outAmount: String((BigInt(least) * 1000n) / 995n), minOutAmount: least, slippageBps: 50, contextSlot: 1, quotedAtMs: Date.now(), expiresAtMs: Date.now() + 20_000 };
      return json(body!.action === "preview" ? { preview: { quote } } : { receipt: { mode, requestId: i.requestId, status: mode === "live" ? "pending" : "recorded", ...(mode === "live" ? { signature: SIG } : {}), minOutAmount: least, quotedOutAmount: quote.outAmount, intent: { outputMint: i.outputMint } } }); },
    "POST /api/solana/settings": ({ body }) => { binding = { ...binding, requestedMode: body!.mode, limits: body!.limits, revision: 5 }; return json({ binding }); },
    "POST /api/solana/strategy": ({ body }) => { binding = { ...binding, strategy: body!.strategy, revision: 5 }; return json({ binding }); },
    "POST /api/solana/paper/write-off": ({ body }) => json({ paper: PAPER({ version: 10 }), writtenOff: { mint: body!.mint } }),
    "POST /api/solana/setup": ({ body }) => (body!.stage === "prepare" ? permission(body, REAL) : body!.stage === "submit" ? json({ registration: { signature: SIG, status: "pending" } }) : json({ ok: true })),
    "POST /api/solana/owner": ({ body }) => (body!.stage === "prepare" ? ownerDoes(body) : json({ result: { signature: SIG, status: "pending" } })),
    ...more,
  };
}
