/**
 * THE SIGN-IN SERVICE AND THE HAND THAT SIGNS, PUT TOGETHER BY HAND for the tests of the first visit. Imported before any
 * page: the real package wants a browser of its own. Nothing here signs anything real, and everything that was asked for is
 * written down. Not used by the app.
 */
import Module from "node:module";
import { useSyncExternalStore } from "react";

const all = process.env; all.NEXT_PUBLIC_PRIVY_APP_ID ??= "cmtestapp0000000000000000"; all.NEXT_PUBLIC_MERRYMEN_PRIVY_BETA ??= "1"; all.NEXT_PUBLIC_TRENCHER_FACTORY ??= `0x${"4e".repeat(20)}`; all.NEXT_PUBLIC_TRENCHER_FACTORY_CODE_HASH ??= `0x${"5a".repeat(32)}`;
export const SIGNER = "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE", ACCOUNT = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", DID = "did:privy:test";

// ── the sign-in service ──
interface Now { ready: boolean; error: Error | null; who: "email" | "x" | null; wallet: boolean }
const start: Now = { ready: true, error: null, who: null, wallet: true }, ears = new Set<() => void>(); let now = start, user: object | null = null, wallets: object[] = [], callbacks: { onError?: (why: string) => void } = {};
const WALLET = { address: SIGNER, walletClientType: "privy", connectorType: "embedded", type: "ethereum", getEthereumProvider: async () => ({ request: async (r: { method: string }) => { privy.asked.push(r.method); if (privy.refuses) throw new Error("User rejected the request."); return `0x${"11".repeat(65)}`; } }) };
export const privy = {
  asked: [] as string[], refuses: false,
  set(next: Partial<Now>) {
    now = { ...now, ...next }; wallets = now.who && now.wallet ? [WALLET] : [];
    user = now.who ? { id: DID, email: now.who === "email" ? { address: "somebody@example.com" } : null, twitter: now.who === "x" ? { username: "somebody", subject: "1", name: "Somebody" } : null, linkedAccounts: now.wallet ? [{ type: "wallet", chainType: "ethereum", walletClientType: "privy", address: SIGNER }] : [] } : null;
    for (const f of [...ears]) f();
  },
  /** Its window was closed, or it said no. */
  fails() { callbacks.onError?.("exited_auth_flow"); },
  reset() { privy.asked.length = 0; privy.refuses = false; privy.set(start); },
};
const use = () => useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => now, () => now), token = async () => "test token";
const service = {
  usePrivy: () => { const s = use(); return { ready: s.ready, error: s.error, authenticated: !!s.who, user, getAccessToken: token, logout: async () => { privy.asked.push("logout"); privy.set({ who: null }); } }; },
  useWallets: () => { const s = use(); return { ready: s.ready, wallets }; },
  useLogin: (cb: typeof callbacks = {}) => { callbacks = cb; return { login: (o?: { loginMethods?: string[] }) => { privy.asked.push(`login ${o?.loginMethods?.join() ?? ""}`.trim()); } }; },
  useLoginWithOAuth: () => ({ initOAuth: async (o: { provider: string }) => { privy.asked.push(`oauth ${o.provider}`); }, loading: false, state: { status: "initial" } }), useModalStatus: () => ({ isOpen: false }),
  useCreateWallet: () => ({ createWallet: async () => { privy.asked.push("createWallet"); privy.set({ wallet: true }); return { address: SIGNER }; } }), getEmbeddedConnectedWallet: (list: object[]) => list[0] ?? null,
  toViemAccount: async ({ wallet }: { wallet: { address: string } }) => ({ address: wallet.address, type: "local", signMessage: async () => { privy.asked.push("signMessage"); return `0x${"11".repeat(65)}`; } }),
};

// ── the hand that signs ──
interface Terms { caps: Record<string, number>; chainId: number; extraTokens?: object[]; onStatus: (words: string) => void }
export const hand = {
  /** What it was asked to sign, each time. */ signed: [] as Terms[], /** How often a stored permission was handed over again. */ again: 0,
  /** Why our service does not take it; null: it does. */ handoff: null as string | null, retry: null as string | null, /** What the wallet says instead of signing. */ refuses: null as string | null,
  /** Set: the hand waits here after each thing it says, until `go` is called. */ step: null as null | { go: () => void; wait: Promise<void> },
  slowly() { const next = () => { let go = () => {}; const wait = new Promise<void>((r) => { go = r; }); hand.step = { go: () => { next(); go(); }, wait }; }; next(); },
  reset() { hand.signed.length = 0; hand.again = 0; hand.handoff = hand.retry = hand.refuses = null; hand.step = null; },
};
const pause = async () => { await hand.step?.wait; };
const signing = {
  createPrivyOwnedWallet: async (owner: { address: string }, did: string, o: Terms) => {
    hand.signed.push(o); o.onStatus("deriving your smart account…"); await pause(); o.onStatus("sealing the permission grant (signature)…"); await pause(); if (hand.refuses) throw new Error(hand.refuses);
    o.onStatus("linking this wallet to your account (signature)…"); await pause(); o.onStatus("handing the grant to the worker…"); await pause();
    const s = Math.floor(Date.now() / 1000), local = { smartAccount: ACCOUNT, owner: owner.address, sessionKeyAddress: "0x9f00000000000000000000000000000000000001", caps: o.caps, chainId: o.chainId, grantedAt: s, expiresAt: s + o.caps.expiryDays! * 86400, grantFeatures: ["trencher-pool"], grantTokens: [], binding: { version: "privy-did-owner-v1", did, nonce: "n", ownerSignature: "0x" } };
    return { grant: local, local, handoff: hand.handoff ? { ok: false, error: hand.handoff } : { ok: true } };
  },
  retryGrantHandoff: async () => { hand.again++; return hand.retry ? { ok: false, error: hand.retry } : { ok: true }; },
};

const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load;
loader._load = function (this: unknown, id: string, ...rest: unknown[]) {
  if (id === "@privy-io/react-auth") return service; const real = load.call(this, id, ...rest);
  return id === "@/lib/session" ? new Proxy(real as object, { get: (all, k) => (k in signing ? signing[k as keyof typeof signing] : Reflect.get(all, k)) }) : real;
};
