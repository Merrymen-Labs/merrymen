/**
 * THE TENT, DRAWN IN A TEST: the real page inside the real frame, over the real settings and session routes with two
 * real owners who must never see each other's anything. What else it asks a server for, the test answers; what the test
 * does not answer is not there. Every request is written down. Not used by the app.
 */
import "../../kit/test-window";
import { mock } from "node:test";
import { setImmediate as turn } from "node:timers/promises";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { act, createElement as h, useSyncExternalStore, type ReactNode } from "react";
import { getSettingsStore } from "@merrymen/settings-store";
import { openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "@/lib/route-testing";
import { json, testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../../frame/frame";
import { NowIs, type Now } from "../../frame/now";
import { ShowIs, type Show } from "../../frame/show";
import { deafnessForTest } from "../../kit/calm";
import { nameOf, tap, typed } from "../../kit/test-hand";
import { forgetLeft } from "./form";

export { json, OWNER_A, OWNER_B };
export type Stored = Record<string, unknown>;
export type Answer = (url: string, init?: RequestInit) => Response | null | undefined | Promise<Response | null | undefined>;
export interface Standing {
  /** Who this browser is signed in as. Null is a visitor. */
  owner?: `0x${string}` | null; hosted?: boolean;
  /** What this deployment offers beside the ordinary wallet. */
  fomo?: boolean; perps?: boolean; solana?: boolean;
  /** The agent's own answer, and why nothing runs it. */
  status?: Record<string, unknown>; down?: "expired" | "stopped" | "recovery" | "not-started" | null; stopped?: { name: string; slug: string } | null;
  /** How the agent is, decided once for the whole app. */
  state?: { kind: string; touch?: string };
  /** The account has not answered yet. */
  account?: "reading";
  /** Merrymen has no agent for this login. */
  none?: boolean;
  /** What this browser kept from an earlier visit. */
  remember?: Record<string, string>;
}
export type Sent = { url: string; method: string; body: unknown };
const said = (s: unknown): unknown => { if (typeof s !== "string") return s ?? null; try { return JSON.parse(s); } catch { return s; } };
const listen = (f: () => void) => { for (const e of ["popstate", "merrymen:moved"]) window.addEventListener(e, f); return () => { for (const e of ["popstate", "merrymen:moved"]) window.removeEventListener(e, f); }; };
/** What the router would say, read off the address. */
function Address({ children }: { children: ReactNode }) {
  const at = useSyncExternalStore(listen, () => window.location.pathname + window.location.search), u = new URL(at, "https://app.example.test");
  return h(PathnameContext.Provider, { value: u.pathname }, h(SearchParamsContext.Provider, { value: u.searchParams as never }, children));
}
let stands = false, /** Requests that have no answer yet. */ away = 0, /** What the real routes are still at. It always ends, so it can be waited for; an answer a test holds back is not in it. */ works = 0;
const atWork = async <T,>(what: Promise<T>): Promise<T> => { works++; try { return await what; } finally { works--; } };
const real = globalThis.setTimeout;
/** From now on no time goes by, but for what `pass` lets go by. Set before the page is opened. */
export const stopClock = (now = Date.UTC(2027, 0, 13, 13)) => { mock.timers.enable({ apis: ["setTimeout", "Date"], now }); stands = true; };
export const startClock = () => { mock.timers.reset(); stands = false; };
/** The page goes on living for a moment, and on a busy machine for as long as the server is still reading or writing. While the clock stands, only what waits for an answer goes on. */
export const settle = async (ms = 60) => {
  if (stands) { for (let quiet = 0, i = 0; quiet < 8 && i < 400; i++) { await act(async () => { await new Promise((ok) => real(ok, 1)); await turn(); }); quiet = away ? 0 : quiet + 1; } return; }
  for (let gone = 0, quiet = 0; (gone < ms || quiet < 3) && gone < 12_000; gone += 6) { await act(async () => { await new Promise((ok) => setTimeout(ok, 6)); }); quiet = works ? 0 : quiet + 1; }
};
export const pass = async (ms: number) => { await act(async () => { mock.timers.tick(ms); }); await settle(); };

export interface House {
  install: TestInstall;
  /** What one owner has stored now, read from the store and not from the page. */
  stored(owner?: `0x${string}`): Promise<Stored>;
  /** Writes it there before the page is opened. */
  store(owner: `0x${string}`, values: Stored): Promise<void>;
  /** The real answer of the settings route to whoever is signed in now. */
  settings(url: string, init?: RequestInit): Promise<Response>;
  open(at: string, standing?: Standing, answer?: Answer): Promise<Tentative>;
  close(): void;
}
export type Tentative = Awaited<ReturnType<typeof drawIt>>;

/** One throwaway server for a file of tests. */
export async function openHouse(): Promise<House> {
  const install = await openTestInstall(["MERRYMEN_FOMO_ENABLED"]), route = await import("@/app/api/settings/route"), session = await import("@/app/api/auth/session/route"), who = { is: OWNER_A as `0x${string}` | null };
  const settings = (url: string, init: RequestInit = {}) => atWork((init.method === "PUT" ? route.PUT : route.GET)(install.request(url, who.is, { method: init.method ?? "GET", headers: { "content-type": "application/json" }, body: init.body as string | undefined })));
  return {
    install, settings,
    stored: async (owner = OWNER_A) => (await getSettingsStore("spot").get(owner)) as Stored,
    store: async (owner, values) => { await getSettingsStore("spot").put(owner, values as never); },
    open: (at, standing = {}, answer) => {
      const hosted = standing.hosted !== false; install.hosted(hosted); who.is = standing.owner === undefined ? OWNER_A : standing.owner; process.env.MERRYMEN_FOMO_ENABLED = standing.fomo === false ? "0" : "1";
      return drawIt(at, standing, who, settings, () => atWork(Promise.resolve(session.GET(install.request("/api/auth/session", hosted ? who.is : null)))), answer);
    },
    close: () => install.close(),
  };
}

async function drawIt(at: string, first: Standing, who: { is: `0x${string}` | null }, settings: House["settings"], session: () => Promise<Response>, answer?: Answer) {
  const page = testDom(), w = page.dom.window as unknown as Record<string, unknown>, all = globalThis as unknown as Record<string, unknown>, sent: Sent[] = [], nods: string[] = [], refreshed = { chat: 0 };
  const names = ["fetch", "ResizeObserver", "history", "location", "sessionStorage", "KeyboardEvent", "scrollTo"], was = new Map(names.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)])), give = (n: string, value: unknown) => Object.defineProperty(globalThis, n, { configurable: true, writable: true, value });
  page.dom.reconfigure({ url: `https://app.example.test${at}` }); w.innerWidth = 390; w.innerHeight = 844;
  w.matchMedia = (q: string) => ({ matches: /reduced-motion/.test(q), addEventListener() {}, removeEventListener() {} });
  class Watch { observe() {} unobserve() {} disconnect() {} } w.ResizeObserver = Watch; give("ResizeObserver", Watch); for (const n of ["history", "location", "sessionStorage", "KeyboardEvent"]) give(n, w[n]);
  const proto = page.dom.window.HTMLElement.prototype as unknown as Record<string, unknown>; proto.animate = () => ({ finished: Promise.resolve(), cancel() {}, finish() {} }); proto.scrollTo = () => {}; proto.scrollIntoView = () => {}; w.scrollTo = () => {};
  (page.dom.window.HTMLCanvasElement.prototype as unknown as Record<string, unknown>).getContext = () => new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 8 }) : () => {}), set: () => true });
  for (const [k, v] of Object.entries(first.remember ?? {})) page.dom.window.localStorage.setItem(k, v); w.open = () => null;
  let now = first; deafnessForTest(0); forgetLeft();
  away = 0; const ask = async (url: string, init: RequestInit): Promise<Response> => {
    const got = await answer?.(url, init); if (got) return got; if (url === "/api/settings") return settings(url, init); if (url === "/api/auth/session") return session(); return json({}, 404);
  };
  give("fetch", (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input instanceof Request ? input.url : input); sent.push({ url, method: init.method ?? "GET", body: said(init.body) }); away++; try { return await ask(url, init); } finally { away--; }
  }) as typeof fetch);

  const show: Show = { again() {}, glance() {}, kept: (line) => { nods.push(line); }, came() {}, ordered() {}, quiet: () => () => {} };
  const shell = () => { const exists = !now.none && who.is !== null && !now.stopped; return { account: now.account ? null : { session: { hosted: now.hosted !== false, address: now.hosted === false ? null : who.is }, status: { exists, grant: null, liveBlocker: null, ...now.status } }, accountFailed: false, mineSlug: exists ? "robin" : null, stoppedAgent: now.stopped ?? null, chat: { refreshSettings() { refreshed.chat++; } }, agentDown: now.down ?? null, owner: { kind: exists ? "live" : now.stopped ? "stopped-stored" : "none" }, banner: null, recovery: null, autonomy: null, refreshAccount() {}, invalidateOwnerView() {} } as never; };
  const how = (): Now => ({ s: now.state ?? { kind: "looking" }, feed: null, why: null, stop: { phase: "idle", offered: false }, nowMs: Date.now(), checked: false, simulated: false, owner: who.is }) as unknown as Now;
  const { default: Settings } = await import("./index");
  const tree = () => h(Address, null, h(ShowIs, { value: show }, h(Framed, { solana: now.solana === true, perps: now.perps === true, children: h(OwnerIs, { shell: shell(), children: h(NowIs, { value: how() }, h(Settings)) }) })));
  await page.render(tree()); await settle();

  const clean = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim(), text = () => clean(page.container.textContent);
  const holds = (words: string | RegExp, t: string) => (typeof words === "string" ? t === words : words.test(t));
  const every = (words: string | RegExp) => [...page.container.querySelectorAll<HTMLElement>("button,a[href],[role=button],[role=checkbox],[role=switch],[role=radio],[role=slider],input[type=checkbox],select")].filter((e) => [nameOf(e), e.getAttribute("aria-label"), e.textContent, (e as HTMLInputElement).labels?.[0]?.textContent].some((t) => holds(words, clean(t))));
  const find = (words: string | RegExp) => every(words)[0] ?? null;
  const fields = () => [...page.container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=checkbox]),textarea")], field = (label: string | RegExp) => fields().find((i) => [i.labels?.[0]?.textContent, nameOf(i), i.getAttribute("aria-label")].some((t) => holds(label, clean(t)))) ?? null;
  return {
    ...page, sent, nods, refreshed, text, find, every, field, fields,
    /** What was sent to be written, in order. */
    puts: () => sent.filter((s) => s.method === "PUT" && s.url === "/api/settings").map((s) => s.body as Stored),
    /** Everything that could change something anywhere. */
    asked: () => sent.filter((s) => s.method !== "GET" && s.url !== "/api/models"),
    /** Presses it: a word, a button, a bow. It has to be there. */
    press: async (words: string | RegExp) => { const e = find(words); if (!e) throw new Error(`nothing to press called ${String(words)} in: ${text()}`); await tap(page.dom, e); await settle(); },
    write: async (label: string | RegExp, words: string) => { const e = field(label); if (!e) throw new Error(`no field called ${String(label)} in: ${text()}`); await typed(page.dom, e, words); await settle(); },
    /** Somebody else signs in from another tab: this page does not notice. */
    another: (owner: `0x${string}` | null) => { who.is = owner; },
    /** Another standing for the same open page. */
    become: async (next: Standing) => { now = { ...now, ...next }; await page.render(tree()); await settle(); },
    /** Another address, as a link or Back would bring it. */
    goto: async (href: string) => { await act(async () => { page.dom.window.history.pushState(null, "", href); page.dom.window.dispatchEvent(new page.dom.window.Event("merrymen:moved")); }); await settle(); },
    done: async () => { await page.close(); for (const [n, d] of was) { if (d) Object.defineProperty(globalThis, n, d); else Reflect.deleteProperty(globalThis, n); } deafnessForTest(1); forgetLeft(); },
  };
}
