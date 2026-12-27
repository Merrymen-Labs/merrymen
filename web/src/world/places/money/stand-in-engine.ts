/**
 * THE WAY OUT'S ENGINE, PUT TOGETHER BY HAND for the tests of this place: what a look finds, what a send comes back with, and
 * how often each was asked for. Imported before the page. Everything else about taking money out is the real thing.
 */
import Module from "node:module";
import { pad } from "viem";

const ME = "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE", BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c";
export const TX = `0x${"c4".repeat(32)}`, TO = "0x1111111111111111111111111111111111111111", KEY = `0x${"11".repeat(32)}`, VAULT = "0x5150000000000000000000000000000000c1a551", GRUB = "0x77aa0000000000000000000000000000000022cd", MOSS = "0x56ef00000000000000000000000000000077bb00";
type Any = Record<string, unknown>; type Wallet = { smartAccount: string; ownerKey?: string; ownerAccount?: { address: string }; chainId: number; grantTokens?: readonly string[] };
export const USDG = { symbol: "USDG", address: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", decimals: 6, amount: "11.4" };
/** What a look finds: dollars, a coin and a little ETH, all of it read. */
export const found = (more: Any = {}): Any => ({ smartAccount: BOX, ownerAddress: ME, balances: [USDG, { symbol: "MOSS", address: MOSS, decimals: 18, amount: "88200.123456789" }], gasWei: 1_200_000_000_000_000n, needsGas: false, classVault: null, classHoldings: [], classVaults: [], nativeRecoverableWei: 984_000_000_000_000n, nativeReserveWei: 216_000_000_000_000n, unreadable: [], ...more });
/** A separate vault with something in it, as the engine tells of it. */
export const inVault = (amount = "512000", note: string | null = null): Any => { const holdings = [{ symbol: "GRUB", token: GRUB, amount }]; return { classVault: VAULT, classHoldings: holdings, classVaults: [{ vault: VAULT, version: 2, holdings, note }] }; };
export const went = (to: string, more: Any = {}): Any => ({ ...found(), txHash: TX, to, skipped: [], explorer: "", nativeSweptWei: 984_000_000_000_000n, nativeReservedWei: 216_000_000_000_000n, ...more });

export const engine = {
  looks: [] as Wallet[], sends: [] as { wallet: Wallet; to: string; vault?: { vault: string; tokens: readonly string[] }; /** The house was to pay the fee. */ paid?: true }[],
  look: (async () => found()) as (w: Wallet) => Promise<Any>, send: (async (_w, to) => went(to)) as (w: Wallet, to: string) => Promise<Any>,
  reset() { engine.looks.length = 0; engine.sends.length = 0; engine.look = async () => found(); engine.send = async (_w, to) => went(to); },
};
/** The one thing the chain is asked when only a key is known: which account is it. The entry point answers by refusing, with the address inside. */
export const chainSays = (_url: string, init?: RequestInit): Response | null => {
  const q = JSON.parse(String(init?.body ?? "null")) as { id?: number; method?: string; params?: { data?: string }[] } | null; if (!q?.method) return null;
  if (q.method === "eth_chainId") return Response.json({ jsonrpc: "2.0", id: q.id, result: "0x1237" });
  return q.method === "eth_call" && q.params?.[0]?.data?.startsWith("0x9b249f69") ? Response.json({ jsonrpc: "2.0", id: q.id, error: { code: 3, message: "execution reverted", data: `0x6ca7b806${pad(BOX.toLowerCase() as `0x${string}`, { size: 32 }).slice(2)}` } }) : null;
};
const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load;
loader._load = function (this: unknown, id: string, ...rest: unknown[]) {
  const real = load.call(this, id, ...rest); if (id !== "@/lib/recover-client") return real;
  return { ...(real as object), planFromBrowser: (w: Wallet) => { engine.looks.push(w); return engine.look(w); }, sweepFromBrowser: (wallet: Wallet, to: string, vault?: { vault: string; tokens: readonly string[] }, _shown?: readonly string[], paid = false) => { engine.sends.push({ wallet, to, vault, ...(paid ? { paid } : {}) }); return engine.send(wallet, to); } };
};
