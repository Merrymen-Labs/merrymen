/**
 * WHAT A PERPS PERMISSION IS MADE OF, PUT TOGETHER BY HAND for signing.test.ts: the wallet that signs, the chain, the server
 * that keeps the permission, and what this browser keeps of it. Imported before the page. `facts.did` holds what was asked for,
 * in the order it came: that order is the safety of a renewal. Everything between those steps is the real hook, and nothing
 * real is signed. Not used by the app.
 */
import Module from "node:module";
import type { Grant } from "@/lib/session";
import { HUT, json, ME, type Server } from "../stand-in";
import { perps } from "./stand-in";

export const CAPS = { perTradeUsdg: 25, dailyUsdg: 100, expiryDays: 7, maxDrawdownPct: 10, maxOpsPerDay: 48 }, OTHER = `0x${"c".repeat(40)}`;
const key = (of: string) => `0x${of.repeat(40)}`;
/** The permission this story begins with: a week long, signed, saved, and with nothing in it that could spend on the chain. */
export const grant = (more: object = {}) => ({ purpose: "perps", smartAccount: HUT, owner: ME, sessionKeyAddress: key("d"), chainId: 4663, caps: CAPS, grantedAt: 10, expiresAt: 4_000_000_000, grantFeatures: [], grantTokens: [], serialized: "saved", demoSessionPrivateKey: `0x${"1".repeat(64)}`, ...more }) as unknown as Grant;
/** One that could: ending it on the chain is part of renewing it. */
export const wide = () => grant({ grantFeatures: ["energy-buy-v1"] });
/** What the server knows of a permission: never the key, never what was signed. */
export const known = (g: Grant) => ({ ...g, serialized: undefined, demoSessionPrivateKey: undefined }) as unknown as Grant;

const start = () => ({
  /** Who is signed in, and whether that is a login of our service or an install of one's own. */
  who: ME as string | null, hosted: true,
  /** Is a practice wallet offered; can the permission be read. */
  gate: true, unread: false,
  /** The permission the server keeps, the one this browser keeps, and what it put away. */
  active: null as Grant | null, here: null as Grant | null, kept: [] as Grant[],
  /** The one of this browser's two copies that can't be emptied. */
  stuck: null as "spot" | "perps" | null,
  /** Whether this browser's journal of stopped keys is read. Off, the tab alone has to know. */
  journalRead: false, journal: new Set<string>(),
  did: [] as string[], signed: [] as object[], stopped: [] as unknown[][],
  /** A step that waits until the test lets it go on. */
  trial: null as Promise<void> | null, stopping: null as Promise<void> | null, signing: null as Promise<void> | null, saved: null as Promise<void> | null, confirming: null as Promise<void> | null, handing: null as Promise<void> | null,
  /** What the server answers when everything is to be stopped. */
  kill: (): Response | Promise<Response> => { facts.active = null; return json({ ok: true, perps: "stopped" }); },
});
export const facts = { ...start(), reset() { Object.assign(facts, start()); } };
export const later = () => { let go!: () => void; const wait = new Promise<void>((r) => { go = r; }); return { wait, go }; };
let made = 0;
const did = (what: string) => { facts.did.push(what); };

/** The server, as it answers at the moment it is asked. */
export const server = (more: Server = {}): Server => {
  const now = () => perps({ none: !facts.active });
  return {
    ...perps(),
    "GET /api/auth/session": () => json(facts.hosted ? { hosted: true, address: facts.who } : { hosted: false, address: null }),
    "GET /api/grants": () => (facts.unread ? json({ error: "Couldn't read your Perps wallet. Try again shortly." }, 503) : json({ exists: !!facts.active, ...(facts.hosted ? { tenant: facts.who } : {}), ...(facts.active ? { grant: known(facts.active), mode: "paper" } : {}) })),
    "GET /api/perps/account": async (ask) => json({ ...(await (await now()["GET /api/perps/account"]!(ask)).json() as object), owner: facts.hosted ? facts.who?.toLowerCase() ?? null : null }),
    "GET /api/perps/offered": () => { did("offered"); return facts.gate ? json({ offered: true, mode: "paper" }) : json({ error: "Paper is off" }, 404); },
    "DELETE /api/grants": () => facts.kill(),
    ...more,
  };
};

type Mint = { purpose: string; caps: object; expectAccount?: string; beforeCommit: () => Promise<void>; assertCurrent: () => void; minimumValidationNonce?: number };
const GRANT: Record<string, object> = {
  "@/lib/session": {
    loadGrant: () => facts.here, localGrantsSnapshot: () => ({ current: facts.here, archived: facts.kept }),
    // As the real one: a trial run needs the account it renews.
    preflightAgentGrant: async (_o: unknown, m: Mint) => { did("trial"); if (m.purpose !== "perps") throw new Error("not the Perps wallet"); if (!m.expectAccount) throw new Error("A renewal preflight requires the existing account address."); await facts.trial; },
    createPrivyOwnedWallet: async (_o: unknown, _d: unknown, m: Mint) => {
      did("sign"); facts.signed.push(structuredClone({ purpose: m.purpose, caps: m.caps, account: m.expectAccount, from: m.minimumValidationNonce })); await facts.signing; await m.beforeCommit(); m.assertCurrent();
      const local = grant({ caps: m.caps, sessionKeyAddress: `0x${(++made).toString(16).padStart(40, "9")}`, grantedAt: 20 }); facts.active = facts.here = local; await facts.saved; return { local, handoff: { ok: true } };
    },
    // As the real one: checked, confirmed by the owner, checked again, and sent; what changes on the way to the server comes back as a lost handover and is not thrown.
    retryGrantHandoff: async (g: Grant, proof?: { beforeSubmit: () => Promise<void> }, assertCurrent?: () => void) => {
      did("again"); assertCurrent?.(); await facts.confirming; await proof?.beforeSubmit(); await facts.handing;
      try { assertCurrent?.(); } catch { return { ok: false, error: "couldn't reach the server to hand over the grant — it's saved in this browser, try re-arming." }; }
      did("handed over"); facts.active = g; return { ok: true };
    },
  },
  "@/lib/saved-grant-binding": { loadRecoveryGrants: () => [], trustedSavedGrant: async () => true, saveRecoveryGrant: () => did("keep the way back") },
  "@/lib/permission-replacement": { needsPermissionReplacement: (g: Grant) => facts.journalRead && facts.journal.has(g.sessionKeyAddress), markPermissionForReplacement: () => did("mark the old one") },
  "@/lib/stop-agent": { stopAgentForReplacement: async (...a: unknown[]) => { did("stop"); facts.stopped.push(a); await facts.stopping; } },
  "@/lib/revoke-client": { assertRevocationFunded: async () => did("fee"), revokeFromBrowser: async (w: { purpose: string; smartAccount: string; ownerAccount: { address: string } }) => { did(`end ${w.purpose} ${w.smartAccount} by ${w.ownerAccount.address}`); return { validNonceFrom: 1 }; } },
};
const STOP: Record<string, object> = {
  // As the real one: what this browser keeps is put away first, and only then its place is empty.
  "@/lib/session": { loadGrant: (wallet: string) => (wallet === "perps" ? facts.here : null), clearGrant: (wallet: string) => { if (facts.stuck === wallet) throw new Error("storage refused"); did(`clear ${wallet}`); if (wallet === "perps" && facts.here) { facts.kept.push(facts.here); facts.here = null; } } },
  "@/lib/permission-replacement": { markPermissionForReplacement: (g: Grant) => { did(`journal ${g.sessionKeyAddress}`); facts.journal.add(g.sessionKeyAddress); } },
};
const loader = Module as unknown as { _load: (id: string, parent?: { filename?: string }, ...rest: unknown[]) => unknown }, load = loader._load;
loader._load = function (this: unknown, id, parent, ...rest) { const real = load.call(this, id, parent, ...rest), mine = (parent?.filename?.endsWith("/world/logic/usePerpsGrant.ts") ? GRANT : parent?.filename?.endsWith("/world/logic/useStopAll.ts") ? STOP : {})[id]; return mine ? { ...(real as object), ...mine } : real; };
