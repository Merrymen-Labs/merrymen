/**
 * STOPPING EVERY AGENT, ON THE HOOK ITSELF.
 *
 * What the press does to the Perps pages beside it is held by
 * places/money/huts/perps/signing.test.ts, which presses the drawn board. Here
 * is what every drawing relies on: the pictures and the names, the login it is
 * bound to, one send for one press, what becomes of this browser's copies, and
 * when each board is dead.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement } from "react";
import { deferred, json, testDom } from "@/terminal/test-dom";
import { ANSWER_MS } from "./stop-mark";
import { STOP } from "./stop-words";
import * as lifted from "./useStopAll";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\s+/g, " ");
const HOOK = read("./useStopAll.ts");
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
    assert.equal(api.question, "allMeans"); assert.match(STOP.allMeans, /what they remember is deleted\. Signing again does not bring it back\. Nothing is sold or closed, no money moves, and their old keys are not cancelled on the chain\.$/);
    await act(async () => { api.closeReview(); });
    assert.equal(api.phase, "ready");
    assert.equal(sent.length, 0);
  });

  it("an install of one's own is promised no memory deletion", async () => {
    await mount({ hosted: false, address: null });
    await act(async () => { api.openReview(); });
    assert.deepEqual([api.what, api.question], ["allWhatHere", "allMeansHere"]); for (const text of [STOP.allWhatHere, STOP.allMeansHere]) { assert.match(text, /remember stays/); assert.doesNotMatch(text, /deleted/); }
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

  it("half a minute without a word is a lost answer: it says so, the stop can be asked for again, and it was sent to outlive the page", async () => {
    const real = globalThis.setTimeout, waited: (() => void)[] = [], late = deferred<Response>(); let outlives: unknown;
    const send = globalThis.fetch; globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => { outlives = init?.keepalive; return send(input, init); }) as typeof fetch;
    answer = () => late.promise;
    globalThis.setTimeout = ((f: () => void, ms?: number, ...rest: unknown[]) => { if (ms === ANSWER_MS) { waited.push(f); return 0; } return (real as (...a: unknown[]) => unknown)(f, ms, ...rest); }) as never;
    try {
      await mount(hosted(ME));
      await act(async () => { api.openReview(); });
      await act(async () => { void api.stop(); });
      assert.deepEqual([api.sending, api.shown, lifted.currentStopFence().pending, outlives, waited.length], [true, "", 1, true, 1]);
      await act(async () => { waited[0]!(); });
      assert.match(api.shown, /^The stop response was not received, so it is not known whether it reached the server\./);
      assert.deepEqual([api.sending, api.stopBlocked, api.phase, lifted.currentStopFence().pending, sent.length], [false, false, "ready", 0, 1]);
      // One that comes after that is not told as an answer to anything: what is live is read again, and says it.
      await act(async () => { late.resolve(json({ ok: true })); });
      assert.match(api.shown, /not known whether it reached the server/);
    } finally { globalThis.setTimeout = real; }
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

/** A page is not always drawn anew when somebody else signs in, in this tab or in another one. */
describe("whose answer it is", () => {
  it("what one login was told is not said to the next, also when they came while it was on its way", async () => {
    for (const early of [true, false]) {
      const wait = deferred<Response>();
      answer = () => wait.promise;
      await page.remount(createElement(Probe, { session: hosted(ME) }));
      await act(async () => { api.openReview(); });
      await act(async () => { void api.stop(); });
      if (early) await mount(hosted(THEM));
      await act(async () => { wait.resolve(json({ ok: true })); });
      if (!early) { assert.match(api.shown, /^Stop request accepted/); await mount(hosted(THEM)); }
      assert.deepEqual([api.shown, api.phase], ["", "ready"], `early=${early}`);
      await mount(hosted(ME));
      assert.match(api.shown, /^Stop request accepted/, "it is still theirs");
    }
  });
  it("where it read the login itself, a refusal stays to be read by whoever is here now", async () => {
    await mount(null);
    await act(async () => { api.openReview(); });
    login = () => json({ hosted: true, address: THEM });
    answer = () => json({ error: "The signed-in account changed. Check the account before stopping it." }, 409);
    await act(async () => { await api.stop(); });
    assert.deepEqual([api.shown, api.session?.address], ["The signed-in account changed. Check the account before stopping it.", THEM]);
    await act(async () => { api.openReview(); });
    assert.deepEqual([api.shown, api.review], ["", hosted(THEM)]);
  });
});

/**
 * The stop names no wallet, so it stopped every one. Each browser slot is
 * archived first (its owner key kept, lib/session.ts clearGrant) and only then
 * emptied, so no page offers to switch a permission on again that the stop just
 * removed, and nobody loses the key to their money by stopping.
 */
describe("this browser's copies", () => {
  const SPOT = "merrymen.grant.v1", PERPS = "merrymen.grant.perps.v1";
  const wallet = (byte: string) => ({ at: `0x${byte.repeat(20)}`, kept: JSON.stringify({ smartAccount: `0x${byte.repeat(20)}`, demoOwnerPrivateKey: `0x${"01".repeat(32)}` }) });
  const agent = wallet("aa"), perps = wallet("bb");
  const pressed = async () => { await mount(hosted(ME)); await act(async () => { api.openReview(); }); await act(async () => { await api.stop(); }); };
  beforeEach(() => { localStorage.setItem(SPOT, agent.kept); localStorage.setItem(PERPS, perps.kept); });

  it("a confirmed stop archives and empties both, the agent's and Perps'", async () => {
    await pressed();
    assert.match(api.shown, /^Stop request accepted for Spot, Perps and Solana\. Existing assets remain in their accounts\.$/);
    assert.deepEqual([localStorage.getItem(SPOT), localStorage.getItem(PERPS)], [null, null]);
    for (const w of [agent, perps]) assert.equal(localStorage.getItem(`merrymen.grant.archive.${w.at}`), w.kept);
  });

  for (const [name, reply] of [
    ["the line drops", () => Promise.reject(new TypeError("offline"))],
    ["it is refused (400)", () => json({ error: "deletion refused" }, 400)],
    ["it breaks (500)", () => json({ error: "deletion refused" }, 500)],
    ["the answer says nothing", () => json({})],
  ] as [string, () => Response | Promise<Response>][]) it(`where ${name}, both stay as they are and no success is claimed`, async () => {
    answer = reply;
    await pressed();
    assert.equal(sent.length, 1);
    assert.doesNotMatch(api.shown, /accepted|deleted|stopped/i);
    assert.notEqual(api.shown, "");
    assert.deepEqual([localStorage.getItem(SPOT), localStorage.getItem(PERPS)], [agent.kept, perps.kept]);
  });

  it("nothing is asked for before it is known who is signed in", async () => {
    login = () => new Promise<Response>(() => {});
    await mount(null);
    await act(async () => { await api.stop(); });
    assert.deepEqual([api.phase, api.reviewBlocked, sent.length], ["checking", true, 0]);
  });
});

/** Read off the two drawings of it: the Stop hill's second question, and the page in the Perps hut. */
describe("when each board is dead", () => {
  it("the hook's two conditions, whole", () => {
    assert.ok(HOOK.includes("const reviewBlocked = !ready || sending;"));
    assert.ok(HOOK.includes("const stopBlocked = sending;"));
  });
  it("both drawings go by them, and neither adds a server switch or an unread wallet to them", () => {
    const hill = read("../frame/stop-all.tsx"), hut = read("../places/money/huts/perps/stop-all.tsx");
    assert.match(hill, /<Plate small onPress=\{all\.openReview\} disabled=\{all\.reviewBlocked\}>/);
    // While it is being sent this drawing shows nothing but that.
    assert.match(hill, /if \(all\.sending\) return <Say as="h2">\{say\("sending"\)\}<\/Say>;/);
    assert.match(hill, /<StopNow onPress=\{\(\) => void all\.stop\(\)\}/);
    assert.match(hut, /<Plate small onPress=\{s\.openReview\} disabled=\{s\.reviewBlocked\}>/);
    assert.match(hut, /<StopNow deafMs=\{DEAF_MS\} busy=\{s\.stopBlocked\} onPress=\{\(\) => void s\.stop\(\)\}>/);
    assert.match(hut, /<Aside onPress=\{s\.closeReview\} disabled=\{s\.stopBlocked\}>/);
    for (const drawing of [hill, hut]) assert.equal([...drawing.matchAll(/\.stop\(\)/g)].length, 1, "one press sends it");
  });
});
