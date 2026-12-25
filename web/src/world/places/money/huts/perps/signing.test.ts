/**
 * A PERPS PERMISSION IS MADE, RENEWED, SWITCHED ON AGAIN AND STOPPED, on the drawn pages and with the hooks as they are.
 *
 * The order of the steps is the safety of it. What can refuse is asked first; the way back is kept before the old one is
 * stopped; the old one is ended before the new one is signed; and a stop pressed anywhere in this tab voids whatever was
 * under way. A stop is sent once, belongs to the login that read the question, and is never said to have worked before
 * the server said so.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CAPS, facts, grant, later, OTHER, server, wide } from "./stand-in-signing";
import { act } from "react";
import type { Grant } from "@/lib/session";
import { tap } from "../../../../kit/test-hand";
import { resetStopFenceForTest } from "../../../../logic/useStopAll";
import { privy } from "../../stand-in-privy";
import { HUT, json, ME, open, type Opening, type Page } from "../stand-in";

const PERMIT = "/grant?wallet=perps", STOPS = "/perps#stop-all", MAKE = "Create Perps wallet", RENEW = "Renew Perps permission", AGAIN = "Try to switch it on again", STOP = "Stop all of mine", NOW = "Stop all now", MONTH = "Make it a month", ON = "Permission activated";
const ACCEPTED = "Stop request accepted for Spot, Perps and Solana.", RACED = "If that reached the server after the stop, the permission is active";
type Facts = Partial<Omit<typeof facts, "reset">>;
const page = async (is: Facts, look: (p: Page) => void | Promise<void>, { at = PERMIT, wallet = ME, ...o }: Opening & { at?: string; wallet?: string | null } = {}) => {
  facts.reset(); resetStopFenceForTest(); Object.assign(facts, is); privy.set({ wallet });
  const p = await open(at, { ...o, server: server(o.server) }); try { await look(p); } finally { await p.done(); }
};
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const bow = (p: Page, words: string) => [...p.container.querySelectorAll<HTMLElement>(".mw-bow")].find((b) => b.textContent?.trim() === words) ?? null;
const tick = (p: Page) => p.tap(/^I (understand this is simulated trading|want to replace this Perps permission)/);
const signs = async (p: Page, words: string) => { await tick(p); await p.draw(words); };
/** The first press: it opens the question. On the permission page the way to it is folded away. */
const ask = async (p: Page) => { if (!p.container.querySelector(".hut-stopall")) await p.tap(STOP); const b = [...p.container.querySelectorAll<HTMLElement>(".hut-stopall button")].find((e) => e.textContent?.trim() === STOP); assert.ok(b, p.text()); await tap(p.dom, b); await p.settle(); };
const stop = async (p: Page) => { await ask(p); await p.tap(NOW); };
const kills = (p: Page) => p.asks().filter((a) => a.method === "DELETE" && a.url === "/api/grants");
/** Whatever arms a permission, or touches the one there is. */
const armed = () => facts.did.filter((d) => /^(trial|stop|end .*|sign|again|handed over)$/.test(d));
/** The server takes its time; `go` lets the answer come. */
const slowly = () => { const w = later(), answer = facts.kill; facts.kill = () => w.wait.then(() => answer()); return w; };
const go = async (p: Page, w: { go: () => void }) => { await act(async () => w.go()); await p.settle(); };
const saved = (): Facts => ({ active: grant(), here: grant() }), unarmed = (): Facts => ({ active: null, here: grant() });

describe("making one", () => {
  it("opens on a month and the small limits, and signs exactly those, once the box is ticked", () => page({}, async (p) => {
    has(p, "Make a Perps wallet?", "$25", "$100", "48", "10%", "30 days"); assert.equal(p.find(MONTH), null, "nothing to change from"); await p.draw(MAKE); assert.deepEqual(facts.did, [], "not without the box");
    await signs(p, MAKE); assert.deepEqual(facts.signed, [{ purpose: "perps", caps: { ...CAPS, expiryDays: 30 }, account: undefined, from: undefined }]); has(p, ON); assert.deepEqual(armed(), ["sign"], "a first one stops and ends nothing");
  }));
  it("who is signed in is asked once more after the signature, before anything is kept or handed over", () => { const s = later(); return page({ signing: s.wait }, async (p) => {
    await signs(p, MAKE); assert.ok(facts.did.includes("sign")); facts.who = OTHER; await go(p, s); assert.deepEqual([facts.here, facts.active], [null, null]); has(p, "account changed"); hasNot(p, ON);
  }); });
  it("another login's one in the archive doesn't stand in its way, and is left alone", () => page({ kept: [grant({ owner: OTHER })] }, async (p) => { await signs(p, MAKE); has(p, ON); assert.deepEqual(facts.kept.map((g) => g.owner), [OTHER]); }));
  it("one in this browser that this login can't verify is not replaced: nothing was signed, and whose it may be is said", () => page({ here: grant({ owner: OTHER }) }, async (p) => { await signs(p, MAKE); assert.deepEqual(armed(), []); has(p, "could not verify", "Nothing was stopped or signed", "sign in with that login"); assert.equal(facts.here?.owner, OTHER); }));
});

describe("renewing one", () => {
  const ORDER = ["offered", "trial", "offered", "keep the way back", "mark the old one", "stop", "sign", "offered"];
  it("asks what can refuse first, keeps the way back, stops, and only then signs", () => page(saved(), async (p) => { await signs(p, RENEW); assert.deepEqual(facts.did, ORDER); assert.deepEqual(facts.stopped, [["perps", ME, HUT, grant().sessionKeyAddress]]); has(p, ON); }));
  it("one that could spend on the chain is ended there as well, and the new one counts from what the chain confirmed", () => page({ active: wide(), here: wide() }, async (p) => {
    await signs(p, RENEW); assert.deepEqual(facts.did, ["offered", "trial", "fee", "offered", "keep the way back", "mark the old one", "stop", `end perps ${HUT} by ${ME}`, "sign", "offered"]); assert.deepEqual(facts.signed, [{ purpose: "perps", caps: CAPS, account: HUT, from: 1 }]);
  }));
  it("one that only the server knows of is stopped and replaced by its owner", () => page({ active: grant({ binding: { version: "privy-did-owner-v1" } }) }, async (p) => { await signs(p, RENEW); assert.deepEqual(armed(), ["trial", "stop", "sign"]); has(p, ON); }));
  it("with another wallet than the owner's nothing is stopped", () => page({ active: grant({ binding: { version: "privy-did-owner-v1" } }) }, async (p) => { await signs(p, RENEW); assert.deepEqual(facts.did, ["offered"]); has(p, "protected signing wallet for this account"); }, { wallet: OTHER }));
  it("where practice is switched off it is refused before any stop, note or signature", () => page({ ...saved(), gate: false }, async (p) => { await signs(p, RENEW); assert.deepEqual(facts.did, ["offered"]); has(p, "Paper is off"); }));
  it("another login while it is tried out: nothing is stopped or signed", () => { const t = later(); return page({ ...saved(), trial: t.wait }, async (p) => { await signs(p, RENEW); assert.deepEqual(facts.did, ["offered", "trial"]); facts.who = OTHER; await go(p, t); assert.deepEqual(armed(), ["trial"]); }); });
  it("the page closed while the stop is on its way: nothing is ended or signed after it", () => { const s = later(); return page({ active: wide(), here: wide(), stopping: s.wait }, async (p) => { await signs(p, RENEW); assert.ok(facts.did.includes("stop")); await p.render(null); await go(p, s); assert.deepEqual(armed(), ["trial", "stop"]); }); });
  it("another wallet meanwhile, also when the first one comes back: nothing is ended or signed", () => { const s = later(); return page({ active: wide(), here: wide(), stopping: s.wait }, async (p) => {
    await signs(p, RENEW); assert.ok(facts.did.includes("stop")); for (const wallet of [OTHER, ME]) { await act(async () => privy.set({ wallet })); await p.settle(); } await go(p, s); assert.deepEqual(armed(), ["trial", "stop"]);
  }); });
  it("nobody walks away from a signature by accident: the gold words stay where they are, and why is said", () => { const s = later(); return page({ ...saved(), stopping: s.wait }, async (p) => {
    await signs(p, RENEW); await p.tap("Back to Perps"); await p.tap("Get money out of Perps"); assert.equal(p.dom.window.location.pathname, "/grant"); await go(p, s); assert.deepEqual(facts.did, ORDER); await p.tap("Back to Perps"); assert.equal(p.dom.window.location.pathname, "/perps");
  }); });

  /** Offered and never done: the renewal of a week opens on that week, and the month is one touch that changes a number. */
  it("a week is offered the month, with why; a month isn't", async () => {
    await page(saved(), (p) => { has(p, "7 days", "a 7-day permission never opens one"); assert.ok(p.find(MONTH)); });
    const month = grant({ caps: { ...CAPS, expiryDays: 30 } }); await page({ active: month, here: month }, (p) => { has(p, "30 days"); assert.equal(p.find(MONTH), null); });
  });
  it("the month changes that number and no other, and needs the same box and the same bow", () => page(saved(), async (p) => {
    await p.tap(MONTH); has(p, "30 days", "This renewal runs 30 days instead of 7."); assert.equal(p.find(MONTH), null); assert.deepEqual(facts.did, [], "choosing asks for nothing"); await p.draw(RENEW); assert.deepEqual(facts.did, [], "not without the box");
    await signs(p, RENEW); assert.deepEqual(facts.did, ORDER); assert.deepEqual(facts.signed, [{ purpose: "perps", caps: { ...CAPS, expiryDays: 30 }, account: HUT, from: undefined }]);
  }));
});

describe("switching a saved one on again", () => {
  it("is offered where the server has none, and hands over the very one that was signed", async () => {
    await page(saved(), (p) => assert.equal(p.find(AGAIN), null));
    await page(unarmed(), async (p) => { has(p, "It is signed and saved here, but the server doesn't have it yet."); await p.tap(AGAIN); assert.deepEqual(armed(), ["again", "handed over"]); assert.deepEqual(facts.signed, []); has(p, "Permission activated. Its settings are unchanged."); });
  });
});

describe("stopping everything this login runs", () => {
  it("one question that says for whom and what goes, one press, sent once however often it is touched; and the answer outlives the wallet it stopped", () => page(saved(), async (p) => {
    const w = slowly(); await ask(p); has(p, "Signed in as", "3f5C", "Spot, Perps and Solana for this login will stop managing positions.", "agent memory are removed", "does not close or sell positions, withdraw assets, or revoke permissions on-chain"); assert.equal(p.asks().length, 0);
    const b = p.find(NOW)!; await act(async () => { b.click(); b.click(); }); await p.settle(); assert.equal(p.asks().length, 1); hasNot(p, ACCEPTED); await go(p, w);
    assert.deepEqual(kills(p).map((k) => k.body), [{ purpose: "delete-agent", expectedTenant: ME }]); for (const c of ["clear spot", "clear perps"]) assert.ok(facts.did.includes(c), c); has(p, ACCEPTED); assert.equal(p.asks().length, 1);
  }, { at: STOPS }));
  it("needs no Perps on this server, on the permission page too", () => page({ ...saved(), gate: false }, async (p) => { await stop(p); assert.equal(kills(p).length, 1); assert.ok(!facts.did.includes("offered")); has(p, ACCEPTED); }, { perps: false }));
  it("on an install of one's own it names no login, and promises that nothing remembered is deleted", () => page({ ...saved(), hosted: false }, async (p) => { has(p, "local agent history is kept"); hasNot(p, "agent memory"); await stop(p); assert.deepEqual(kills(p).map((k) => k.body), [{ purpose: "delete-agent" }]); }, { at: STOPS }));
  it("a lost answer is said, never sent again, and what this browser keeps stays", () => page({ ...saved(), kill: () => { throw new TypeError("lost"); } }, async (p) => { await stop(p); await p.later(60_000); assert.equal(kills(p).length, 1); has(p, "was not received", "Check your agents before asking again."); hasNot(p, ACCEPTED); assert.ok(!facts.did.some((d) => d.startsWith("clear"))); assert.ok(facts.here); }, { at: STOPS }));
  it("half a stop is said in the server's words, and empties nothing", () => page({ ...saved(), kill: () => json({ error: "Kill incomplete: your Robinhood Chain agent is stopped, but your Perps permission was not stopped. Try the kill again.", ownerFacing: true, solana: "stopped", perps: "not-stopped" }, 503) }, async (p) => { await stop(p); has(p, "Kill incomplete: your Robinhood Chain agent is stopped, but your Perps permission was not stopped. Try the kill again."); assert.ok(!facts.did.some((d) => d.startsWith("clear"))); }, { at: STOPS }));
  it("another login after the question: it closes, and nothing is sent", () => page(saved(), async (p) => { await ask(p); assert.ok(p.find(NOW)); facts.who = OTHER; facts.active = null; await p.later(30_000); assert.equal(p.find(NOW), null); assert.equal(kills(p).length, 0); }, { at: STOPS }));
  it("a permission nobody can read doesn't take it away: it asks by itself who is signed in", () => page({ ...saved(), unread: true }, async (p) => { await stop(p); assert.deepEqual(kills(p).map((k) => k.body), [{ purpose: "delete-agent", expectedTenant: ME }]); has(p, ACCEPTED); }, { at: STOPS }));
  it("asked for by itself, a refusal reads the login again, and the next question names the new one", () => page({ ...saved(), unread: true }, async (p) => {
    await ask(p); has(p, "3f5C"); facts.who = OTHER; facts.kill = () => json({ error: "The signed-in account changed. Check the account before stopping it." }, 409); await p.tap(NOW); has(p, "The signed-in account changed."); await ask(p); has(p, "cccccccc"); hasNot(p, "3f5C");
  }, { at: STOPS }));
  it("one copy that can't be emptied doesn't keep the other, and is named", () => page({ ...saved(), stuck: "spot" }, async (p) => { await stop(p); assert.ok(facts.did.includes("clear perps")); assert.equal(facts.here, null); has(p, "This browser's saved spot permission could not be cleared"); }));
});

describe("what a stop does to the permission page", () => {
  it("the stopped one is not offered again, and a new one can be made in this browser", () => page(unarmed(), async (p) => {
    assert.ok(p.find(AGAIN)); await stop(p); assert.equal(facts.here, null); assert.equal(facts.kept.length, 1); assert.equal(p.find(AGAIN), null); await signs(p, MAKE); assert.deepEqual(armed(), ["sign"]); has(p, ON);
  }));
  it("also not when this browser could not empty its place", () => page({ ...unarmed(), stuck: "perps" }, async (p) => { await stop(p); assert.ok(facts.here, "the copy was kept"); has(p, "saved perps permission could not be cleared"); assert.equal(p.find(AGAIN), null); }));
  it("nor when the answer was lost; it can still be renewed, because a new key replaces it", () => page({ ...unarmed(), kill: () => { throw new TypeError("lost"); } }, async (p) => { await stop(p); has(p, "was not received"); assert.ok(facts.here, "a lost answer empties nothing"); assert.equal(p.find(AGAIN), null); await signs(p, RENEW); assert.deepEqual(armed(), ["trial", "stop", "sign"]); }));
  it("nor after the page was loaded anew: this browser's journal knows it", async () => {
    await page({ ...unarmed(), kill: () => { throw new TypeError("lost"); } }, (p) => stop(p)); const { journal } = facts; assert.ok(journal.has(grant().sessionKeyAddress));
    await page({ ...unarmed(), journal, journalRead: true }, (p) => { has(p, "Its permission lasts until"); assert.equal(p.find(AGAIN), null); });
  });
  it("one that is being made is void from the press: before the answer, with it, and after a lost one", async () => {
    for (const how of ["answered", "before", "lost"]) { const s = later(); await page({ signing: s.wait }, async (p) => {
      if (how === "lost") facts.kill = () => { throw new TypeError("lost"); }; const w = how === "before" ? slowly() : null;
      await signs(p, MAKE); assert.ok(facts.did.includes("sign")); await stop(p); assert.equal(kills(p).length, 1, how); await go(p, s); assert.deepEqual([facts.here, facts.active], [null, null], how); hasNot(p, ON);
      if (w) await go(p, w); has(p, how === "lost" ? "was not received" : ACCEPTED); hasNot(p, ON, /* nothing was handed over, so there is nothing to warn of */ RACED);
    }); }
  });
  it("one that was just handed over is called out, not hidden", () => { const s = later(); return page({ saved: s.wait, kill: () => json({ ok: true }) }, async (p) => { await signs(p, MAKE); await stop(p); await go(p, s); has(p, RACED); hasNot(p, ON); }); });
  it("while the answer is on its way nothing begins, and nothing lives through it; afterwards a new one can be made", () => page(unarmed(), async (p) => {
    const w = slowly(); await tick(p); assert.ok(p.find(AGAIN)); await stop(p); assert.equal(kills(p).length, 1); has(p, "A stop is waiting for its answer. Creating, renewing and activating a permission resume when it arrives."); assert.equal(p.find(AGAIN), null, "the one that is being stopped"); await p.draw(RENEW); assert.deepEqual(armed(), []);
    await go(p, w); has(p, ACCEPTED); assert.equal(p.find(AGAIN), null); await signs(p, MAKE); assert.deepEqual(armed(), ["sign"]); has(p, ON);
  }));
  it("switching on that began before is void before it is handed over", () => { const c = later(); return page({ ...unarmed(), confirming: c.wait }, async (p) => { const w = slowly(); await p.tap(AGAIN); assert.deepEqual(armed(), ["again"]); await stop(p); await go(p, c); assert.deepEqual(armed(), ["again"], "sent while the stop was on its way"); await go(p, w); assert.deepEqual(armed(), ["again"]); hasNot(p, ON, RACED); }); });
  it("and on its way to the server it is called out, and never said to be worth another try", () => { const h = later(); return page({ ...unarmed(), handing: h.wait }, async (p) => { await p.tap(AGAIN); await stop(p); await go(p, h); assert.deepEqual(armed(), ["again"]); has(p, RACED); hasNot(p, "try re-arming"); }); });
  it("a page that is drawn anew while it is on its way offers the same nothing, and then says the answer", () => page(unarmed(), async (p) => {
    const w = slowly(); await stop(p); await p.go("/perps"); await p.go(PERMIT); await tick(p); assert.equal(p.find(AGAIN), null); await p.draw(RENEW); assert.deepEqual(armed(), []); await go(p, w); has(p, ACCEPTED); assert.ok(bow(p, MAKE), "what this browser kept is gone, and the page read that"); assert.equal(bow(p, RENEW), null);
  }));
  it("pressed on another page it holds here too, and names this browser's key before any answer", () => page(unarmed(), async (p) => {
    const w = slowly(); await stop(p); assert.ok(facts.did.includes(`journal ${grant().sessionKeyAddress}`)); await p.go(PERMIT); await tick(p); has(p, "A stop is waiting for its answer."); assert.equal(p.find(AGAIN), null); await p.draw(RENEW); assert.deepEqual(armed(), []); await go(p, w); has(p, ACCEPTED);
  }, { at: STOPS }));
  it("confirmed from another page, this one reads the account again", () => page(saved(), async (p) => { const w = slowly(); await stop(p); await p.go(PERMIT); assert.ok(bow(p, RENEW)); await go(p, w); assert.ok(bow(p, MAKE), "the stopped one still stands there to be renewed"); }, { at: STOPS }));
  it("every key it could see is written down at the press: the one shown and this browser's own", () => { const newer = grant({ sessionKeyAddress: `0x${"e".repeat(40)}`, grantedAt: 20 }); return page({ active: newer, here: grant() }, async (p) => {
    const w = later(); facts.kill = () => w.wait.then(() => { throw new TypeError("lost"); }); assert.equal(p.find(AGAIN), null); await stop(p); for (const g of [newer, grant()]) assert.ok(facts.did.includes(`journal ${g.sessionKeyAddress}`), "a closed tab may come next"); await go(p, w); has(p, "was not received");
    // The stop did land. The next look finds nothing active, and the older one of this browser is the saved one again.
    facts.active = null; await p.go("/perps"); await p.go(PERMIT); assert.ok(bow(p, RENEW)); assert.equal(p.find(AGAIN), null, "the older one is offered");
  }); });
  it("one that another tab saved meanwhile is written down before it is put away", () => { const other = grant({ sessionKeyAddress: `0x${"f".repeat(40)}` }); return page(unarmed(), async (p) => {
    const w = slowly(); await stop(p); facts.here = other; await go(p, w); const at = facts.did.indexOf(`journal ${other.sessionKeyAddress}`); assert.ok(at >= 0 && at < facts.did.indexOf("clear perps"), facts.did.join()); assert.ok(facts.kept.some((g: Grant) => g.sessionKeyAddress === other.sessionKeyAddress));
  }); });
});

describe("whose answer it is", () => {
  it("whoever sent it reads it: until it is there no word leads away", async () => { for (const at of [STOPS, PERMIT]) await page(saved(), async (p) => {
    const w = slowly(), from = p.dom.window.location.href, away = at === STOPS ? "Back" : "Back to Perps"; facts.kill = () => w.wait.then(() => json({ error: "Kill incomplete: Perps is still running." }, 503)); await stop(p); await p.tap(away); assert.equal(p.dom.window.location.href, from); await go(p, w); has(p, "Kill incomplete: Perps is still running."); await p.tap(away); assert.equal(p.dom.window.location.pathname + p.dom.window.location.hash, "/perps");
  }, { at }); });
  it("no page that was opened after it says it, nor one after a new permission was made", () => page(unarmed(), async (p) => { await stop(p); has(p, ACCEPTED); await signs(p, MAKE); has(p, ON); await p.go(STOPS); hasNot(p, ACCEPTED); await p.go(PERMIT); await p.tap(STOP); hasNot(p, ACCEPTED); }));
  it("another login that came while it was on its way never reads it, and can stop its own", () => page(saved(), async (p) => {
    const w = slowly(); await stop(p); facts.who = OTHER; await p.become({ account: { session: { hosted: true, address: OTHER } }, shell: { epoch: 1 } } as never); await go(p, w); hasNot(p, ACCEPTED, "3f5C"); assert.ok(p.find(STOP));
  }, { at: STOPS }));
  it("another login finds no typed limit, no tick and no message of the one before", () => page({}, async (p) => {
    await signs(p, MAKE); has(p, ON); await p.tap("At most for one trade: $25"); await p.tap("$50"); has(p, "$50 at most for a trade"); facts.who = OTHER; facts.active = facts.here = null; await act(async () => privy.set({ wallet: OTHER })); await p.become({ account: { session: { hosted: true, address: OTHER } }, shell: { epoch: 1 } } as never); has(p, "Make a Perps wallet?", "$25 at most for a trade"); hasNot(p, ON); await p.draw(MAKE); assert.equal(facts.signed.length, 1, "their tick is not this one's");
  }));
});
