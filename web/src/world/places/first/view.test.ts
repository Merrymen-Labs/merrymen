/** Which page stands there. What was signed goes before every wish, and no wish opens a page whose question was not answered. */
import assert from "node:assert/strict";
import test from "node:test";
import type { CreatePhase } from "../../logic/useCreate";
import { askedOf, NOTHING, type Asked } from "./kept";
import { BEHIND, HOOPS, momentOf, MOMENTS, viewOf, type Facts, type Moment } from "./view";

const BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", of = (o: Partial<Facts> = {}) => viewOf({ phase: "ready", busy: false, grant: null, stopped: false, checking: false, waitForSigner: false, face: true, asked: null, kept: NOTHING, ...o });
const mine = { account: BOX, armed: true, backedUp: true, ownKey: false }, made = { ...NOTHING, made: BOX.toLowerCase() }, ten = { ...NOTHING, number: 10 };

test("a stranger meets one first and connects after", () => { assert.equal(of({ phase: "signed-out" }), "meet"); for (const a of ["connect", "number", "yes", "coins"] as Asked[]) assert.equal(of({ phase: "signed-out", asked: a }), "connect", a); });
test("whoever connects without having met one meets one now", () => { assert.equal(of({ face: false, asked: "number" }), "meet"); assert.equal(of({ face: false, asked: "yes", kept: ten }), "meet"); });
test("no yes without a number that can be signed", () => { assert.equal(of({ asked: "yes" }), "number"); assert.equal(of({ asked: "coins" }), "number"); assert.equal(of({ asked: "yes", kept: ten }), "yes"); assert.equal(of({ asked: "coins", kept: ten }), "coins"); assert.equal(of({ asked: "yes", kept: { ...NOTHING, number: 10, day: 5 } }), "number"); });
test("whoever was signed out at the bow, with everything chosen, comes back to the bow", () => { assert.equal(of({ asked: "connect", kept: ten }), "yes"); assert.equal(of({ kept: { ...ten, step: "connect" } }), "yes"); assert.equal(of({ asked: "connect" }), "number", "nothing chosen yet: that is asked first"); assert.equal(of({ asked: "connect", kept: { ...ten, list: [] } }), "coins"); assert.equal(of({ asked: "number", kept: ten }), "number", "asked for, it opens"); assert.equal(of({ asked: "connect", face: false, kept: ten }), "meet"); });
test("no yes for a list with nothing on it, too much on it, or something that could not be read again: the list opens", () => {
  const on = (o: object) => of({ asked: "yes", kept: { ...ten, ...o } }), coin = { symbol: "PEPE", address: BOX, decimals: 18 };
  assert.equal(on({ list: ["TSLA"] }), "yes"); assert.equal(on({ list: ["PEPE"], coins: [coin] }), "yes"); assert.equal(on({ list: [] }), "coins"); assert.equal(on({ list: ["TSLA"], lost: ["PEPE"] }), "coins"); assert.equal(on({ list: Array.from({ length: 11 }, (_, i) => `S${i}`) }), "coins");
  assert.equal(of({ kept: { ...ten, step: "yes", list: [] } }), "coins", "after a reload, too"); assert.equal(of({ asked: "yes", kept: { ...NOTHING, list: [] } }), "number", "the number is asked first, as ever");
});
test("what the account says goes before what was asked", () => {
  const says: [CreatePhase, string][] = [["loading", "reading"], ["failed", "failed"], ["declined", "declined"], ["exists", "exists"], ["resume", "resume"], ["check-failed", "check-failed"], ["invalid", "invalid"], ["checking", "reading"], ["no-signer", "no-signer"]];
  for (const [phase, view] of says) for (const asked of [null, "meet", "yes"] as (Asked | null)[]) assert.equal(of({ phase, asked, kept: ten }), view, `${phase} asked ${asked}`);
  assert.equal(of({ phase: "no-signer", waitForSigner: true }), "reading", "a wallet that is on its way is not a missing one"); assert.equal(of({ stopped: true, asked: "yes", kept: ten }), "stopped");
});
test("no address opens the pages after a signature", () => { for (const open of ["stones", "key", "hoops", "money", "signed", "", "YES", "look"]) assert.equal(askedOf(open), null, open); for (const open of ["meet", "connect", "number", "yes", "coins"]) assert.equal(askedOf(open), open); });
test("whether they had one is asked before anything new is made", () => { assert.equal(of({ checking: true, asked: "yes", kept: ten }), "reading"); assert.equal(of({ checking: true, stopped: true }), "stopped"); });
test("while something is signed nothing else can be opened", () => { for (const asked of ["meet", "number", "yes", "coins"] as Asked[]) { assert.equal(of({ busy: true, asked, kept: ten }), "hoops"); assert.equal(of({ busy: true, asked, grant: { ...mine, armed: false }, kept: made }), "hoops"); } });
test("signed but not taken in stays with the hoops, however the address reads", () => { for (const asked of ["meet", "yes", "number"] as Asked[]) assert.equal(of({ asked, grant: { ...mine, armed: false }, kept: made }), "hoops"); });
test("the key page cannot be walked around", () => { for (const asked of ["number", "coins", "meet", "yes"] as Asked[]) assert.equal(of({ asked, grant: { ...mine, backedUp: false }, kept: made }), "key", asked); });
test("after it: what is still missing", () => { for (const asked of [null, "meet", "yes"] as (Asked | null)[]) assert.equal(of({ grant: mine, kept: made, asked }), "stones"); });
test("a key that lies only in this browser is saved first, whenever it was made", () => { const own = { ...mine, ownKey: true, backedUp: false }; assert.equal(of({ grant: own, kept: NOTHING }), "key"); assert.equal(of({ grant: own, kept: made }), "key"); assert.equal(of({ grant: { ...own, backedUp: true }, kept: NOTHING }), "exists"); });
test("somebody who made theirs long ago is told that they have one", () => { assert.equal(of({ grant: mine, asked: "yes", kept: ten }), "exists"); });

test("the arrow only flies forward, by the words the signing says itself", () => {
  const says = ["", "deriving your smart account…", "checking the class vault factory…", "sealing the permission grant…", "linking this wallet to your account…", "handing the grant to the worker…"]; let at: Moment = "saving"; const seen = says.map((s) => (at = momentOf(s, at, false)));
  assert.deepEqual(seen, ["saving", "writing", "writing", "signing", "linking", "handing"]); assert.equal(momentOf("deriving your smart account…", "handing", false), "handing", "nothing takes it back"); assert.equal(momentOf("something nobody wrote", "writing", false), "writing");
});
test("it lands when our service has it, and by nothing else", () => {
  for (const m of MOMENTS) { assert.equal(momentOf("", m, true), "stored"); if (m !== "stored") for (const s of ["stored", "done", "armed", "handing the grant to the worker…"]) assert.notEqual(momentOf(s, m, false), "stored", `${m}: ${s}`); }
  assert.equal(HOOPS.length, 4); assert.deepEqual(MOMENTS.filter((m) => BEHIND[m] === HOOPS.length), ["stored"], "the last hoop is behind it only when it is stored");
});
