/**
 * WHERE A TELEGRAM SETUP STANDS, IN THE ORDER HOME'S ONE BUTTON CHECKED IT.
 *
 * What the hook does is held by terminal/TelegramCreateBot.test.ts, through the
 * old box. This holds only the one new word it says, its phase, so that a new
 * drawing can go by it: a look that is still under way is never "ready", and a
 * setup nobody has an answer for yet is never "waiting" or "unavailable".
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import React, { act } from "react";
import { json, testDom } from "@/terminal/test-dom";
import { useTelegramCreate, type TelegramCreate, type TelegramCreateProps } from "./useTelegramCreate";

const OWNER = `0x${"1".repeat(40)}`;
const ID = "setup-1234567890";
const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
let seen: string[];
let now: TelegramCreate;
let respond: (init?: RequestInit) => Promise<Response>;
const intent = (status: string) => ({ id: ID, status, expiresAt: 1_800_000_060_000, botUsername: status === "confirm" || status === "connected" ? "merrymen_testbot" : null, botId: status === "confirm" || status === "connected" ? "1234567" : null });
const action = (init?: RequestInit) => init?.method === "POST" ? (JSON.parse(String(init.body)) as { action: string }).action : null;
const drain = () => act(async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); });
async function advance(ms: number) { await act(async () => mock.timers.tick(ms)); await drain(); }
function Bare(props: TelegramCreateProps) {
  now = useTelegramCreate(props);
  if (seen.at(-1) !== now.phase) seen.push(now.phase);
  return null;
}
const draw = (props: Partial<TelegramCreateProps> = {}) => ui.render(React.createElement(Bare, { owner: OWNER, hasBot: false, onConnected: async () => {}, onIntentMissing: async () => {}, ...props }));

beforeEach(() => {
  ui = testDom();
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_800_000_000_000 });
  ui.dom.window.open = () => null;
  seen = [];
  respond = async () => json({ available: true });
  globalThis.fetch = async (_input, init) => respond(init);
});
afterEach(async () => { await ui.close(); mock.timers.reset(); globalThis.fetch = originalFetch; });

describe("where a Telegram setup stands", () => {
  it("says who has nothing to set up before anything else", async () => {
    await draw({ owner: null });
    await drain();
    assert.equal(now.phase, "signed-out");
    await draw({ hasBot: true });
    await drain();
    assert.equal(now.phase, "has-bot");
  });

  it("checks first, then is ready or not", async () => {
    await draw();
    await drain();
    assert.deepEqual(seen, ["checking", "ready"]);
    respond = async () => json({ available: false });
    await act(async () => now.checkSetup());
    await drain();
    assert.deepEqual(seen, ["checking", "ready", "checking", "unavailable"]);
  });

  it("says a failed look has failed, and looks again on Try again", async () => {
    respond = async () => json({}, 502);
    await draw();
    await drain();
    assert.deepEqual(seen, ["checking", "failed"]);
    assert.ok(now.current.error);
    respond = async () => json({ available: true });
    await act(async () => now.tryAgain());
    await drain();
    assert.equal(now.phase, "ready");
  });

  it("waits for Telegram, offers the bot it made, and says when it is saved", async () => {
    let server = "waiting_telegram";
    respond = async init => {
      if (action(init) === "begin") return json({ intent: intent(server), telegramUrl: "https://t.me/MerrymenManagerBot?start=server_nonce" });
      if (action(init) === "confirm") { server = "connected"; return json({ intent: intent(server) }); }
      return json({ available: true, intent: intent(server) });
    };
    await draw();
    await drain();
    await act(async () => { await now.begin(); });
    assert.equal(now.phase, "waiting");
    server = "waiting_bot";
    await advance(3000);
    assert.equal(now.phase, "waiting");
    server = "confirm";
    await advance(3000);
    assert.equal(now.phase, "confirm");
    await act(async () => { await now.confirm(); });
    await drain();
    assert.equal(now.phase, "connected");
    assert.deepEqual(seen.slice(1), ["ready", "waiting", "confirm", "connected"]);
  });

  it("is unsure, not over, when this tab's own clock ran out", async () => {
    respond = async init => action(init) === "begin"
      ? json({ intent: intent("waiting_telegram"), telegramUrl: "https://t.me/MerrymenManagerBot?start=server_nonce" })
      : json({ available: true, intent: intent("waiting_telegram") });
    await draw();
    await drain();
    await act(async () => { await now.begin(); });
    await advance(60_000);
    assert.equal(now.phase, "unsure", "Telegram may have connected the bot meanwhile");
    assert.equal(now.active, true, "so Save stays held");
  });
});
