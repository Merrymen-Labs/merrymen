/**
 * WHAT ENDS AN OLD PERMISSION AND MAKES A NEW ONE, PUT TOGETHER BY HAND for the tests of this place: the fee on the chain, the
 * trial run, the end of the old one, the new one with its signature. Imported before the page. `signing.did` keeps what was
 * asked for, in the order it came; everything between those steps is the real hook. Not used by the app.
 */
import Module from "node:module";
import { privateKeyToAccount } from "viem/accounts";

export const KEY = `0x${"11".repeat(32)}` as `0x${string}`, KEY_OWNER = privateKeyToAccount(KEY).address, HASH = `0x${"c4".repeat(32)}`;
type Say = (words: string) => void; type Mint = { caps: Record<string, number>; chainId: number; onStatus: Say; previousGrant?: object | null; trencherFactory?: string; extraTokens?: { symbol: string }[]; expectAccount?: string };
const now = () => Math.floor(Date.now() / 1000);
const made = (o: Mint, more: object = {}) => ({ local: { ...o.previousGrant, caps: o.caps, chainId: o.chainId, grantedAt: now(), expiresAt: now() + o.caps.expiryDays! * 86_400, sessionKeyAddress: "0x9f00000000000000000000000000000000000002", serialized: "made in a test", ...more }, handoff: { ok: true } as { ok: boolean; error?: string } });
const start = {
  fee: async (_w: { smartAccount: string; chainId: number }) => {}, trial: async (_o: Mint) => {},
  end: async (_w: { chainId: number }, say: Say) => { say("Preparing an owner-authorized revocation. This transaction uses network fees."); say("Waiting for the revocation receipt. Your wallet and recovery access are kept."); return { transactionHash: HASH, validNonceFrom: 2 }; },
  make: async (o: Mint, more?: object) => { o.onStatus("deriving your smart account…"); o.onStatus("handing the grant to the worker…"); return made(o, more); },
  look: async (_key: string, _chain: number): Promise<{ smartAccount: string; owner: string }> => { throw new Error("no account in this test"); },
  funds: async (_account: string, _chain: number) => ({ gasWei: 0n, usdg: 0, usdgUnits: 0n }),
};
export const signing = { ...start, did: [] as string[], made: [] as Mint[], reset() { Object.assign(signing, start); signing.did.length = 0; signing.made.length = 0; } };
/** A step that waits until the test lets it go on, so that the page can be looked at meanwhile. */
export function held<T>(): { wait: Promise<T>; go: (value: T) => void; fall: (why: string) => void } { let go!: (value: T) => void, fall!: (why: string) => void; const wait = new Promise<T>((ok, no) => { go = ok; fall = (why) => no(new Error(why)); }); return { wait, go, fall }; }

const did = (what: string) => { signing.did.push(what); };
const parts: Record<string, object> = {
  "@/lib/revoke-client": { assertRevocationFunded: async (w: { smartAccount: string; chainId: number }) => { did(`fee ${w.chainId}`); await signing.fee(w); }, revokeFromBrowser: async (w: { chainId: number }, say: Say) => { did(`end ${w.chainId}`); return signing.end(w, say); } },
  "@/lib/bundler-ready": { assertInstallHasBundler: async () => {} },
  "./read-funding": { readBalances: async (account: string, chain: number) => signing.funds(account, chain) },
  "@/lib/session": {
    preflightAgentGrant: async (_o: unknown, m: Mint) => { did("trial"); await signing.trial(m); },
    createPrivyOwnedWallet: async (_o: unknown, _did: string, m: Mint) => { did("make"); signing.made.push(m); return signing.make(m); },
    restoreAgentWallet: async (key: string, m: Mint) => { did("make"); signing.made.push(m); /* The account it makes is the one the key opens. */ return signing.make(m, { ...(await signing.look(key, m.chainId).catch(() => ({}))), demoOwnerPrivateKey: key }); },
    previewOwnerAccount: async (key: string, chain: number) => { did(`look ${chain}`); return signing.look(key, chain); },
    readFunding: async (account: string, chain: number) => signing.funds(account, chain),
  },
};
const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load;
loader._load = function (this: unknown, id: string, ...rest: unknown[]) { const real = load.call(this, id, ...rest), mine = parts[id]; return mine ? { ...(real as object), ...mine } : real; };
