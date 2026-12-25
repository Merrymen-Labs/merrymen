/**
 * MAKING A TELEGRAM BOT, WITHOUT ITS DRAWING: where a setup stands, and what the hook does at every step.
 *
 * The page in Settings goes by the phase alone (its drawing is held by
 * places/settings/telegram.test.ts), so a look that is still under way is never
 * "ready", and a setup nobody has an answer for yet is never "waiting" or
 * "unavailable". What is at stake is the owner's Save: it is held while anybody
 * may still be saving a bot, and let go only once Settings was read back.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import React, { act } from "react";
import { deferred, json, testDom } from "@/terminal/test-dom";
import { useTelegramCreate, type TelegramCreate, type TelegramCreateProps } from "./useTelegramCreate";

const OWNER = `0x${"1".repeat(40)}`;
const OTHER = `0x${"2".repeat(40)}`;
const ID = "setup-1234567890";
const START = "https://t.me/MerrymenManagerBot?start=server_nonce";
const originalFetch = globalThis.fetch;
type Call = { url: string; init?: RequestInit };
let ui: ReturnType<typeof testDom>;
let seen: string[];
let now: TelegramCreate;
let calls: Call[];
let respond: (call: Call) => Promise<Response>;
let refreshed: { owner: string; signal: AbortSignal }[];
let reconciled: { owner: string; signal: AbortSignal; botUsername: string | null }[];
let refresh: () => Promise<void>;
let reconcile: () => Promise<void>;
let active: boolean[];
let availabilities: (boolean | null)[];
let opened: number;
let closed: number;
let navigations: string[];
let popup: Window | null;

const made = (status: string) => status === "confirm" || status === "connected";
const intent = (status = "waiting_telegram", extra: Record<string, unknown> = {}) => ({ id: ID, status, expiresAt: Date.now() + 60_000, botUsername: made(status) ? "merrymen_testbot" : null, botId: made(status) ? "1234567" : null, ...extra });
const post = (call: Call) => JSON.parse(String(call.init?.body)) as Record<string, unknown>;
const posts = () => calls.filter(call => call.init?.method === "POST");
const action = (call: Call) => call.init?.method === "POST" ? post(call).action : null;
const param = (call: Call, name: string) => new URL(call.url, "https://app.example.test").searchParams.get(name);
const storageKey = (owner: string) => `merrymen.telegram.create.v1:${owner}`;
const stored = (owner = OWNER) => localStorage.getItem(storageKey(owner));
const remember = (id = ID) => localStorage.setItem(storageKey(OWNER), id);
const drain = () => act(async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); });
async function advance(ms: number) { await act(async () => mock.timers.tick(ms)); await drain(); }
/** Back on this tab, as a browser says it. */
const shown = async () => { await act(async () => { document.dispatchEvent(new ui.dom.window.Event("visibilitychange")); }); await drain(); };
const awake = async () => { await act(async () => { ui.dom.window.dispatchEvent(new ui.dom.window.Event("pageshow")); }); await drain(); };

function Bare(props: TelegramCreateProps) {
  now = useTelegramCreate(props);
  if (seen.at(-1) !== now.phase) seen.push(now.phase);
  return null;
}
const bare = (props: Partial<TelegramCreateProps> = {}) => React.createElement(Bare, {
  owner: OWNER, hasBot: false, onActiveChange: value => active.push(value), onAvailableChange: value => availabilities.push(value),
  onConnected: async (owner, signal) => { refreshed.push({ owner, signal }); await refresh(); },
  onIntentMissing: async (owner, signal, botUsername) => { reconciled.push({ owner, signal, botUsername }); await reconcile(); }, ...props,
});
const draw = async (props: Partial<TelegramCreateProps> = {}) => { await ui.render(bare(props)); await drain(); };
const anew = async (props: Partial<TelegramCreateProps> = {}) => { await ui.remount(bare(props)); await drain(); };
/** Presses it. An answer that is held back stays held back. */
const press = async (step: "begin" | "confirm" | "cancel" | "tryAgain" | "checkSetup") => { await act(async () => { void now[step](); }); await drain(); };
/** What the page says of a bot that was saved: its name, once Settings was read back. */
const savedAs = () => now.phase === "connected" && now.current.refreshed ? now.intent!.botUsername : null;

beforeEach(() => {
  ui = testDom();
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_800_000_000_000 });
  seen = []; calls = []; refreshed = []; reconciled = []; active = []; availabilities = []; navigations = [];
  opened = closed = 0;
  popup = null;
  ui.dom.window.open = () => { opened++; return popup; };
  refresh = reconcile = async () => {};
  respond = async call => action(call) === "begin" ? json({ intent: intent(), telegramUrl: START })
    : action(call) === "confirm" ? json({ intent: intent("connected") })
      : action(call) === "cancel" ? json({ intent: intent("cancelled") }) : json({ available: true });
  globalThis.fetch = async (input, init) => { const call = { url: String(input), init }; calls.push(call); return respond(call); };
});
afterEach(async () => { await ui.close(); mock.timers.reset(); globalThis.fetch = originalFetch; });

describe("where a Telegram setup stands", () => {
  it("says who has nothing to set up before anything else", async () => {
    await draw({ owner: null });
    assert.equal(now.phase, "signed-out");
    await draw({ hasBot: true });
    assert.equal(now.phase, "has-bot");
  });

  it("checks first, then is ready or not", async () => {
    await draw();
    assert.deepEqual(seen, ["checking", "ready"]);
    respond = async () => json({ available: false });
    await press("checkSetup");
    assert.deepEqual(seen, ["checking", "ready", "checking", "unavailable"]);
  });

  it("says a failed look has failed, and looks again on Try again", async () => {
    respond = async () => json({}, 502);
    await draw();
    assert.deepEqual(seen, ["checking", "failed"]);
    assert.ok(now.current.error);
    respond = async () => json({ available: true });
    await press("tryAgain");
    assert.equal(now.phase, "ready");
  });

  it("waits for Telegram, offers the bot it made, and says when it is saved", async () => {
    let server = "waiting_telegram";
    respond = async call => {
      if (action(call) === "begin") return json({ intent: intent(server), telegramUrl: START });
      if (action(call) === "confirm") { server = "connected"; return json({ intent: intent(server) }); }
      return json({ available: true, intent: intent(server) });
    };
    await draw();
    await press("begin");
    assert.equal(now.phase, "waiting");
    server = "waiting_bot";
    await advance(3000);
    assert.equal(now.phase, "waiting");
    server = "confirm";
    await advance(3000);
    assert.equal(now.phase, "confirm");
    await press("confirm");
    assert.equal(now.phase, "connected");
    assert.deepEqual(seen.slice(1), ["ready", "waiting", "confirm", "connected"]);
  });

  it("is unsure, not over, when this tab's own clock ran out", async () => {
    respond = async call => action(call) === "begin" ? json({ intent: intent(), telegramUrl: START }) : json({ available: true, intent: intent("waiting_telegram", { expiresAt: 1_800_000_060_000 }) });
    await draw();
    await press("begin");
    await advance(60_000);
    assert.equal(now.phase, "unsure", "Telegram may have connected the bot meanwhile");
    assert.equal(now.active, true, "so Save stays held");
  });
});

describe("starting one", () => {
  it("asks for the exact owner, and leaves a safe way into Telegram", async () => {
    await draw();
    assert.equal(param(calls[0]!, "owner"), OWNER);
    await press("begin");
    assert.deepEqual(post(posts()[0]!), { action: "begin", owner: OWNER });
    assert.equal(now.current.telegramUrl, START);
    assert.equal(stored(), ID);
    assert.equal(localStorage.length, 1, "only the setup's ID is kept, never the start link or a credential");
    assert.equal(refreshed.length, 0);
    assert.equal(savedAs(), null);
    assert.equal(active.at(-1), true);
    assert.equal(opened, 1, "a window the browser blocked leaves the link");
  });

  it("opens Telegram during the press, and sends it there only after an answer that was checked", async () => {
    popup = { opener: {}, location: { replace: (url: string) => navigations.push(url) }, close: () => { closed++; } } as unknown as Window;
    await draw();
    const response = deferred<Response>();
    respond = async () => response.promise;
    await press("begin");
    assert.equal(opened, 1);
    assert.equal(popup.opener, null);
    assert.equal(navigations.length, 0);
    response.resolve(json({ intent: intent(), telegramUrl: START }));
    await drain();
    assert.deepEqual(navigations, [START]);
    assert.equal(closed, 0);
  });

  it("accepts the server's valid names that begin with a digit or an underscore", async () => {
    await draw();
    for (const username of ["3_ManagerBot", "_ManagerBot"]) {
      respond = async call => action(call) === "begin" ? json({ intent: intent(), telegramUrl: `https://t.me/${username}?start=nonce` }) : json({ intent: intent("cancelled") });
      await press("begin");
      assert.equal(now.current.telegramUrl, `https://t.me/${username}?start=nonce`);
      await press("cancel");
    }
    for (const botUsername of ["3_Testbot", "_Testbot"]) {
      remember();
      respond = async () => json({ available: true, intent: intent("confirm", { botUsername }) });
      await anew();
      assert.equal(now.phase, "confirm");
      assert.equal(now.intent?.botUsername, botUsername);
    }
  });

  it("takes no link that is not Telegram's or is malformed, and keeps nothing of it", async () => {
    await draw();
    for (const telegramUrl of ["https://evil.test/manager?start=x", "javascript:alert(1)", "https://t.me.evil.test/ManagerBot?start=x", "https://t.me/ManagerBot?start=x&redirect=evil", "https://t.me/ManagerBot?start=x#token", "https://user:password@t.me/ManagerBot?start=x"]) {
      respond = async () => json({ intent: intent(), telegramUrl });
      await press("begin");
      assert.equal(now.current.telegramUrl, null, telegramUrl);
      assert.equal(stored(), null);
      assert.match(now.current.error ?? "", /Couldn't check Telegram setup/);
    }
  });

  it("tells Settings whether one can be started, so that the bot's token can lead when it can't", async () => {
    respond = async () => json({ available: false });
    await draw();
    assert.equal(availabilities.at(-1), false);
    respond = async () => json({ available: true });
    await anew();
    assert.equal(availabilities.at(-1), true);
  });

  it("says so too when that look itself failed, and holds nothing for it", async () => {
    respond = async () => Promise.reject(new Error("network down"));
    await draw();
    assert.equal(availabilities.at(-1), false);
    assert.equal(now.phase, "failed");
    assert.equal(active.at(-1), false, "a failed look with no setup kept holds nothing");
  });

  it("not possible here and not signed in are two different answers, and nothing of the server's own words is shown", async () => {
    respond = async () => json({ available: false });
    await draw();
    assert.equal(now.phase, "unavailable");
    respond = async () => json({ error: "sensitive diagnostic should not render" }, 403);
    await anew();
    assert.match(now.current.error ?? "", /signed-in account changed/);
    assert.doesNotMatch(now.current.error ?? "", /sensitive diagnostic/);
  });
});

describe("saying yes to the bot Telegram made", () => {
  it("Telegram's own yes saves nothing: the owner says yes here, to the bot that is shown", async () => {
    await draw();
    await press("begin");
    respond = async call => call.init?.method === "POST" ? json({ intent: intent("connected") }) : json({ available: true, intent: intent("confirm") });
    await advance(3000);
    assert.equal(now.phase, "confirm");
    assert.equal(now.intent?.botUsername, "merrymen_testbot");
    assert.equal(posts().length, 1, "Telegram's acceptance alone never saves the bot");
    await press("confirm");
    assert.deepEqual(post(posts()[1]!), { action: "confirm", owner: OWNER, intentId: ID, botId: "1234567" });
    assert.equal(refreshed.length, 1);
    assert.equal(refreshed[0]!.owner, OWNER);
    assert.equal(savedAs(), "merrymen_testbot");
    assert.equal(stored(), null);
    assert.equal(active.at(-1), false);
  });

  it("holds Save when Settings can't be read back after this tab's yes", async () => {
    await draw();
    await press("begin");
    respond = async call => call.init?.method === "POST" ? json({ intent: intent("connected") }) : json({ available: true, intent: intent("confirm") });
    await advance(3000);
    refresh = async () => { throw new Error("readback failed"); };
    await press("confirm");
    assert.equal(active.at(-1), true);
    assert.equal(stored(), ID);
    assert.equal(reconciled.length, 0, "a bot this tab connected must read back as saved: nothing weaker releases Save");
    assert.match(now.current.error ?? "", /Refresh Settings before saving/);
    refresh = async () => {};
    await press("tryAgain");
    assert.equal(refreshed.length, 2);
    assert.equal(active.at(-1), false);
    assert.equal(stored(), null);
  });

  it("finds the bot that was saved although the answer to the yes was lost", async () => {
    remember();
    respond = async call => {
      if (call.init?.method !== "POST") return json({ available: true, intent: intent("confirm") });
      if (action(call) === "confirm") throw new Error("connection lost after commit");
      return json({ intent: intent("connected") });
    };
    const readback = deferred<void>();
    refresh = () => readback.promise;
    await draw();
    await press("confirm");
    assert.equal(active.at(-1), true);
    await press("cancel");
    assert.equal(refreshed.length, 1);
    assert.equal(active.at(-1), true, "a cancel that answers \"connected\" must be read back before Save is released");
    assert.equal(stored(), ID);
    readback.resolve();
    await drain();
    assert.equal(active.at(-1), false);
    assert.equal(stored(), null);
  });

  it("does not let go of a yes nobody answered when this tab's clock runs out", async () => {
    remember();
    respond = async call => call.init?.method === "POST" ? Promise.reject(new Error("lost confirmation")) : json({ available: true, intent: intent("confirm", { expiresAt: 1_800_000_060_000 }) });
    await draw();
    await press("confirm");
    await advance(60_000);
    assert.equal(active.at(-1), true);
    assert.notEqual(now.phase, "ready");
    respond = async () => json({ intent: intent("cancelled") });
    await press("cancel");
    assert.equal(active.at(-1), false);
  });

  it("reads Settings back before it forgets a setup that ran out after this tab said yes", async () => {
    remember();
    respond = async call => call.init?.method === "POST" ? Promise.reject(new Error("lost confirmation")) : json({ available: true, intent: intent("confirm") });
    await draw();
    await press("confirm");
    const readback = deferred<void>();
    reconcile = () => readback.promise;
    respond = async () => json({ available: true, intent: intent("expired") });
    await press("tryAgain");
    assert.equal(reconciled.length, 1);
    assert.equal(active.at(-1), true, "the yes may have been written just before the setup ran out");
    assert.equal(stored(), ID);
    readback.resolve(); await drain();
    assert.equal(active.at(-1), false);
    assert.equal(stored(), null);
    assert.equal(now.phase, "ready");
    assert.equal(now.ended && now.intent?.status, "expired", "and the page can say that the last try ran out");
  });

  it("stops looking while it says yes, so an answer from before cannot offer the bot again", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("confirm") });
    await draw();
    const before = deferred<Response>();
    respond = async () => before.promise;
    await advance(3000);
    const poll = calls.at(-1)!;
    const answer = deferred<Response>();
    respond = async call => call.init?.method === "POST" ? answer.promise : json({ available: true, intent: intent("connected") });
    await press("confirm");
    assert.equal(poll.init?.signal?.aborted, true, "stopped before the answer can arrive, not only once it has");
    before.resolve(json({ available: true, intent: intent("confirm") })); await drain();
    answer.resolve(json({ intent: intent("connected") })); await drain();
    assert.equal(refreshed.length, 1);
    assert.equal(savedAs(), "merrymen_testbot");
  });

  it("cancels the exact setup, forgets its ID and looks no more", async () => {
    await draw();
    await press("begin");
    await press("cancel");
    assert.deepEqual(post(posts()[1]!), { action: "cancel", owner: OWNER, intentId: ID });
    assert.equal(stored(), null);
    const count = calls.length;
    await advance(30_000);
    assert.equal(calls.length, count);
    assert.equal(active.at(-1), false);
  });
});

describe("a setup this browser remembers", () => {
  it("only its ID is kept, for the owner who is signed in", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("confirm") });
    await draw();
    assert.equal(param(calls[0]!, "owner"), OWNER);
    assert.equal(param(calls[0]!, "intent"), ID);
    assert.equal(now.intent?.botUsername, "merrymen_testbot");
    assert.equal(posts().length, 0);
  });

  it("one the server doesn't know is forgotten after Settings was read back, and then it asks anew without it", async () => {
    remember();
    respond = async call => param(call, "intent") ? json({ error: "not found" }, 404) : json({ available: true });
    await draw();
    assert.equal(reconciled.length, 1);
    assert.equal(reconciled[0]!.owner, OWNER);
    assert.deepEqual(calls.map(call => param(call, "intent")), [ID, null]);
    assert.equal(stored(), null);
    assert.equal(active.at(-1), false);
    assert.equal(now.phase, "ready");
  });

  it("keeps it, and holds Save, until that readback succeeds", async () => {
    remember();
    respond = async call => param(call, "intent") ? json({ error: "not found" }, 404) : json({ available: true });
    reconcile = async () => { throw new Error("Settings unavailable"); };
    await draw();
    assert.equal(active.at(-1), true);
    assert.equal(stored(), ID);
    assert.equal(calls.length, 1, "whether one can be started does not go past settings nobody has read");
    assert.notEqual(now.phase, "ready");
    reconcile = async () => {};
    await press("tryAgain");
    assert.equal(reconciled.length, 2);
    assert.equal(stored(), null);
    assert.equal(active.at(-1), false);
    assert.deepEqual(calls.map(call => param(call, "intent")), [ID, ID, null]);
  });

  it("lets go of Save, after a readback, when no bot can be made any more", async () => {
    remember();
    respond = async () => json({ available: false });
    const readback = deferred<void>();
    reconcile = () => readback.promise;
    await draw();
    assert.equal(reconciled.length, 1, "the bot may have been saved: Settings is read back before letting go");
    assert.equal(active.at(-1), true);
    assert.equal(stored(), ID);
    readback.resolve(); await drain();
    assert.equal(active.at(-1), false, "Save is released, not held forever");
    assert.equal(stored(), null);
    assert.equal(calls.length, 1, "the answer already says what a second look would");
    assert.equal(now.phase, "unavailable");
    assert.equal(now.current.error, null);
    assert.equal(availabilities.at(-1), false);
  });

  it("and not before that readback succeeded", async () => {
    remember();
    respond = async () => json({ available: false });
    reconcile = async () => { throw new Error("Settings unavailable"); };
    await draw();
    assert.equal(active.at(-1), true);
    assert.equal(stored(), ID);
    reconcile = async () => {};
    await press("tryAgain");
    assert.equal(reconciled.length, 2);
    assert.equal(active.at(-1), false);
    assert.equal(stored(), null);
  });

  it("one that ran out or was cancelled is forgotten, with nothing to read back", async () => {
    for (const status of ["expired", "cancelled"]) {
      remember();
      respond = async () => json({ available: true, intent: intent(status) });
      await anew({ onIntentMissing: async () => { assert.fail("an end this browser never said yes to saved nothing"); } });
      assert.equal(stored(), null, `${status} is forgotten`);
      assert.equal(active.at(-1), false);
      assert.equal(now.phase, "ready");
    }
  });

  it("beside one that ended it is still said that none can be made", async () => {
    remember();
    respond = async () => json({ available: false, intent: intent("expired") });
    await draw();
    assert.equal(stored(), null);
    assert.equal(now.phase, "unavailable");
    assert.equal(active.at(-1), false);
  });

  it("a malformed ID is cleared and never sent", async () => {
    for (const saved of ["setup-short", "a".repeat(65), "invalid?stored-value"]) {
      remember(saved);
      await anew({ onIntentMissing: async () => { assert.fail("a malformed ID must not reach the readback"); } });
      assert.equal(param(calls.at(-1)!, "intent"), null);
      assert.equal(stored(), null);
      assert.equal(now.phase, "ready");
    }
  });

  it("holds Save until its first look is through, and stops looking when the server lost it", async () => {
    remember();
    const restored = deferred<Response>();
    respond = async () => restored.promise;
    await draw();
    assert.equal(active.at(-1), true, "a setup is unverified until its first look, bound to its owner, is through");
    restored.resolve(json({ available: true, intent: intent() })); await drain();
    const readback = deferred<void>();
    reconcile = () => readback.promise;
    respond = async call => param(call, "intent") ? json({ error: "not found" }, 404) : json({ available: true });
    await advance(3000);
    assert.equal(reconciled.length, 1);
    assert.equal(stored(), ID);
    assert.equal(active.at(-1), true);
    readback.resolve(); await drain();
    assert.equal(stored(), null);
    assert.equal(active.at(-1), false);
    const count = calls.length;
    await advance(30_000);
    assert.equal(calls.length, count, "the lost setup's old looks are stopped");
  });

  it("can be looked at again when this tab's clock runs out during a readback", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("waiting_bot", { expiresAt: 1_800_000_006_000 }) });
    await draw();
    const readback = deferred<void>();
    reconcile = () => readback.promise;
    respond = async call => param(call, "intent") ? json({ error: "not found" }, 404) : json({ available: true });
    await advance(3000);
    assert.equal(reconciled.length, 1);
    await advance(3000);
    assert.equal(reconciled[0]!.signal.aborted, true);
    assert.equal(active.at(-1), true);
    assert.equal(now.phase, "unsure");
    reconcile = async () => {};
    await press("checkSetup");
    assert.equal(active.at(-1), false);
    assert.equal(stored(), null);
    readback.resolve(); await drain();
    assert.equal(active.at(-1), false, "the readback that ran out cannot write over what was read since");
  });

  it("lets go of one that was connected in Telegram once Settings is read back as it is now, even with that bot since removed or replaced", async () => {
    // Connected from the manager chat while this browser was away. Since then
    // the token was removed or the bot replaced elsewhere, so Settings can
    // never confirm that bot: requiring it would hold Save on every visit.
    remember();
    respond = async () => json({ available: true, intent: intent("connected") });
    refresh = async () => { throw new Error("Telegram bot changed"); };
    const readback = deferred<void>();
    reconcile = () => readback.promise;
    await draw();
    assert.equal(reconciled.length, 1, "Settings is read back without requiring the connection");
    assert.equal(reconciled[0]!.botUsername, null, "nor that setup's bot");
    assert.equal(active.at(-1), true, "Save waits for that readback");
    assert.equal(stored(), ID);
    readback.resolve(); await drain();
    assert.equal(active.at(-1), false, "Save is released");
    assert.equal(stored(), null, "and the ID forgotten, so the next visit does not hold Save again");
    assert.equal(now.current.error, null);
    assert.equal(now.phase, "ready", "with no bot in Settings now, one can be made again");
    const count = calls.length;
    await advance(30_000);
    assert.equal(calls.length, count, "nobody looks any more");
  });

  it("holds Save for one connected in Telegram while no readback succeeds, then lets go", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("connected") });
    refresh = async () => { throw new Error("Telegram settings not confirmed"); };
    reconcile = async () => { throw new Error("Settings unavailable"); };
    await draw();
    assert.equal(active.at(-1), true);
    assert.equal(stored(), ID);
    assert.match(now.current.error ?? "", /Refresh Settings before saving/);
    reconcile = async () => {};
    await press("tryAgain");
    assert.equal(reconciled.length, 2);
    assert.equal(active.at(-1), false);
    assert.equal(stored(), null);
  });
});

describe("one owner's setup is nobody else's", () => {
  it("stops the first owner's requests and drops a late answer when the wallet changes", async () => {
    await draw();
    const late = deferred<Response>();
    respond = async call => call.init?.method === "POST" ? late.promise : json({ available: true });
    popup = { opener: {}, location: { replace: (url: string) => navigations.push(url) }, close: () => { closed++; } } as unknown as Window;
    await press("begin");
    const oldSignal = posts()[0]!.init?.signal;
    await draw({ owner: OTHER });
    assert.equal(oldSignal?.aborted, true);
    late.resolve(json({ intent: intent(), telegramUrl: "https://t.me/MerrymenManagerBot?start=old_owner" }));
    await drain();
    assert.equal(stored(), null);
    assert.equal(now.current.telegramUrl, null);
    assert.equal(navigations.length, 0);
    assert.ok(closed >= 1);
    await press("begin");
    assert.equal(post(posts()[1]!).owner, OTHER);
  });

  it("forgets the first owner's setup when the owner changes", async () => {
    remember();
    respond = async call => param(call, "owner") === OWNER ? json({ available: true, intent: intent() }) : json({ available: true });
    await draw();
    await draw({ owner: OTHER });
    assert.equal(stored(), null);
    assert.equal(now.intent, null);
    assert.equal(active.at(-1), false);
  });

  it("stops all of it when the page is left, and makes no bot where there is one", async () => {
    await draw();
    await press("begin");
    const count = calls.length;
    await ui.render(null);
    await advance(30_000);
    assert.equal(calls.length, count);
    assert.equal(active.at(-1), false);
    localStorage.clear();
    await draw({ hasBot: true });
    assert.equal(now.phase, "has-bot");
    await press("begin");
    assert.equal(posts().length, 1, "a bot that is there is managed by the settings beside it");
  });
});

describe("how long it looks", () => {
  it("until this tab's clock runs out, and Save stays held until somebody has looked again", async () => {
    await draw();
    await press("begin");
    respond = async () => json({ available: true, intent: intent("waiting_bot", { expiresAt: 1_800_000_060_000 }) });
    await advance(60_000);
    assert.equal(now.phase, "unsure");
    const count = calls.length;
    await advance(120_000);
    assert.equal(calls.length, count);
    assert.equal(active.at(-1), true, "Telegram can have connected the bot while this browser could not read it");
  });

  it("never longer than thirty minutes, the server's own window, whatever end the server names", async () => {
    const far = Date.now() + 86_400_000;
    respond = async call => call.init?.method === "POST" ? json({ intent: intent("waiting_telegram", { expiresAt: far }), telegramUrl: START }) : json({ available: true });
    await draw();
    await press("begin");
    respond = async () => json({ available: true, intent: intent("waiting_telegram", { expiresAt: far }) });
    await advance(30 * 60_000 - 1);
    assert.notEqual(now.phase, "unsure", "still open just short of thirty minutes");
    await advance(1);
    assert.equal(now.phase, "unsure");
    assert.equal(active.at(-1), true);
    const count = calls.length;
    await advance(30_000);
    assert.equal(calls.length, count);
  });

  it("finds a bot that was connected in Telegram while it offers the yes here", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("confirm") });
    await draw();
    assert.equal(now.phase, "confirm");
    respond = async () => json({ available: true, intent: intent("connected") });
    await advance(3000);
    assert.equal(posts().length, 0, "nothing asked of the server: Telegram's own button made the connection");
    assert.equal(refreshed.length, 1);
    assert.equal(savedAs(), "merrymen_testbot");
    assert.equal(stored(), null);
    assert.equal(active.at(-1), false);
  });

  it("says that one turned down in Telegram did not finish, and forgets it", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("confirm") });
    await draw();
    respond = async () => json({ available: true, intent: intent("cancelled") });
    await advance(3000);
    assert.equal(now.phase, "ready");
    assert.equal(now.ended && now.intent?.status, "cancelled");
    assert.equal(stored(), null);
    assert.equal(reconciled.length, 0, "never said yes to here: nothing to read back");
    assert.equal(active.at(-1), false);
  });

  it("looks at once when the page comes back into view, rather than at the next turn", async () => {
    await draw();
    await press("begin");
    respond = async () => json({ available: true, intent: intent("connected") });
    const count = calls.length;
    await shown();
    assert.equal(calls.length, count + 1);
    assert.equal(refreshed.length, 1, "connected in Telegram while this tab was away");
    assert.equal(savedAs(), "merrymen_testbot");
  });

  it("asks the server about a setup it called over while asleep, and finds the bot that was connected meanwhile", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("waiting_bot", { expiresAt: 1_800_000_060_000 }) });
    await draw();
    // Asleep: the look never comes back, and this tab's own clock runs out.
    const asleep = deferred<Response>();
    respond = async () => asleep.promise;
    await advance(60_000);
    assert.equal(now.phase, "unsure");
    assert.equal(active.at(-1), true);
    assert.equal(stored(), ID, "only this tab's clock said so: the ID is kept to ask");
    respond = async () => json({ available: true, intent: intent("connected") });
    await awake();
    assert.equal(refreshed.length, 1);
    assert.equal(savedAs(), "merrymen_testbot");
    assert.equal(stored(), null);
    asleep.resolve(json({ available: true, intent: intent("waiting_bot") })); await drain();
    assert.equal(savedAs(), "merrymen_testbot", "the old look's late answer is dropped");
  });

  it("does not ask again about a setup the server itself called over", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("expired") });
    await draw();
    const count = calls.length;
    await shown();
    assert.equal(calls.length, count);
  });

  for (const staleResult of ["confirm", "error"]) {
    it(`drops an older look's ${staleResult} after a later one found the bot connected`, async () => {
      remember();
      respond = async () => json({ available: true, intent: intent("confirm") });
      await draw();
      const before = deferred<Response>();
      respond = async () => before.promise;
      await shown();
      const oldWake = calls.at(-1)!;
      respond = async () => json({ available: true, intent: intent("connected") });
      await awake();
      assert.equal(oldWake.init?.signal?.aborted, true);
      assert.equal(refreshed.length, 1);
      assert.equal(active.at(-1), false);
      before.resolve(staleResult === "confirm" ? json({ available: true, intent: intent("confirm") }) : json({ error: "old read failed" }, 503));
      await drain();
      assert.equal(savedAs(), "merrymen_testbot");
      assert.equal(now.current.error, null);
      assert.equal(stored(), null);
      assert.equal(active.at(-1), false);
    });
  }

  for (const status of ["expired", "cancelled"]) {
    it(`after this tab's clock ran out, reads Settings back before it releases Save when the server says ${status}`, async () => {
      remember();
      respond = async () => json({ available: true, intent: intent("confirm", { expiresAt: 1_800_000_060_000 }) });
      await draw();
      const asleep = deferred<Response>();
      respond = async () => asleep.promise;
      await advance(60_000);
      assert.equal(active.at(-1), true);
      assert.equal(stored(), ID);
      const readback = deferred<void>();
      reconcile = () => readback.promise;
      respond = async () => json({ available: true, intent: intent(status) });
      await press("checkSetup");
      assert.equal(reconciled.length, 1);
      assert.equal(active.at(-1), true, "what waits to be saved must wait for the settings as they are");
      readback.resolve(); await drain();
      assert.equal(active.at(-1), false);
      assert.equal(stored(), null);
      assert.equal(now.phase, "ready");
      asleep.resolve(json({ available: true, intent: intent("confirm") })); await drain();
      assert.equal(active.at(-1), false, "a late answer from before cannot open the setup again");
    });
  }

  /**
   * ONE FAILED LOOK IS NOT THE END OF THE SETUP. A 502/503 during a deploy,
   * or a fetch a phone killed in a frozen tab, used to stop every later look:
   * a bot then connected with Telegram's button was never seen, and at this
   * tab's deadline the page said the setup expired.
   */
  it("goes on looking after one that failed, and finds the bot connected in Telegram meanwhile", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("confirm", { expiresAt: 1_800_001_200_000 }) });
    await draw();
    assert.equal(now.phase, "confirm");
    respond = async () => json({ error: "deploying" }, 503);
    await advance(3000);
    assert.match(now.current.error ?? "", /isn't available right now/, "the failure is said");
    respond = async () => json({ available: true, intent: intent("connected") });
    await advance(10_000);
    assert.equal(refreshed.length, 1, "a later look finds the connection made in Telegram");
    assert.equal(savedAs(), "merrymen_testbot");
    assert.equal(now.current.error, null, "and the failure is cleared");
    assert.equal(stored(), null);
    assert.equal(posts().length, 0);
    const count = calls.length;
    await advance(21 * 60_000);
    assert.equal(savedAs(), "merrymen_testbot", "this tab's clock running out says nothing over it");
    assert.equal(calls.length, count, "nobody looks any more");
    assert.equal(active.at(-1), false);
  });

  it("waits longer while looks keep failing, rather than stopping or hammering", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("confirm", { expiresAt: 1_800_001_200_000 }) });
    await draw();
    respond = async () => json({ error: "down" }, 502);
    const reads = () => calls.filter(call => call.init?.method !== "POST").length;
    const start = reads();
    await advance(3000);
    assert.equal(reads(), start + 1);
    await advance(3000);
    assert.equal(reads(), start + 1, "not every three seconds after a failure");
    await advance(3000);
    assert.equal(reads(), start + 2, "but it looks again");
    for (let i = 0; i < 10; i++) await advance(30_000);
    assert.ok(reads() >= start + 10, "still every half minute at most");
    assert.match(now.current.error ?? "", /Couldn't check Telegram setup/);
  });

  it("looks at once on coming back into view, even after one that failed", async () => {
    remember();
    respond = async () => json({ available: true, intent: intent("confirm", { expiresAt: 1_800_001_200_000 }) });
    await draw();
    respond = async () => Promise.reject(new Error("tab frozen"));
    await advance(3000);
    assert.match(now.current.error ?? "", /Couldn't check Telegram setup/);
    respond = async () => json({ available: true, intent: intent("connected") });
    const count = calls.length;
    await shown();
    assert.equal(calls.length, count + 1, "at once, not at the next try");
    assert.equal(refreshed.length, 1);
    assert.equal(savedAs(), "merrymen_testbot");
    assert.equal(now.current.error, null);
  });
});
