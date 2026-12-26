/**
 * THE PAPERS OF THIS PLACE, OPENED IN A TEST: the permission, its end and the keys, with a server put together by hand and
 * every step of a signature written down in `signing.did`. Imported before anything that draws. Not used by the app.
 */
import { KEY, KEY_OWNER, signing } from "./stand-in-signing";
import assert from "node:assert/strict";
import { bindingMessage } from "@merrymen/core";
import { privateKeyToAccount } from "viem/accounts";
import { privy } from "./stand-in-privy";
import { BOX, GRANT, ME, open, settle, type Standing } from "./stand-in";

export type Page = Awaited<ReturnType<typeof open>>;
export const OTHER = "0x2222222222222222222222222222222222222222", sec = (ms: number) => Math.floor(ms / 1000);
export type Server = { grant?: object | null; /** The login's address, where it is not ME. */ as?: string; hosted?: boolean; settings?: object | null; /** The answer to the stop that comes before a new one. */ stop?: () => Response | Promise<Response>; down?: boolean; perps?: object; /** The answer to throwing it away. */ discard?: () => Response | Promise<Response>; /** The answer to stopping everything of this login. */ all?: () => Response | Promise<Response> };
export const server = (w: Server) => (url: string, init?: RequestInit) => {
  const u = new URL(url, "https://app.example.test"), get = (init?.method ?? "GET") === "GET", who = w.as ?? ME, tenant = w.hosted === false ? null : who.toLowerCase();
  if (u.pathname === "/api/auth/session") return Response.json({ hosted: w.hosted !== false, address: w.hosted === false ? null : who });
  if (u.pathname === "/api/grants" && u.searchParams.get("wallet") === "perps") return Response.json(w.perps ?? { exists: false, tenant });
  if (u.pathname === "/api/grants" && get) return w.down ? new Response("", { status: 503 }) : Response.json({ exists: w.grant !== null, tenant, grant: w.grant === null ? undefined : w.grant ?? GRANT, gasSponsored: false });
  if (u.pathname === "/api/grants" && init?.method === "DELETE") { const all = String(init.body).includes('"delete-agent"'); signing.did.push(all ? "stop all" : "stop"); return (all ? w.all : w.stop)?.() ?? Response.json({ ok: true }); }
  if (u.pathname === "/api/grants/discard") { signing.did.push("discard"); return w.discard?.() ?? Response.json({ ok: true, paperReset: "queued" }); }
  if (u.pathname === "/api/settings" && get) return w.settings === null ? new Response("", { status: 503 }) : Response.json({ values: w.settings ?? {} });
  return null;
};
let set: (() => void) | null = null;
/** Something that is different this once, set before the page opens. */
export const when = (fn: () => void) => { set = fn; };
export const paper = async (s: Standing, look: (p: Page) => void | Promise<void>, o: Server & { wallet?: string | null; late?: boolean; at?: string; browser?: object; /** Its recovery key was written down. */ kept?: boolean; /** What else this browser keeps. */ before?: (w: Window) => void } = {}) => {
  signing.reset(); set?.(); set = null; privy.set({ wallet: o.wallet === undefined ? ME : o.wallet, walletsReady: !o.late });
  const answer = server(o), mine = { as: o.as, ...(o.browser ? { ...s, status: { grant: o.browser, ...s.status } } : s) }, p = await open(o.at ?? "/grant", mine, { answer: (u, i) => answer(u, i), before: (w: Window) => { if (o.browser) w.localStorage.setItem("merrymen.grant.v1", JSON.stringify(o.browser)); if (o.kept) w.localStorage.setItem("merrymen.grant.backedup.v1", "1"); o.before?.(w); } }); await settle(8);
  try { await look(p); } finally { await p.done(); }
};
export const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
export const hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
/** Requests that change something. Looking at the chain is a POST too. */
export const writes = (p: Page) => p.sent.filter((s) => s.method !== "GET" && !(/^https:\/\/rpc\.(mainnet|testnet)\.chain\.robinhood\.com\/?$/.test(s.url) && /^eth_(getBalance|call|getCode|chainId|blockNumber)$/.test(String((s.body as { method?: string } | null)?.method))));
export const nothing = (p: Page) => { assert.equal(writes(p).length, 0, JSON.stringify(writes(p))); assert.deepEqual(signing.did, []); };
/** A permission whose owner really signed that it is theirs: only such a one is still believed after a stop. Its login is KEY_OWNER. */
export const signedGrant = async () => {
  const own = { version: "privy-did-owner-v1" as const, did: "did:privy:t", nonce: "n1" }, message = bindingMessage({ origin: "https://app.example.test", owner: KEY_OWNER, smartAccount: BOX, chainId: 4663, purpose: "spot", ...own });
  return { ...GRANT, owner: KEY_OWNER, binding: { ...own, tenant: KEY_OWNER.toLowerCase(), ownerSignature: await privateKeyToAccount(KEY).signMessage({ message }) } };
};
