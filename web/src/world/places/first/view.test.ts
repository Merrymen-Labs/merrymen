/** Which page stands there. What was signed goes before every wish, and no wish opens a page whose question was not answered. */
import assert from "node:assert/strict";
import test from "node:test";
import type { CreatePhase } from "../../logic/useCreate";
import { NOTHING, type Asked } from "./kept";
import { BEHIND, HOOPS, momentOf, MOMENTS, viewOf, type Facts, type Moment } from "./view";

const BOX = "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", of = (o: Partial<Facts> = {}) => viewOf({ phase: "ready", busy: false, grant: null, stopped: false, waitForSigner: false, face: true, asked: null, kept: NOTHING, ...o });
const mine = { account: BOX, armed: true, backedUp: true }, made = { ...NOTHING, made: BOX.toLowerCase() }, ten = { ...NOTHING, number: 10 };

test("a stranger meets one first and connects after", () => { assert.equal(of({ phase: "signed-out" }), "meet"); for (const a of ["connect", "number", "yes", "coins", "money", "stones"] as Asked[]) assert.equal(of({ phase: "signed-out", asked: a }), "connect", a); });
test("whoever connects without having met one meets one now", () => { assert.equal(of({ face: false, asked: "number" }), "meet"); assert.equal(of({ face: false, asked: "yes", kept: ten }), "meet"); });
test("no yes without a number that can be signed", () => { assert.equal(of({ asked: "yes" }), "number"); assert.equal(of({ asked: "coins" }), "number"); assert.equal(of({ asked: "yes", kept: ten }), "yes"); assert.equal(of({ asked: "coins", kept: ten }), "coins"); assert.equal(of({ asked: "yes", kept: { ...NOTHING, number: 10, day: 5 } }), "number"); });
test("what the account says goes before what was asked", () => {
  const says: [CreatePhase, string][] = [["loading", "reading"], ["failed", "failed"], ["declined", "declined"], ["exists", "exists"], ["resume", "resume"], ["check-failed", "check-failed"], ["invalid", "invalid"], ["checking", "reading"], ["no-signer", "no-signer"]];
  for (const [phase, view] of says) for (const asked of [null, "meet", "yes", "money"] as (Asked | null)[]) assert.equal(of({ phase, asked, kept: ten }), view, `${phase} asked ${asked}`);
  assert.equal(of({ phase: "no-signer", waitForSigner: true }), "reading", "a wallet that is on its way is not a missing one"); assert.equal(of({ stopped: true, asked: "yes", kept: ten }), "stopped");
});
test("no address opens the pages after a signature when nothing was signed", () => { for (const asked of ["money", "stones"] as Asked[]) assert.equal(of({ asked, kept: ten }), "number", asked); });
test("while something is signed nothing else can be opened", () => { for (const asked of ["meet", "number", "yes", "money"] as Asked[]) { assert.equal(of({ busy: true, asked, kept: ten }), "hoops"); assert.equal(of({ busy: true, asked, grant: { ...mine, armed: false }, kept: made }), "hoops"); } });
test("signed but not taken in stays with the hoops, however the address reads", () => { for (const asked of ["money", "stones", "number"] as Asked[]) assert.equal(of({ asked, grant: { ...mine, armed: false }, kept: made }), "hoops"); });
test("the key page cannot be walked around", () => { for (const asked of ["money", "stones", "meet", "yes"] as Asked[]) assert.equal(of({ asked, grant: { ...mine, backedUp: false }, kept: made }), "key", asked); });
test("after it: money, then what is missing", () => { assert.equal(of({ grant: mine, kept: made }), "money"); assert.equal(of({ grant: mine, kept: made, asked: "stones" }), "stones"); });
test("somebody who made theirs long ago is told that they have one", () => { assert.equal(of({ grant: mine, asked: "yes", kept: ten }), "exists"); });

test("the arrow only flies forward, by the words the signing says itself", () => {
  const says = ["", "deriving your smart account…", "checking the class vault factory…", "sealing the permission grant…", "linking this wallet to your account…", "handing the grant to the worker…"]; let at: Moment = "saving"; const seen = says.map((s) => (at = momentOf(s, at, false)));
  assert.deepEqual(seen, ["saving", "writing", "writing", "signing", "linking", "handing"]); assert.equal(momentOf("deriving your smart account…", "handing", false), "handing", "nothing takes it back"); assert.equal(momentOf("something nobody wrote", "writing", false), "writing");
});
test("it lands when our service has it, and by nothing else", () => {
  for (const m of MOMENTS) { assert.equal(momentOf("", m, true), "stored"); if (m !== "stored") for (const s of ["stored", "done", "armed", "handing the grant to the worker…"]) assert.notEqual(momentOf(s, m, false), "stored", `${m}: ${s}`); }
  assert.equal(HOOPS.length, 4); assert.deepEqual(MOMENTS.filter((m) => BEHIND[m] === HOOPS.length), ["stored"], "the last hoop is behind it only when it is stored");
});
