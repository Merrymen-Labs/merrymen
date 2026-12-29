/**
 * THE TWO HUTS, DRAWN IN A TEST: the real pages inside the real frame, with a clock, a wallet and a server put together by
 * hand. Every request is written down, and what nobody answers fails like a lost line. Nothing real is signed and nothing
 * leaves. Not used by the app.
 */
import { ME, nowOf, NOW, shellOf, type Sent, type Standing } from "../stand-in";
import Module from "node:module";
import { mock } from "node:test";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { act, createElement as h, useSyncExternalStore, type ComponentType } from "react";
import { json, sumsAtWork, testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../../../frame/frame";
import { NowIs } from "../../../frame/now";
import { NewsIs } from "../../../frame/show";
import { deafnessForTest } from "../../../kit/calm";
import { nameOf, tap, typed } from "../../../kit/test-hand";
import { privy } from "../stand-in-privy";

export { json, ME, NOW };
export const HUT = "0x5B2e9C7d1F3a4E60718293aBcD4e5F6071829304", HOUR = 3_600_000, DAY = 24 * HOUR;

// ── the wallet of Solana ──
type Wallet = { ready: boolean; authenticated: boolean; did: string | null; address: string | null; ambiguous: boolean; login: string | null };
const SOL_OWNER = "2wtc4GDwK6rFWPgucYKfaadKjVvwn6K1N8ojdS2GAbYt", HERE: Wallet = { ready: true, authenticated: true, did: "did:privy:t", address: SOL_OWNER, ambiguous: false, login: "X (@robin)" }, ears = new Set<() => void>(); let wallet = HERE;
const signed = (bytes: Uint8Array) => { const b = Uint8Array.from(bytes); b.fill(7, 1, 65); return b; };
export const signer = {
  /** What it was asked to do, in order: "sign" is a signature under a transaction. */
  asked: [] as string[],
  /** What comes back for a transaction: the same bytes with a signature in them. A refusal is thrown, as the wallet's own window does it. */
  sign: async (bytes: Uint8Array): Promise<Uint8Array> => signed(bytes),
  set(next: Partial<Wallet>) { wallet = { ...wallet, ...next }; for (const f of ears) f(); },
  reset() { signer.asked.length = 0; signer.sign = async (bytes) => signed(bytes); signer.set(HERE); },
};
const useSolanaOwner = () => ({
  ...useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => wallet, () => wallet),
  getAccessToken: async () => "test token", create: async () => { signer.asked.push("create"); }, signBinding: async () => { signer.asked.push("signBinding"); return "test signature"; },
  signOutWallet: async () => { signer.asked.push("signOut"); signer.set({ authenticated: false, did: null, address: null, login: null }); },
  signSetup: async (bytes: Uint8Array) => { signer.asked.push("sign"); return signer.sign(bytes); }, exportKey: async () => { signer.asked.push("exportKey"); },
});
const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load;
loader._load = function (this: unknown, id: string, ...rest: unknown[]) { return id === "@/terminal/useSolanaOwner" ? { useSolanaOwner } : load.call(this, id, ...rest); };

// ── the server ──
export type Ask = { path: string; method: string; body: Record<string, unknown> | null; q: URLSearchParams };
/** By "GET /api/perps/account". What is not in it is a lost line. */
export type Server = Record<string, (ask: Ask) => Response | Promise<Response>>;

export interface Opening { server?: Server; perps?: boolean; solana?: boolean; signedIn?: boolean; standing?: Standing; wide?: boolean; /** What this browser kept from an earlier visit. */ before?: (w: Window) => void }
export async function open(at: string, o: Opening = {}) {
  const page = testDom(), all = globalThis as unknown as Record<string, unknown>, w = page.dom.window as unknown as Record<string, unknown>, was = { fetch: all.fetch, ResizeObserver: all.ResizeObserver, history: all.history, warn: console.warn }, sent: Sent[] = [];
  page.dom.reconfigure({ url: `https://app.example.test${at}` }); console.warn = () => {};
  w.innerWidth = o.wide ? 1440 : 390; w.innerHeight = o.wide ? 900 : 844; w.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  class Watch { observe() {} unobserve() {} disconnect() {} } all.ResizeObserver = w.ResizeObserver = Watch; all.history = page.dom.window.history; Object.defineProperty(globalThis, "sessionStorage", { configurable: true, writable: true, value: page.dom.window.sessionStorage });
  Object.assign(page.dom.window.HTMLElement.prototype, { animate: () => ({ finished: Promise.resolve(), cancel() {} }), scrollTo() {}, scrollIntoView() {} });
  Object.assign(page.dom.window.HTMLCanvasElement.prototype, { getContext: () => new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 8 }) : () => {}), set: () => true }) });
  deafnessForTest(0); mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: NOW });
  const server = { ...o.server };
  all.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input), "https://app.example.test"), method = init?.method ?? "GET", body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : null;
    sent.push({ url: `${url.pathname}${url.search}`, method, body }); const f = server[`${method} ${url.pathname}`]; if (!f) throw new TypeError("Failed to fetch"); return f({ path: url.pathname, method, body, q: url.searchParams });
  }) as typeof fetch;
  o.before?.(page.dom.window as unknown as Window);
  const { default: Huts } = await import("./index") as { default: ComponentType }, perps = o.perps !== false, solana = o.solana !== false;
  const shown = (more?: Standing) => shellOf({ signedIn: o.signedIn !== false, ...o.standing, ...more, shell: { modeOffered: perps, ...o.standing?.shell, ...more?.shell } }); let shell = shown();
  // A gold word that leads to another page of the huts really goes there: the address decides what is drawn, as in the app.
  let drawn = ""; const where = () => page.dom.window.location.pathname + page.dom.window.location.search, tree = () => { drawn = where(); const u = new URL(drawn, "https://app.example.test"); return h(PathnameContext.Provider, { value: u.pathname }, h(SearchParamsContext.Provider, { value: u.searchParams as never }, h(Framed, { solana, perps, children: h(OwnerIs, { shell, children: h(NewsIs, { value: { missed: 0, moved: null, wanted: null, seen() {} } }, h(NowIs, { value: nowOf(shell, Date.now()) }, h(Huts))) }) }))); };
  const quiet = () => act(async () => { for (let i = 0, still = 0; still < 16 && i < 20_000; i++) { await new Promise((r) => setImmediate(r)); still = sumsAtWork() || (page.container.querySelector("[aria-busy=true]") && i < 400) ? 0 : still + 1; } }), settle = async () => { await quiet(); if (where() !== drawn) { await page.render(tree()); await quiet(); } };
  await page.render(tree()); await settle();
  const text = () => (page.container.textContent ?? "").replace(/\s+/g, " ").trim(), tidy = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
  const find = (words: string | RegExp) => [...page.container.querySelectorAll<HTMLElement>("button,a,[role=button],[role=checkbox],[role=switch],[role=radio],[role=tab],input[type=checkbox]")].find((e) => [e.getAttribute("aria-label"), e.textContent, (e as HTMLInputElement).labels?.[0]?.textContent].some((t) => (typeof words === "string" ? tidy(t) === words : words.test(tidy(t))))) ?? null;
  const press = async (words: string | RegExp) => { const e = find(words); if (!e) throw new Error(`nothing to press called ${words}: ${text()}`); await tap(page.dom, e); await settle(); };
  return {
    ...page, sent, server, text, find, settle, tap: press,
    /** Draws the bow with these words on it. A word beside it may be called the same. */
    draw: async (words: string) => { const e = [...page.container.querySelectorAll<HTMLElement>(".mw-bow")].find((b) => tidy(b.textContent) === words); if (!e) throw new Error(`no bow called ${words}: ${text()}`); await tap(page.dom, e); await settle(); },
    /** Everything that was asked for besides reading. */
    asks: () => sent.filter((s) => s.method !== "GET"),
    /** The part of the page with this name. */
    part: (label: string) => page.container.querySelector<HTMLElement>(`[aria-label="${label}"]`),
    write: async (label: string | RegExp, words: string) => { const e = [...page.container.querySelectorAll<HTMLInputElement>("input,textarea")].find((i) => { const n = tidy(i.labels?.[0]?.textContent) || nameOf(i); return typeof label === "string" ? n === label : label.test(n); }); if (!e) throw new Error(`no field called ${label}: ${text()}`); await typed(page.dom, e, words); await settle(); },
    /** Another standing for the same open page: somebody signed in or out somewhere else. */
    become: async (next: Standing) => { shell = shown(next); await page.render(tree()); await settle(); },
    /** One step back, as the browser does it. */
    back: async () => { await act(async () => { page.dom.window.history.back(); for (let i = 0; i < 20; i++) { mock.timers.tick(5); await new Promise((r) => setImmediate(r)); } }); await settle(); },
    /** Another page of the same hut, as a gold word opens it; or, with a whole address, another page altogether. */
    go: async (to: string) => { await act(async () => { const w = page.dom.window; if (to.startsWith("#")) w.location.hash = to; else w.history.pushState(null, "", to); w.dispatchEvent(new w.Event("hashchange")); }); await settle(); },
    later: async (ms: number) => { await act(async () => { mock.timers.tick(ms); }); await page.render(tree()); await settle(); },
    done: async () => { await page.close(); Reflect.deleteProperty(globalThis, "sessionStorage"); all.fetch = was.fetch; all.ResizeObserver = was.ResizeObserver; all.history = was.history; console.warn = was.warn; mock.timers.reset(); deafnessForTest(1); signer.reset(); privy.reset(); },
  };
}
export type Page = Awaited<ReturnType<typeof open>>;
