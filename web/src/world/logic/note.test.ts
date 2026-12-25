import assert from "node:assert/strict";
import test from "node:test";
import { movedBetween, notesOf, warningOf, type NoteFacts, type Put } from "./note";
import type { Kind } from "./sentence";

const NOW = Date.UTC(2027, 0, 23, 14, 0), quiet: NoteFacts = { sentence: "bought", outage: null, held: false, notice: null, sent: null, waiting: null, short: null, endsIn: null, oldRules: false, wanted: null, lock: null, energyBackAt: null, warning: null, missed: 0, moved: null, telegram: null, nameless: null, fresh: null };
const all: NoteFacts = { ...quiet, outage: { nextAt: NOW + 9000, lastOkAt: NOW - 60_000, unreachable: true, failed: { account: true, market: true } }, notice: { it: { title: "Slow today", updatedAt: "2027-01-23T10:00:00Z" } as never, revision: "r1" }, sent: { key: "9:pending", atMs: NOW } as never, endsIn: 2, wanted: 2, lock: { need: 100_000, have: 5 }, energyBackAt: NOW + 1000, warning: { text: "A price was old.", atMs: NOW - 1000 }, missed: 3, moved: { usd: 50, way: "in", atMs: NOW }, telegram: "link", nameless: "robin", fresh: "2027" };
const kinds = (f: Partial<NoteFacts>, away?: Set<string>) => notesOf({ ...quiet, ...f }, NOW, away).map((n) => n.kind);

test("one line, and what costs money or stops trading goes first", () => {
  assert.deepEqual(kinds({}), []);
  assert.deepEqual(kinds(all), ["unreached", "notice", "sent", "ending", "wanted", "lock", "energy", "warning", "new", "missed", "came", "name", "telegram"]);
  assert.deepEqual(kinds({ ...all, moved: { usd: 9, way: "out", atMs: NOW } }).slice(0, 2), ["unreached", "left"], "money that left is not hidden behind news");
});
test("the permission is never mentioned twice, and a person in trouble is offered nothing extra", () => {
  assert.deepEqual(kinds({ endsIn: 2, oldRules: true }), ["ending"]); assert.deepEqual(kinds({ oldRules: true }), ["old-rules"]);
  for (const sentence of ["ended", "old", "chain", "wide", "picked", "stopping", "stopped"] as Kind[]) assert.deepEqual(kinds({ sentence, endsIn: 1, oldRules: true }), [], sentence);
  for (const sentence of ["check", "held", "silent", "no-money"] as Kind[]) assert.deepEqual(kinds({ sentence, wanted: 2, telegram: "setup", nameless: "robin", lock: { need: 1, have: 0 }, energyBackAt: NOW }), [], sentence);
  assert.deepEqual(kinds({ sentence: "silent", endsIn: 1 }), ["ending"], "it still ends while it is silent");
  assert.deepEqual(kinds({ sentence: "check", endsIn: 1, oldRules: true }), [], "while the books are checked there is nothing to sign, so nothing to renew");
});
test("what somebody waits for stands before what stands for days, and goes once it was read or put away", () => {
  const waiting = { what: "answer", at: NOW - 1000 } as const; assert.deepEqual(kinds({ ...all, waiting }), ["unreached", "notice", "sent", "answered", "ending", "wanted", "lock", "energy", "warning", "new", "missed", "came", "name", "telegram"]);
  for (const sentence of ["check", "silent", "stopped", "no-money", "ended"] as Kind[]) assert.deepEqual(kinds({ sentence, waiting }), ["answered"], `${sentence}: whoever asks why waits for the answer most of all`);
  const [n] = notesOf({ ...quiet, waiting }, NOW); assert.deepEqual([n!.about, n!.away], ["answer", true]);
  assert.deepEqual(kinds({ waiting }, new Set([n!.key])), []); assert.deepEqual(kinds({ waiting: { ...waiting, at: NOW } }, new Set([n!.key])), ["answered"], "the next one is another one");
});
test("trading that is held is said before anything else about the agent, and never beside a sentence that says so already", () => {
  // The bot tells it, and so an owner without one was told nowhere: only "I've been quiet since".
  assert.deepEqual(kinds({ sentence: "silent", held: true, endsIn: 1 }), ["held", "ending"]); assert.deepEqual(kinds({ ...all, held: true }).slice(0, 2), ["unreached", "held"]); assert.equal(notesOf({ ...quiet, held: true }, NOW)[0]!.away, false, "it goes when it is no longer so");
  for (const sentence of ["check", "stopped", "stopping", "visitor", "reading", "unreached"] as Kind[]) assert.deepEqual(kinds({ sentence, held: true }), [], sentence);
});
test("a silent worker does not hide what the account lacks, and only then is it a note", () => {
  // The panel that asks for ETH used to go away when an agent fell silent. Silence is not about ETH.
  assert.deepEqual(kinds({ sentence: "silent", short: "ether", endsIn: 1 }), ["short", "ending"]); assert.deepEqual(kinds({ sentence: "silent", short: "money" }), ["short"]);
  for (const sentence of ["bought", "no-fee", "no-money", "check", "ended", "stopped"] as Kind[]) assert.deepEqual(kinds({ sentence, short: "ether" }), [], sentence);
  assert.equal(notesOf({ ...quiet, sentence: "silent", short: "ether" }, NOW)[0]!.away, false, "it goes when it is no longer so");
});
test("what was put away stays away until it is another one", () => {
  const w = { text: "A price was old.", atMs: NOW - 1000 }, [n] = notesOf({ ...quiet, warning: w }, NOW); assert.equal(n!.away, true);
  assert.deepEqual(kinds({ warning: w }, new Set([n!.key])), []); assert.deepEqual(kinds({ warning: { ...w, atMs: NOW } }, new Set([n!.key])), ["warning"]);
  assert.deepEqual(kinds({ warning: { ...w, atMs: NOW - 25 * 3_600_000 } }), [], "yesterday's warning is in the list");
  for (const k of ["unreached", "ending", "old-rules", "lock", "energy", "wanted", "sent"]) assert.equal(notesOf(all, NOW).find((x) => x.kind === k)?.away ?? false, false, k);
});
test("the same warning twenty times is one, with its newest time, and what lay under it is heard once it is put away", () => {
  // The worker writes one at every start. An agent that restarts every hour buried the two other things that were wrong.
  const at = (text: string, minutes: number) => ({ text, atMs: NOW - minutes * 60_000 }), all = [at("No key.", 1), at("No key.", 61), at("The account is not there yet.", 61), at("No key.", 121)], key = (w: { text: string; atMs: number }) => notesOf({ ...quiet, warning: w }, NOW)[0]!.key;
  assert.equal(warningOf(all, false), all[0]); assert.equal(warningOf(all, false, new Set([key(all[0]!)])), all[2]); assert.equal(warningOf(all, false, new Set([key(all[0]!), key(all[2]!)])), null, "the older copies of what was read are read too");
  assert.equal(warningOf([at("No key.", 0), ...all], false, new Set([key(all[0]!)]))?.atMs, NOW, "said again since: it is so again"); assert.equal(warningOf([], false), null);
});
test("that there is no ETH is not said any more once the fee is paid, and nothing else is ever left out", () => {
  const no = { text: "no ETH in the account — every operation fails before it reaches the chain. Send ETH to 0xabc on chain 4663; USDG alone cannot pay gas.", atMs: NOW - 1000 }, other = { text: "the bundler rejected the operation and will not say why.", atMs: NOW - 2000 };
  assert.equal(warningOf([no, other], false), no); assert.equal(warningOf([no, other], true), other); assert.equal(warningOf([no], true), null);
});
test("the sentence that says nobody can be reached is not repeated below itself", () => { assert.deepEqual(kinds({ sentence: "unreached", outage: all.outage }), []); });
test("an outage is only what it is: which half could not be read, and the market never before the owner's money", () => {
  const failed = (account: boolean, market: boolean, unreachable = false) => ({ ...all.outage!, unreachable, failed: { account, market } }), what = (outage: NoteFacts["outage"]) => notesOf({ ...quiet, outage }, NOW).map((n) => n.what);
  assert.deepEqual([failed(true, true, true), failed(true, true), failed(true, false), failed(false, true)].map((o) => what(o)[0]), ["all", "both", "mine", "market"]);
  assert.deepEqual(kinds({ ...all, outage: failed(true, false) }).slice(0, 2), ["unreached", "notice"], "an account that could not be read goes first");
  assert.deepEqual(kinds({ ...all, outage: failed(false, true) }), ["notice", "sent", "ending", "wanted", "lock", "energy", "warning", "unreached", "new", "missed", "came", "name", "telegram"]);
  assert.equal(notesOf({ ...quiet, outage: failed(false, true) }, NOW)[0]!.atMs, undefined, "nothing on Home is as old as the market");
});

const put = (net: number | null, o: Partial<Put> = {}): Put => ({ net, known: net !== null, landed: 5, energy: [], atMs: NOW, ...o });
test("money that moved is said only between two looks that both know what was put in", () => {
  assert.equal(movedBetween(null, put(50)), null, "the first look ever is history");
  assert.deepEqual(movedBetween(put(20), put(70)), { usd: 50, way: "in", first: false, atMs: NOW });
  assert.equal(movedBetween(put(70), put(20))?.way, "out"); assert.equal(movedBetween(put(70), put(69, { energy: ["12:landed"] }))?.way, "energy");
  assert.equal(movedBetween(put(null), put(50)), null, "a gap that closes is not a deposit"); assert.deepEqual(movedBetween(put(null, { landed: 0 }), put(50))?.first, true);
  assert.equal(movedBetween(put(20, { known: false }), put(70)), null); assert.equal(movedBetween(put(20), put(70, { known: false })), null); assert.equal(movedBetween(put(20), put(20.004)), null);
});
test("whoever knew it as it was before is told that it is still the same agent, also while something is wrong", () => {
  // An app that suddenly looks different and asks for a signature at once is what a trap looks like.
  for (const sentence of ["ended", "old", "chain", "held", "silent", "no-money", "bought"] as Kind[]) assert.deepEqual(kinds({ sentence, fresh: "2027" }), ["new"], sentence);
  for (const sentence of ["visitor", "reading", "unreached"] as Kind[]) assert.deepEqual(kinds({ sentence, fresh: "2027" }), [], sentence);
});
