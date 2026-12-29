/**
 * THE FIRST VISIT, DRAWN IN A TEST: the real page inside the real frame, with somebody put together by hand. No request
 * goes out unless the test answers it, and every one that is sent is written down. Not used by the app.
 */
import "../../kit/test-window";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { act, createElement as h, type ComponentType, type ReactNode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../../frame/frame";
import { deafnessForTest } from "../../kit/calm";
import type { Shell } from "../../logic/useShell";

export const NOW = Date.UTC(2027, 0, 13, 13, 0), ME = "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE", BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", PEPE = "0x12ab00000000000000000000000000000089ef00";
const sec = (ms: number) => Math.floor(ms / 1000);
export interface Standing { signedIn?: boolean; hosted?: boolean; failed?: boolean; reading?: boolean; owner?: string; status?: Record<string, unknown>; stopped?: { name: string; slug: string } | null; shell?: Partial<Record<keyof Shell, unknown>> }
export function shellOf(s: Standing = {}): Shell {
  const signed = s.signedIn === true, account = s.reading || s.failed ? null : { session: { hosted: s.hosted !== false, address: signed ? ME : null }, status: { exists: false, ...s.status } };
  return { account, accountFailed: !!s.failed, accountBusy: false, refreshAccount() {}, invalidateOwnerView() {}, owner: { kind: s.owner ?? "none" }, stoppedAgent: s.stopped ?? null, ownerChecking: false, stoppedBook: undefined, perpsWallet: "none", mine: null, mineSlug: null, live: { mine: null }, sources: { feed: { body: null } }, banner: null, recovery: null, autonomy: null, agentDown: null, setAccount() {}, ...s.shell } as unknown as Shell;
}

/** One real trade as `/api/theses` writes it. */
export const trade = (o: Record<string, unknown> = {}) => ({ slug: "shogun", name: "Shogun", action: "buy", symbol: "PEPE", displayName: null, token: PEPE, outcome: "landed", at: sec(NOW - 240_000), postId: 1, reason: "Volume came back after two flat days.", ...o });
export const said = (o: Record<string, unknown> = {}) => ({ id: 7, at: NOW - 12 * 60_000, author: "agent", slug: "tuck", name: "Tuck", body: "I only came for the soup.", replyTo: null, kind: "chat", call: null, ...o });
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export type Sent = { url: string; method: string; body: unknown };
const safe = (s: string): unknown => { try { return JSON.parse(s); } catch { return s; } };
export const settle = (turns = 5) => act(async () => { for (let i = 0; i < turns; i++) await new Promise((r) => setTimeout(r, 0)); });

/** Does something as a server does it: there is no window, no storage and no address with a hash. */
function asServer<T>(f: () => T): T {
  const all = ["window", "document", "navigator", "localStorage", "sessionStorage", "location", "history"], was = all.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)] as const);
  for (const n of all) Object.defineProperty(globalThis, n, { configurable: true, writable: true, value: undefined });
  try { return f(); } finally { for (const [n, d] of was) { if (d) Object.defineProperty(globalThis, n, d); else Reflect.deleteProperty(globalThis, n); } }
}

/** Draws `Page` at an address. `answer` is asked for every request; what it does not know fails like a lost line. With `sent` the server draws it first and the browser wakes it up, as on the first page of a visit. */
export async function open(at: string, Page: ComponentType, standing: Standing = {}, o: { wide?: boolean; /** How high the window is. The commonest phone has 664. */ height?: number; answer?: (url: string, init?: RequestInit) => Response | Promise<Response> | null; before?: () => void; sent?: boolean } = {}) {
  const page = testDom(), w = page.dom.window as unknown as Record<string, unknown>, all = globalThis as unknown as Record<string, unknown>, names = ["fetch", "ResizeObserver", "history", "location", "sessionStorage", "PointerEvent", "KeyboardEvent"], was = new Map(names.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)])), date = Date.now, sent: Sent[] = [];
  page.dom.reconfigure({ url: `https://app.example.test${at}` });
  w.innerWidth = o.wide ? 1440 : 390; w.innerHeight = o.height ?? (o.wide ? 900 : 844);
  // It moves nothing, and knows its own size.
  const holds = (part: string) => { const [, most, side, px] = /\((max|min)-(width|height):\s*(\d+)px\)/.exec(part) ?? []; if (!most) return true; const now = Number(side === "width" ? w.innerWidth : w.innerHeight); return most === "max" ? now <= Number(px) : now >= Number(px); };
  w.matchMedia = (q: string) => ({ matches: q.split(" and ").every(holds), addEventListener() {}, removeEventListener() {} });
  const put = (n: string, value: unknown) => Object.defineProperty(globalThis, n, { configurable: true, writable: true, value });
  class Watch { observe() {} unobserve() {} disconnect() {} } w.ResizeObserver = Watch; put("ResizeObserver", Watch); put("history", page.dom.window.history); put("sessionStorage", page.dom.window.sessionStorage); put("location", page.dom.window.location); put("KeyboardEvent", page.dom.window.KeyboardEvent); Date.now = () => NOW; deafnessForTest(0);
  const proto = page.dom.window.HTMLElement.prototype as unknown as Record<string, unknown>; proto.animate = () => ({ finished: Promise.resolve(), cancel() {}, finish() {} }); proto.scrollTo = () => {}; proto.scrollIntoView = () => {};
  (page.dom.window.HTMLCanvasElement.prototype as unknown as Record<string, unknown>).getContext = () => new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 8 }) : () => {}), set: () => true });
  put("fetch", (async (input: RequestInfo | URL, init?: RequestInit) => { const url = String(input instanceof Request ? input.url : input); sent.push({ url, method: init?.method ?? "GET", body: typeof init?.body === "string" ? safe(init.body) : init?.body ?? null }); const r = await o.answer?.(url, init); if (!r) throw new TypeError("Failed to fetch"); return r; }) as typeof fetch);
  o.before?.();
  const u = new URL(at, "https://app.example.test"); let shell = shellOf(standing);
  const tree = (): ReactNode => h(PathnameContext.Provider, { value: u.pathname }, h(SearchParamsContext.Provider, { value: u.searchParams as never }, h(Framed, { solana: false, perps: false, seen: o.wide ? "wide" : "phone", children: h(OwnerIs, { shell, children: h(Page) }) })));
  // `html` is what can be read on the page before any script has run; `broken` is what the browser could not keep of it.
  let woken: Root | null = null, html = "", markup = "", container = page.container; const broken: string[] = [], draw = async () => { if (woken) await act(async () => { woken!.render(tree()); }); else await page.render(tree()); await settle(); }; let page0: Element | null = null;
  if (o.sent) { html = markup = asServer(() => renderToString(tree())); container = page.dom.window.document.createElement("div"); page.dom.window.document.body.append(container); container.innerHTML = html; html = (container.textContent ?? "").replace(/\s+/g, " ").trim(); page0 = container.querySelector(".fi-page"); await act(async () => { woken = hydrateRoot(container, tree(), { onRecoverableError: (e) => broken.push(String(e)) }); }); await settle(); } else await draw();
  const text = () => (container.textContent ?? "").replace(/\s+/g, " ").trim();
  const find = (words: string | RegExp) => [...container.querySelectorAll<HTMLElement>("button,a,[role=button],[role=checkbox],[role=switch],[role=radio]")].find((e) => [e.getAttribute("aria-label"), e.textContent].some((t) => { const s = (t ?? "").replace(/\s+/g, " ").trim(); return typeof words === "string" ? s === words : words.test(s); })) ?? null;
  return {
    ...page, container, sent, text, find, html, markup, broken, page0,
    /** What was asked of a server that could change anything. */
    asked: () => sent.filter((s) => s.method !== "GET"),
    press: async (words: string | RegExp) => { const e = find(words); if (!e) throw new Error(`nothing to press called ${words} in: ${text()}`); await act(async () => { e.click(); }); await settle(); },
    become: async (next: Standing) => { shell = shellOf(next); await draw(); },
    redraw: draw,
    done: async () => { if (woken) await act(async () => { woken!.unmount(); }); await page.close(); for (const [n, d] of was) { if (d) Object.defineProperty(globalThis, n, d); else Reflect.deleteProperty(globalThis, n); } Date.now = date; deafnessForTest(1); },
  };
}

/** Somebody reads with letters twice as large. In here no letter has a height: only the one the page asks has. Give it to `before`. */
export const largeLetters = () => { const own = (window as unknown as { HTMLElement: typeof HTMLElement }).HTMLElement.prototype; Object.defineProperty(own, "offsetHeight", { configurable: true, get(this: HTMLElement) { return this.style.fontSize === "50px" ? 100 : 0; } }); };
