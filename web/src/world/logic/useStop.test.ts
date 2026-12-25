/**
 * THE ROPE, ROW BY ROW: what one touch sends, when, how often, and to whom,
 * and what may be said about it afterwards. The real browser helpers run; only
 * the network answers from here, and time is ours.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { act, createElement } from "react";
import type { AccountState } from "@/terminal/account-state";
import { json, testDom } from "@/terminal/test-dom";
import { fill } from "../words";
import { renewalBegins, stopOn } from "./renewal-on";
import { STOP } from "./stop-words";
import { STOP_MARK, useStop, type Stop } from "./useStop";

const ME = `0x${"a1".repeat(20)}`, THEM = `0x${"b2".repeat(20)}`;
const ACCOUNT = `0x${"c3".repeat(20)}`, OTHER_ACCOUNT = `0x${"d4".repeat(20)}`;
const KEY = `0x${"e5".repeat(20)}`, NEW_KEY = `0x${"f6".repeat(20)}`;
const START = 1_798_200_000_000;
const REPLACED = `merrymen.permission-replacement.v1.4663.${ACCOUNT}.${KEY}`, RECOVERY = `merrymen.permission-recovery.v1.4663.${ACCOUNT}`;
const NOT_KEPT = "Browser recovery details could not be saved. Keep this page open to manage this wallet after stopping.";

type Grant = NonNullable<AccountState["status"]["grant"]>;
const grant = (over: Partial<Grant> = {}): Grant => ({ smartAccount: ACCOUNT, chainId: 4663, sessionKeyAddress: KEY, caps: { perTradeUsdg: 10, dailyUsdg: 50 }, ...over }) as Grant;
const live = (g: Partial<Grant> | null = {}, address: string | null = ME, hosted = true): AccountState =>
  ({ session: { hosted, address }, status: { exists: true, ...(hosted ? { tenant: address } : {}), ...(g ? { grant: grant(g) } : {}) } });
const none = (address: string | null = ME, hosted = true): AccountState =>
  ({ session: { hosted, address }, status: { exists: false, ...(hosted ? { tenant: address } : {}) } });

let ui: ReturnType<typeof testDom>;
let rope: Stop;
/** What the service would answer now, and everything it was asked, in order. */
let server: AccountState | null;
let calls: string[], sent: Record<string, unknown>[];
let answer: () => Response | Promise<Response>;
let refreshed: number;
/** Keys this browser refuses to keep. */
let full: (key: string) => boolean;
const realFetch = globalThis.fetch;

beforeEach(() => {
  ui = testDom();
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: START });
  server = live(); calls = []; sent = []; refreshed = 0; full = () => false; answer = () => json({ ok: true, replacement: true, state: "stopped" });
  const kept = ui.dom.window.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: {
    get length() { return kept.length; }, key: (i: number) => kept.key(i), getItem: (k: string) => kept.getItem(k), removeItem: (k: string) => kept.removeItem(k),
    setItem(k: string, v: string) { if (full(k)) throw new Error("This browser is full."); calls.push(k === STOP_MARK ? "mark" : k === RECOVERY ? "keep the copy" : k === REPLACED ? "mark the permission" : k); kept.setItem(k, v); },
  } });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "DELETE") {
      calls.push(`stop ${String(input)}`); sent.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return answer();
    }
    calls.push(String(input));
    if (!server) return json({ error: "down" }, 503);
    return json(String(input) === "/api/auth/session" ? server.session : server.status);
  }) as typeof fetch;
});
afterEach(async () => {
  await ui.close(); mock.timers.reset(); globalThis.fetch = realFetch;
  // Whatever a check below did: the old permission was ended, and nobody asked for the agent to be removed.
  for (const body of sent) assert.equal(body.purpose, "permission-replacement");
});

const refreshAccount = () => { refreshed++; };
function Shell({ account }: { account: AccountState | null }) { rope = useStop({ account, refreshAccount }); return null; }
/** The shell has read the account: a fresh object each time, as the real one hands over. */
const read = (account: AccountState | null) => ui.render(createElement(Shell, { account: account && structuredClone(account) }));
const settle = () => act(async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); });
const press = async (what: () => void) => { await act(async () => { what(); }); await settle(); };
const pass = async (ms: number) => { await act(async () => { mock.timers.tick(ms); }); await settle(); };
const turn = async (state: "hidden" | "visible") => {
  Object.defineProperty(ui.dom.window.document, "visibilityState", { configurable: true, get: () => state });
  await press(() => ui.dom.window.document.dispatchEvent(new ui.dom.window.Event("visibilitychange")));
};
const leavePage = () => press(() => ui.dom.window.dispatchEvent(new ui.dom.window.Event("pagehide")));
/** This browser holds the whole permission, as after signing here. */
const keepHere = (over: Partial<Grant> = {}) => ui.dom.window.localStorage.setItem("merrymen.grant.v1", JSON.stringify({ ...grant(over), owner: ME, serialized: "x" }));
const stored = (key: string) => ui.dom.window.localStorage.getItem(key);
const markNow = () => JSON.parse(stored(STOP_MARK) ?? "null") as Record<string, unknown> | null;
const mark = (over: Record<string, unknown> = {}) => ui.dom.window.localStorage.setItem(STOP_MARK, JSON.stringify({ account: ACCOUNT, session: KEY, chainId: 4663, at: START - 86_400_000, login: ME, ...over }));
const STOP_ME = { purpose: "permission-replacement", expectedTenant: ME, expectedAccount: ACCOUNT, expectedSession: KEY };
const ACCOUNT_READ = ["/api/auth/session", "/api/grants", "/api/auth/session"];

describe("one touch, from the count to stopped", () => {
  it("with the permission saved here: the old button's order, then accepted, and stopped only when a read says so", async () => {
    keepHere();
    await read(live());
    assert.deepEqual([rope.phase, rope.offered], ["idle", true]);
    await press(rope.start);
    assert.deepEqual([rope.phase, rope.left, rope.askedAt], ["counting", 5, START]);
    assert.deepEqual(markNow(), { account: ACCOUNT, session: KEY, chainId: 4663, at: START, login: ME });
    assert.deepEqual(calls, ["mark"], "nothing leaves before the count ends");
    const seen: number[] = [];
    for (let i = 0; i < 4; i++) { await pass(1_000); seen.push(rope.left); }
    assert.deepEqual([seen, sent.length], [[4, 3, 2, 1], 0]);
    await pass(1_000);
    assert.deepEqual(calls, ["mark", "keep the copy", "mark the permission", ...ACCOUNT_READ, "stop /api/grants"]);
    assert.deepEqual(sent, [STOP_ME]);
    assert.deepEqual([rope.phase, rope.acceptedAt, rope.error, rope.note, refreshed], ["accepted", START + 5_000, null, null, 1]);
    assert.ok(stored(RECOVERY)?.includes(ACCOUNT));
    assert.equal(stored(REPLACED), "1");
    assert.ok(markNow(), "accepted is not stopped, so the mark stays");
    await read(none());
    assert.deepEqual([rope.phase, rope.askedAt, rope.acceptedAt, markNow()], ["stopped", START, START + 5_000, null]);
    await pass(60_000);
    assert.equal(sent.length, 1);
  });

  it("without one the first two steps fall away, and account and session are the server's", async () => {
    await read(live());
    await press(rope.start);
    await pass(5_000);
    assert.deepEqual(calls, ["mark", ...ACCOUNT_READ, "stop /api/grants"]);
    assert.deepEqual(sent, [STOP_ME]);
    assert.equal(rope.phase, "accepted");
  });

  it("a read that names no session stops by the account alone", async () => {
    server = live({ sessionKeyAddress: undefined });
    await read(server);
    await press(rope.now);
    assert.deepEqual(sent, [{ purpose: "permission-replacement", expectedTenant: ME, expectedAccount: ACCOUNT }]);
  });

  it("another permission saved here is left alone: not copied, not marked", async () => {
    for (const over of [{ sessionKeyAddress: NEW_KEY }, { smartAccount: OTHER_ACCOUNT }, { chainId: 46630 }] as Partial<Grant>[]) {
      calls = []; sent = [];
      keepHere(over);
      await ui.remount(createElement(Shell, { account: live() }));
      await press(rope.now);
      assert.deepEqual([calls, sent], [["mark", ...ACCOUNT_READ, "stop /api/grants"], [STOP_ME]]);
      ui.dom.window.localStorage.clear();
    }
  });

  it("an install of one's own names no login", async () => {
    server = live({}, null, false);
    await read(server);
    await press(rope.now);
    assert.deepEqual(sent, [{ purpose: "permission-replacement", expectedAccount: ACCOUNT, expectedSession: KEY }]);
    await read(none(null, false));
    assert.equal(rope.phase, "stopped");
  });

  it("never asks for the agent to be removed, whichever way the count ends", async () => {
    const ways: [string, () => Promise<void>][] = [["the time", () => pass(5_000)], ["Stop now", () => press(rope.now)], ["another tab", () => turn("hidden")], ["the page left", leavePage], ["the shell gone", () => ui.remount(null)]];
    for (const [way, end] of ways) {
      await turn("visible");
      sent = [];
      await ui.remount(createElement(Shell, { account: live() }));
      await press(rope.start);
      await end();
      await settle();
      assert.deepEqual(sent, [STOP_ME], way);
      ui.dom.window.localStorage.clear();
    }
  });
});

describe("sent once, whatever ends the count", () => {
  const counting = async () => { await read(live()); await press(rope.start); await pass(1_200); assert.equal(rope.phase, "counting"); };

  it("Keep going, and Sell first, send nothing, ever, and the rope hangs again", async () => {
    keepHere();
    await counting();
    await press(rope.keepGoing);
    assert.deepEqual([rope.phase, rope.askedAt, markNow()], ["idle", null, null]);
    await pass(60_000);
    await turn("hidden");
    await leavePage();
    assert.deepEqual([sent.length, stored(REPLACED), stored(RECOVERY)], [0, null, null]);
    await press(rope.start);
    assert.deepEqual([rope.phase, rope.left], ["counting", 5]);
    // Taken back and touched again at once: the new count has its own five seconds.
    await pass(3_000);
    await press(rope.keepGoing);
    await press(rope.start);
    await pass(4_900);
    assert.deepEqual([rope.phase, sent.length], ["counting", 0]);
    await pass(100);
    assert.equal(sent.length, 1);
  });

  it("Stop now, pressed twice, and the count running out behind it", async () => {
    await counting();
    await act(async () => { rope.now(); rope.now(); rope.start(); });
    await settle();
    await pass(60_000);
    assert.equal(sent.length, 1);
  });

  it("the page is hidden: at once, and once and only once, though everything else ends it too", async () => {
    await counting();
    await turn("hidden");
    assert.deepEqual([sent, rope.phase], [[STOP_ME], "accepted"]);
    await leavePage();
    await turn("visible");
    await turn("hidden");
    await press(rope.now);
    await pass(60_000);
    await ui.render(null);
    await settle();
    assert.equal(sent.length, 1);
  });

  it("the page is left, or the app itself goes away", async () => {
    await counting();
    await leavePage();
    assert.equal(sent.length, 1);
    await ui.remount(createElement(Shell, { account: live() }));
    await press(rope.keepGoing);
    sent = [];
    await press(rope.start);
    await ui.render(null);
    await settle();
    assert.equal(sent.length, 1, "at once, not when the count would have ended");
    await pass(60_000);
    assert.equal(sent.length, 1);
  });

  it("showing the page again changes nothing, and a hidden page sends nothing nobody asked for", async () => {
    await counting();
    await turn("visible");
    assert.deepEqual([rope.phase, sent.length], ["counting", 0]);
    await press(rope.keepGoing);
    await turn("hidden");
    await leavePage();
    assert.equal(sent.length, 0);
  });

  it("while it is sending, accepted or stopped, no touch does anything", async () => {
    await counting();
    let yes!: (r: Response) => void;
    answer = () => new Promise<Response>((r) => { yes = r; });
    await press(rope.now);
    assert.equal(rope.phase, "sending");
    for (const touch of [rope.start, rope.now, rope.keepGoing]) await press(touch);
    assert.deepEqual([rope.phase, sent.length], ["sending", 1]);
    await press(() => yes(json({ ok: true })));
    for (const touch of [rope.start, rope.now, rope.keepGoing]) await press(touch);
    assert.deepEqual([rope.phase, sent.length], ["accepted", 1]);
    await read(none());
    for (const touch of [rope.start, rope.now, rope.keepGoing]) await press(touch);
    assert.deepEqual([rope.phase, sent.length], ["stopped", 1]);
  });

  it("the word opens the hill without a count, and its button sends at once", async () => {
    await read(live());
    await press(rope.now);
    assert.deepEqual([sent.length, rope.phase, markNow()?.at], [1, "accepted", START]);
  });
});

describe("a stop and a new permission do not cross", () => {
  it("while the permission page is at work no press begins a stop, and it says so; after it the rope works", async () => {
    await read(live());
    const over = renewalBegins();
    try {
      await settle();
      assert.equal(rope.renewing, true);
      for (const touch of [rope.start, rope.now]) await press(touch);
      await pass(60_000);
      assert.deepEqual([rope.phase, calls, markNow()], ["idle", [], null]);
    } finally { await act(async () => { over(); }); }
    assert.equal(rope.renewing, false);
    await press(rope.now);
    assert.deepEqual([sent, rope.phase], [[STOP_ME], "accepted"]);
  });

  it("Try again waits for it too, and what was asked stays said", async () => {
    mark();
    await read(live());
    const over = renewalBegins();
    try {
      await press(rope.now);
      assert.deepEqual([rope.phase, rope.askedAt, sent.length, markNow()?.at], ["unknown", START - 86_400_000, 0, START - 86_400_000]);
    } finally { await act(async () => { over(); }); }
    await press(rope.now);
    assert.equal(sent.length, 1);
  });

  it("a count that is running already is never held up by it", async () => {
    await read(live());
    await press(rope.start);
    const over = renewalBegins();
    try {
      await pass(5_000);
      assert.deepEqual([sent, rope.phase], [[STOP_ME], "accepted"]);
    } finally { await act(async () => { over(); }); }
  });

  it("nothing can be signed from the touch to the answer, and at once again after it", async () => {
    let yes!: (r: Response) => void;
    answer = () => new Promise<Response>((r) => { yes = r; });
    await read(live());
    assert.equal(stopOn(), false);
    await press(rope.start);
    assert.equal(stopOn(), true);
    await pass(5_000);
    assert.deepEqual([rope.phase, stopOn()], ["sending", true]);
    await press(() => yes(json({ ok: true })));
    assert.deepEqual([rope.phase, stopOn()], ["accepted", false]);
    await read(none()); await read(live({ sessionKeyAddress: NEW_KEY }));
    await press(rope.start);
    await press(rope.keepGoing);
    assert.equal(stopOn(), false, "taken back");
    await press(rope.start);
    await ui.render(null);
    assert.equal(stopOn(), false, "a page that is gone holds nothing up; the mark does, for as long as an answer may take");
  });
});

describe("nobody else is ever stopped", () => {
  it("another login, account, network or session at the check: nothing is sent, and it says so", async () => {
    for (const [now, words] of [
      [live({}, THEM), /^The sign-in here changed/], [none(THEM), /^The sign-in here changed/], [none(null), /^The sign-in here changed/],
      [live({ smartAccount: OTHER_ACCOUNT }), /^My permission changed/], [live({ chainId: 46630 }), /^My permission changed/],
      [live({ sessionKeyAddress: NEW_KEY }), /^My permission changed/], [live(null), /^My permission changed/],
    ] as const) {
      ui.dom.window.localStorage.clear();
      keepHere();
      await ui.remount(createElement(Shell, { account: live() }));
      await press(rope.start);
      server = now;
      await pass(5_000);
      assert.deepEqual([sent.length, rope.phase], [0, "failed"]);
      assert.match(rope.error ?? "", words);
      assert.match(rope.error ?? "", /nothing was stopped/);
      server = live();
    }
  });

  it("the service names the same permission and refuses all the same: its own words, and not stopped", async () => {
    for (const [status, error] of [[409, "Your permission changed in another tab. Reload your wallet before replacing it."], [401, "not signed in"], [400, "The permission being replaced could not be identified. Reload your wallet and try again."]] as const) {
      answer = () => json({ error }, status);
      await ui.remount(createElement(Shell, { account: live() }));
      await press(rope.now);
      assert.deepEqual([rope.phase, rope.error], ["failed", error]);
      await press(rope.keepGoing);
    }
  });

  it("somebody else signs in during the count: their page shows no stop, nothing is sent, and the mark waits", async () => {
    await read(live());
    await press(rope.start);
    await read(live({ smartAccount: OTHER_ACCOUNT, sessionKeyAddress: NEW_KEY }, THEM));
    assert.equal(rope.phase, "idle");
    await pass(60_000);
    assert.deepEqual([sent.length, markNow()?.account], [0, ACCOUNT]);
  });

  it("a stop on its way for one login is not shown to the next", async () => {
    for (const next of [live({}, THEM), none(THEM), none(null)]) {
      ui.dom.window.localStorage.clear();
      await ui.remount(createElement(Shell, { account: live() }));
      await press(rope.now);
      assert.equal(rope.phase, "accepted");
      await read(next);
      assert.equal(rope.phase, "idle");
    }
  });

  it("changed while asking: the next press stops what is live now, not what was", async () => {
    await read(live());
    await press(rope.start);
    server = live({ sessionKeyAddress: NEW_KEY });
    await pass(5_000);
    assert.equal(rope.phase, "failed");
    await read(server);
    assert.equal(rope.phase, "failed", "its reason stays until somebody answers it");
    await press(rope.now);
    assert.deepEqual([sent, rope.phase], [[{ ...STOP_ME, expectedSession: NEW_KEY }], "accepted"]);
  });
});

describe("what may be said", () => {
  it("a read that failed never says stopped, and nothing is sent on it", async () => {
    await read(live());
    server = null;
    await press(rope.now);
    assert.deepEqual([sent.length, rope.phase], [0, "failed"]);
    assert.match(rope.error ?? "", /^I couldn't check your account, so nothing was stopped/);
    server = live();
    await press(rope.now);
    assert.equal(rope.phase, "accepted");
    // The shell lets go of an account it can no longer confirm: that is no answer.
    await read(null);
    await pass(600_000);
    assert.equal(rope.phase, "accepted");
    await read(none());
    assert.equal(rope.phase, "stopped");
  });

  it("no answer, or a service that cannot tell, is unknown; Try again sends it again, once", async () => {
    for (const lost of [
      () => Promise.reject(new TypeError("Load failed")),
      () => json({ error: "The service could not confirm the replacement stop. Your wallet was kept; try again.", ownerFacing: true }, 503),
      () => new Response("<html>Bad gateway</html>", { status: 502 }),
    ]) {
      ui.dom.window.localStorage.clear();
      sent = []; refreshed = 0; answer = lost;
      await ui.remount(createElement(Shell, { account: live() }));
      await press(rope.now);
      assert.deepEqual([rope.phase, rope.error, sent.length, refreshed], ["unknown", null, 1, 1]);
      await read(live());
      assert.equal(rope.phase, "unknown");
      answer = () => json({ ok: true });
      await act(async () => { rope.now(); rope.now(); });
      await settle();
      assert.deepEqual([rope.phase, sent.length], ["accepted", 2]);
    }
  });

  it("it was lost on the way back only: the next read says stopped", async () => {
    answer = () => Promise.reject(new TypeError("Load failed"));
    await read(live());
    await press(rope.now);
    await read(none());
    assert.deepEqual([rope.phase, markNow()], ["stopped", null]);
  });

  it("half a minute without an answer is unknown too, and a late one changes nothing", async () => {
    let yes!: (r: Response) => void;
    answer = () => new Promise<Response>((r) => { yes = r; });
    await read(live());
    await press(rope.now);
    await pass(29_000);
    assert.equal(rope.phase, "sending");
    await pass(1_000);
    assert.equal(rope.phase, "unknown");
    await press(() => yes(json({ ok: true })));
    assert.equal(rope.phase, "unknown");
  });

  it("accepted, and still live in a read that set out after the yes: nobody may call that stopped", async () => {
    await read(live());
    await press(rope.now);
    await read(live());
    assert.equal(rope.phase, "accepted", "the first read may have set out before the yes");
    await read(live());
    assert.equal(rope.phase, "unknown");
  });

  it("stopped, then started again: the rope hangs and works", async () => {
    await read(live());
    await press(rope.now);
    await read(none());
    const again = live({ sessionKeyAddress: NEW_KEY });
    await read(again);
    assert.deepEqual([rope.phase, rope.acceptedAt, rope.offered], ["idle", null, true]);
    server = again;
    await press(rope.now);
    assert.equal(sent[1]?.expectedSession, NEW_KEY);
  });

  it("stopped, and that very permission is live again: it is not called stopped any more", async () => {
    await read(live());
    await press(rope.now);
    await read(none());
    assert.equal(rope.phase, "stopped");
    await read(live());
    assert.deepEqual([rope.phase, rope.offered], ["idle", true]);
  });

  it("nothing to stop: no rope, and a touch does nothing", async () => {
    for (const account of [none(), none(null), null]) {
      await ui.remount(createElement(Shell, { account }));
      assert.equal(rope.offered, false);
      for (const touch of [rope.start, rope.now]) await press(touch);
      await pass(60_000);
      assert.deepEqual([rope.phase, sent.length, markNow()], ["idle", 0, null]);
    }
  });

  it("a browser that keeps nothing still stops, and says what it could not keep", async () => {
    for (const [cannot, note] of [[(k: string) => k === RECOVERY, NOT_KEPT], [(k: string) => k === REPLACED, NOT_KEPT], [() => true, NOT_KEPT], [(k: string) => k === STOP_MARK, null]] as const) {
      sent = []; full = () => false;
      ui.dom.window.localStorage.clear();
      keepHere();
      full = cannot;
      await ui.remount(createElement(Shell, { account: live() }));
      await press(rope.start);
      await pass(5_000);
      assert.deepEqual([sent, rope.phase, rope.note], [[STOP_ME], "accepted", note]);
      await read(live()); await read(live());
      assert.deepEqual([rope.phase, rope.note], ["unknown", note]);
      await read(none());
      assert.deepEqual([rope.phase, rope.note], ["stopped", note]);
    }
  });
});

describe("the mark, on the next opening", () => {
  it("that permission is still live: unknown, with the time it was asked, and one press sends it", async () => {
    mark();
    await read(live());
    assert.deepEqual([rope.phase, rope.askedAt, sent.length], ["unknown", START - 86_400_000, 0]);
    await press(rope.now);
    assert.deepEqual([sent, rope.phase], [[STOP_ME], "accepted"]);
  });

  it("a closed page left it behind: the request was lost, and the next opening knows", async () => {
    await read(live());
    await press(rope.start);
    globalThis.fetch = (() => new Promise(() => {})) as unknown as typeof fetch;
    await leavePage();
    assert.ok(markNow());
    await ui.remount(createElement(Shell, { account: null }));
    assert.equal(rope.phase, "idle", "not before a read has answered");
    await read(live());
    assert.equal(rope.phase, "unknown");
  });

  it("no active permission: stopped, and the mark goes", async () => {
    mark();
    await read(none());
    assert.deepEqual([rope.phase, rope.askedAt, markNow()], ["stopped", START - 86_400_000, null]);
  });

  it("a newer session: over, and the mark goes", async () => {
    mark();
    await read(live({ sessionKeyAddress: NEW_KEY }));
    assert.deepEqual([rope.phase, markNow()], ["idle", null]);
  });

  it("a visitor or another login learns nothing of it, and it stays for the one who asked", async () => {
    mark();
    for (const other of [none(null), none(THEM), live({}, THEM)]) {
      await read(other);
      assert.equal(rope.phase, "idle");
      assert.ok(markNow());
    }
    await read(live());
    assert.equal(rope.phase, "unknown");
  });

  it("Keep going answers it, and it is not asked again", async () => {
    mark();
    await read(live());
    await press(rope.keepGoing);
    assert.deepEqual([rope.phase, markNow()], ["idle", null]);
    await read(live());
    assert.equal(rope.phase, "idle");
  });

  it("a mark nobody can read is no mark", async () => {
    for (const broken of ["{", "null", "7", JSON.stringify({ account: ACCOUNT }), JSON.stringify({ account: ACCOUNT, chainId: 4663 })]) {
      ui.dom.window.localStorage.setItem(STOP_MARK, broken);
      await ui.remount(createElement(Shell, { account: live() }));
      assert.equal(rope.phase, "idle");
    }
  });
});

describe("touched before the first account read has answered", () => {
  beforeEach(() => { keepHere(); });

  it("the rope hangs at once when the permission is saved here, and asks whose it is before anything is written or sent", async () => {
    await read(null);
    assert.deepEqual([rope.phase, rope.offered], ["idle", true]);
    await press(rope.start);
    assert.equal(rope.phase, "counting");
    await pass(5_000);
    assert.deepEqual(calls, ["mark", ...ACCOUNT_READ, "keep the copy", "mark the permission", ...ACCOUNT_READ, "stop /api/grants"]);
    assert.deepEqual([sent, rope.phase], [[STOP_ME], "accepted"]);
  });

  it("the read lands during the count: then it is that login's stop", async () => {
    await read(null);
    await press(rope.start);
    await read(live());
    assert.deepEqual([rope.phase, markNow()?.login], ["counting", ME]);
    await pass(5_000);
    assert.deepEqual(calls.slice(2), ["keep the copy", "mark the permission", ...ACCOUNT_READ, "stop /api/grants"]);
    assert.deepEqual(sent, [STOP_ME]);
  });

  it("nothing is live, nobody is signed in, or something else is live: nothing is sent, and it says which", async () => {
    for (const [now, phase, words] of [
      [none(), "stopped", null], [none(null), "failed", /^You're signed out here, so nothing was stopped/],
      [live({ sessionKeyAddress: NEW_KEY }), "failed", /^My permission changed/], [null, "failed", /^I couldn't check your account/],
    ] as const) {
      calls = []; sent = []; server = now;
      await ui.remount(createElement(Shell, { account: null }));
      await press(rope.start);
      await pass(5_000);
      assert.equal(rope.phase, phase);
      if (words) assert.match(rope.error ?? "", words); else assert.equal(rope.error, null);
      assert.deepEqual([sent.length, stored(REPLACED), stored(RECOVERY)], [0, null, null]);
    }
  });

  it("a visitor's page lands during the count: the count goes on and says why it could not", async () => {
    server = none(null);
    await read(null);
    await press(rope.start);
    await read(none(null));
    assert.equal(rope.phase, "counting");
    await pass(5_000);
    assert.deepEqual([rope.phase, sent.length], ["failed", 0]);
    assert.match(rope.error ?? "", /^You're signed out here/);
  });
});

describe("the words", () => {
  it("every hole has its filling", () => {
    assert.equal(fill(STOP.counting, { name: "Alan", left: 5 }), "Stopping Alan in 5.");
    assert.equal(fill(STOP.accepted, { time: "14:02" }), "Stop accepted at 14:02.");
    for (const words of Object.values(STOP)) assert.doesNotMatch(fill(words, { name: "Alan", left: 5, time: "14:02", coins: 3 }), /[{}]|\u2014/);
  });
});
