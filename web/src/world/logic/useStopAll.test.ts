/**
 * STOPPING EVERY AGENT, ON THE HOOK ITSELF.
 *
 * Everything the press does is held by terminal/perps-desk.test.ts, which
 * drives the old pages through this hook. Here is what a new drawing relies on:
 * the pictures and the names, the login it is bound to, one send for one press,
 * and that the whole tab shares one fence, whichever file a screen takes it from.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement } from "react";
import * as old from "@/terminal/StopAllAgents";
import { deferred, json, testDom } from "@/terminal/test-dom";
import * as lifted from "./useStopAll";

const HOOK = readFileSync(new URL("./useStopAll.ts", import.meta.url), "utf8");
const BOX = readFileSync(new URL("../../terminal/StopAllAgents.tsx", import.meta.url), "utf8");
const ME = `0x${"a1".repeat(20)}`, THEM = `0x${"b2".repeat(20)}`;
const realFetch = globalThis.fetch;
let page: ReturnType<typeof testDom>;
let api: ReturnType<typeof lifted.useStopAll>;
let sent: Record<string, unknown>[];
let answer: () => Response | Promise<Response>, login: () => Response | Promise<Response>;

beforeEach(() => {
  page = testDom(); sent = []; lifted.resetStopFenceForTest();
  answer = () => json({ ok: true });
  login = () => json({ hosted: true, address: ME });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) === "/api/auth/session") return login();
    assert.deepEqual([String(input), init?.method], ["/api/grants", "DELETE"]);
    sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    return answer();
  }) as typeof fetch;
});
afterEach(async () => { await page.close(); globalThis.fetch = realFetch; });

function Probe(props: Parameters<typeof lifted.useStopAll>[0]) { api = lifted.useStopAll(props); return null; }
const mount = (session: lifted.StopAllSession | null) => page.render(createElement(Probe, { session }));
const hosted = (address: string | null) => ({ hosted: true, address });

describe("the pictures, in the old box's order", () => {
  it("signed out there is nothing to stop; the login is asked for when nobody hands it over", async () => {
    await mount(hosted(null));
    assert.equal(api.phase, "signed-out");
    const wait = deferred<Response>();
    login = () => wait.promise;
    await mount(null);
    assert.deepEqual([api.phase, api.reviewBlocked], ["checking", true]);
    await act(async () => { wait.resolve(json({ nothing: true })); });
    assert.deepEqual([api.phase, api.reviewBlocked], ["failed", true]);
    login = () => json({ hosted: true, address: ME });
    await act(async () => { api.checkLoginAgain(); });
    assert.deepEqual([api.phase, api.session?.address, api.reviewBlocked], ["ready", ME, false]);
  });

  it("the question is a second step, whole, and names what goes for good", async () => {
    await mount(hosted(ME));
    assert.equal(api.question, null);
    await act(async () => { api.openReview(); });
    assert.deepEqual([api.phase, api.review], ["review", hosted(ME)]);
    assert.match(api.question ?? "", /agent memory are removed; re-signing does not restore that memory\. This does not close or sell positions, withdraw assets, or revoke permissions on-chain\.$/);
    await act(async () => { api.closeReview(); });
    assert.equal(api.phase, "ready");
    assert.equal(sent.length, 0);
  });

  it("an install of one's own is promised no memory deletion", async () => {
    await mount({ hosted: false, address: null });
    await act(async () => { api.openReview(); });
    for (const text of [api.what, api.question ?? ""]) assert.match(text, /local agent history is kept/);
  });
});

describe("the press", () => {
  it("does nothing without the question, and sends once for a double press, bound to the login reviewed", async () => {
    const wait = deferred<Response>();
    answer = () => wait.promise;
    await mount(hosted(ME));
    await act(async () => { await api.stop(); });
    assert.equal(sent.length, 0);
    await act(async () => { api.openReview(); });
    await act(async () => { void api.stop(); void api.stop(); });
    assert.deepEqual([sent, api.stopBlocked], [[{ purpose: "delete-agent", expectedTenant: ME }], true]);
    await act(async () => { wait.resolve(json({ ok: true })); });
    assert.match(api.shown, /^Stop request accepted for Spot, Perps and Solana\./);
    assert.deepEqual([api.phase, api.stopBlocked], ["ready", false]);
  });

  it("tells the screen as it is sent, and again only when it is confirmed", async () => {
    const heard: string[] = [];
    const stop = async (reply: typeof answer) => {
      heard.length = 0;
      answer = () => { heard.push("sent"); return reply(); };
      await page.render(createElement(Probe, { session: hosted(ME), onSend: () => heard.push("onSend"), onDone: () => heard.push("onDone") }));
      await act(async () => { api.openReview(); });
      await act(async () => { await api.stop(); });
      return [...heard];
    };
    assert.deepEqual(await stop(() => json({ ok: true })), ["onSend", "sent", "onDone"]);
    assert.deepEqual(await stop(() => json({ error: "Perps is still running." }, 502)), ["onSend", "sent"]);
    assert.equal(api.shown, "Perps is still running.");
    assert.deepEqual(await stop(() => Promise.reject(new TypeError("lost"))), ["onSend", "sent"]);
    assert.match(api.shown, /it is not known whether it reached the server/);
    assert.deepEqual(await stop(() => json({})), ["onSend", "sent"]);
    assert.match(api.shown, /could not be confirmed/);
  });

  it("another login closes the question and sends nothing", async () => {
    await mount(hosted(ME));
    await act(async () => { api.openReview(); });
    await mount(hosted(THEM));
    assert.equal(api.phase, "ready");
    await act(async () => { await api.stop(); });
    assert.equal(sent.length, 0);
  });
});

describe("one fence per tab", () => {
  it("the old file passes on this very fence, it keeps none of its own", async () => {
    for (const name of ["currentStopFence", "useStopFence", "rememberStopped", "wasStopped", "resetStopFenceForTest"] as const) assert.equal(old[name], lifted[name], name);
    assert.equal(old.StopAllAgents.length, 1);
    assert.doesNotMatch(BOX, /useSyncExternalStore|new Set|pending/);
  });
});

describe("what a new drawing gets by name is what the old box wrote", () => {
  it("when each button is dead", () => {
    const flat = (s: string) => s.replace(/\s+/g, " ").trim();
    for (const [label, name] of [["Stop all agents</button>", "reviewBlocked"], ["Stop all agents now", "stopBlocked"], ["Cancel</button>", "stopBlocked"]] as const) {
      const button = [...BOX.matchAll(/<button\b[\s\S]*?<\/button>/g)].map((m) => flat(m[0])).find((b) => b.includes(label));
      assert.ok(button, label);
      const condition = new RegExp(`\\n  const ${name} = ([^;]*);\\n`).exec(HOOK)?.[1];
      assert.equal(/disabled=\{([^}]*)\}/.exec(button)?.[1], condition, name);
    }
  });
});
