/**
 * WHICH PICTURE THE X SECTION IS DUE, said by useXPosting as one word.
 *
 * places/settings/x-posting.test.ts holds everything it does and says, on the
 * page an owner sees. This holds the phases a drawing goes by, in the order they
 * are checked: an account nobody is signed in for, or that cannot be named, never
 * reads "ready", because "ready" is where the switch is.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement } from "react";
import { json, testDom } from "@/terminal/test-dom";
import { useXPosting, type XPostingProps, type XPostingState } from "./useXPosting";

const OWNER = `0x${"1".repeat(40)}`;
const connected = {
  available: true, connected: true, username: "robin_trades", xUserId: "2244994945", status: "ok", postingEnabled: false,
  prefs: { buys: true, casual: true, perDay: null }, perDayMax: 3, replyEnabled: false, repliesAvailable: false, repliesActive: false,
  upcoming: [], recent: [],
};
const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
let now: XPostingState;
let answer: () => Response;
function Bare(props: XPostingProps) { now = useXPosting(props); return null; }
async function phase(account: unknown, props: Partial<XPostingProps> = {}, status = 200) {
  answer = () => json(account, status);
  await ui.remount(createElement(Bare, { owner: OWNER, hosted: true, ...props }));
  await act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
  return now.phase;
}

beforeEach(() => { ui = testDom(); globalThis.fetch = async () => answer(); });
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });

describe("which picture the X section is due", () => {
  it("nothing at all off the hosted server, or before it is known which this is", async () => {
    assert.equal(await phase(connected, { hosted: false }), "off");
    assert.equal(await phase(connected, { hosted: null }), "off");
  });

  it("signed out wins over what was read: with no owner to send, there is nothing to press", async () => {
    assert.equal(await phase(connected, { owner: null }), "signed-out");
    assert.equal(await phase({ error: "Sign in to change this." }, {}, 401), "signed-out");
  });

  it("an answer it cannot read is failed, never not-connected", async () => {
    assert.equal(await phase({ connected: false }), "failed");
    assert.equal(await phase({}, {}, 502), "failed");
  });

  it("nothing connected: something to start, or not", async () => {
    const none = { ...connected, connected: false, username: null, xUserId: null, status: null };
    assert.equal(await phase(none), "not-connected");
    assert.equal(await phase({ ...none, available: false }), "unavailable");
  });

  it("connected but not nameable is its own picture, before anything about the connection's health", async () => {
    assert.equal(await phase({ ...connected, username: null }), "unnamed");
    assert.equal(await phase({ ...connected, username: "not a handle!" }), "unnamed");
    assert.equal(await phase({ ...connected, xUserId: null }), "unnamed");
    assert.equal(await phase({ ...connected, xUserId: null, status: "revoked" }), "unnamed");
  });

  it("then revoked, then ready", async () => {
    assert.equal(await phase({ ...connected, status: "revoked" }), "revoked");
    assert.equal(await phase({ ...connected, status: null }), "revoked");
    assert.equal(await phase(connected), "ready");
  });
});
