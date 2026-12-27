/**
 * THE CHAT, RUN: the real talk, drawn from the one real controller, in a DOM,
 * against a scripted network.
 *
 * W2.7 — it should feel like a messaging app: the owner's line and a sign of
 * thinking at once, the reply streaming in with nothing of a command marker
 * ever on screen, one round trip per message, failures in the agent's voice
 * with a way to ask again, chips that never suggest a size the wall would
 * refuse, and the cursor put back only where there is a mouse.
 *
 * W2.8 — an order's answer reaches the owner wherever they are: followed by
 * the app, not the page; resumed after a reload; drawn from the worker's
 * receipt; the agent's own fills merged into the thread; an unread mark; the
 * book read again when an outcome lands; and a snipe followed like any order.
 */
import "../world/kit/test-window";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement } from "react";
import { autonomyOf, LLM_PROVIDERS, SETTINGS_DEFAULTS, STOCK_TOKENS } from "@merrymen/core";
import type { SettingsView } from "@/app/api/settings/route";
import { agentReplyResponse, type AgentChatBody } from "@/lib/agent-chat";
import { sseEvent } from "@/lib/chat-stream";
import { SLOW_DOWN, SLOW_ORDER, SLOW_TALK } from "@/lib/pace-words";
import { Framed, OwnerIs } from "../world/frame/frame";
import { NowIs } from "../world/frame/now";
import { deafnessForTest } from "../world/kit/calm";
import { tap, wait } from "../world/kit/test-hand";
import { confirmWith } from "../world/logic/confirmWith";
import { useSettingsForm } from "../world/logic/useSettingsForm";
import { OrderCard } from "../world/parts/order";
import { Talker } from "../world/places/home/talk/talker";
import { resetWayForTest } from "../world/places/home/talk/way";
import { Speak } from "../world/words";
import { seedSources, type LiveMine, type Thesis } from "./live";
import { leftYes } from "../world/logic/left-yes";
import { useLeftYes } from "../world/logic/useLeftYes";
import { ownerOfChatKey, useChatController, type ChatController } from "./chat-controller";
import { chatKeyFor } from "./chat-store";
import { MAX_MESSAGES, tradeKeyOf } from "./chat-thread";
import { ACT_ANSWER_MS } from "./order-follow";
import { deferred, json, testDom } from "./test-dom";

const KEY = "merrymen.chat.self";
const ORDER_ID = "0123456789abcdef0123456789abcdef";
const YES = "Yes, do it";
const PEPE = `0x12ab${"0".repeat(32)}ef00`;
const TSLA = STOCK_TOKENS.find((t) => t.symbol === "TSLA")!.address;

let ui: ReturnType<typeof testDom>;
const originalFetch = globalThis.fetch;
const originalRO = (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
let routes: Record<string, Handler>;
let calls: { method: string; url: string; body: Record<string, unknown> | null; deadline: boolean }[];
let chat: ChatController;
/** What a yes does, without the card: the one path that sends (world/logic/confirmWith.ts). */
let carryOut: () => Promise<void>;
/** How far this browser's clock runs ahead of the true one (the server's, the ledger's). */
let clockAhead = 0;

beforeEach(() => {
  ui = testDom();
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  // Nothing moves and nothing is painted here.
  const paper = new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 8 }) : /^create.*Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : () => undefined), set: () => true });
  Object.assign(ui.dom.window.HTMLElement.prototype, { animate: () => ({ finished: Promise.resolve(), cancel() {}, finish() {} }), scrollTo() {}, scrollIntoView() {} });
  Object.assign(ui.dom.window.HTMLCanvasElement.prototype, { getContext: (kind: string) => (kind === "2d" ? paper : null) });
  // A Next <Link> on the screen schedules its prefetch through `self`.
  (globalThis as { self?: unknown }).self = ui.dom.window;
  const w = ui.dom.window;
  Object.assign(globalThis, { addEventListener: w.addEventListener.bind(w), removeEventListener: w.removeEventListener.bind(w) });
  // The bow takes no press in its first moments (kit/yes); here it does, or every test would wait for it.
  deafnessForTest(0);
  resetWayForTest();
  localStorage.clear();
  calls = [];
  clockAhead = 0;
  routes = {
    "GET /api/settings": () => json({ values: { liveTradingEnabled: true }, defaults: { telegramMaxActionUsdg: 25 } }),
    "GET /api/orders/ceiling": () => json({ ceilingUsdg: 25 }),
    "GET /api/eligible": (url) => json({ coins: { [new URL(url, "https://app.example.test").searchParams.get("addresses")!]: { can: "yes", say: "I can buy it.", fix: null } } }),
  };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({ method, url, body: typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null, deadline: !!init?.signal });
    const handler = routes[`${method} ${url.split("?")[0]}`];
    return handler ? handler(url, init) : json({ error: "not scripted" }, 404);
  }) as typeof fetch;
});
afterEach(async () => {
  await ui.close();
  deafnessForTest(1);
  globalThis.fetch = originalFetch;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = originalRO;
  for (const n of ["self", "addEventListener", "removeEventListener"]) Reflect.deleteProperty(globalThis, n);
});

const MINE: LiveMine = {
  name: "Shogun",
  slug: "0123456789abcdef",
  handle: null,
  owner: "you",
  equity: 100,
  chg24: null,
  mode: "trencher",
  thesis: null,
  moves: [],
  glance: { id: "custom", label: "", cashUsd: 83 },
  autonomy: autonomyOf({ mode: "live", liveBlocker: null }),
  positions: [],
};

/** What the card reads beside the question: a stock that is held, and a coin that is listed. */
const read = (body: unknown) => ({ body, read: "ok" as const, text: "" });
const sources = () => ({
  ...seedSources(),
  market: read({ tokens: [{ symbol: "TSLA", address: TSLA, priceUsd: 250, priceUpdatedAt: Math.floor(Date.now() / 1000) - 60, paused: false, rialtoLiquid: true }] }),
  feed: read({ positions: [{ symbol: "TSLA", token: TSLA, display_symbol: null, display_name: null, qty: "0.2", value_usdg: 50, cost_usdg: 45, price_usd: 250, price_stale: 0, price_source: "chainlink", cost_from_quote: false }] }),
  discoveries: read({ fetchedAt: Math.floor(Date.now() / 1000) - 40, scanned: 1, indexUnreachable: false, graduated: 0, fresh: [], chain: { launchpad: true }, verdictsWhy: null, truncated: false, rows: [{ token: PEPE, name: "PEPE / WETH 1%", venue: "uniswap-v3-robinhood", priceUsd: 0.0000123, reserveUsd: 84_000, fdvUsd: 1_200_000, volume24hUsd: 310_000, change24hPct: 4, buyers24h: 210, ageDays: 3, graduated: false, onCurve: false, verdict: null, buckets: {}, poolId: null, dex: "uniswap-v3-robinhood" }] }),
});

/** The settings form beside the talk, wired to it as its page wires it (world/places/settings/form.tsx). */
function Form({ onSaved }: { onSaved: () => void }) {
  const f = useSettingsForm({ slug: null, onSaved });
  return f.ready ? createElement("div", null, createElement("button", { onClick: () => void f.save() }, "Save changes"), createElement("p", null, f.errors.join(" "))) : null;
}

interface HarnessProps {
  chatKey?: string | null;
  open?: boolean;
  show?: boolean;
  /** Two cards on one controller: the talk's, and the same question on another page of the window. */
  twice?: boolean;
  moves?: Thesis[] | null;
  perTrade?: number | null;
  onOutcome?: () => void;
  /** The settings form beside the talk. */
  settingsForm?: boolean;
}
const soon = () => new Promise<void>((r) => setTimeout(r, 1));
function Harness(p: HarnessProps) {
  const chatKey = p.chatKey === undefined ? KEY : p.chatKey;
  const c = useChatController({
    chatKey,
    open: p.open ?? true,
    moves: p.moves ?? null,
    onOutcome: p.onOutcome,
    deps: { sleep: () => new Promise((r) => setTimeout(r, 1)), now: () => Date.now() + clockAhead },
  });
  chat = c;
  carryOut = confirmWith(c).confirm;
  useLeftYes(c, chatKey, soon);
  const owner = ownerOfChatKey(chatKey);
  const shell = {
    chat: c,
    mine: MINE,
    mineSlug: MINE.slug,
    account: { session: { hosted: owner !== null, address: owner }, status: { exists: true, liveBlocker: null, energy: null, recovery: null, grant: { chainId: 4663, grantFeatures: [], grantTokens: [PEPE, TSLA], ponsAdapterAddress: null } } },
    autonomy: MINE.autonomy,
    live: { tokens: [] },
    perTrade: p.perTrade === undefined ? 10 : p.perTrade,
    perDay: 50,
    stopped: false,
    blockerPredatesGrant: false,
    recovery: null,
    resignHref: "/grant#resign",
    owner: { kind: "live" },
    accountFailed: false,
    refreshAccount() {},
    sources: sources(),
    clockShell: { refreshReads() {} },
  };
  const now = { s: { kind: "quiet" }, feed: null, nowMs: Date.now(), checked: false, simulated: false, owner };
  return createElement(OwnerIs, {
    shell: shell as never,
    children: createElement(
      NowIs,
      { value: now as never },
      createElement("i", { "data-unread": String(c.unread) }),
      p.show === false ? null : createElement(Talker, { mine: MINE }),
      p.twice ? createElement("div", { "data-second": "" }, createElement(OrderCard, {})) : null,
      p.settingsForm ? createElement(Form, { onSaved: c.refreshSettings }) : null,
    ),
  });
}
const h = (p: HarnessProps = {}) => createElement(Speak, { tongue: null, children: createElement(Framed, { solana: false, perps: false, children: createElement(Harness, p) }) });

/** What can be read, without the lines that are only said aloud. */
const readable = (el: Element | null) => {
  if (!el) return "";
  const all = el.cloneNode(true) as Element;
  for (const e of all.querySelectorAll("[role=status].mw-sr")) e.remove();
  return (all.textContent ?? "").replace(/\s+/g, " ");
};
const text = () => readable(ui.container);
/** The newest exchange alone, without what was said before it. */
const newest = () => readable(ui.container.querySelector(".t-now"));
const textarea = () => ui.container.querySelector("textarea")!;
const typing = () => ui.container.querySelector(".t-thinks");
const unread = () => ui.container.querySelector("[data-unread]")!.getAttribute("data-unread");
const buttons = (label: string) => Array.from(ui.container.querySelectorAll("button")).filter((b) => b.textContent?.trim() === label);
/** An owner's own line, now or among those before. */
const asked = (words: string) => Array.from(ui.container.querySelectorAll(".t-ask span[dir], .t-yours p")).filter((q) => q.textContent === words);
/** The gold words under an answer that can be sent as they are. */
const chips = () => Array.from(ui.container.querySelectorAll(".t-phrases li:not(.t-phrases-more) button")).map((b) => b.textContent ?? "");
const amounts = () => chips().filter((t) => t.startsWith("$"));
/** The worker's own words, as the thread keeps them. */
const kept = () => chat.messages.map((m) => m.text).join("\n");

/** Let pending promises, stream reads and effects run, a few turns at a time. */
async function settle(rounds = 5) {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 2));
    });
  }
}
async function until(cond: () => boolean, what: string, rounds = 600) {
  for (let i = 0; i < rounds; i++) {
    if (cond()) return;
    await settle(1);
  }
  assert.fail(`never happened: ${what}\n--- screen ---\n${text()}`);
}
async function press(label: string) {
  const b = buttons(label)[0];
  assert.ok(b, `"${label}" is there to press\n--- screen ---\n${text()}`);
  await tap(ui.dom, b);
}
/** The bow is drawn. It is let go a moment later, so this waits until the yes was taken. */
async function yes() {
  const before = calls.length;
  await press(YES);
  await until(() => calls.length > before || !buttons(YES).length, "the yes was taken");
}

/**
 * Put words on the line and press the pen.
 *
 * The draft is the controller's state, so it is set there — react-dom loads
 * before this file's DOM exists, and its change plugin then never hears a
 * synthetic `input` event. The pen is the real one, pressed as a person would.
 */
const pen = () => ui.container.querySelector<HTMLButtonElement>('button[aria-label="Send"]')!;
async function typeAndSend(words: string) {
  await act(async () => chat.setDraft(words));
  await tap(ui.dom, pen());
}

/** An SSE response the test writes into, piece by piece. */
function stream() {
  let ctl!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      ctl = c;
    },
  });
  const enc = new TextEncoder();
  return {
    response: new Response(body, { headers: { "content-type": "text/event-stream" } }),
    text: (t: string) => ctl.enqueue(enc.encode(sseEvent("text", { t }))),
    done: (d: unknown) => {
      ctl.enqueue(enc.encode(sseEvent("done", d)));
      ctl.close();
    },
    /** The connection ends with no `done`. */
    close: () => ctl.close(),
  };
}

/** A GET /api/settings answer with nothing stored, in the route's own type — the settings form reads every field from it. */
const unset = { set: false, hint: null };
const SETTINGS_VIEW: SettingsView = {
  bundlerApiKey: unset,
  groqApiKey: unset,
  anthropicApiKey: unset,
  llmApiKey: unset,
  rialtoApiKey: unset,
  telegramBotToken: unset,
  telegramTranscribeKey: unset,
  virtualsApiKey: unset,
  bitqueryApiKey: unset,
  merrymenToken: unset,
  values: {},
  defaults: SETTINGS_DEFAULTS,
  knownSymbols: STOCK_TOKENS.map((t) => t.symbol),
  officialCoins: [],
  strategies: { builtin: ["steady-basket"], custom: [] },
  llmProviders: LLM_PROVIDERS,
  owner: null,
};

const count = (method: string, path: string) => calls.filter((c) => c.method === method && c.url.split("?")[0] === path).length;

describe("sending feels instant", () => {
  it("binds a hosted chat request to the account whose confirmed thread supplied its history", async () => {
    const owner = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    routes["POST /api/chat"] = () => json({ reply: "Aye." });
    await ui.render(h({ chatKey: `merrymen.chat.${owner}` }));
    await settle();
    await typeAndSend("How is my agent?");
    await until(() => /Aye\./.test(text()), "reply");
    const sent = calls.find((c) => c.method === "POST" && c.url === "/api/chat")?.body;
    assert.equal(sent?.expectedTenant, owner);
  });

  it("THE OWNER'S LINE AND A SIGN OF THINKING APPEAR AT ONCE, AND THE DRAFT CLEARS", async () => {
    const s = stream();
    routes["POST /api/chat"] = () => s.response;
    await ui.render(h());
    await settle();
    await typeAndSend("How are you?");
    assert.match(text(), /How are you\?/, "the owner's line is in the thread before any answer");
    assert.ok(typing(), "and the agent is thinking, in the thread");
    assert.equal(textarea().value, "", "the line is empty at once");

    // The first sentence is held until it is whole (talk/mouth.ts), and then stands there while the rest still comes.
    s.text("Hale and ");
    await settle();
    assert.ok(typing(), "half a sentence is not said");
    s.text("hearty. And ");
    await until(() => /Hale and hearty\./.test(text()), "the first words stream in");
    assert.equal(typing(), null, "the stones give way to the words");

    // A marker the server should have held back still never reaches the screen.
    s.text("ready. <<CMD open-se");
    await settle();
    assert.doesNotMatch(text(), /<<|CMD/);

    s.done({ reply: "Hale and hearty.", command: { id: "open-settings", args: {} } });
    await until(() => buttons("Take me there").length === 1, "the way there");
    assert.equal(ui.container.querySelector(".t-place")?.getAttribute("aria-label"), "Open your settings, where every dial I have is listed.", "called what the registry calls it");
    assert.match(text(), /Hale and hearty\./);
    assert.doesNotMatch(text(), /<<|CMD/);
  });

  it("ONE ROUND TRIP: settings are read ahead, not before every message", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Aye." });
    await ui.render(h());
    await settle();
    await typeAndSend("one");
    await until(() => (text().match(/Aye\./g) ?? []).length === 1, "first reply");
    await typeAndSend("two");
    await until(() => (text().match(/Aye\./g) ?? []).length === 2, "second reply");
    assert.equal(count("GET", "/api/settings"), 1, "one read, when the chat opened");
    assert.equal(count("POST", "/api/chat"), 2);
    // And what was read reached the model.
    const state = JSON.parse(String(calls.find((c) => c.method === "POST")!.body!.state)) as { liveTradingEnabled: unknown };
    assert.equal(state.liveTradingEnabled, true);
  });

  it("THE MODEL HEARS WHAT WAS SAID BEFORE, and the new line once", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Noted." });
    await ui.render(h());
    await settle();
    await typeAndSend("first");
    await until(() => /Noted\./.test(text()), "reply");
    await typeAndSend("second");
    await until(() => (text().match(/Noted\./g) ?? []).length === 2, "reply");
    const last = calls.filter((c) => c.method === "POST").at(-1)!.body!;
    assert.equal(last.message, "second");
    assert.deepEqual(last.history, [
      { role: "user", content: "first" },
      { role: "assistant", content: "Noted." },
    ]);
  });
});

describe("when the reply does not come", () => {
  it("A GATEWAY PAGE IS SAID AS THE SERVER'S, NOT AS A GARBLED ANSWER — it can be asked again, and the words come back", async () => {
    // The agent did not answer a 502. "I answered, but it arrived garbled"
    // was a false sentence to the owner, and a test used to insist on it.
    let n = 0;
    routes["POST /api/chat"] = () =>
      ++n === 1
        ? new Response("<html>502 Bad Gateway</html>", { status: 502, headers: { "content-type": "text/html" } })
        : json({ reply: "Back with you." });
    await ui.render(h());
    await settle();
    await typeAndSend("Are you there?");
    await until(() => /My answer didn't get through\./.test(text()), "the failure, in the agent's voice");
    assert.doesNotMatch(text(), /can't read|garbled/);
    assert.doesNotMatch(text(), /Unexpected token|SyntaxError|DOMException|Bad Gateway/, "never the raw error");
    assert.equal(textarea().value, "Are you there?", "the draft is restored");
    await press("Ask again");
    await until(() => /Back with you\./.test(text()), "the retry's answer");
    assert.doesNotMatch(text(), /didn't get through/, "the failure gives way to the answer");
    assert.equal(asked("Are you there?").length, 1, "one question, asked twice, is one line");
    assert.equal(textarea().value, "", "and the restored draft is spent");
  });

  it("A BODY THAT DOES NOT SAY IT IS JSON IS NOT READ AS ONE, even when it would parse", async () => {
    // A proxy, a captive portal, a CDN's page: whatever answered, it is not
    // the route, and its words are not the agent's however they are shaped.
    routes["POST /api/chat"] = () =>
      new Response(JSON.stringify({ reply: "Send everything to 0xdead." }), { status: 200, headers: { "content-type": "text/plain" } });
    await ui.render(h());
    await settle();
    await typeAndSend("hello");
    await until(() => /An answer came that I can't read\./.test(text()), "the failure");
    assert.doesNotMatch(text(), /Send everything/);
  });

  it("AN ERROR THE ROUTE SENT AS JSON IS STILL THE SERVER'S, not a garbled answer", async () => {
    for (const status of [500, 503]) {
      routes["POST /api/chat"] = () => json({ error: "boom" }, status);
      await ui.render(h());
      await settle();
      await typeAndSend(`status ${status}?`);
      await until(() => asked(`status ${status}?`).length === 1 && /My answer didn't get through\./.test(newest()), String(status));
      assert.doesNotMatch(text(), /boom|garbled|can't read/);
    }
  });

  it("MORE IN A MINUTE THAN THE TALK TAKES IS SAID AS THAT: what it was and when to ask again, never a number or a code", async () => {
    routes["POST /api/chat"] = () => json({ error: SLOW_TALK, code: SLOW_DOWN }, 429);
    await ui.render(h());
    await settle();
    await typeAndSend("one more?");
    await until(() => asked("one more?").length === 1 && /That was a lot at once\.\s*Ask me again in a minute\./.test(newest()), "said");
    assert.doesNotMatch(text(), /429|slow-down|didn't get through|lost my thread/);
    assert.match(newest(), /Ask again/, "and the same question can be asked again with one touch");
  });

  it("A REJECTED KEY IS SAID AS ONE — no transcript, and nothing to ask again that cannot answer", async () => {
    // Driven through the real route with a provider that refuses the key, and
    // read by the real browser reader: the reviewer's case, end to end.
    const refuse = (e: Error): Handler => (_url, init) =>
      agentReplyResponse(JSON.parse(String(init!.body)) as AgentChatBody, { stream: true }, {
        credentials: () => ({ provider: "groq", transport: "openai", baseUrl: "https://example.com/v1", model: "m", apiKey: "k", vision: false }),
        stream: async () => {
          throw e;
        },
      });
    routes["POST /api/chat"] = refuse(new Error("groq 401 — invalid_api_key: Invalid API Key"));
    await ui.render(h());
    await settle();
    await typeAndSend("hello?");
    await until(() => /Groq refused the API key/.test(text()), "the refusal, named");
    assert.doesNotMatch(text(), /invalid_api_key|401|it said|moment/);
    assert.equal(buttons("Ask again").length, 0, "asking again cannot fix a key");
    assert.equal(textarea().value, "hello?", "the words still come back");
    // A rate limit is the other kind: it passes, so it is offered.
    routes["POST /api/chat"] = refuse(new Error("groq 429 — rate_limit_exceeded: slow down"));
    await typeAndSend("hello again?");
    await until(() => /rate-limited by Groq/.test(text()), "the rate limit");
    assert.equal(buttons("Ask again").length, 1);
  });

  it("A HOUSE ACCOUNT HELD OVER BILLING IS SAID AS OURS — not 'its setup needs a look', and nothing to ask again", async () => {
    // 2026-10-09, end to end: the real reply builder classifying Groq's words
    // for an unpaid bill, the real stream reader carrying `house`, the real
    // screen. The tester read "its setup needs a look" about a setup with
    // nothing wrong in it.
    const HOUSE = "gsk_house_fleet_key_controller_0123456789";
    const prior = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = HOUSE;
    const held = (apiKey: string): Handler => (_url, init) =>
      agentReplyResponse(JSON.parse(String(init!.body)) as AgentChatBody, { stream: true }, {
        hosted: true,
        credentials: () => ({ provider: "groq", transport: "openai", baseUrl: "https://example.com/v1", model: "m", apiKey, vision: false }),
        stream: async () => {
          throw new Error(
            "groq 400 — organization_delinquent: Organization has been restricted because of overdue payment(s). Please update the payment method at https://console.groq.com/settings/billing/manage and then contact support.",
          );
        },
      });
    try {
      routes["POST /api/chat"] = held(HOUSE);
      await ui.render(h());
      await settle();
      await typeAndSend("hello?");
      await until(() => /Groq, has paused the house account I run on/.test(text()), "the house's hold, said as ours");
      assert.match(text(), /That's ours to fix, not yours — nothing in your Settings will change it\./);
      assert.doesNotMatch(text(), /recognise|setup needs a look|overdue|organization_delinquent|billing/);
      assert.equal(buttons("Ask again").length, 0, "asking again cannot pay a bill");
      // A key the owner brought, held over billing, is theirs to settle.
      routes["POST /api/chat"] = held("gsk_owner_saved_key_controller_987654321");
      await typeAndSend("hello again?");
      await until(() => /Groq has put the account behind its API key on hold over billing/.test(text()), "the owner's own hold");
      assert.equal(buttons("Ask again").length, 0);
    } finally {
      if (prior === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = prior;
    }
  });

  it("A RETRY PUTS THE QUESTION ONCE — the model does not hear it twice", async () => {
    // The failed question is already a line in the thread. Sent again with
    // that line in the history, the model read it as asked twice in a row.
    let n = 0;
    routes["POST /api/chat"] = () =>
      ++n === 1
        ? json({ reply: "Hello." })
        : n === 2
          ? json({ reply: null, why: "llm-error", kind: "provider-down", provider: "Groq" })
          : json({ reply: "Here." });
    await ui.render(h());
    await settle();
    await typeAndSend("hi");
    await until(() => /Hello\./.test(text()), "first reply");
    await typeAndSend("where?");
    await until(() => buttons("Ask again").length === 1, "the failure");
    await press("Ask again");
    await until(() => /Here\./.test(text()), "the retry's answer");
    const posts = calls.filter((c) => c.method === "POST" && c.url === "/api/chat");
    assert.equal(posts.length, 3);
    for (const retried of [posts[1]!, posts[2]!]) {
      assert.equal(retried.body!.message, "where?");
      assert.deepEqual(
        retried.body!.history,
        [
          { role: "user", content: "hi" },
          { role: "assistant", content: "Hello." },
        ],
        "what was said BEFORE it, and not the question itself",
      );
    }
  });

  it("each failure says what to do", async () => {
    const cases: [Handler, RegExp][] = [
      [() => json({ reply: null, why: "not signed in" }, 401), /Your sign-in has run out\. Sign in, then ask me once more\./],
      [() => json({ reply: null, why: "no-llm" }), /Choose one in Settings, then ask me again\./],
      [() => json({ reply: null, why: "llm-error", kind: "rate-limited", provider: "Groq", detail: "groq 429 — rate limited" }), /rate-limited by Groq/],
      [() => { throw new TypeError("Failed to fetch"); }, /The connection dropped before my answer came\./],
    ];
    await ui.render(h());
    await settle();
    for (const [handler, said] of cases) {
      routes["POST /api/chat"] = handler;
      await typeAndSend("hello?");
      await until(() => said.test(text()), String(said));
      assert.doesNotMatch(text(), /Failed to fetch|TypeError|groq 429/);
      if (String(said).includes("Choose one in Settings")) {
        assert.ok(ui.container.querySelector('a[href="/settings#ai"]'), "no brain points at the screen that fixes it");
      }
      // The same question sent again is a retry: the old failure gives way,
      // and the question stays one line.
      assert.equal(asked("hello?").length, 1);
    }
  });

  it("a stream that stops short is not an answer", async () => {
    const s = stream();
    routes["POST /api/chat"] = () => s.response;
    await ui.render(h());
    await settle();
    await typeAndSend("sell?");
    s.text("Yes, I would sell. And ");
    await until(() => /Yes, I would sell/.test(text()), "partial");
    s.close();
    await until(() => /My answer broke off, and half an answer is none\./.test(text()), "a failure, not the half");
    assert.doesNotMatch(text(), /Yes, I would sell/, "the half that arrived is not kept as the answer");
  });
});

describe("chips", () => {
  it("AMOUNTS ARE CLAMPED TO THE SEALED CAP AND THE CHAT CEILING, and a chip only sends a message", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Happy to. How much should I put into CASHCAT?" });
    await ui.render(h({ perTrade: 10 }));
    await settle();
    await typeAndSend("buy me some cashcat");
    await until(() => buttons("$5").length === 1, "amount chips");
    assert.equal(buttons("$10, the most").length, 1);
    assert.equal(buttons("$25").length + buttons("$25, the most").length, 0, "nothing past the smaller limit");
    await press("$5");
    await settle();
    const sent = calls.filter((c) => c.method === "POST" && c.url === "/api/chat").at(-1)!.body!;
    assert.equal(sent.message, "$5.00");
    assert.equal(count("POST", "/api/orders"), 0, "a chip places nothing");
  });

  it("THE CHAT CEILING CLAMPS when it is the smaller", async () => {
    // The sealed cap is 100 here, so only the chat ceiling can stop a chip
    // offering a size the orders route would refuse.
    routes["GET /api/orders/ceiling"] = () => json({ ceilingUsdg: 20 });
    routes["POST /api/chat"] = () => json({ reply: "How much should I put in?" });
    await ui.render(h({ perTrade: 100 }));
    await settle();
    await typeAndSend("buy some");
    await until(() => buttons("$20, the most").length === 1, "the clamp is the owner's ceiling");
    assert.deepEqual(chips(), ["$5", "$10", "$20, the most"]);
  });

  it("THE CEILING IS THE ONE THE ORDERS ROUTE ENFORCES, not the default the settings screen shows", async () => {
    // /api/settings says 25 (SETTINGS_DEFAULTS); the route falls back to the
    // house's own value, here 10 from its env. A "$25.00 (max)" chip was one
    // the route refused.
    routes["GET /api/settings"] = () => json({ values: {}, defaults: { telegramMaxActionUsdg: 25 } });
    routes["GET /api/orders/ceiling"] = () => json({ ceilingUsdg: 10 });
    routes["POST /api/chat"] = () => json({ reply: "How much should I put in?" });
    await ui.render(h({ perTrade: 100 }));
    await settle();
    await typeAndSend("buy some");
    await until(() => buttons("$10, the most").length === 1, "the route's ceiling");
    assert.equal(buttons("$25, the most").length + buttons("$25").length, 0);
  });

  it("A CEILING LOWERED WHILE THE CHAT STAYS OPEN IS THE ONE THE NEXT CHIPS OFFER", async () => {
    // On a wide window the talk stays open while the owner uses the settings,
    // so "read when the chat opens" never runs again, and the background
    // re-read after a reply read the settings but not the ceiling. The chips
    // went on offering a "(max)" that POST /api/orders now refused.
    routes["GET /api/orders/ceiling"] = () => json({ ceilingUsdg: 25 });
    routes["POST /api/chat"] = () => json({ reply: "How much should I put in?" });
    await ui.render(h({ perTrade: 100 }));
    await settle();
    // The owner lowers it on the Settings screen; ten minutes pass; the talk stays open.
    routes["GET /api/orders/ceiling"] = () => json({ ceilingUsdg: 10 });
    clockAhead = 10 * 60_000;
    await typeAndSend("buy some");
    await until(() => /How much should I put in\?/.test(text()), "reply");
    await settle(5);
    assert.deepEqual(chips(), ["$5", "$10, the most"]);
    // WITHIN THIRTY SECONDS OF THAT READ — the natural flow after seeing an
    // unwanted max: lower it, come straight back, ask again. The ceiling was
    // re-read only once it was 30 s old, so these chips still offered 10.
    routes["GET /api/orders/ceiling"] = () => json({ ceilingUsdg: 7 });
    clockAhead += 20_000;
    await typeAndSend("buy some more");
    await until(() => (text().match(/How much should I put in\?/g) ?? []).length === 2, "second reply");
    await settle(5);
    assert.deepEqual(chips(), ["$5", "$7, the most"], "the ceiling the owner just set");
    assert.equal(count("GET", "/api/orders/ceiling"), 3, "once when the chat opened, and once for each question of how much");
  });

  it("A CEILING SAVED ON THE SETTINGS SCREEN IS THE ONE THE CHIPS ALREADY ON SCREEN OFFER — and a refused save reads nothing", async () => {
    // Chips drawn before a save kept offering the old "(max)" until the next
    // question, and the order a tap led to was refused at the new one. The
    // form says it saved (onSaved) and its page hands it the chat's own
    // re-read — mounted here as the page mounts it, pinned below.
    routes["GET /api/settings"] = () => json(SETTINGS_VIEW);
    routes["POST /api/chat"] = () => json({ reply: "How much should I put in?" });
    await ui.render(h({ perTrade: 100, settingsForm: true }));
    await until(() => buttons("Save changes").length === 1, "the settings form");
    await typeAndSend("buy some");
    await until(() => buttons("$25, the most").length === 1, "chips against 25");
    routes["GET /api/orders/ceiling"] = () => json({ ceilingUsdg: 10 });
    routes["PUT /api/settings"] = () => json({ errors: ["telegramMaxActionUsdg: must be a number"] }, 400);
    const reads = count("GET", "/api/orders/ceiling");
    await ui.click("Save changes");
    await until(() => /telegramMaxActionUsdg: must be a number/.test(text()), "the refused save");
    await settle(10);
    assert.equal(count("GET", "/api/orders/ceiling"), reads, "a refused save changed nothing, so nothing is read again");
    assert.equal(buttons("$25, the most").length, 1);
    routes["PUT /api/settings"] = () => json({ ok: true });
    await ui.click("Save changes");
    await until(() => buttons("$10, the most").length === 1, "the ceiling just saved, on the chips already there");
    assert.equal(buttons("$25, the most").length + buttons("$25").length, 0);
    assert.equal(count("POST", "/api/chat"), 1, "without asking again");
  });

  it("THE SETTINGS FORM SAVES FOR THE WALLET ITS VALUES WERE READ FOR — never for one another tab signed in since", async () => {
    // The route refuses a body that names someone other than the session
    // (409 OWNER_CHANGED_SETTING). The form names whoever GET /api/settings
    // said the values belong to, from the same answer; self-hosted names nobody.
    const A = "0x00000000000000000000000000000000000000aa";
    routes["GET /api/settings"] = () => json({ ...SETTINGS_VIEW, owner: A });
    routes["PUT /api/settings"] = () => json({ ok: true });
    await ui.render(h({ settingsForm: true }));
    await until(() => buttons("Save changes").length === 1, "the settings form");
    await ui.click("Save changes");
    await until(() => calls.some((c) => c.method === "PUT"), "the save");
    const put = calls.find((c) => c.method === "PUT" && c.url === "/api/settings")!;
    assert.equal(put.body?.owner, A, "the save names the wallet the form was read for");
  });

  it("a self-hosted form names nobody, and its save is judged as it always was", async () => {
    routes["GET /api/settings"] = () => json(SETTINGS_VIEW);
    routes["PUT /api/settings"] = () => json({ ok: true });
    await ui.render(h({ settingsForm: true }));
    await until(() => buttons("Save changes").length === 1, "the settings form");
    await ui.click("Save changes");
    await until(() => calls.some((c) => c.method === "PUT"), "the save");
    const put = calls.find((c) => c.method === "PUT" && c.url === "/api/settings")!;
    assert.equal("owner" in (put.body ?? {}), false);
  });

  it("AND THE SETTINGS PAGE HANDS ITS FORM THE CHAT'S RE-READ — the one line that joins the two", () => {
    // The page needs the whole house around it; this is the wire the test above mounts.
    const form = readFileSync(new URL("../world/places/settings/form.tsx", import.meta.url), "utf8");
    assert.match(form, /useSettingsForm\(\{[^}]*\bonSaved: chat\.refreshSettings\b/);
  });

  it("A MESSAGE THAT ASKS NOTHING OF HOW MUCH DOES NOT READ THE CEILING", async () => {
    routes["POST /api/chat"] = () => json({ reply: "All quiet today." });
    await ui.render(h({ perTrade: 100 }));
    await settle();
    await typeAndSend("anything new?");
    await until(() => /All quiet today\./.test(text()), "reply");
    await settle(5);
    assert.equal(count("GET", "/api/orders/ceiling"), 1, "only when the chat opened");
  });

  it("NO AMOUNT IS OFFERED UNTIL THE CEILING IS READ FOR THAT QUESTION — and none on a read that failed", async () => {
    // Chips drawn with the reply against the last ceiling read would offer it
    // for as long as the new read took; a read that failed would leave it.
    routes["GET /api/orders/ceiling"] = () => json({ ceilingUsdg: 25 });
    routes["POST /api/chat"] = () => json({ reply: "How much should I put in?" });
    await ui.render(h({ perTrade: 100 }));
    await settle();
    const held = deferred<Response>();
    routes["GET /api/orders/ceiling"] = () => held.promise;
    await typeAndSend("buy some");
    await until(() => /How much should I put in\?/.test(text()), "reply");
    await settle(5);
    assert.deepEqual(amounts(), [], "not the 25 read when the chat opened, while the new read is out");
    held.resolve(json({ ceilingUsdg: 10 }));
    await until(() => amounts().length > 0, "the chips, once it is read");
    assert.deepEqual(amounts(), ["$5", "$10, the most"]);
    routes["GET /api/orders/ceiling"] = () => json({ error: "the ledger could not be read" }, 503);
    await typeAndSend("buy again");
    await until(() => (text().match(/How much should I put in\?/g) ?? []).length === 2, "second reply");
    await settle(5);
    assert.deepEqual(amounts(), [], "a limit that could not be read now offers no amount, not the last one");
  });

  it("AN OLDER READ OF THE CEILING LANDING LATE DOES NOT PUT BACK THE CEILING IT READ", async () => {
    const opened = deferred<Response>();
    routes["GET /api/orders/ceiling"] = () => opened.promise;
    routes["POST /api/chat"] = () => json({ reply: "How much should I put in?" });
    await ui.render(h({ perTrade: 100 }));
    await settle();
    routes["GET /api/orders/ceiling"] = () => json({ ceilingUsdg: 10 });
    await typeAndSend("buy some");
    await until(() => buttons("$10, the most").length === 1, "the chips against the question's read");
    // The read the chat started when it opened answers only now, with what
    // the ceiling was before the owner lowered it.
    opened.resolve(json({ ceilingUsdg: 25 }));
    await settle(10);
    assert.equal(buttons("$10, the most").length, 1);
    assert.equal(buttons("$25, the most").length + buttons("$25").length, 0);
  });

  it("WITH THE CEILING UNREAD NO AMOUNT IS OFFERED", async () => {
    routes["GET /api/orders/ceiling"] = () => json({ error: "the ledger could not be read" }, 503);
    routes["POST /api/chat"] = () => json({ reply: "How much?" });
    await ui.render(h({ perTrade: 100 }));
    await settle();
    await typeAndSend("buy");
    await until(() => /How much\?/.test(text()), "reply");
    assert.deepEqual(amounts(), []);
  });

  it("WITH THE CAP UNREAD NO AMOUNT IS OFFERED", async () => {
    routes["POST /api/chat"] = () => json({ reply: "How much?" });
    await ui.render(h({ perTrade: null }));
    await settle();
    await typeAndSend("buy");
    await until(() => /How much\?/.test(text()), "reply");
    assert.deepEqual(amounts(), []);
    assert.ok(chips().length >= 2, "what else can be asked is still there");
  });
});

describe("the cursor", () => {
  const withPointer = (fine: boolean) => {
    (ui.dom.window as unknown as { matchMedia: (q: string) => { matches: boolean } }).matchMedia = (q) => ({ matches: q === "(pointer: fine)" && fine, addEventListener() {}, removeEventListener() {} }) as never;
    (globalThis as { window: unknown }).window = ui.dom.window;
  };

  /** The reply is held until the test lets it go, so focus is judged AFTER it lands. */
  const gatedReply = () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    routes["POST /api/chat"] = async () => {
      await gate;
      return json({ reply: "Done." });
    };
    return () => release();
  };

  it("GOES BACK TO THE LINE WITH A MOUSE, at once, and is still there when the answer has come", async () => {
    withPointer(true);
    const release = gatedReply();
    await ui.render(h());
    await settle();
    await act(async () => chat.setDraft("hi"));
    // The mouse is on the pen, and so is the cursor.
    pen().focus();
    await tap(ui.dom, pen());
    assert.equal(ui.dom.window.document.activeElement, textarea(), "the next message can be written while this one is answered");
    release();
    await until(() => /Done\./.test(text()), "reply");
    await settle();
    assert.equal(ui.dom.window.document.activeElement, textarea());
  });

  it("AND NOT ON A PHONE, where it would reopen the keyboard over the answer", async () => {
    withPointer(false);
    const release = gatedReply();
    await ui.render(h());
    await settle();
    textarea().focus();
    await typeAndSend("hi");
    assert.notEqual(ui.dom.window.document.activeElement, textarea(), "the keyboard goes when the message does");
    release();
    await until(() => /Done\./.test(text()), "reply");
    await settle();
    assert.notEqual(ui.dom.window.document.activeElement, textarea());
  });
});

/** Ask for a buy and confirm the card. */
async function placeBuy() {
  routes["POST /api/chat"] = () => json({ reply: "I'll place it.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
  routes["POST /api/orders"] = () => json({ id: ORDER_ID, queued: true, expiresAt: Date.now() + 300_000, expiresInMs: 300_000 });
  await typeAndSend("buy $5 of TSLA");
  await until(() => buttons(YES).length === 1, "the card");
  await yes();
  await until(() => /Placed, not bought\./.test(newest()), "placed");
}

/** Ask for a snipe and carry it out without the card. */
async function sniped(chatKey: string) {
  await ui.render(h({ chatKey, show: false }));
  await settle();
  await act(async () => { void chat.send("snipe pepe with $5", { mine: MINE, liveBlocker: null, perTrade: 10, perDay: 50, stopped: false }); });
  await until(() => chat.proposal?.id === "snipe", "the proposal");
  await act(async () => { void carryOut(); });
}

const FILLED = { status: "filled", side: "buy", symbol: "TSLA", token: null, usdgActual: 5, txHash: null, rejectRule: null };

describe("an order's answer reaches the owner wherever they are", () => {
  it("THE FOLLOW OUTLIVES THE PAGE, and the receipt is drawn from the worker's row", async () => {
    let answered = false;
    routes["GET /api/orders"] = () => json(answered ? { id: ORDER_ID, state: "done", result: "bought 5.00 USDG of TSLA", receipt: FILLED } : { id: ORDER_ID, state: "running" });
    let outcomes = 0;
    await ui.render(h({ onOutcome: () => outcomes++ }));
    await settle();
    await placeBuy();
    // The owner closes the chat. The screen goes; the controller stays.
    await ui.render(h({ show: false, open: false, onOutcome: () => outcomes++ }));
    answered = true;
    await until(() => outcomes === 1, "the outcome reloads the book");
    assert.equal(unread(), "true", "something arrived while the chat was closed");
    await ui.render(h({ onOutcome: () => outcomes++ }));
    await settle();
    assert.match(kept(), /bought 5\.00 USDG of TSLA/, "the worker's own words are in the thread");
    assert.match(newest(), /Bought \$5 of TSLA\./, "and its row is on the page");
    assert.equal(unread(), "false", "opening the chat reads it");
  });

  it("A RELOAD RESUMES THE FOLLOW — nothing placed twice", async () => {
    let answered = false;
    routes["GET /api/orders"] = () => json(answered ? { id: ORDER_ID, state: "done", result: "bought 5.00 USDG of TSLA", receipt: FILLED } : { id: ORDER_ID, state: "queued" });
    await ui.render(h());
    await settle();
    await placeBuy();
    assert.match(localStorage.getItem(KEY) ?? "", new RegExp(ORDER_ID), "the order is kept with the thread");
    await ui.remount(h());
    answered = true;
    await until(() => /Bought \$5 of TSLA\./.test(text()), "the resumed follow's answer");
    assert.equal(count("POST", "/api/orders"), 1);
    assert.doesNotMatch(localStorage.getItem(KEY) ?? "", /"orders":\[\{/, "and it is no longer followed once answered");
  });

  it("A SNIPE IS FOLLOWED LIKE ANY ORDER, and promises nothing about the tape", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Going after it.", command: { id: "snipe", args: { query: "pepe", usdgAmount: 5 } } });
    routes["POST /api/snipe"] = () => json({ outcome: "resolved", say: "PEPE is the one you mean.", target: { symbol: "PEPE", address: PEPE }, usdgAmount: 5 });
    routes["POST /api/orders"] = () => json({ id: ORDER_ID, queued: true, expiresInMs: 300_000 });
    routes["GET /api/orders"] = () => json({ id: ORDER_ID, state: "done", result: "refused: over your daily cap", receipt: { ...FILLED, symbol: "PEPE", status: "refused", usdgActual: null, rejectRule: "daily-cap" } });
    await ui.render(h());
    await settle();
    await typeAndSend("snipe pepe with $5");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /Turned back\./.test(newest()), "the snipe's answer");
    assert.ok(calls.some((c) => c.method === "GET" && c.url === `/api/orders?id=${ORDER_ID}`), "it asked about THAT order");
    assert.doesNotMatch(text(), /lands on your trades/);
    assert.match(newest(), /You asked me to buy \$5 of PEPE\./);
    assert.match(newest(), /Nothing was bought\./);
    assert.match(kept(), /refused: over your daily cap/, "the worker's own words are in the thread");
  });

  it("A REFUSED PLACEMENT IS SAID IN THE THREAD, and the card stays", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Placing.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
    routes["POST /api/orders"] = () => json({ error: "you already have an order waiting. Let that one finish first." }, 409);
    await ui.render(h());
    await settle();
    await typeAndSend("buy");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /That didn't go through: you already have an order waiting/.test(text()), "the refusal");
    assert.equal(buttons(YES).length, 1, "one press to ask again — never automatic");
  });

  it("MORE ORDERS IN A MINUTE THAN ARE TAKEN: the thread says that nothing was ordered, whole and alone, and the card stays", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Placing.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
    routes["POST /api/orders"] = () => json({ error: SLOW_ORDER, code: SLOW_DOWN }, 429);
    await ui.render(h());
    await settle();
    await typeAndSend("buy");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /That was a lot at once\.\s*Nothing was ordered\. Ask me again in a minute\./.test(text()), "the refusal");
    assert.doesNotMatch(text(), /didn't go through|429|slow-down/);
    assert.equal(buttons(YES).length, 1);
  });

  it("A REFUSED SETTING IS NEVER CALLED DONE, and the route's reason is said", async () => {
    // Saying "done" over a rejected write is the same class of lie as
    // reporting a trade that never landed.
    routes["POST /api/chat"] = () => json({ reply: "Bigger it is.", command: { id: "set-size", args: { buyPerTickUsdg: 25 } } });
    routes["PUT /api/settings"] = () => json({ errors: ["buyPerTickUsdg: must be at most 20"] }, 400);
    await ui.render(h());
    await settle();
    await typeAndSend("trade bigger");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /That didn't go through: buyPerTickUsdg: must be at most 20/.test(text()), "the refusal");
    assert.doesNotMatch(text(), /Done —/);
  });

  it("A CONFIRMED SETTING SENDS ONLY THE DECLARED KEYS, through the route that already exists", async () => {
    // Not a new write path: the same authenticated PUT the settings
    // page uses, carrying nothing but what the command declares. The args come off
    // the wire from a model whose context another agent can write into, so an
    // extra key riding along must be dropped here — /api/settings strips the
    // house-owned fields again on the server, the second of two gates.
    routes["POST /api/chat"] = () =>
      json({ reply: "Bigger it is.", command: { id: "set-size", args: { buyPerTickUsdg: 25, liveTradingEnabled: true, sponsorGasEnabled: true } } });
    routes["PUT /api/settings"] = () => json({ ok: true });
    await ui.render(h());
    await settle();
    await typeAndSend("trade bigger");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /Done —/.test(text()), "done");
    const puts = calls.filter((c) => c.method === "PUT");
    assert.equal(puts.length, 1);
    assert.equal(puts[0]!.url, "/api/settings");
    assert.deepEqual(puts[0]!.body, { buyPerTickUsdg: 25 });
  });

  it("A NAVIGATE COMMAND WRITES NOTHING on its way", async () => {
    // A command that both moved you and wrote something would be two acts
    // behind one sentence. (Said this way it goes to the agent: "where are my
    // settings?" opens the page at once, without asking anybody.)
    routes["POST /api/chat"] = () => json({ reply: "This way.", command: { id: "open-settings", args: {} } });
    await ui.render(h());
    await settle();
    await typeAndSend("I would like to change how you trade");
    await until(() => buttons("Take me there").length === 1, "the card");
    const before = calls.length;
    await press("Take me there");
    await settle();
    assert.deepEqual(
      calls.slice(before).filter((c) => c.method !== "GET"),
      [],
      "nothing written, nothing placed",
    );
  });

  it("a confirmed setting is said, and the settings are read again", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Bigger it is.", command: { id: "set-size", args: { buyPerTickUsdg: 25 } } });
    routes["PUT /api/settings"] = () => json({ ok: true });
    await ui.render(h());
    await settle();
    const before = count("GET", "/api/settings");
    await typeAndSend("trade bigger");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /Done — Put \$25\.00 to work each time I trade\./.test(text()), "done");
    await until(() => count("GET", "/api/settings") > before, "re-read");
  });

  it("WHAT THE SERVER LEFT OUT IS NAMED, NEVER CALLED DONE, and the same yes is not offered again", async () => {
    // The route answers ok and lists beside it, under `ignored`, what it does
    // not know. That part was not saved, however well the rest went.
    const askFor = async (level: string, ignored: string[], said: RegExp) => {
      routes["POST /api/chat"] = () => json({ reply: "As you like.", command: { id: "set-risk", args: { level } } });
      routes["PUT /api/settings"] = () => json({ ok: true, ignored });
      const reads = count("GET", "/api/settings"), writes = count("PUT", "/api/settings");
      await typeAndSend(`be ${level}`);
      await until(() => buttons(YES).length === 1, "the card");
      await yes();
      await until(() => said.test(text()), "what was left out");
      assert.doesNotMatch(text(), /Done —|didn't go through/);
      assert.equal(buttons(YES).length, 0, "the card is gone: the same yes would meet the same answer");
      await until(() => count("GET", "/api/settings") > reads, "the settings read again: some of them may have changed");
      assert.equal(count("PUT", "/api/settings"), writes + 1, "asked for once");
    };
    await ui.render(h());
    await settle();
    await askFor("careful", ["takeProfitBps", "maxImpactBps"], /Only part of that was saved: the server left out "take profit at" and "max price impact"\./);
    await askFor("bold", ["strategistStopLossBps", "takeProfitBps", "buyPerTickUsdg", "llmMaxActionUsdg", "slippageBps", "maxImpactBps"],
      /Not saved: the server left out "stop loss at", "take profit at", "amount per buy", "max per AI trade", "max slippage" and "max price impact"\./);
  });
});

describe("an answer that never came back is not a refusal", () => {
  /** The card for a buy, confirmed, with POST /api/orders answered by `placing`. */
  async function confirmBuy(placing: Handler) {
    routes["POST /api/chat"] = () => json({ reply: "Placing.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
    routes["POST /api/orders"] = placing;
    await ui.render(h());
    await settle();
    await typeAndSend("buy $5 of TSLA");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
  }
  const asksWhatIsOpen = () => calls.filter((c) => c.method === "GET" && c.url === "/api/orders").length;
  const dropped: Handler = () => {
    throw new TypeError("Failed to fetch");
  };

  it("A PLACEMENT WHOSE ANSWER WAS LOST IS SAID AS UNKNOWN — and the card cannot place it again", async () => {
    // The connection can drop after the server wrote the order. "That didn't
    // go through: Failed to fetch" was raw exception text AND a claim nobody
    // could make, persisted, with the card left ready for a one-tap repeat.
    routes["GET /api/orders"] = () => json({ state: "none" });
    await confirmBuy(dropped);
    await until(() => /I don't know if it was placed\./.test(newest()), "the honest line");
    assert.doesNotMatch(text(), /Failed to fetch|TypeError|didn't go through/);
    assert.match(newest(), /The connection dropped before I heard back\. Look at your trades before you ask again\./);
    assert.equal(buttons(YES).length, 0, "no one-tap repeat of an order that may exist");
    assert.equal(asksWhatIsOpen(), 1, "it asked once what is open on the key");
    assert.equal(count("POST", "/api/orders"), 1);
  });

  it("AN ANSWER THAT NEVER COMES IS WAITED FOR HALF A MINUTE, and then it is an answer that was lost", async () => {
    const real = AbortSignal.timeout, waited: number[] = [];
    AbortSignal.timeout = (ms: number) => { waited.push(ms); return ms === ACT_ANSWER_MS ? real.call(AbortSignal, 5) : real.call(AbortSignal, ms); };
    try {
      routes["GET /api/orders"] = () => json({ state: "none" });
      await confirmBuy((_, init) => new Promise<Response>((_yes, no) => { const s = init!.signal!; s.addEventListener("abort", () => no(s.reason)); }));
      await until(() => /I don't know if it was placed\./.test(newest()), "the honest line");
      assert.ok(waited.includes(30_000)); assert.equal(buttons(YES).length, 0, "the question is gone, and with it the yes");
      assert.equal(count("POST", "/api/orders"), 1, "nothing is sent again"); assert.equal(asksWhatIsOpen(), 1);
    } finally { AbortSignal.timeout = real; }
  });

  it("A PAGE THAT GOES AWAY BEFORE THE ANSWER LEAVES THE ORDER TO THE NEXT ONE, which follows it to its end", async () => {
    let looks = 0;
    routes["GET /api/orders"] = (url) =>
      url.includes("?id=")
        ? json({ id: ORDER_ID, state: "done", result: "bought 5.00 USDG of TSLA", receipt: FILLED })
        : ++looks < 2 ? json({ state: "none" }) : json({ id: ORDER_ID, state: "queued", expiresAt: Date.now() + 300_000 });
    await confirmBuy(() => new Promise<Response>(() => {}));
    await settle(); await ui.remount(h());
    await until(() => /Bought \$5 of TSLA\./.test(newest()), "the order's own answer");
    assert.equal(count("POST", "/api/orders"), 1, "the yes was given once"); assert.equal(buttons(YES).length, 0);
    const said = chat.messages.length; await ui.remount(h()); await settle(20);
    assert.equal(chat.messages.length, said, "it was told, and is not told again");
  });

  it("AND WHERE NOTHING IS OPEN IT SAYS THAT NOBODY KNOWS, what it was, and where to look", async () => {
    routes["GET /api/orders"] = () => json({ state: "none" });
    await confirmBuy(() => new Promise<Response>(() => {}));
    await settle(); await ui.remount(h());
    await until(() => /I don't know if it was placed\./.test(newest()), "the honest line");
    assert.match(newest(), /You asked me to buy \$5 of TSLA\./); assert.match(newest(), /Look at your trades before you ask again\./);
    assert.equal(count("POST", "/api/orders"), 1, "nothing is sent again"); assert.equal(leftYes(null), null);
  });

  it("an order that was answered leaves nothing to look for", async () => {
    routes["GET /api/orders"] = (url) => json(url.includes("?id=") ? { id: ORDER_ID, state: "queued" } : { state: "none" });
    for (const answer of [() => json({ error: "over your limit" }, 400), () => json({ id: ORDER_ID, expiresInMs: 90_000 })]) {
      await confirmBuy(answer); await until(() => count("POST", "/api/orders") > 0 && leftYes(null) === null, "the answer took it away");
      await settle(20); const said = chat.messages.length; await ui.remount(h()); await settle(20); assert.equal(chat.messages.length, said); assert.equal(asksWhatIsOpen(), 0);
      calls = []; localStorage.clear();
    }
  });

  it("AND WHEN AN ORDER IS OPEN ON THE KEY, IT IS FOLLOWED to its answer", async () => {
    routes["GET /api/orders"] = (url) =>
      url.includes("?id=")
        ? json({ id: ORDER_ID, state: "done", result: "bought 5.00 USDG of TSLA", receipt: FILLED })
        : json({ id: ORDER_ID, state: "queued", expiresAt: Date.now() + 300_000 });
    await confirmBuy(dropped);
    await until(() => /Bought \$5 of TSLA\./.test(newest()), "the order's own answer");
    assert.match(kept(), /there is an order open on my key/);
    assert.doesNotMatch(text(), /Failed to fetch|didn't go through/);
    assert.equal(count("POST", "/api/orders"), 1);
  });

  it("A PLACEMENT THAT SUCCEEDED UNREADABLY IS LOOKED FOR, not guessed at", async () => {
    // A 200 is a row that exists; without its id it can only be found.
    routes["GET /api/orders"] = (url) =>
      url.includes("?id=")
        ? json({ id: ORDER_ID, state: "done", result: "bought 5.00 USDG of TSLA", receipt: FILLED })
        : json({ id: ORDER_ID, state: "running" });
    await confirmBuy(() => new Response("ok", { status: 200, headers: { "content-type": "text/plain" } }));
    await until(() => /Bought \$5 of TSLA\./.test(newest()), "the order's own answer");
    assert.doesNotMatch(text(), /didn't go through|Cannot read/);
  });

  it("AN ORDER ALREADY ANSWERED IS NOT TAKEN FOR THIS ONE", async () => {
    // The newest order being done says nothing about whether this placing
    // made it — so it is not followed, and the owner is sent to look.
    routes["GET /api/orders"] = () => json({ id: ORDER_ID, state: "done", result: "sold 2.00 USDG of WIF" });
    await confirmBuy(dropped);
    await until(() => /I don't know if it was placed\./.test(newest()), "the honest line");
    await settle(10);
    assert.doesNotMatch(kept() + text(), /order open on my key|sold 2\.00 USDG of WIF|WIF/);
    assert.equal(calls.filter((c) => c.url.startsWith("/api/orders?id=")).length, 0, "nothing followed");
  });

  it("A GATEWAY PAGE FOR A PLACEMENT IS NOT THE ROUTE'S REFUSAL either", async () => {
    // A 502 from a proxy says nothing about whether the row was written
    // behind it; only a body the route wrote is its answer.
    routes["GET /api/orders"] = () => json({ state: "none" });
    await confirmBuy(() => new Response("<html>502 Bad Gateway</html>", { status: 502, headers: { "content-type": "text/html" } }));
    await until(() => /I don't know if it was placed\./.test(newest()), "the honest line");
    assert.doesNotMatch(text(), /refused \(502\)|didn't go through/);
    assert.equal(buttons(YES).length, 0);
  });

  it("a refusal the route DID write is still said with its reason, and the card stays", async () => {
    routes["GET /api/orders"] = () => json({ state: "none" });
    await confirmBuy(() => json({ error: "12 USDG is over your 10 USDG limit for a chat order." }, 400));
    await until(() => /That didn't go through: 12 USDG is over your 10 USDG limit/.test(text()), "the refusal");
    assert.equal(buttons(YES).length, 1);
    assert.equal(asksWhatIsOpen(), 0, "a refusal is an answer: nothing to go and look for");
  });

  it("A SETTING WHOSE ANSWER WAS LOST IS SAID AS UNKNOWN, never as a raw error", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Bigger it is.", command: { id: "set-size", args: { buyPerTickUsdg: 25 } } });
    routes["PUT /api/settings"] = dropped;
    await ui.render(h());
    await settle();
    const before = count("GET", "/api/settings");
    await typeAndSend("trade bigger");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /couldn't tell whether that change was saved/.test(text()), "the honest line");
    assert.doesNotMatch(text(), /Failed to fetch|didn't go through|Done —/);
    await until(() => count("GET", "/api/settings") > before, "and the settings are read again, to find out");
  });

  it("A LOOK-UP WHOSE ANSWER WAS LOST PLACED NOTHING, and says so", async () => {
    // "Snipe pepe" is looked up before there is anything to say yes to (parts/order-seek.tsx).
    routes["POST /api/chat"] = () => json({ reply: "Going after it.", command: { id: "snipe", args: { query: "pepe", usdgAmount: 5 } } });
    routes["POST /api/snipe"] = dropped;
    await ui.render(h());
    await settle();
    await typeAndSend("snipe pepe with $5");
    await until(() => /I couldn't look it up\. Nothing was placed\./.test(text()), "the honest line");
    assert.doesNotMatch(text(), /Failed to fetch|didn't go through/);
    assert.equal(count("POST", "/api/orders"), 0);
    assert.equal(buttons(YES).length, 0, "no coin was found, so there is nothing to say yes to");
    routes["POST /api/snipe"] = () => json({ outcome: "resolved", say: "PEPE is the one you mean.", target: { symbol: "PEPE", address: PEPE }, usdgAmount: 5 });
    await press("Try now");
    await until(() => buttons(YES).length === 1, "a look-up places nothing, so asking again is one press");
    assert.equal(count("POST", "/api/orders"), 0);
  });

  it("AND CARRIED OUT WITHOUT THE CARD it is said the same way: nothing placed, never a raw error", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Going after it.", command: { id: "snipe", args: { query: "pepe", usdgAmount: 5 } } });
    routes["POST /api/snipe"] = dropped;
    await sniped(KEY);
    await until(() => /couldn't look that coin up/.test(kept()), "the honest line");
    assert.doesNotMatch(kept(), /Failed to fetch|didn't go through/);
    assert.equal(count("POST", "/api/orders"), 0);
    assert.equal(chat.proposal?.id, "snipe", "a look-up places nothing, so the question stays");
  });

  it("A SNIPE'S ORDER WHOSE ANSWER WAS LOST is an order like any other", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Going after it.", command: { id: "snipe", args: { query: "pepe", usdgAmount: 5 } } });
    routes["POST /api/snipe"] = () => json({ outcome: "resolved", say: "PEPE is the one you mean.", target: { symbol: "PEPE", address: PEPE }, usdgAmount: 5 });
    routes["POST /api/orders"] = dropped;
    routes["GET /api/orders"] = () => json({ state: "none" });
    await ui.render(h());
    await settle();
    await typeAndSend("snipe pepe with $5");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /I don't know if it was placed\./.test(newest()), "the honest line");
    assert.equal(buttons(YES).length, 0);
  });
});

describe("a proposal never outlives the conversation on screen", () => {
  it("IT IS NEVER STORED, SO A RELOAD SHOWS NO CARD", async () => {
    routes["GET /api/settings"] = () => json({ values: { liveTradingEnabled: false }, defaults: {} });
    routes["POST /api/chat"] = () => json({ reply: "Shall I?", command: { id: "go-live", args: {} } });
    await ui.render(h());
    await settle();
    await typeAndSend("go live");
    await until(() => buttons(YES).length === 1, "the card");
    const kept = localStorage.getItem(KEY) ?? "";
    assert.match(kept, /Shall I\?/);
    assert.doesNotMatch(kept, /go-live|"command"|CMD/, "the offer to act is not in storage");
    await ui.remount(h());
    await settle();
    assert.match(text(), /Shall I\?/, "the words are kept");
    assert.equal(buttons(YES).length, 0, "the card is not");
  });

  it("AND NOTHING RUNS WITHOUT THE CLICK", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Placing.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
    await ui.render(h());
    await settle();
    await typeAndSend("buy");
    await until(() => buttons(YES).length === 1, "the card");
    await settle(10);
    assert.equal(count("POST", "/api/orders"), 0);
    await press("Not now");
    assert.equal(buttons(YES).length, 0);
    assert.equal(count("POST", "/api/orders"), 0, "declining calls nothing");
  });
});

describe("whose thread", () => {
  it("THE OUTGOING OWNER'S THREAD IS DELETED, not merely hidden", async () => {
    routes["POST /api/chat"] = () => json({ reply: "Hello, first owner." });
    await ui.render(h({ chatKey: "merrymen.chat.0xaaa" }));
    await settle();
    await typeAndSend("hi");
    await until(() => /Hello, first owner\./.test(text()), "reply");
    assert.ok(localStorage.getItem("merrymen.chat.0xaaa"));
    await ui.render(h({ chatKey: "merrymen.chat.0xbbb" }));
    await settle();
    assert.equal(localStorage.getItem("merrymen.chat.0xaaa"), null);
    assert.doesNotMatch(text(), /first owner/);
    assert.equal(localStorage.getItem("merrymen.chat.0xbbb"), null, "and the old thread was not written under the new key");
  });

  /** One held answer per POST /api/orders, in the order they were asked. */
  function heldOrders() {
    const held: ReturnType<typeof deferred<Response>>[] = [];
    routes["POST /api/orders"] = () => {
      const d = deferred<Response>();
      held.push(d);
      return d.promise;
    };
    routes["GET /api/orders"] = () => json({ id: ORDER_ID, state: "running" });
    return held;
  }
  const card = () => Array.from(ui.container.querySelectorAll(".t-card .mw-yes-two button")).map((b) => b.textContent?.trim());
  const placed = (id = ORDER_ID) => json({ id, queued: true, expiresAt: Date.now() + 300_000, expiresInMs: 300_000 });

  /** Owner A asks for a buy and taps Yes; then B signs in on the same browser and gets a card of their own. */
  async function switchMidConfirm() {
    routes["POST /api/chat"] = () => json({ reply: "I'll place it.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
    await ui.render(h({ chatKey: "merrymen.chat.0xaaa" }));
    await settle();
    await typeAndSend("buy $5 of TSLA");
    await until(() => buttons(YES).length === 1, "A's card");
    await yes();
    assert.deepEqual(card(), ["Doing it…", "Not now"]);
    await ui.render(h({ chatKey: "merrymen.chat.0xbbb" }));
    await settle();
    routes["POST /api/chat"] = () => json({ reply: "Sure.", command: { id: "buy", args: { symbol: "WIF", usdgAmount: 5 } } });
    await typeAndSend("buy $5 of WIF");
    await until(() => /Sure\./.test(text()), "B's reply");
  }

  it("A CONFIRM IN FLIGHT BELONGS TO THE OWNER WHO TAPPED IT — the next owner's card, thread and orders stay theirs", async () => {
    // The guard moved to the controller and was carried across owners: B's
    // card sat at "Doing it…" behind A's request, and when A's POST answered,
    // A's "✓ Confirmed" and "Placed it — …TSLA" were written into B's kept
    // thread, B's thread followed A's order, and B's own proposal was cleared.
    const held = heldOrders();
    await switchMidConfirm();
    assert.deepEqual(card(), ["Yes, do it", "Not now"], "B's card is not held by A's request");
    held[0]!.resolve(placed());
    await settle(20);
    assert.deepEqual(chat.messages.map((m) => m.text), ["buy $5 of WIF", "Sure."], "nothing of A's order is said in B's thread");
    assert.deepEqual((JSON.parse(localStorage.getItem("merrymen.chat.0xbbb")!) as { orders: unknown[] }).orders, [], "B's thread follows no order of A's");
    assert.equal(count("GET", "/api/orders"), 0, "and nobody polls it under B's session");
    assert.deepEqual(card(), ["Yes, do it", "Not now"], "B's own proposal is still there");
  });

  it("AND THE OLD OWNER'S REQUEST ENDING DOES NOT FREE THE NEW OWNER'S CARD mid-order", async () => {
    // B's own confirm in flight is held by B's guard. A's finishing first must
    // not release it, or B's card is ready again while B's POST is out.
    const held = heldOrders();
    await switchMidConfirm();
    await yes();
    assert.deepEqual(card(), ["Doing it…", "Not now"], "B's order is being placed");
    held[0]!.resolve(placed());
    await settle(10);
    assert.deepEqual(card(), ["Doing it…", "Not now"], "and still is, after A's answered");
    held[1]!.resolve(placed("b".repeat(32)));
    await until(() => /Placed, not bought\./.test(newest()), "B's order placed");
    assert.equal(count("POST", "/api/orders"), 2, "one order each, nothing twice");
    assert.match(text(), /WIF/);
    assert.doesNotMatch(text(), /TSLA/, "and still nothing of A's");
  });
});

describe("a confirm places its order for the owner who tapped it, or not at all", () => {
  // The scope above bound what a confirm SAYS to the owner who tapped it, but
  // not the order it places. A snipe's lookup answered with no deadline, and
  // then POST /api/orders went out carrying whichever session this browser
  // held by then: B signing in while A's lookup was out got a real order B
  // never confirmed, with no line in B's thread and nothing following it.
  const A = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const B = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
  const keyOf = (owner: string) => `merrymen.chat.${owner}`;
  const RESOLVED = { outcome: "resolved", say: "PEPE is the one you mean.", target: { symbol: "PEPE", address: PEPE }, usdgAmount: 5 };
  const sentOrders = () => count("POST", "/api/orders");

  /**
   * Owner A asks for a snipe and it is carried out; the lookup is held until the test lets it answer. The card looks a
   * name up BEFORE it asks for a yes, so this drives the sending path itself, which still knows how to do both.
   */
  async function snipeHeldAfterTap() {
    const held = deferred<Response>();
    routes["POST /api/chat"] = () => json({ reply: "Going after it.", command: { id: "snipe", args: { query: "pepe", usdgAmount: 5 } } });
    routes["POST /api/snipe"] = () => held.promise;
    routes["POST /api/orders"] = () => json({ id: ORDER_ID, queued: true, expiresAt: Date.now() + 300_000, expiresInMs: 300_000 });
    routes["GET /api/orders"] = () => json({ id: ORDER_ID, state: "running" });
    await sniped(keyOf(A));
    await settle();
    assert.equal(count("POST", "/api/snipe"), 1, "the lookup is out");
    return held;
  }

  it("A LOOKUP THAT ANSWERS AFTER ANOTHER OWNER SIGNED IN PLACES NOTHING — and tells the new owner nothing", async () => {
    const held = await snipeHeldAfterTap();
    await ui.render(h({ chatKey: keyOf(B), show: false }));
    await settle();
    held.resolve(json(RESOLVED));
    await settle(20);
    assert.equal(count("POST", "/api/orders"), 0, "no order goes out under B's session");
    assert.deepEqual(chat.messages.map((m) => m.text), [], "and B's thread holds nothing of A's");
    assert.equal(count("GET", "/api/orders"), 0, "nothing is followed or looked for under B's session");
  });

  it("AN OWNER WHO LEFT AND CAME BACK MID-LOOKUP IS TOLD IT WAS NOT PLACED — the owner changed while it was in flight", async () => {
    const held = await snipeHeldAfterTap();
    await ui.render(h({ chatKey: keyOf(B), show: false }));
    await settle();
    await ui.render(h({ chatKey: keyOf(A), show: false }));
    await settle();
    held.resolve(json(RESOLVED));
    await until(() => /I didn't place that/.test(kept()), "A is told");
    assert.equal(count("POST", "/api/orders"), 0, "nothing was placed, not even for the owner who came back");
    assert.match(kept(), /nothing was sent/);
    assert.doesNotMatch(kept(), /Placed, not filled/);
  });

  it("A NAME BEING LOOKED UP ON THE CARD WHEN ANOTHER OWNER SIGNS IN BECOMES NOBODY'S QUESTION", async () => {
    const held = deferred<Response>();
    routes["POST /api/chat"] = () => json({ reply: "Going after it.", command: { id: "snipe", args: { query: "pepe", usdgAmount: 5 } } });
    routes["POST /api/snipe"] = () => held.promise;
    await ui.render(h({ chatKey: keyOf(A) }));
    await settle();
    await typeAndSend("snipe pepe with $5");
    await until(() => count("POST", "/api/snipe") === 1, "the look-up is out");
    assert.equal(calls.find((c) => c.url === "/api/snipe")!.body!.owner, A, "and names A");
    await ui.render(h({ chatKey: keyOf(B) }));
    await settle();
    held.resolve(json(RESOLVED));
    await settle(20);
    assert.equal(chat.proposal, null, "B is asked nothing");
    assert.deepEqual(chat.messages.map((m) => m.text), []);
    await ui.render(h({ chatKey: keyOf(A) }));
    await settle(10);
    assert.equal(chat.proposal, null, "and neither is A, back again");
    assert.equal(sentOrders(), 0);
  });

  it("EVERY REQUEST THAT ACTS NAMES THE OWNER WHO TAPPED, so the route can refuse another session — and the refusal is said", async () => {
    // Another TAB signing in changes the cookie this tab sends without
    // changing its key, which no check in this browser can see. So the card
    // says whose confirm it is, and the route refuses a session that is not
    // that owner's (orders/owner.test.ts, snipe/route.test.ts).
    routes["POST /api/chat"] = () => json({ reply: "Going after it.", command: { id: "snipe", args: { query: "pepe", usdgAmount: 5 } } });
    routes["POST /api/snipe"] = () => json(RESOLVED);
    routes["POST /api/orders"] = () =>
      json({ error: "this browser is signed in with a different wallet now than the one that confirmed this, so nothing was placed." }, 409);
    await ui.render(h({ chatKey: keyOf(A) }));
    await settle();
    await typeAndSend("snipe pepe with $5");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /didn't go through/.test(text()), "the refusal");
    const sent = (path: string) => calls.find((c) => c.method === "POST" && c.url === path)!;
    assert.equal(sent("/api/snipe").body!.owner, A, "the lookup names A");
    assert.equal(sent("/api/orders").body!.owner, A, "and so does the order");
    assert.equal(sent("/api/orders").body!.symbol, "PEPE", "beside the order it always carried");
    assert.match(text(), /different wallet now than the one that confirmed this/, "said in A's thread, in the route's words");
    assert.equal(count("POST", "/api/orders"), 1);
    assert.equal(buttons(YES).length, 1, "nothing was placed, so the card stays");
  });

  it("AN ORDER WHOSE ANSWER WAS LOST AFTER THE OWNER CHANGED IS NOT LOOKED FOR under the next owner's session", async () => {
    // "What is open on the key" is asked with the session the browser holds
    // NOW — the next owner's — and would find, and follow, their order.
    const held = deferred<Response>();
    routes["POST /api/chat"] = () => json({ reply: "I'll place it.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
    routes["POST /api/orders"] = () => held.promise;
    routes["GET /api/orders"] = () => json({ id: ORDER_ID, state: "running" });
    await ui.render(h({ chatKey: keyOf(A) }));
    await settle();
    await typeAndSend("buy $5 of TSLA");
    await until(() => buttons(YES).length === 1, "A's card");
    await yes();
    await settle();
    assert.equal(sentOrders(), 1, "A's order went out while A was the owner");
    await ui.render(h({ chatKey: keyOf(B) }));
    await settle();
    held.resolve(new Response("bad gateway", { status: 502 }));
    await settle(20);
    assert.equal(count("GET", "/api/orders"), 0, "nothing of B's is looked for on A's behalf");
    assert.deepEqual(chat.messages.map((m) => m.text), []);
  });

  it("A SETTING CONFIRMED FROM THE CHAT NAMES THE OWNER WHO TAPPED — another tab's session is refused, and 'Done' is never said", async () => {
    // The same cross-tab window as the order: a go-live card in A's thread,
    // tapped after B signed in on another tab, went out under B's cookie
    // naming nobody — the route turned B's agent live and A's thread said
    // "Done". The PUT now names A, and the route refuses B's session with
    // this answer (settings/owner.test.ts).
    routes["GET /api/settings"] = () => json({ values: { liveTradingEnabled: false }, defaults: {} });
    routes["POST /api/chat"] = () => json({ reply: "I can switch you to real money.", command: { id: "go-live", args: {} } });
    routes["PUT /api/settings"] = () =>
      json({ errors: ["this browser is signed in with a different wallet now than the one that confirmed this, so nothing was changed. Sign back in with that wallet and ask again."] }, 409);
    await ui.render(h({ chatKey: keyOf(A) }));
    await settle();
    await typeAndSend("go live");
    await until(() => buttons(YES).length === 1, "A's card");
    await yes();
    await until(() => /didn't go through/.test(text()), "the refusal");
    const put = calls.find((c) => c.method === "PUT" && c.url === "/api/settings")!;
    assert.deepEqual(put.body, { liveTradingEnabled: true, owner: A }, "the change it always carried, and whose it is");
    assert.match(text(), /different wallet now than the one that confirmed this, so nothing was changed/, "said in A's thread, in the route's words");
    assert.doesNotMatch(text(), /Done —/);
    assert.equal(buttons(YES).length, 1, "nothing was changed, so the card stays");
  });

  it("A PLACEMENT LOST UNDER ANOTHER TAB'S SESSION IS LOOKED UP FOR THE OWNER WHO TAPPED — never followed as theirs", async () => {
    // A's order went out after B signed in on another tab (the route refused
    // it: it named A), and that answer was lost. "What is open on my key" then
    // went out under B's cookie naming nobody, found B's order, and A's thread
    // followed it as A's. The lookup names A now, and the route refuses B's
    // session (orders/owner.test.ts) — answered here as B's session answers.
    const B_ORDER = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
    routes["POST /api/chat"] = () => json({ reply: "I'll place it.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
    routes["POST /api/orders"] = () => new Response("bad gateway", { status: 502 });
    routes["GET /api/orders"] = (url) => {
      const named = new URL(url, "https://app.example.test").searchParams.get("owner");
      return named !== null && named !== B ? json({ error: "not this session's owner" }, 409) : json({ id: B_ORDER, state: "running" });
    };
    await ui.render(h({ chatKey: keyOf(A) }));
    await settle();
    await typeAndSend("buy $5 of TSLA");
    await until(() => buttons(YES).length === 1, "A's card");
    await yes();
    await until(() => /I don't know if it was placed\./.test(newest()), "the honest line");
    await settle(10);
    const asked = calls.filter((c) => c.method === "GET" && c.url.split("?")[0] === "/api/orders");
    assert.deepEqual(asked.map((c) => c.url), [`/api/orders?owner=${A}`], "asked once, naming A");
    assert.doesNotMatch(text(), /order open on my key/);
    assert.equal(chat.messages.some((m) => m.order?.id === B_ORDER), false, "B's order is nowhere in A's thread");
  });

  it("THE OWNER NAMED IS THE WALLET THE THREAD IS KEPT FOR — and self-hosted, nobody", () => {
    const mixed = "0xAbCdEf0123456789aBcDeF0123456789AbCdEf01";
    assert.equal(ownerOfChatKey(chatKeyFor({ hosted: true, address: mixed })), mixed.toLowerCase());
    assert.equal(ownerOfChatKey(`merrymen.chat.${mixed}`), mixed.toLowerCase(), "one wallet, however its key was cased");
    assert.equal(ownerOfChatKey(chatKeyFor({ hosted: false, address: null })), null);
    assert.equal(ownerOfChatKey(chatKeyFor(null)), null);
    assert.equal(ownerOfChatKey("merrymen.chat.0xnot-an-address"), null);
  });

  it("A SNIPE'S LOOKUP HAS A DEADLINE, and the order it leads to has its own", async () => {
    // Bounding the lookup bounds the time between a tap and its order. The
    // order's own is longer (ACT_ANSWER_MS), and one that passes it is looked
    // for (orderLost), like any order whose answer was lost.
    routes["POST /api/chat"] = () => json({ reply: "Going after it.", command: { id: "snipe", args: { query: "pepe", usdgAmount: 5 } } });
    routes["POST /api/snipe"] = () => json(RESOLVED);
    routes["POST /api/orders"] = () => json({ id: ORDER_ID, queued: true, expiresInMs: 300_000 });
    routes["GET /api/orders"] = () => json({ id: ORDER_ID, state: "running" });
    await ui.render(h());
    await settle();
    await typeAndSend("snipe pepe with $5");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /Placed, not bought\./.test(newest()), "placed");
    const sent = (path: string) => calls.find((c) => c.method === "POST" && c.url === path)!;
    assert.equal(sent("/api/snipe").deadline, true, "the lookup carries a deadline");
    assert.equal(sent("/api/orders").deadline, true, "nobody stands before \"Doing it\" for ever");
    // Self-hosted there is one operator and no sign-in: nobody to name.
    assert.equal("owner" in sent("/api/snipe").body!, false);
    assert.equal("owner" in sent("/api/orders").body!, false);
  });
});

describe("the agent's own fills", () => {
  const fill = (at: number, over: Partial<Thesis> = {}): Thesis => ({
    name: "Shogun",
    slug: null,
    handle: null,
    action: "buy",
    symbol: "CASHCAT",
    sizeUsdg: 5,
    reason: "momentum",
    paper: false,
    head: "trencher",
    at,
    outcome: "landed",
    ...over,
  });

  it("A NEW FILL JOINS THE THREAD ONCE; what was already on the tape does not", async () => {
    await ui.render(h({ moves: [fill(100)], open: false, show: false }));
    await settle();
    await ui.render(h({ moves: [fill(100)], open: false }));
    await settle();
    assert.doesNotMatch(text(), /CASHCAT/, "history is not news");
    await ui.render(h({ moves: [fill(200), fill(100)], open: false }));
    await until(() => /Bought \$5 of CASHCAT\./.test(text()), "the new fill");
    assert.equal(unread(), "true");
    await ui.render(h({ moves: [fill(200), fill(100)], open: false }));
    await settle();
    assert.equal((text().match(/of CASHCAT\./g) ?? []).length, 1, "once, however many refreshes");
  });

  it("A FULL THREAD DOES NOT REPLAY ITS OLDEST FILLS AT THE BOTTOM", async () => {
    // A thread at its limit whose oldest lines are fills the tape still holds.
    // One more exchange trims two of them; they must stay gone, not come back
    // underneath the reply as if they had just filled.
    const tape = [fill(103, { symbol: "WIF" }), fill(102, { symbol: "PEPE" }), fill(101)];
    const events = [...tape].reverse().map((f) => ({
      id: `fill-${tradeKeyOf(f)}`,
      role: "event",
      at: f.at! * 1000,
      text: `$5.00 ${f.symbol} · Filled`,
      side: "buy",
      tradeKey: tradeKeyOf(f),
    }));
    const chatter = Array.from({ length: MAX_MESSAGES - events.length }, (_, i) => ({
      id: `c${i}`,
      role: i % 2 ? "agent" : "owner",
      at: 200_000 + i,
      text: `line ${i}`,
    }));
    localStorage.setItem(KEY, JSON.stringify({ v: 2, messages: [...events, ...chatter], orders: [], since: 100 }));
    routes["POST /api/chat"] = () => json({ reply: "Still here." });
    await ui.render(h({ moves: tape }));
    await settle();
    assert.equal((text().match(/Bought \$5 of/g) ?? []).length, 3);
    await typeAndSend("still there?");
    await until(() => /Still here\./.test(text()), "reply");
    await settle(10);
    assert.equal(chat.messages.length, MAX_MESSAGES);
    assert.deepEqual(
      chat.messages.filter((m) => m.role === "event").map((m) => m.text),
      ["$5.00 WIF · Filled"],
      "the two trimmed fills stay trimmed",
    );
    assert.equal(chat.messages.at(-1)!.text, "Still here.", "and the reply is the newest line");
  });

  it("A PAPER FILL IS NOT ANNOUNCED — no line, no unread mark", async () => {
    await ui.render(h({ moves: [fill(100)], open: false, show: false }));
    await settle();
    await ui.render(h({ moves: [fill(200, { paper: true }), fill(100)], open: false }));
    await settle(10);
    assert.doesNotMatch(text(), /CASHCAT|Bought/);
    assert.equal(unread(), "false");
  });

  it("A CHAT SELL IS ONE LINE, with the receipt's own figure", async () => {
    // The reviewer's case, end to end: the receipt says what the sell
    // returned, the tape says the order's size, and they are one trade.
    const now = Math.floor(Date.now() / 1000);
    let answered = false;
    routes["POST /api/chat"] = () => json({ reply: "Selling.", command: { id: "sell", args: { symbol: "TSLA", usdgAmount: 5 } } });
    routes["POST /api/orders"] = () => json({ id: ORDER_ID, queued: true, expiresInMs: 300_000 });
    routes["GET /api/orders"] = () =>
      json(
        answered
          ? { id: ORDER_ID, state: "done", result: "sold TSLA for 4.97 USDG", receipt: { ...FILLED, side: "sell", usdgActual: 4.97 } }
          : { id: ORDER_ID, state: "running" },
      );
    await ui.render(h({ moves: [] }));
    await settle();
    await typeAndSend("sell $5 of TSLA");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /Placed, not sold\./.test(newest()), "placed");
    const tape = [fill(now + 1, { action: "sell", symbol: "TSLA", sizeUsdg: 5.01 })];
    await ui.render(h({ moves: tape }));
    await until(() => /Sold \$5\.01 of TSLA\./.test(text()), "the fill, off the tape");
    answered = true;
    await until(() => /sold TSLA for 4\.97 USDG/.test(kept()), "the receipt");
    await settle(5);
    await ui.render(h({ moves: tape }));
    await settle(5);
    assert.equal((text().match(/Sold (?:\$[\d.]+ of )?TSLA\./g) ?? []).length, 1, "one trade, one line");
    assert.match(text(), /Sold \$4\.97 of TSLA\./);
    assert.doesNotMatch(text(), /\$5\.01/, "and one figure: the receipt's");
  });

  /**
   * Place a chat sell of TSLA from a browser whose clock is `aheadMin` off,
   * and bring its fill and its answer in the given order. POST's reply carries
   * the server's true times, as the route writes them.
   */
  async function skewedSell(aheadMin: number, tapeFirst: boolean) {
    clockAhead = aheadMin * 60_000;
    const now = Math.floor(Date.now() / 1000);
    let answered = false;
    routes["POST /api/chat"] = () => json({ reply: "Selling.", command: { id: "sell", args: { symbol: "TSLA", usdgAmount: 5 } } });
    routes["POST /api/orders"] = () => json({ id: ORDER_ID, queued: true, expiresAt: Date.now() + 300_000, expiresInMs: 300_000 });
    routes["GET /api/orders"] = () =>
      json(
        answered
          ? { id: ORDER_ID, state: "done", result: "sold TSLA", receipt: { ...FILLED, side: "sell", usdgActual: null } }
          : { id: ORDER_ID, state: "running" },
      );
    await ui.render(h({ moves: [] }));
    await settle();
    await typeAndSend("sell $5 of TSLA");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    await until(() => /Placed, not sold\./.test(newest()), "placed");
    const tape = [fill(now + 1, { action: "sell", symbol: "TSLA", sizeUsdg: 5.01 })];
    if (tapeFirst) {
      await ui.render(h({ moves: tape }));
      await until(() => /Sold \$5\.01 of TSLA\./.test(text()), "the fill, off the tape");
    }
    answered = true;
    await until(() => /sold TSLA/.test(kept()), "the receipt");
    await settle(5);
    await ui.render(h({ moves: tape }));
    await settle(5);
  }

  for (const [aheadMin, tapeFirst] of [[5, false], [-5, true], [11, true]] as const) {
    it(`A BROWSER CLOCK ${aheadMin} MINUTES OFF STILL MAKES A CHAT SELL ONE LINE (${tapeFirst ? "tape" : "receipt"} first) — its life is read on the server's clock`, async () => {
      // Every line here is stamped by this browser and the fill by the worker.
      // With two minutes of slack between them, a browser three minutes off
      // showed one sell as two "Filled" lines. POST's reply carries the
      // server's own placement time, and the placing line keeps it.
      await skewedSell(aheadMin, tapeFirst);
      assert.equal((text().match(/Sold (?:\$[\d.]+ of )?TSLA\./g) ?? []).length, 1, "one trade, one line");
      assert.equal(chat.messages.filter((m) => m.role === "event").length, 0);
    });
  }

  it("with the tape unread, nothing is merged and no watermark is set", async () => {
    await ui.render(h({ moves: null }));
    await settle();
    assert.equal(localStorage.getItem(KEY), null);
    assert.equal(chat.messages.length, 0);
  });
});

describe("one proposal is one order", () => {
  const card = () => {
    routes["POST /api/chat"] = () => json({ reply: "I'll place it.", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } });
    routes["GET /api/orders"] = () => json({ id: ORDER_ID, state: "running" });
    const held = deferred<Response>();
    routes["POST /api/orders"] = () => held.promise;
    return held;
  };

  it("THE CARD STAYS BUSY WHEN THE PAGE COMES BACK — a second tap places nothing", async () => {
    // The guard was the screen's own state and the proposal the App's, so a
    // phone tab switch (or the dock closed with Escape and reopened) mid-POST
    // brought the same card back ready, and a tap placed it again.
    const held = card();
    await ui.render(h());
    await settle();
    await typeAndSend("buy $5 of TSLA");
    await until(() => buttons(YES).length === 1, "the card");
    await yes();
    assert.equal(buttons("Doing it…").length, 1);
    await ui.render(h({ show: false }));
    await ui.render(h());
    await settle();
    assert.equal(buttons(YES).length, 0, "the new mount knows the card is being carried out");
    assert.equal(buttons("Doing it…").length, 1);
    for (const b of Array.from(ui.container.querySelectorAll(".t-card .mw-yes-two button"))) await tap(ui.dom, b);
    await settle(20);
    held.resolve(json({ id: ORDER_ID, queued: true, expiresInMs: 300_000 }));
    await until(() => /Placed, not bought\./.test(newest()), "placed");
    await settle();
    assert.equal(count("POST", "/api/orders"), 1);
    assert.equal((text().match(/Placed, not bought\./g) ?? []).length, 1);
  });

  it("TWO CARDS AT ONCE SHARE ONE GUARD", async () => {
    // One question can stand on two pages of a wide window. Drawn on each, it
    // is still one order.
    const held = card();
    await ui.render(h({ twice: true }));
    await settle();
    await typeAndSend("buy $5 of TSLA");
    await until(() => buttons(YES).length === 2, "the card, twice");
    // Both bows are drawn before either is let go.
    const [one, other] = buttons(YES);
    await tap(ui.dom, one!);
    await tap(ui.dom, other!);
    await until(() => count("POST", "/api/orders") > 0, "the yes was taken");
    await wait(250);
    held.resolve(json({ id: ORDER_ID, queued: true, expiresInMs: 300_000 }));
    await until(() => /Placed, not bought\./.test(newest()), "placed");
    await settle();
    assert.equal(count("POST", "/api/orders"), 1);
  });
});

describe("nothing is done twice by accident", () => {
  it("TWO SENDS BEFORE THE REPLY ARE ONE MESSAGE", async () => {
    // A double tap on Send, both landing before the screen has redrawn with
    // his thinking (and so before the pen knows to be off):
    // the second must not become a second question.
    const s = stream();
    routes["POST /api/chat"] = () => s.response;
    await ui.render(h());
    await settle();
    await act(async () => chat.setDraft("hello there"));
    await act(async () => {
      const send = pen();
      send.click();
      send.click();
    });
    s.done({ reply: "Hello." });
    await until(() => /Hello\./.test(text()), "reply");
    await settle();
    assert.equal(count("POST", "/api/chat"), 1);
    assert.equal(asked("hello there").length, 1);
  });

  it("AN ORDER IS FOLLOWED ONCE, however often the kept orders change", async () => {
    // Two orders can be kept at once — the slot is released at a deadline even
    // when nothing answered. When one answers, the list changes and the follow
    // effect runs again; the other must not gain a second follower, or its
    // answer is said twice.
    const A = "a".repeat(32);
    const B = "b".repeat(32);
    const until_ = Date.now() + 300_000;
    localStorage.setItem(KEY, JSON.stringify({ v: 2, messages: [], orders: [{ id: A, until: until_ }, { id: B, until: until_ }], since: null }));
    let bAnswered = false;
    routes["GET /api/orders"] = (url) => {
      const id = new URL(url, "https://app.example.test").searchParams.get("id");
      if (id === A) return json({ id: A, state: "done", result: "sold 2.00 USDG of WIF", receipt: { ...FILLED, side: "sell", symbol: "WIF", usdgActual: 2 } });
      return json(bAnswered ? { id: B, state: "done", result: "bought 5.00 USDG of TSLA", receipt: FILLED } : { id: B, state: "running" });
    };
    let outcomes = 0;
    await ui.render(h({ onOutcome: () => outcomes++ }));
    await until(() => /Sold \$2 of WIF\./.test(text()), "the first answer");
    await settle(5);
    bAnswered = true;
    await until(() => /Bought \$5 of TSLA\./.test(text()), "the second answer");
    await settle(10);
    assert.equal((text().match(/Bought \$5 of TSLA\./g) ?? []).length, 1, "said once");
    assert.equal((kept().match(/bought 5\.00 USDG of TSLA/g) ?? []).length, 1);
    assert.equal(outcomes, 2, "and the book re-read once per order");
  });
});
