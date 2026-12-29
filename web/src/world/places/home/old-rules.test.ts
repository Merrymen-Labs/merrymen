/**
 * THE APP CHANGED, A PERMISSION DID NOT. A signature stays what it was on the day it was made. After an update of the rules
 * an agent goes on looking well and can't make the trade its owner waits for, and nothing else says so before the first
 * refusal. Three signatures were once spent before anybody thought of it.
 *
 * It used to be a question over every page, once for each login and update, and a line that stayed. Now it is the note under
 * Home's sentence: said at every visit, and not to be put away while it is so. What signing again costs and which key it
 * takes stands on the page it leads to, before the bow (places/money/permission.test.ts); who is told at all is one rule
 * (terminal/resign-prompt-state.test.ts), and which note comes first another (logic/note.test.ts).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act } from "react";
import { WALL_CHANGED_AT } from "@merrymen/core";
import { GRANT, MIN, open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HOME } from "./words";

const say = sayOf(HOME), TOLD = say("nOldRules", { renew: say("renew") }), signed = (grantedAt: number | null, status: Record<string, unknown> = {}): Server => ({ status: { grant: { ...GRANT, grantedAt }, ...status } }), OLD = WALL_CHANGED_AT - 86_400;
type Page = Awaited<ReturnType<typeof open>>;
const at = async (server: Server, look: (p: Page) => void | Promise<void>, o: Parameters<typeof open>[2] = {}) => { const p = await open("/home", server, o); try { await look(p); } finally { await p.done(); } };
/** Somebody comes back to the tab after a while, and the page reads again. */
const looksAgain = async (p: Page) => { p.later(2 * MIN); await act(async () => { p.dom.window.document.dispatchEvent(new p.dom.window.Event("visibilitychange")); }); await p.settle(); };
/** What this browser wrote down, for the next visit to begin with. */
const kept = (p: Page) => Object.entries(p.dom.window.localStorage) as [string, string][];

describe("a permission that was signed before the last change of the rules", () => {
  for (const wide of [false, true]) it(`is told at Home, ${wide ? "wide" : "on a phone"}, and again at the next visit: it can't be put away while it is so`, async () => {
    let was: [string, string][] = [];
    for (const visit of [1, 2]) await at(signed(OLD), (p) => { assert.ok(p.hill().includes(TOLD), `visit ${visit}: ${p.hill()}`); assert.equal(p.find(say("nAway")), null, "nothing here closes it"); was = kept(p); }, { wide, before: (w) => { for (const [k, v] of was) w.localStorage.setItem(k, v); } });
  });

  it("the word leads to the one place that signs, by a page that is loaded afresh: the rules are in the page itself, and one that was open since before the update would sign the old ones again", () => at(signed(OLD), async (p) => {
    await p.tap(say("renew")); assert.deepEqual(p.left, ["/grant#resign"]); assert.deepEqual(p.asked(), [], "and nobody was asked for anything on the way");
  }));

  it("falls silent as soon as the new one is there", () => at(signed(OLD), async (p) => { assert.ok(p.hill().includes(TOLD)); p.now(signed(WALL_CHANGED_AT + 1)); await looksAgain(p); assert.ok(!p.hill().includes(TOLD), p.hill()); }));
});

describe("who is left alone", () => {
  it("whoever signed after it", () => at(signed(WALL_CHANGED_AT), (p) => assert.ok(!p.hill().includes(TOLD), p.hill())));
  // A date that did not arrive is not a permission from 1970, and nobody's agent is not an old one.
  it("whoever's date nobody could read", async () => { for (const none of [null, 0]) await at(signed(none), (p) => assert.ok(!p.hill().includes(TOLD), `${none}: ${p.hill()}`)); });
  it("whoever has no agent, and whoever we haven't read yet", async () => { for (const server of [{ status: { exists: false } }, { status: null }, { session: { hosted: true, address: null } }] as Server[]) await at(server, (p) => assert.ok(!p.text().includes(TOLD), JSON.stringify(server))); });
  it("whoever is asked for a signature already, for a better reason", () => at(signed(OLD, { mode: "idle", liveBlocker: "dead-policy" }), (p) => { assert.ok(p.hill().includes(say("old")), p.hill()); assert.ok(!p.hill().includes(TOLD), p.hill()); }));
});
