/**
 * THE SIGN-IN SERVICE, PUT TOGETHER BY HAND for the tests of this place. Imported before the page: the real package wants a
 * browser of its own. `privy.set(…)` says who is there; the wallet it hands out signs nothing real. Not used by the app.
 */
import Module from "node:module";
import { useSyncExternalStore } from "react";

process.env.NEXT_PUBLIC_PRIVY_APP_ID ??= "cmtestapp0000000000000000"; process.env.NEXT_PUBLIC_MERRYMEN_PRIVY_BETA ??= "1";
type State = { ready: boolean; walletsReady: boolean; /** The wallet of the email or X that is signed in here. Null: nobody. */ wallet: string | null; /** How they signed in, as the service tells it. */ user: { email?: { address: string }; twitter?: { username: string } } };
const ears = new Set<() => void>(), start: State = { ready: true, walletsReady: true, wallet: null, user: {} }; let now = start, list: object[] = [];
export const asked: string[] = [];
export const privy = {
  set(next: Partial<State>) { now = { ...now, ...next }; list = now.wallet ? [{ address: now.wallet, walletClientType: "privy", connectorType: "embedded", type: "ethereum" }] : []; for (const f of ears) f(); },
  reset() { asked.length = 0; privy.set(start); },
};
const use = () => useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => now, () => now);
const did = "did:privy:test", token = async () => "test token", login = (o?: { loginMethods?: string[] }) => { asked.push(`login ${o?.loginMethods?.join() ?? ""}`.trim()); };
const fake = {
  usePrivy: () => { const s = use(); return { ready: s.ready, authenticated: !!s.wallet, user: s.wallet ? { id: did, linkedAccounts: [], ...s.user } : null, error: null, getAccessToken: token, login, logout: async () => { asked.push("logout"); privy.set({ wallet: null }); } }; },
  useWallets: () => { const s = use(); return { ready: s.walletsReady, wallets: list }; },
  useLogin: () => ({ login }), useLoginWithOAuth: () => ({ initOAuth: async (o: { provider: string }) => { asked.push(`oauth ${o.provider}`); }, loading: false, state: { status: "initial" } }), useModalStatus: () => ({ isOpen: false }), useCreateWallet: () => ({ createWallet: async () => ({ address: now.wallet }) }),
  getEmbeddedConnectedWallet: (all: { walletClientType: string }[]) => all.find((w) => w.walletClientType === "privy") ?? null,
  toViemAccount: async ({ wallet }: { wallet: { address: string } }) => ({ address: wallet.address, type: "local", signMessage: async () => { asked.push("signMessage"); return `0x${"11".repeat(65)}`; } }),
};
const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load;
loader._load = function (this: unknown, id: string, ...rest: unknown[]) { return id === "@privy-io/react-auth" ? fake : load.call(this, id, ...rest); };
