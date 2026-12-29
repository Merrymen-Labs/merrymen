/**
 * WHAT EACH PART OF THE PRACTICE PERPS DESK HAS TO SAY, as one word each.
 *
 * What the desk does and sends is held on the drawn pages, by
 * places/money/huts/perps/states.test.ts. This holds the words a drawing goes
 * by. Two of them carry money: a book the worker has not told, or that could
 * not be read, is never "empty", and neither is a record that could not be read.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import React, { act } from "react";
import { json, testDom } from "@/terminal/test-dom";
import { perpsDeskKey, usePerpsDesk, type PerpsDeskState } from "./usePerpsDesk";

type State = Parameters<typeof usePerpsDesk>[0]["state"];
const OWNER = `0x${"a".repeat(40)}`, ACCOUNT = `0x${"b".repeat(40)}`;
const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
let now: PerpsDeskState;
let chart: () => Response, activity: () => Response;
function Bare({ state }: { state: State }) { now = usePerpsDesk({ state }); return null; }

const account = (address: string | null, exists: boolean) => ({
  session: { hosted: true, address }, status: { exists, ...(exists ? { grant: { purpose: "perps", chainId: 4663, smartAccount: ACCOUNT, owner: OWNER, sessionKeyAddress: `0x${"d".repeat(40)}` } } : {}) },
}) as unknown as State["account"];
const position = { market: "BTC-PERP", side: "long", baseAmount: "0.001", entryPrice: "50000", markPrice: null, leverage: 2, marginMicro: "25000000", liqPrice: null, unrealizedMicro: null, stopTrigger: "47500", fundingMicro: null };
const book = (mode: string, positions: unknown[]) => ({ state: "ok", report: { v: 1, mode, blocker: null, venueReadAt: 1, protectAt: 1, accountIndex: null, positions, openNotionalMicro: "0", collateralMicro: "0", inTransitMicro: null, minLiqDistanceBps: null, stopsMissing: 0, incident: false } });
const said = (report: unknown) => ({ state: "ready", report }) as unknown as State["report"];
const state = (over: Partial<State>): State => ({ account: null, report: null, error: "", busy: false, refresh() {}, ...over });
const record = (over: Record<string, unknown> = {}) => json({ state: "ok", owner: OWNER, account: { smartAccount: ACCOUNT, chainId: 4663 }, market: "all", book: "paper", generatedAtMs: 1_800_000_000_000, items: [], unknownRows: 0, truncated: false, ...over });
async function desk(over: Partial<State>) {
  await ui.remount(React.createElement(Bare, { state: state(over) }));
  await act(async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); });
  return now;
}

beforeEach(() => {
  ui = testDom(); chart = () => json({ error: "No chart now." }, 503); activity = () => record();
  globalThis.fetch = async input => new URL(String(input), "https://app.example.test").pathname === "/api/perps/activity" ? activity() : chart();
});
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });

describe("the practice Perps desk, a word at a time", () => {
  it("says whose desk it is, or why it cannot", async () => {
    assert.equal((await desk({ busy: true })).phase, "checking");
    assert.equal((await desk({ error: "Your Perps wallet could not be read." })).phase, "unread");
    assert.equal((await desk({ account: account(null, false) })).phase, "signed-out");
    assert.equal((await desk({ account: account(OWNER, false) })).phase, "needs-setup");
    assert.equal((await desk({ account: account(OWNER, true) })).phase, "connected");
  });

  it("is keyed by the wallet, then by the login, so nothing of one stands over another's", () => {
    assert.equal(perpsDeskKey(state({})), "signed-out");
    assert.equal(perpsDeskKey(state({ account: account(OWNER, false) })), OWNER);
    assert.equal(perpsDeskKey(state({ account: account(OWNER, true) })), ACCOUNT);
  });

  it("never calls a book empty that was not said or not read", async () => {
    const mine = account(OWNER, true);
    const phase = async (report: State["report"]) => (await desk({ account: mine, report })).bookPhase;
    assert.equal(await phase(null), "loading");
    assert.equal(await phase(said({ state: "not-said" })), "not-said");
    assert.equal(await phase(said({ state: "unreadable" })), "unreadable");
    assert.equal(await phase(said(book("live", []))), "unreadable", "a live book is not this desk's to call empty");
    assert.equal(await phase(said(book("paper", []))), "empty");
    assert.equal(await phase(said(book("paper", [position]))), "positions");
  });

  it("never calls the record empty that was not read", async () => {
    const mine = account(OWNER, true);
    assert.equal((await desk({ account: mine })).activityPhase, "empty");
    activity = () => record({ state: "unreadable" });
    assert.equal((await desk({ account: mine })).activityPhase, "unreadable");
    activity = () => json({ error: "No." }, 500);
    assert.equal((await desk({ account: mine })).activityPhase, "failed");
    assert.equal((await desk({ account: account(OWNER, false) })).activityPhase, "loading", "nothing is read before there is a wallet");
    activity = () => record({ items: [{ id: "1", kind: "funding", market: "BTC-PERP", book: "paper", timeMs: 1_799_999_999_000, paymentMicro: "5" }] });
    assert.equal((await desk({ account: mine })).activityPhase, "items");
  });

  it("says why there is no chart", async () => {
    assert.equal((await desk({ busy: true })).chartPhase, "loading");
    assert.equal((await desk({ error: "Your Perps wallet could not be read." })).chartPhase, "unavailable");
    assert.equal((await desk({ account: account(null, false) })).chartPhase, "failed");
    chart = () => json({ state: "ok", owner: OWNER, account: null, market: "BTC-PERP", book: "paper", window: "24h", generatedAtMs: 1_800_000_000_000, candles: { state: "none", bars: [], gaps: [], stale: false, asOfMs: null }, entries: [], unknownFills: 0, truncated: false });
    assert.equal((await desk({ account: account(null, false) })).chartPhase, "shown");
  });

  it("asking opens the review of exactly that, and sends nothing", async () => {
    const mine = account(OWNER, true), sent: string[] = [];
    const read = globalThis.fetch;
    globalThis.fetch = async (input, init) => { if (init?.method === "POST") sent.push(String(input)); return read(input, init); };
    await desk({ account: mine, report: said(book("paper", [position])) });
    const ask = async (press: () => void) => { await act(async () => press()); return now.review?.action; };
    assert.deepEqual(await ask(() => now.askClose("BTC-PERP")), { kind: "close", market: "BTC-PERP" });
    assert.deepEqual(await ask(() => now.askCloseAll()), { kind: "close-all", unread: false });
    assert.deepEqual(await ask(() => now.askReset()), { kind: "reset" });
    assert.equal(now.review?.account, mine, "the wallet that was reviewed, not whichever comes later");
    assert.equal(await ask(() => now.cancelReview()), undefined);
    await desk({ account: mine, report: said({ state: "unreadable" }) });
    assert.deepEqual(await ask(() => now.askCloseAll()), { kind: "close-all", unread: true }, "closing all says when the book is not known");
    assert.deepEqual(sent, []);
  });
});
