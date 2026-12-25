/** ENDED ON THE CHAIN AND STOPPED ARE TWO TRUTHS. Each stands only on the hook's own sentence for it, and those sentences are read out of its source, so that a changed one is noticed. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { BEGUN, endingAfter, type Ending, type Said } from "./ending";

const TX = `0x${"ab".repeat(32)}`, STOPPED = "Stop request accepted. The worker stops on its next check; earlier session keys are not yet revoked on-chain.", WORK = "Waiting for the revocation receipt. Your wallet and recovery access are kept.";
const ENDED = `Earlier permissions on mainnet · 4663 are revoked on-chain. Transaction: ${TX}. Your wallet and withdrawal access are kept.`, NOT_STOPPED = "The service stop was not confirmed: It is not known whether it arrived. On-chain revocation is being attempted separately.";
const play = (...said: Partial<Said>[]): Ending => said.reduce<Ending>((was, s) => endingAfter(was, { busy: true, message: null, error: null, ...s }), BEGUN);

describe("how far ending it has come", () => {
  it("first I stop; the chain comes after", () => { assert.deepEqual(play({}), BEGUN); assert.deepEqual(play({}, { message: STOPPED }), { stop: "done", end: "now", tx: null }); assert.deepEqual(play({}, { message: STOPPED }, { message: WORK }), { stop: "done", end: "now", tx: null }); });
  it("ended is only what has a transaction", () => { assert.deepEqual(play({}, { message: STOPPED }, { message: ENDED, busy: false }), { stop: "done", end: "done", tx: TX }); assert.equal(play({ message: STOPPED, busy: false }).end, "failed"); });
  it("a stop that nobody confirmed stays one, also when the chain has ended it", () => { assert.deepEqual(play({}, { error: NOT_STOPPED }, { error: NOT_STOPPED, message: WORK }, { error: NOT_STOPPED, message: ENDED, busy: false }), { stop: "failed", end: "done", tx: TX }); });
  it("the owner's no after the stop: stopped, and not ended", () => { assert.deepEqual(play({}, { message: STOPPED }, { message: WORK }, { message: WORK, error: "The owner said no.", busy: false }), { stop: "done", end: "failed", tx: null }); });
  it("broken off before anything: neither", () => { assert.deepEqual(play({}, { error: "This wallet is held by another tab.", busy: false }), { stop: "failed", end: "failed", tx: null }); });
  it("both sentences within one breath are still both true", () => { assert.deepEqual(play({}, { message: WORK }), { stop: "done", end: "now", tx: null }); assert.deepEqual(play({ message: ENDED, error: NOT_STOPPED, busy: false }), { stop: "failed", end: "done", tx: TX }); });
  it("the hook still says it in these words", () => {
    const hook = readFileSync(new URL("../../logic/useSpotGrant.ts", import.meta.url), "utf8"); assert.ok(hook.includes(`setSecurityMessage("${STOPPED}")`));
    assert.ok(hook.includes("setSecurityMessage(`Earlier permissions on ${chainLabel(grant.chainId)} are revoked on-chain. Transaction: ${result.transactionHash}. Your wallet and withdrawal access are kept.`)")); assert.ok(hook.includes("setSecurityError(`The service stop was not confirmed: "));
  });
});
