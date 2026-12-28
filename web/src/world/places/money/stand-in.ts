/**
 * THE MONEY PLACE, DRAWN IN A TEST: the real page inside the real frame, with an owner put together by hand. No request
 * goes out unless the test answers it. Not used by the app.
 */
import "../../kit/test-window";
import "./stand-in-privy";
import { privy } from "./stand-in-privy";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { act, createElement as h, type ComponentType } from "react";
import { autonomyOf, CASH } from "@merrymen/core";
import { sumsAtWork, testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../../frame/frame";
import { NowIs, type Now } from "../../frame/now";
import { NewsIs, type News } from "../../frame/show";
import { readOwnerFeed } from "../../logic/owner-feed";
import { sentenceOf } from "../../logic/sentence";
import type { Shell } from "../../logic/useShell";
import { deafnessForTest } from "../../kit/calm";
import { nameOf, tap, typed } from "../../kit/test-hand";

export const ME = "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE", BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", NOW = Date.UTC(2027, 0, 13, 13, 0), DAY = 86_400_000;
const sec = (ms: number) => Math.floor(ms / 1000);
export const GRANT = { smartAccount: BOX, owner: ME, chainId: 4663, sessionKeyAddress: "0x9f00000000000000000000000000000000000001", grantedAt: sec(NOW - 18 * DAY), expiresAt: sec(NOW + 10 * DAY), caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 30, maxDrawdownPct: 5, maxOpsPerDay: 24 }, grantFeatures: ["tradeable-v2"], grantTokens: [], binding: { version: "privy-did-owner-v1", did: "did:privy:t", tenant: ME.toLowerCase() } };
/** A time as the books write it. */
export const booked = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
export const FEED = { source: "ledger", tenant: ME.toLowerCase(), measured: { equityUsdg: 21.4, netContributionsUsdg: 20, at: booked(NOW - 60_000) }, equity: [{ equity_usdg: 21.4, at: booked(NOW - 60_000) }], trades: [], landed: 4, events: [], netContributionsUsdg: 20, contributionsKnown: true };

type Status = Record<string, unknown>;
export interface Standing {
  signedIn?: boolean; /** The login's address, where it is not ME. */ as?: string; hosted?: boolean; failed?: boolean; reading?: boolean;
  status?: Status; /** What holds real orders back, in core's word for it. */ rule?: string | null; feed?: Record<string, unknown> | null;
  stopped?: { figures: { book: "live" | "paper" | null; equityUsdg: number | null; equityAt: number | null } } | null | false;
  perpsOnly?: boolean; checking?: boolean; recovery?: Record<string, unknown> | null; equity?: number | null; shell?: Partial<Record<keyof Shell, unknown>>; news?: Partial<News>;
}
export const PEPE = "0x12ab00000000000000000000000000000089ef00";
export const bought = (id: number, usdg: number | null, agoMs: number, status = "landed") => ({ id, kind: "curve-trade", status, buy_token: PEPE, sell_token: CASH.USDG, amount_usdg: usdg, fill_side: "buy", symbol: "PEPE", fill_cash_usdg: usdg, tx_hash: "0x" + "ab".repeat(32), created_at: booked(NOW - agoMs) });
const LIVE: Status = { exists: true, tenant: ME.toLowerCase(), mode: "live", liveBlocker: null, workerAliveAt: sec(NOW - 20_000), workerStale: false, balances: { ethWei: "1200000000000000", cashUsdg: "11400000", vaultUsdg: "0" }, gasSponsored: false, energy: null, recovery: null, grant: GRANT, spentUsdg: 15, opsToday: 3, pendingUsdg: 0, dayEasesAt: sec(NOW + 5 * 3_600_000) };

export function shellOf(s: Standing = {}): Shell {
  const signed = s.signedIn !== false, status = signed ? { ...LIVE, ...(s.rule ? { mode: "idle" } : {}), ...s.status } : { exists: false }, account = s.reading || s.failed ? null : { session: { hosted: s.hosted !== false, address: signed ? s.as ?? ME : null }, status };
  const g = (status as { grant?: { expiresAt: number; grantedAt: number } }).grant, feedBody = s.feed === undefined ? FEED : s.feed && { ...FEED, ...s.feed };
  const autonomy = autonomyOf({ mode: ((status as { mode?: "live" | "paper" | null }).mode ?? null), liveBlocker: s.rule ?? null, expired: !!g && g.expiresAt * 1000 <= NOW });
  const stopped = s.stopped === undefined || s.stopped === false ? null : { name: "Robin", slug: "robin", stored: true, restart: { href: "/create", label: "Start it again" }, profile: "/a/robin" };
  const recovery = s.recovery ?? null;
  return {
    account, accountFailed: !!s.failed, accountBusy: false, refreshAccount() {}, invalidateOwnerView() {}, sources: { feed: { body: feedBody } }, ownerFeedReady: !!feedBody, live: { mine: null }, perTrade: 10, perDay: 50,
    chat: null, banner: null, recovery, autonomy, agentDown: null, mine: signed && (status as { exists: boolean }).exists ? { name: "Robin", slug: "robin", equity: s.equity === undefined ? 21.4 : s.equity } : null, mineSlug: "robin", displayMine: null,
    resignHref: "/grant#resign", portfolioRead: feedBody ? "read" : "failed", owner: { kind: s.checking ? "checking" : s.perpsOnly ? "perps-only" : stopped ? "stopped-stored" : (status as { exists: boolean }).exists ? "live" : "none" }, stoppedAgent: stopped, ownerChecking: !!s.checking, stoppedBook: s.stopped || undefined, ownBook: s.stopped || undefined,
    perpsWallet: "none", modeOffered: false, epoch: 0, setChatDraft() {}, ...s.shell,
  } as unknown as Shell;
}
export function nowOf(shell: Shell, nowMs = NOW): Now {
  const feed = readOwnerFeed(shell.sources.feed.body as never), a = shell.account, stop = { phase: "idle", left: 0, acceptedAt: null, error: null, note: null, askedAt: null, offered: a?.status.exists === true, start() {}, now() {}, keepGoing() {} };
  const s = sentenceOf({ nowMs, account: a, accountFailed: shell.accountFailed, owner: shell.owner.kind, autonomy: shell.autonomy, silentSince: null, checked: !!shell.recovery, stop: stop as never, feed, books: shell.portfolioRead, why: null });
  return { s, feed, why: null, stop: stop as never, nowMs, checked: !!shell.recovery, simulated: shell.autonomy.simulated === true, owner: ME.toLowerCase() };
}

export type Sent = { url: string; method: string; body: unknown };
/** Opens an address of this place. `answer` is asked for every request; what it does not know fails like a lost line. */
export async function open(at: string, standing: Standing = {}, o: { wide?: boolean; /** What this browser kept from an earlier visit. */ before?: (w: Window) => void; answer?: (url: string, init?: RequestInit) => Response | Promise<Response> | null } = {}) {
  const page = testDom(), w = page.dom.window as unknown as Record<string, unknown>, all = globalThis as unknown as Record<string, unknown>, was = { fetch: all.fetch, ResizeObserver: all.ResizeObserver, date: Date.now, history: all.history }, sent: Sent[] = []; let now = NOW;
  page.dom.reconfigure({ url: `https://app.example.test${at}` });
  w.innerWidth = o.wide ? 1440 : 390; w.innerHeight = o.wide ? 900 : 844; w.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  class Watch { observe() {} unobserve() {} disconnect() {} } all.ResizeObserver = w.ResizeObserver = Watch; all.history = page.dom.window.history; Date.now = () => now; deafnessForTest(0); Object.defineProperty(globalThis, "sessionStorage", { configurable: true, writable: true, value: page.dom.window.sessionStorage });
  const proto = page.dom.window.HTMLElement.prototype as unknown as Record<string, unknown>; proto.animate = () => ({ finished: Promise.resolve(), cancel() {} }); proto.scrollTo = () => {}; proto.scrollIntoView = () => {};
  (page.dom.window.HTMLCanvasElement.prototype as unknown as Record<string, unknown>).getContext = () => new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 8 }) : () => {}), set: () => true });
  all.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => { const url = String(input instanceof Request ? input.url : input); sent.push({ url, method: init?.method ?? "GET", body: typeof init?.body === "string" ? safe(init.body) : init?.body ?? null }); const r = await o.answer?.(url, init); if (!r) throw new TypeError("Failed to fetch"); return r; }) as typeof fetch;
  o.before?.(page.dom.window as unknown as Window);
  const { default: Money } = await import("./index") as { default: ComponentType }, u = new URL(at, "https://app.example.test");
  let shell = shellOf(standing), news: News = { missed: 0, moved: null, wanted: null, seen() {}, ...standing.news };
  const tree = () => h(PathnameContext.Provider, { value: u.pathname }, h(SearchParamsContext.Provider, { value: u.searchParams as never }, h(Framed, { solana: false, perps: false, children: h(OwnerIs, { shell, children: h(NewsIs, { value: news }, h(NowIs, { value: nowOf(shell, now) }, h(Money))) }) })));
  await page.render(tree()); await settle();
  const find = (words: string | RegExp) => [...page.container.querySelectorAll<HTMLElement>("button,a,[role=button],[role=checkbox],[role=switch],[role=radio],input[type=checkbox]")].find((e) => [e.getAttribute("aria-label"), e.textContent, (e as HTMLInputElement).labels?.[0]?.textContent].some((t) => { const s = (t ?? "").replace(/\s+/g, " ").trim(); return typeof words === "string" ? s === words : words.test(s); })) ?? null;
  const text = () => (page.container.textContent ?? "").replace(/\s+/g, " ").trim();
  return {
    ...page, sent, text,
    /** Another standing for the same open page. */
    become: async (next: Standing) => { shell = shellOf(next); news = { ...news, ...next.news }; await page.render(tree()); await settle(); },
    /** The clock goes on by this much; the page notices with the next thing it is told. */
    later: (ms: number) => { now += ms; },
    /** A button or link by its words, or by what a screen reader calls it. */
    find,
    /** Presses it. It has to be there. */
    tap: async (words: string | RegExp) => { const e = find(words); if (!e) throw new Error(`nothing to press called ${words}: ${text()}`); await tap(page.dom, e); await settle(); },
    /** Writes into the field with this name. */
    write: async (label: string | RegExp, words: string) => { const e = [...page.container.querySelectorAll<HTMLInputElement>("input,textarea")].find((i) => { const n = i.labels?.[0]?.textContent?.trim() || nameOf(i); return typeof label === "string" ? n === label : label.test(n); }); if (!e) throw new Error(`no field called ${label}`); await typed(page.dom, e, words); await settle(); },
    done: async () => { await page.close(); Reflect.deleteProperty(globalThis, "sessionStorage"); all.fetch = was.fetch; all.ResizeObserver = was.ResizeObserver; all.history = was.history; Date.now = was.date; deafnessForTest(1); privy.reset(); },
  };
}
const safe = (s: string): unknown => { try { return JSON.parse(s); } catch { return s; } };
export const settle = (turns = 4) => act(async () => { for (let i = 0; i < turns || (sumsAtWork() && i < 5_000); i++) await new Promise((r) => setTimeout(r, 0)); });
