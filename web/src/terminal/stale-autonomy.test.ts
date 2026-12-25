/**
 * NOT RUNNING, SAID TRUTHFULLY — AND WITHOUT COSTING ANYTHING ELSE ITS PLACE.
 *
 * An agent whose worker had stopped wore the chip it stopped with — LIVE or
 * PAPER — because `mode` is the last thing a worker said and a stopped worker
 * goes on saying it. This pins the three halves of saying so instead:
 *
 *   - the server decides "stopped" by its own clock and the watchdog's rule,
 *     never the browser's clock and never a second rule (worker-stale.ts);
 *   - the route carries that answer and the page reads it back unchanged;
 *   - the pages keep every remedy they had: a silent agent short of ETH is still
 *     told to send ETH, an expired one is still offered the renewal, and a held
 *     one is offered nothing (drawn whole in world/places/home/standing.test.ts).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { freshWithin } from "@/lib/services/agent-status";
import { ORDER_IN_FLIGHT_MS } from "@/lib/order-state";
import { ORDER_HOLD_SEC, WORKER_STALE_MARGIN_SEC, beatSeconds, notRunningNote, workerSilentSince, workerStale } from "./worker-stale";

const raw = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
/** Comments stripped — block, JSX and line — so prose about a rule never satisfies it. */
const code = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .split(/\r?\n/)
    .map((l) => l.replace(/(^|[^:])\/\/.*$/, "$1"))
    .join("\n");

const ROUTE = code(raw("../app/api/grants/route.ts"));
const SHELL = code(raw("../world/logic/useShell.ts"));
const TALK = code(raw("../world/logic/useTalk.ts"));
const TALKER = code(raw("../world/places/home/talk/talker.tsx"));
const NOW = Date.parse("2026-10-05T12:00:00Z") / 1000;
describe("the server decides when a worker has stopped, by one rule", () => {
  it("IS THE WATCHDOG'S WINDOW, NEVER SHORTER THAN ONE ORDER'S RUN, PLUS A MARGIN FOR THE MIRROR", () => {
    for (const tick of [null, 15, 60, 240, 300, 3_600]) {
      const edge = Math.max(freshWithin(tick), ORDER_IN_FLIGHT_MS / 1000) + WORKER_STALE_MARGIN_SEC;
      assert.equal(workerStale(NOW - edge, NOW, tick), false, `exactly at the edge is still fresh (tick ${tick})`);
      assert.equal(workerStale(NOW - edge - 1, NOW, tick), true, `one second past it is stopped (tick ${tick})`);
    }
  });

  it("AN AGENT WAITING ON A SLOW RECEIPT IS NOT CALLED STOPPED, however short its tick", () => {
    // Hosted, the row is written only when a tick starts, and an order in
    // flight holds the next tick back for up to ORDER_IN_FLIGHT_MS while the
    // clock beats only the FILE. The watchdog sees a live child; this must not
    // say NOT RUNNING over the trade. Six minutes is the reviewer's case: past
    // the one-minute tick's own window, inside one order's run.
    for (const tick of [15, 60]) {
      assert.ok(freshWithin(tick) + WORKER_STALE_MARGIN_SEC < 6 * 60, `the bare window is shorter than the stall (tick ${tick})`);
      assert.equal(workerStale(NOW - 6 * 60, NOW, tick), false, `six minutes on a receipt (tick ${tick})`);
      assert.equal(workerStale(NOW - ORDER_IN_FLIGHT_MS / 1000, NOW, tick), false, `a whole order's run (tick ${tick})`);
    }
    // The floor only ever widens: a long tick keeps the watchdog's own window.
    assert.equal(workerStale(NOW - freshWithin(300) - WORKER_STALE_MARGIN_SEC - 1, NOW, 300), true);
  });

  it("THE FLOOR IS THE ORDER SLOT'S OWN BOUND, stated twice and held equal", () => {
    // worker-stale.ts states it rather than importing order-state.ts, which is
    // order code the chat model's lazy path must never reach (mcp/tools/chat.test.ts).
    // worker/src/order-window.test.ts holds that figure equal to the worker's in turn.
    assert.equal(ORDER_HOLD_SEC * 1000, ORDER_IN_FLIGHT_MS);
    assert.doesNotMatch(raw("./worker-stale.ts"), /from "@\/lib\/order-state"/);
  });

  it("a longer tick earns a longer window, as the watchdog grants it", () => {
    const silence = 15 * 60;
    assert.equal(workerStale(NOW - silence, NOW, 60), true, "fifteen quiet minutes on a one-minute tick");
    assert.equal(workerStale(NOW - silence, NOW, 600), false, "is under one window on a ten-minute tick");
  });

  it("NEVER HEARD FROM IS NOT STOPPED", () => {
    // A new agent waiting for its first tick has not stopped; null leaves the
    // idle arm to say what is true of it.
    for (const beat of [null, undefined, 0, -5, Number.NaN, Infinity]) {
      assert.equal(workerStale(beat, NOW, 240), null, String(beat));
    }
  });

  it("reads a beat written in milliseconds as the same moment", () => {
    // Read as seconds, a millisecond beat is far in the future and forever
    // fresh — the exact lie this exists to remove.
    const old = NOW - 3_600;
    assert.equal(beatSeconds(old * 1000), old);
    assert.equal(workerStale(old * 1000, NOW, 240), true);
    assert.equal(workerStale(old, NOW, 240), true);
    assert.equal(workerStale((NOW - 30) * 1000, NOW, 240), false);
  });

  it("a beat ahead of this server's clock is fresh, not an error", () => {
    assert.equal(workerStale(NOW + 30, NOW, 240), false);
  });
});

describe("the page reads the server's answer back, and nothing else", () => {
  it("the last beat when the server said stale; null otherwise", () => {
    assert.equal(workerSilentSince({ workerStale: true, workerAliveAt: NOW - 900 }), NOW - 900);
    assert.equal(workerSilentSince({ workerStale: true, workerAliveAt: (NOW - 900) * 1000 }), NOW - 900);
    for (const status of [
      { workerStale: false, workerAliveAt: NOW - 900 },
      { workerStale: null, workerAliveAt: NOW - 900 },
      // An older server sends no verdict at all: described as before.
      { workerAliveAt: NOW - 900 },
      { workerStale: true, workerAliveAt: null },
      null,
      undefined,
    ]) {
      assert.equal(workerSilentSince(status), null, JSON.stringify(status));
    }
  });

  it("THE ROUTE DECLARES IT, nullable", () => {
    assert.match(ROUTE, /workerStale\?: boolean \| null;/);
  });

  it("the route judges it with its own clock, after both heartbeat sources", () => {
    const get = ROUTE.indexOf("export async function GET");
    assert.ok(get > 0, "the GET handler must exist");
    const call = ROUTE.indexOf("workerStaleOf(workerAliveAt, Math.floor(Date.now() / 1000), await tickSecondsFor(hostedTenant, wallet))", get);
    assert.ok(call > get, "GET must judge the heartbeat it read, by the server's clock and the owner's tick");
    // After the ledger branch, so the hosted heartbeat (the mirrored row) is
    // the one judged, not only the self-hosted file.
    const branch = ROUTE.indexOf("if (workerAliveAt === null)", get);
    assert.ok(branch > get && call > branch, "after the hosted heartbeat read, not before it");
    const status = ROUTE.slice(ROUTE.indexOf("const status: AgentStatus = {"));
    assert.match(status.slice(0, status.indexOf("};")), /\bworkerStale,/, "and it reaches the response");
  });

  it("the tick is read for the caller, and a failed read is the default, never the house's", () => {
    const fn = ROUTE.slice(ROUTE.indexOf("async function tickSecondsFor"));
    const body = fn.slice(0, fn.indexOf("\n}\n"));
    // The wallet's own settings (perps slice 5b): a Perps wallet's tick is not the Spot one's.
    assert.match(body, /getSettingsStore\(wallet\)\.get\(hostedTenant\)/, "hosted: this tenant's own settings, for the wallet asked about");
    assert.match(body, /catch \{\s*return null;/, "a failed read falls back to freshWithin's default");
  });

  it("the house hands the verdict the server's answer, and the talk the bare fact", () => {
    assert.match(SHELL, /workerSilentSince: workerSilentSince\(account\?\.status\)/, "the server's answer, read back");
    assert.match(SHELL, /expiresSoonDays:/, "the key's days left reach the verdict");
    // The talk's staleness is the FACT, not the verdict's word for it: once a
    // silent worker answers NOT RUNNING instead of CHECKING, the word no
    // longer means "the blocker predates the signature".
    assert.match(TALKER, /staleBlocker: o\.blockerPredatesGrant/);
    assert.doesNotMatch(SHELL + TALKER, /autonomy\.state === "checking"/);
  });
});

describe("the talk says NOT RUNNING without losing a remedy", () => {
  it("the chat is told it is not trading, beside the NOT RUNNING it is shown", () => {
    // The chat context is built from this screen's own view (chat-payload.ts),
    // and `workerStatus` there is the label. `stopped` must say the same.
    assert.match(TALK, /const notTrading = stopped \|\| recovery !== null \|\| displayedAutonomy\.state === "not-running";/);
    assert.match(TALK, /const context: ChatContext = \{[^}]*stopped: notTrading \};/);
    const chips = TALK.slice(TALK.indexOf("chatChips({"));
    assert.match(chips.slice(0, chips.indexOf("})")), /stopped: notTrading,/);
  });

  it("the note is the verdict's own sentence, and only NOT RUNNING has one", () => {
    assert.equal(notRunningNote({ state: "not-running", reason: "your agent has not reported since X" }), "Your agent has not reported since X.");
    for (const a of [
      { state: "live", reason: null },
      { state: "checking", reason: "Trading remains paused pending reconciliation." },
      { state: "not-running", reason: null },
      null,
      undefined,
    ]) {
      assert.equal(notRunningNote(a), null, JSON.stringify(a));
    }
  });

  it("an expired key is no rule of our own: the worker's field carries the worker's word", () => {
    assert.match(TALK, /displayedAutonomy\.rule === "expired"/);
    assert.doesNotMatch(TALKER, /liveBlocker: [^,]*expired/);
  });
});
