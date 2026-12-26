/**
 * THE OWNER'S SOLANA ACTIONS: what a drawing may stand on.
 *
 * terminal/SolanaScreen.test.ts walks the page through every record and refusal.
 * This holds the presses themselves, which a new drawing calls: one request at a
 * time, a review that is left alone while the wallet is open on it, and which
 * buttons may not be pressed.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import React, { act } from "react";
import { address, appendTransactionMessageInstructions, compileTransaction, createTransactionMessage, getBase64EncodedWireTransaction,
  setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash, type Blockhash, type Instruction } from "@solana/kit";
import { base58Encode } from "../../../../packages/core/src/ids";
import { buildRevokeSolanaSessionsInstruction, buildWithdrawSolanaNativeInstruction, deriveSolanaVaultAddress, SOLANA_VAULT_LOCAL_TEST_PROGRAM } from "../../../../packages/core/src/solana-live";
import { deferred, testDom } from "@/terminal/test-dom";
import { OWNER_REVIEW_SIGN_WINDOW_MS, useSolanaOwnerActions, type OwnerRecord, type SolanaOwnerActionsProps, type SolanaOwnerActionsState } from "./useSolanaOwnerActions";

const OWNER = base58Encode(new Uint8Array(32).fill(3)), PROGRAM = SOLANA_VAULT_LOCAL_TEST_PROGRAM;
let ui: ReturnType<typeof testDom>, now: SolanaOwnerActionsState, asked: Record<string, unknown>[], opened: number;
let answer: (body: Record<string, unknown>) => Promise<unknown>, wallet: () => Promise<Uint8Array>;

function ownerPaid(instruction: Instruction): string {
  return getBase64EncodedWireTransaction(compileTransaction(setTransactionMessageLifetimeUsingBlockhash({ blockhash: address("11111111111111111111111111111111") as unknown as Blockhash, lastValidBlockHeight: 1n },
    setTransactionMessageFeePayer(address(OWNER), appendTransactionMessageInstructions([instruction], createTransactionMessage({ version: 0 }))))));
}
/** What the server prepares: the revocation, or the native SOL typed. */
async function prepared(body: Record<string, unknown>) {
  const vault = await deriveSolanaVaultAddress(PROGRAM, OWNER);
  return { prepared: { transactionBase64: ownerPaid(body.action === "revoke" ? buildRevokeSolanaSessionsInstruction({ programAddress: PROGRAM, vault, owner: OWNER })
    : buildWithdrawSolanaNativeInstruction({ programAddress: PROGRAM, vault, owner: OWNER, amount: BigInt(String(body.amountRaw)) })) } };
}
function Bare(props: Partial<SolanaOwnerActionsProps>) {
  now = useSolanaOwnerActions({ available: true, owner: OWNER, programId: PROGRAM, refresh: async () => undefined, readRecord: async () => null,
    api: async <T,>(_path: string, body?: unknown) => { asked.push(body as Record<string, unknown>); return await answer(body as Record<string, unknown>) as T; },
    sign: () => { opened++; return wallet(); }, ...props });
  return null;
}
/** Addresses and signatures are worked out beside the loop, and a slow machine takes longer over it than twelve turns: nothing has settled while one is under way. */
let working = 0;
for (const name of ["digest", "importKey", "verify"] as const) {
  const real = crypto.subtle[name].bind(crypto.subtle) as (...args: unknown[]) => Promise<unknown>;
  Object.defineProperty(crypto.subtle, name, { configurable: true, value: (...args: unknown[]) => { working++; return real(...args).finally(() => { working--; }); } });
}
const settle = () => act(async () => { do { for (let i = 0; i < 12; i++) await new Promise((resolve) => setImmediate(resolve)); } while (working > 0); });
const press = async (work: () => void) => { await act(async () => { work(); }); await settle(); };
const draw = (props: Partial<SolanaOwnerActionsProps> = {}) => ui.render(React.createElement(Bare, props));
const record = (kind: string): OwnerRecord => ({ signature: "another-device-signed-this", status: "pending", kind });

beforeEach(async () => { ui = testDom(); asked = []; opened = 0; answer = prepared; wallet = async () => Uint8Array.of(1, 2, 3); await draw(); });
afterEach(async () => { mock.timers.reset(); await ui.close(); });

test("two presses before the server answers ask it once", async () => {
  const slow = deferred<unknown>();
  answer = () => slow.promise;
  await press(() => { now.run("revoke"); now.run("withdraw-sol"); });
  assert.deepEqual(asked, [{ stage: "prepare", action: "revoke" }]);
  assert.equal(now.cannotAct, true, "and no button may be pressed meanwhile");
  slow.resolve(await prepared({ action: "revoke" }));
  await settle();
  assert.equal(now.review?.action, "revoke");
  assert.equal(now.cannotAct, false);
});

test("nothing may be pressed before the vault and its wallet are known", async () => {
  await draw({ available: false });
  assert.deepEqual([now.cannotAct, now.cannotSignReview, now.cannotRecord], [true, true, true]);
  await draw();
  assert.deepEqual([now.cannotAct, now.cannotSignReview, now.cannotRecord], [false, false, true], "recording still waits for a signature");
});

test("while a record is pending, a reviewed withdrawal may not be signed and a reviewed revocation may", async () => {
  await press(() => now.setSolAmount("0.5"));
  await press(() => now.run("withdraw-sol"));
  assert.deepEqual([now.review?.action, now.cannotSignReview], ["withdraw-sol", false]);
  await draw({ serverTransaction: record("resume-buys") });
  assert.equal(now.cannotSignReview, true, "the server would refuse it");
  await press(() => now.run("revoke"));
  assert.deepEqual([now.review?.action, now.cannotSignReview], ["revoke", false], "a revocation is never held back by another record");
  await draw({ serverTransaction: record("revoke") });
  assert.equal(now.cannotSignReview, true, "only by a pending revocation");
});

test("a review whose time runs out while the wallet is open on it is left alone, and what was signed is sent", async () => {
  mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: Date.now() });
  const signing = deferred<Uint8Array>();
  wallet = () => signing.promise;
  await press(() => now.run("revoke"));
  await press(() => now.signReview());
  assert.equal(opened, 1);
  await act(async () => { mock.timers.tick(OWNER_REVIEW_SIGN_WINDOW_MS + 1); });
  assert.deepEqual([now.review?.action, now.lapsed], ["revoke", null], "the owner may be signing");
  answer = async () => ({ result: { signature: "landed", status: "finalized" } });
  signing.resolve(Uint8Array.of(1, 2, 3));
  await settle();
  assert.deepEqual(asked.at(-1), { stage: "submit", signedTransactionBase64: "AQID" });
  assert.deepEqual(now.result, { signature: "landed", status: "finalized" });
});

test("a review nobody signs in time is thrown away, and the wallet never opens for it", async () => {
  mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: Date.now() });
  await press(() => now.run("revoke"));
  await act(async () => { mock.timers.tick(OWNER_REVIEW_SIGN_WINDOW_MS + 1); });
  assert.deepEqual([now.review, now.lapsed], [null, "revoke"]);
  await press(() => now.signReview());
  assert.equal(opened, 0);
  assert.match(now.error, /^Start the owner action again/);
});

test("a pending transaction this page signed itself is told once, by its own words", async () => {
  answer = async (body) => body.stage === "submit" ? { result: { signature: "ours", status: "pending" } } : prepared(body);
  await press(() => now.run("revoke"));
  await press(() => now.signReview());
  await draw({ serverTransaction: { signature: "ours", status: "pending", kind: "revoke" } });
  assert.equal(now.pending?.signature, "ours");
  assert.match(now.pendingSays ?? "", /^A signed .+ is awaiting final confirmation on Solana\./);
  assert.equal(now.serverPendingPhase, null, "not said a second time");
  await draw({ serverTransaction: record("withdraw") });
  assert.equal(now.serverPendingPhase, "waiting", "another one is");
});
