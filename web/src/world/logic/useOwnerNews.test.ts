import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { act, createElement as h } from "react";
import type { ProposalsResponse } from "@/app/api/proposals/route";
import { deferred, json, testDom } from "@/terminal/test-dom";
import { useOwnerNews } from "./useOwnerNews";
import { useProposals } from "./useProposals";

const A = `0x${"a".repeat(40)}`, B = `0x${"b".repeat(40)}`;
const coin = (n: number, watched = false) => ({
  token: `0x${String(n).repeat(40)}`, symbol: `COIN${n}`, decimals: 18, indexLabel: "", conviction: 3, reason: "a reason", onCurve: false,
  priceUsd: 1, fdvUsd: 1, volume24hUsd: 1, buyers24h: 1, watched,
});
/** `tenant` is the login it is about; an older server names none. */
const answer = (why: string, count = 0, tenant?: string) => json({ tenant, why, covered: 0, proposals: Array.from({ length: count }, (_, n) => coin(n + 1, n === 0)) });
const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
let asked: string[];
let respond: () => Response | Promise<Response>;
let hidden: boolean;
/** What the hook says now, and what useProposals would call `left` beside it. */
let wanted: number | null;
let left: number;

beforeEach(() => {
  ui = testDom();
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_800_000_000_000 });
  asked = []; hidden = false; wanted = null; left = -1;
  respond = () => answer("ok", 3);
  Object.defineProperty(ui.dom.window.document, "hidden", { configurable: true, get: () => hidden });
  globalThis.fetch = async (input) => { asked.push(String(input)); return respond(); };
});
afterEach(async () => { await ui.close(); mock.timers.reset(); globalThis.fetch = originalFetch; });

function News({ owner, on }: { owner: string | null; on: boolean }) { wanted = useOwnerNews({ owner, on }).wanted; return null; }
function Both({ owner }: { owner: string }) { left = useProposals({ owner }).left.length; return h(News, { owner, on: true }); }
const drain = () => act(async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); });
const show = async (owner: string | null, on = true) => { await ui.render(h(News, { owner, on })); await later(0); };
/** Time passes, and what was asked is answered. */
async function later(ms: number) { await act(async () => mock.timers.tick(ms)); await drain(); }

describe("how many coins the agent asks for", () => {
  it("is as many as useProposals has left on the same answer, the ones that wait for a signature among them", async () => {
    await ui.render(h(Both, { owner: A }));
    await later(0);
    assert.equal(left, 3);
    assert.equal(wanted, 3);
    assert.deepEqual(asked, ["/api/proposals", "/api/proposals"]);
  });

  it("is asked once and then at most once a minute, also when it is switched off and on again in between", async () => {
    await show(A);
    assert.equal(asked.length, 1);
    respond = () => answer("ok", 1);
    await later(59_999);
    assert.equal(asked.length, 1);
    assert.equal(wanted, 3);
    await later(1);
    assert.equal(asked.length, 2);
    assert.equal(wanted, 1);
    for (let i = 0; i < 5; i++) { await show(A, false); await later(1_000); await show(A); }
    assert.equal(asked.length, 2, "five times off and on in five seconds");
    assert.equal(wanted, 1, "and the number stays meanwhile");
    await later(55_000);
    assert.equal(asked.length, 3, "a minute after the last one");
    await show(A, false);
    await later(600_000);
    assert.equal(asked.length, 3, "nothing while it is off");
    await show(A);
    assert.equal(asked.length, 4, "and at once when it is due");
  });

  it("does not ask again any sooner because it could not be read", async () => {
    respond = () => json({ error: "busy" }, 503);
    await show(A);
    await later(59_999);
    assert.equal(asked.length, 1);
    respond = () => answer("ok", 2);
    await later(1);
    assert.equal(wanted, 2);
  });

  it("a tab nobody looks at asks nothing, and asks when somebody looks again, if it is due", async () => {
    await show(A);
    const look = async (now: boolean) => { hidden = !now; await act(async () => { ui.dom.window.document.dispatchEvent(new ui.dom.window.Event("visibilitychange")); }); await drain(); };
    await look(false);
    await later(10_000);
    await look(true);
    assert.equal(asked.length, 1, "ten seconds ago is not long ago");
    await look(false);
    await later(300_000);
    assert.equal(asked.length, 1);
    await look(true);
    assert.equal(asked.length, 2);
  });

  it("null is not none: only an answer that knows says none", async () => {
    const never = new Promise<Response>(() => {});
    const cases: Array<[string, () => Response | Promise<Response>, number | null]> = [
      ["still on its way", () => never, null],
      ["not signed in any more", () => answer("signed-out"), null],
      ["the list could not be read", () => answer("unreadable"), null],
      ["refused", () => json({ error: "no" }, 401), null],
      ["an answer from another time", () => answer("something-new", 2), null],
      ["no list in it", () => json({ why: "ok" }), null],
      ["nothing at all", () => json(null), null],
      ["not data", () => new Response("<html>", { headers: { "content-type": "text/html" } }), null],
      ["no connection", () => { throw new TypeError("offline"); }, null],
      ["about another login, signed in from another tab", () => answer("ok", 2, B), null],
      ["none for another login", () => answer("all-covered", 0, B), null],
      ["about this login, however it is written", () => answer("ok", 2, A.toUpperCase().replace("0X", "0x")), 2],
      ["no permission yet", () => answer("no-grant"), 0],
      ["nothing it would ask for", () => answer("nothing-vetted"), 0],
      ["all of them covered already", () => answer("all-covered"), 0],
    ];
    for (const [what, response, count] of cases) {
      respond = response;
      await ui.remount(h("i"));
      await show(A);
      assert.equal(wanted, count, what);
    }
    // And a number that was read goes when the next look finds nobody to say it.
    respond = () => answer("ok", 2);
    await ui.remount(h("i"));
    await show(A);
    assert.equal(wanted, 2);
    respond = () => answer("unreadable");
    await later(60_000);
    assert.equal(wanted, null);
  });

  it("another login starts from nothing, asks at once, and never sees the count of the one before", async () => {
    const drawn: Array<{ owner: string; n: number | null }> = [];
    const Drawn = (it: { owner: string; n: number | null }) => { drawn.push(it); return null; };
    const Page = ({ owner }: { owner: string }) => h(Drawn, { owner, n: useOwnerNews({ owner, on: true }).wanted });
    await ui.render(h(Page, { owner: A }));
    await later(0);
    assert.equal(drawn.at(-1)!.n, 3);
    const late = deferred<Response>();
    respond = () => late.promise;
    await later(60_000); // A's second look is on its way.
    respond = () => answer("ok", 1);
    const before = asked.length;
    await ui.render(h(Page, { owner: B }));
    await later(0);
    assert.equal(asked.length, before + 1, "at once");
    await act(async () => { late.resolve(answer("ok", 5)); });
    await drain();
    assert.deepEqual([...new Set(drawn.filter((it) => it.owner === B).map((it) => it.n))], [null, 1]);
  });

  it("nobody signed in is asked for nothing", async () => {
    await show(null);
    await later(300_000);
    assert.deepEqual(asked, []);
    assert.equal(wanted, null);
  });
});
