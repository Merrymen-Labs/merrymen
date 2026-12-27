/**
 * THE WHOLE APP, DRAWN IN A TEST: every place, the row, the corners, and what only the house holds (who is signed in, the
 * clocks, the one chat, the rope). Nothing in it is replaced: a test puts the SERVER together by hand and reads the page
 * an owner would read. What a test does not answer fails like a lost line, and every request is written down. The country
 * is never drawn here, so whatever a picture shows has to stand in words too. Not used by the app.
 */
import "./kit/test-window";
import "./places/money/stand-in-privy";
import { privy } from "./places/money/stand-in-privy";
import Module from "node:module";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { act, createElement as h, useSyncExternalStore, type ComponentType } from "react";
import { CASH } from "@merrymen/core";
import { sumsAtWork, testDom } from "@/terminal/test-dom";
import { deafnessForTest } from "./kit/calm";
import { nameOf, tap, typed } from "./kit/test-hand";

// Style sheets are for a browser.
(Module as unknown as { _extensions: Record<string, () => void> })._extensions[".css"] = () => {};

export const ME = "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE", BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", PEPE = "0x12ab00000000000000000000000000000089ef00", NOW = Date.UTC(2027, 0, 13, 13, 0), MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const sec = (ms: number) => Math.floor(ms / 1000);
/** A time as the books write it. */
export const booked = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
export const GRANT = { smartAccount: BOX, owner: ME, chainId: 4663, sessionKeyAddress: "0x9f00000000000000000000000000000000000001", grantedAt: sec(NOW - 18 * DAY), expiresAt: sec(NOW + 10 * DAY), caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 30, maxDrawdownPct: 5, maxOpsPerDay: 24 }, grantFeatures: ["tradeable-v2"], grantTokens: [], binding: { version: "privy-did-owner-v1", did: "did:privy:t", tenant: ME.toLowerCase() } };
/** What `/api/grants` answers for an agent that trades real money and has just looked. */
export const LIVE = { exists: true, tenant: ME.toLowerCase(), mode: "live", liveBlocker: null, workerAliveAt: sec(NOW - 20_000), workerStale: false, balances: { ethWei: "1200000000000000", cashUsdg: "11400000", vaultUsdg: "0" }, gasSponsored: false, energy: null, recovery: null, grant: GRANT, spentUsdg: 15, opsToday: 3, pendingUsdg: 0 };
export const bought = (id: number, usdg: number | null, agoMs: number, status = "landed", o: Record<string, unknown> = {}) => ({ id, kind: "swap", status, buy_token: PEPE, sell_token: CASH.USDG, amount_usdg: usdg, fill_side: "buy", symbol: "PEPE", tx_hash: `0x${String(id).padStart(2, "0").repeat(32)}`, created_at: booked(NOW - agoMs), reason: "Volume came back after two flat days.", ...o });
/** And what `/api/feed` answers for the same one: the shape of the route, not of any page. */
export const FEED = { source: "sqlite", tenant: ME.toLowerCase(), agent: { name: "Robin", nameSource: "settings", slug: "robin", strategy: "steady-basket", basket: [] }, equity: [{ equity_usdg: 20.9, cash_usdg: 11, vault_usdg: 0, at: booked(NOW - 25 * HOUR) }, { equity_usdg: 21.4, cash_usdg: 11.4, vault_usdg: 0, at: booked(NOW - MIN) }], positions: [] as Record<string, unknown>[], trades: [bought(7, 5, 4 * MIN)], events: [] as Record<string, unknown>[], financials: null, netContributionsUsdg: 20, measured: { equityUsdg: 21.4, at: booked(NOW - MIN), netContributionsUsdg: 20 }, contributionsWithheld: null, gasUsdg: 0.1, gasUnpricedTrades: 0, landed: 4, contributionsKnown: true };

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
export type Sent = { url: string; method: string; body: unknown; keepalive: boolean };
export interface Server {
  session?: { hosted: boolean; address: string | null };
  /** `/api/grants`, laid over an agent that trades real money. Null: that read fails. `{ exists: false }`: there is none. */
  status?: Record<string, unknown> | null;
  /** `/api/feed`, laid over the same agent's books. Null: that read fails. */
  feed?: Record<string, unknown> | null;
  /** The market, the board, what everybody did and the sweep: all answer, or none does. */
  shop?: boolean;
  /** Asked before all of these. Null: it is not about this request. */
  answer?: (url: string, init?: RequestInit) => Response | Promise<Response> | null;
}
type Address = { path: string[]; query: string | null; fragment: string | null };
const safe = (s: string): unknown => { try { return JSON.parse(s); } catch { return s; } };
const statusOf = (s: Server) => { const session = s.session ?? { hosted: true, address: ME }, none = { exists: false, tenant: session.address }; return !session.address && session.hosted ? none : s.status?.exists === false ? { ...none, ...s.status } : { ...LIVE, tenant: session.address, ...s.status }; };
async function answerOf(s: Server, url: string, init?: RequestInit): Promise<Response | null> {
  const own = await s.answer?.(url, init); if (own) return own; if ((init?.method ?? "GET") !== "GET") return null; const path = url.replace(/^https:\/\/app\.example\.test/, "");
  if (path === "/api/auth/session") return json(s.session ?? { hosted: true, address: ME }); if (path === "/api/grants") return s.status === null ? json({ error: "down" }, 503) : json(statusOf(s));
  if (path === "/api/feed") return s.feed === null ? json({ source: "none" }) : json({ ...FEED, tenant: (s.session ?? { address: ME }).address?.toLowerCase() ?? null, ...(statusOf(s).exists === false ? { agent: null, equity: [], trades: [], measured: null, netContributionsUsdg: null, landed: 0, contributionsKnown: null } : {}), ...s.feed });
  if (s.shop !== false) { if (path === "/api/market") return json({ source: "db", tokens: [] }); if (path === "/api/leaderboard") return json({ source: "db", agents: [], retired: 0 }); if (path === "/api/theses") return json({ source: "db", theses: [] }); if (path === "/api/discoveries") return json({ source: "db", rows: [], fresh: [] }); }
  if (path === "/api/service-notice") return json({ notice: null });
  return null;
}
/** Opens the app at an address. */
export async function open(at: string, server: Server = {}, o: { wide?: boolean; height?: number; solana?: boolean; perps?: boolean; finder?: boolean; /** What this browser kept from an earlier visit. */ before?: (w: Window) => void; /** Something smaller than the whole app, for a test that asks what the house knows and not what it draws. */ app?: ComponentType<{ solana: boolean; perps: boolean }> } = {}) {
  const page = testDom(), win = page.dom.window, w = win as unknown as Record<string, unknown>, names = ["fetch", "ResizeObserver", "IntersectionObserver", "history", "location", "sessionStorage", "KeyboardEvent", "CustomEvent", "HTMLAnchorElement", "Image"], was = new Map(names.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)])), clock = Date.now, warn = console.warn, sent: Sent[] = [], ears = new Set<() => void>(); let now = NOW, side = server, out = 0;
  page.dom.reconfigure({ url: `https://app.example.test${at}` }); w.innerWidth = o.wide ? 1440 : 390; w.innerHeight = o.height ?? (o.wide ? 900 : 844);
  // It moves nothing, and knows its own size.
  const holds = (part: string) => { const [, most, dir, px] = /\((max|min)-(width|height):\s*(\d+)px\)/.exec(part) ?? []; if (!most) return true; const is = Number(dir === "width" ? w.innerWidth : w.innerHeight); return most === "max" ? is <= Number(px) : is >= Number(px); };
  w.matchMedia = (q: string) => ({ matches: q.split(" and ").every(holds), addEventListener() {}, removeEventListener() {} });
  const put = (n: string, value: unknown) => { Object.defineProperty(globalThis, n, { configurable: true, writable: true, value }); };
  class Watch { observe() {} unobserve() {} disconnect() {} } for (const n of ["ResizeObserver", "IntersectionObserver"]) { w[n] = Watch; put(n, Watch); } for (const n of ["history", "location", "sessionStorage", "KeyboardEvent", "CustomEvent", "HTMLAnchorElement"]) put(n, w[n]);
  // A picture that never arrives: the country stays unpainted.
  put("Image", class { src = ""; decoding = ""; onload = null; onerror = null; });
  const proto = win.HTMLElement.prototype as unknown as Record<string, unknown>; proto.animate = () => ({ finished: Promise.resolve(), cancel() {}, finish() {} }); proto.scrollTo = () => {}; proto.scrollIntoView = () => {}; w.scrollTo = () => {};
  // Nothing is laid out here. Everything is as big as the window, or a page would think that its foot is out of sight.
  Object.defineProperty(win.Element.prototype, "clientHeight", { configurable: true, get: () => Number(w.innerHeight) }); Object.defineProperty(win.Element.prototype, "clientWidth", { configurable: true, get: () => Number(w.innerWidth) });
  const paper = new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 8 }) : /^create.*Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : () => undefined), set: () => true });
  (win.HTMLCanvasElement.prototype as unknown as Record<string, unknown>).getContext = (kind: string) => (kind === "2d" ? paper : null);
  Date.now = () => now; deafnessForTest(0); console.warn = () => {};
  put("fetch", (async (input: RequestInfo | URL, init?: RequestInit) => { const url = String(input instanceof Request ? input.url : input); sent.push({ url, method: init?.method ?? "GET", body: typeof init?.body === "string" ? safe(init.body) : init?.body ?? null, keepalive: init?.keepalive === true }); out++; try { const r = await answerOf(side, url, init); if (!r) throw new TypeError("Failed to fetch"); return r; } finally { out--; } }) as typeof fetch); w.fetch = globalThis.fetch;
  // An address that changes in place is heard of as the real router hears of it.
  const heard = () => { for (const f of [...ears]) f(); }; for (const n of ["pushState", "replaceState"] as const) { const real = win.history[n].bind(win.history); win.history[n] = (...a) => { real(...a); heard(); }; } win.addEventListener("popstate", heard);
  // A page that is really loaded leaves this one. No other page is here, so where it went is written down instead.
  const left: string[] = [], place = win.location as unknown as Record<symbol, { _locationObjectNavigate(u: Address, how?: object): void }>, inner = place[Object.getOwnPropertySymbols(place).find((k) => k.description === "impl")!]!, real = inner._locationObjectNavigate.bind(inner);
  inner._locationObjectNavigate = (u, how) => { const to = `/${u.path.join("/")}${u.query ? `?${u.query}` : ""}`; if (u.fragment !== null && to === win.location.pathname + win.location.search) real(u, how); else left.push(`${to}${u.fragment ? `#${u.fragment}` : ""}`); };
  o.before?.(win as unknown as Window);
  const WorldApp = (o.app ?? (await import("./WorldApp")).WorldApp) as unknown as ComponentType<{ solana: boolean; perps: boolean; finder: boolean; seen: "phone" | "wide" }>;
  function Routed() { const href = useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => win.location.pathname + win.location.search), u = new URL(href, win.location.href); return h(PathnameContext.Provider, { value: u.pathname }, h(SearchParamsContext.Provider, { value: new URLSearchParams(u.search) as never }, h(WorldApp, { solana: !!o.solana, perps: !!o.perps, finder: !!o.finder, seen: o.wide ? "wide" : "phone" }))); }
  const { container } = page;
  /** A page of its own comes a moment after the rest, on a slow machine a long one: until its hill has been there once, and while nothing stands on it, this has not stopped changing. */
  let came = !!o.app || /^\/?(?:[?#]|$)/.test(at); const bare = () => { const hill = container.querySelector(".fhill"); came ||= !!hill; return hill ? hill.textContent?.trim() === "" : !came; };
  /** Until every answer is in and the page has stopped changing. */
  const settle = async () => { const began = performance.now(); for (let i = 0, still = 0, last = ""; i < 600 && still < 5; i++) { await act(async () => { await new Promise((r) => setTimeout(r, i < 30 ? 0 : 5)); }); const is = container.innerHTML; still = is === last && !out && !sumsAtWork() && !(bare() && performance.now() - began < 5_000) ? still + 1 : 0; last = is; } };
  await page.render(h(Routed)); await settle();
  const plain = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim(), text = (inside = "") => plain((inside ? container.querySelector(inside) : container)?.textContent);
  const find = (words: string | RegExp) => [...container.querySelectorAll<HTMLElement>("button,a,[role=button],[role=checkbox],[role=switch],[role=radio]")].find((e) => [e.getAttribute("aria-label"), e.textContent].some((t) => { const s = plain(t); return typeof words === "string" ? s === words : words.test(s); })) ?? null;
  return {
    ...page, sent, text, find, settle,
    /** What stands on the open page, without the row and the corners. */
    hill: () => text(".fhill"),
    /** Pages of ours that were loaded afresh, as a renewal always is. */
    left,
    /** The address of the open page. */
    at: () => win.location.pathname + win.location.search + win.location.hash,
    /** What was asked that could change anything. */
    asked: () => sent.filter((s) => s.method !== "GET"),
    /** The server answers something else from now on; nobody has asked it again yet. */
    now: (next: Server) => { side = next; },
    /** The clock goes on by this much; the page notices with the next thing it is told. */
    later: (ms: number) => { now += ms; },
    /** Presses what is called so. It has to be there. */
    tap: async (words: string | RegExp) => { const e = find(words); if (!e) throw new Error(`nothing to press called ${words} in: ${text()}`); await tap(page.dom, e); await settle(); },
    write: async (label: string | RegExp, words: string) => { const e = [...container.querySelectorAll<HTMLInputElement>("input,textarea")].find((i) => { const n = plain(i.labels?.[0]?.textContent) || nameOf(i); return typeof label === "string" ? n === label : label.test(n); }); if (!e) throw new Error(`no field called ${label} in: ${text()}`); await typed(page.dom, e, words); await settle(); },
    /** Another address in the same window, as a link of ours opens it. */
    go: async (href: string) => { await act(async () => { win.history.pushState(null, "", href); win.dispatchEvent(new win.HashChangeEvent("hashchange")); }); await settle(); },
    done: async () => { await page.close(); for (const [n, d] of was) { if (d) Object.defineProperty(globalThis, n, d); else Reflect.deleteProperty(globalThis, n); } Date.now = clock; console.warn = warn; deafnessForTest(1); privy.reset(); },
  };
}
