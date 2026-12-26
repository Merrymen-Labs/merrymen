/**
 * THE SOLANA DESK: what a drawing may stand on.
 *
 * terminal/SolanaScreen.test.ts walks the page through every answer, refusal and
 * recovery. This holds what that page never had to ask of the logic alone,
 * because its buttons were off first: one request at a time, a trade only on the
 * quote just seen, a permission only from limits that still hold, and which
 * buttons may not be pressed.
 */
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { afterEach, before, beforeEach, mock, test } from "node:test";
import { fileURLToPath } from "node:url";
import React, { act } from "react";
import { address, appendTransactionMessageInstructions, compileTransaction, createTransactionMessage, getBase64EncodedWireTransaction,
  setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash, type Blockhash } from "@solana/kit";
import { base58Encode, CHAINS, SOLANA_USDG_MINT } from "../../../../packages/core/src/ids";
import { buildCreateSolanaSessionInstruction, deriveSolanaVaultAddress, SOLANA_VAULT_LOCAL_TEST_PROGRAM } from "../../../../packages/core/src/solana-live";
import { deferred, json, testDom } from "@/terminal/test-dom";
import type { SolanaDesk } from "./useSolanaDesk";

type Body = Record<string, unknown> | undefined;
const key = (byte: number) => base58Encode(new Uint8Array(32).fill(byte));
const OWNER = key(3), OTHER = key(9), PROGRAM = SOLANA_VAULT_LOCAL_TEST_PROGRAM, HOUR = 3_600_000;
const paperLimits = () => ({ perTradeUsdg: "10000000", dailyUsdg: "50000000", maxOpsPerDay: 20, maxDrawdownBps: 2000, expiresAtMs: Date.now() + 24 * HOUR });
const liveLimits = () => ({ ...paperLimits(), perTradeWsol: "250000000", dailyWsol: "1000000000" });
/** What the status route answers for an account of OWNER, on its seventh save. */
function account(mode: "paper" | "live", limits: ReturnType<typeof paperLimits> | ReturnType<typeof liveLimits> | null, programId: string | null = mode === "live" ? PROGRAM : null) {
  return { binding: { tenant: `0x${"11".repeat(20)}`, owner: OWNER, did: "did:privy:alice", chain: CHAINS.solana, requestedMode: mode, limits, revision: 7, createdAtMs: 1, updatedAtMs: 1 },
    runtime: { owner: OWNER, requestedMode: mode, limits, paper: { cashRaw: "1000000000", positions: [] },
      live: { ready: false, canExit: false, blockers: [], programId, vault: null, session: null, pending: [] } } };
}

let desk: typeof import("./useSolanaDesk"), ui: ReturnType<typeof testDom>, now: SolanaDesk;
let state: unknown, calls: { path: string; body: Body }[], opened: number;
let signer: { ready: boolean; did: string; address: string | null; ambiguous: boolean };
let answer: (path: string, body: Body) => Promise<Response>;
const realFetch = globalThis.fetch;

/** The quote a preview brings back, for the amount that was asked. */
const quote = (body: Body) => json({ preview: { quote: { source: "jupiter", inputMint: SOLANA_USDG_MINT, outputMint: desk.WSOL, inAmount: (body!.intent as { amountRaw: string }).amountRaw,
  outAmount: "10000000", minOutAmount: "9950000", slippageBps: 50, contextSlot: 1, quotedAtMs: Date.now(), expiresAtMs: Date.now() + 20_000 } } });
/** The permission the server prepares from the saved limits, for the key this page made. */
async function permission(body: Body) {
  const vault = await deriveSolanaVaultAddress(PROGRAM, OWNER), session = String(body!.sessionPublicKey), saved = (state as ReturnType<typeof account>).binding.limits as ReturnType<typeof liveLimits>;
  const instruction = buildCreateSolanaSessionInstruction({ programAddress: PROGRAM, vault, owner: OWNER, session, perTrade: BigInt(saved.perTradeUsdg), daily: BigInt(saved.dailyUsdg),
    perTradeWsol: BigInt(saved.perTradeWsol), dailyWsol: BigInt(saved.dailyWsol), maxOps: saved.maxOpsPerDay, expiresAt: BigInt(Math.floor(saved.expiresAtMs / 1000)) });
  const transactionBase64 = getBase64EncodedWireTransaction(compileTransaction(setTransactionMessageLifetimeUsingBlockhash({ blockhash: address("11111111111111111111111111111111") as unknown as Blockhash, lastValidBlockHeight: 1n },
    setTransactionMessageFeePayer(address(OWNER), appendTransactionMessageInstructions([instruction], createTransactionMessage({ version: 0 }))))));
  return json({ setup: { transactionBase64, vault, programId: PROGRAM, session, expiresAtMs: Date.now() + 60_000 } });
}

before(() => {
  const path = fileURLToPath(new URL("./useSolanaDesk.ts", import.meta.url));
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown }, original = loader._load;
  const intercept = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    // The wallet sign-in needs its provider; here it is this file's own.
    if (parent?.filename === path && id === "@/terminal/useSolanaOwner") return { useSolanaOwner: () => ({ ...signer, authenticated: true, login: null,
      getAccessToken: async () => "fixture-token", create: async () => undefined, signBinding: async () => "fixture-signature", signOutWallet: async () => undefined,
      signSetup: async () => { opened++; return Uint8Array.of(1, 2, 3); }, exportKey: async () => undefined }) };
    return original.call(this, id, parent, isMain);
  });
  try { desk = createRequire(import.meta.url)(path); } finally { intercept.mock.restore(); }
});
beforeEach(() => {
  ui = testDom(); state = account("paper", paperLimits()); calls = []; opened = 0;
  signer = { ready: true, did: "did:privy:alice", address: OWNER, ambiguous: false };
  answer = async (path, body) => {
    if (path === "status") return json(state);
    if (path === "intent" && body?.action === "preview") return quote(body);
    if (path === "setup" && body?.stage === "prepare") return permission(body);
    if (path === "settings") return json({});
    throw new Error(`Nothing answers ${path} here`);
  };
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace("/api/solana/", ""), body = init?.body ? JSON.parse(String(init.body)) as Body : undefined;
    calls.push({ path, body }); return answer(path, body);
  };
});
afterEach(async () => { mock.timers.reset(); globalThis.fetch = realFetch; await ui.close(); });

function Bare() { now = desk.useSolanaDesk({}); return null; }
const turn = () => act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
/** Addresses and signatures are worked out beside the loop, and a slow machine takes longer over it than twelve turns: nothing has settled while one is under way. */
let working = 0;
for (const name of ["digest", "importKey", "verify"] as const) {
  const real = crypto.subtle[name].bind(crypto.subtle) as (...args: unknown[]) => Promise<unknown>;
  Object.defineProperty(crypto.subtle, name, { configurable: true, value: (...args: unknown[]) => { working++; return real(...args).finally(() => { working--; }); } });
}
/** Lets a press finish what it started; the vault's address is worked out outside React's own turns. */
async function settle() { for (let i = 0, still = 0; still < 12 && i < 3_000; i++) { await turn(); still = working > 0 || (now.busy && i < 300) ? 0 : still + 1; } }
const draw = async () => { await ui.render(React.createElement(Bare)); await settle(); };
const press = async (work: () => void) => { await act(async () => { work(); }); await settle(); };
/** What was asked of the server besides reading the account. */
const asked = () => calls.filter((call) => call.path !== "status");

test("two presses before the server answers ask it once, and no button may be pressed meanwhile", async () => {
  const slow = deferred<Response>(), usual = answer;
  answer = async (path, body) => path === "intent" ? slow.promise : usual(path, body);
  await draw();
  await press(() => { now.pressPreview(); now.pressPreview(); now.pressSaveLimits(); });
  assert.deepEqual(asked().map((call) => [call.path, call.body?.action]), [["intent", "preview"]]);
  assert.deepEqual([now.cannotSetUp, now.cannotPreview, now.cannotPlace, now.cannotSaveLimits], [true, true, true, true]);
  slow.resolve(quote(asked()[0]!.body));
  await settle();
  assert.equal(now.preview?.quote.minOutAmount, "9950000");
  assert.deepEqual([now.cannotSetUp, now.cannotPreview, now.cannotPlace, now.cannotSaveLimits], [false, false, false, false]);
});

test("a trade goes out only on the quote just seen, while it still holds", async () => {
  mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: Date.now() });
  await draw();
  await press(() => now.pressPreview());
  assert.deepEqual([now.quoteFresh, now.cannotPlace], [true, false]);
  await act(async () => { mock.timers.tick(20_001); });
  assert.deepEqual([now.quoteFresh, now.cannotPlace], [false, true]);
  await press(() => now.pressPlace());
  assert.deepEqual(asked().map((call) => call.body?.action), ["preview"], "no trade was sent");
  assert.match(now.error, /^This quote expired\./);
  assert.equal(now.preview, null);
});

test("another amount takes the quote away, also when a button filled it in", async () => {
  await draw();
  await press(() => now.pressPreview());
  await press(() => now.fillAmount(2n));
  assert.equal(now.amount, "5", "half of the 10 USDG one trade may use");
  assert.deepEqual([now.preview, now.cannotPlace], [null, true]);
  await press(() => now.pressPreview());
  await press(() => now.typeAmount("6"));
  assert.deepEqual([now.amount, now.preview, now.cannotPlace], ["6", null, true]);
});

test("a trade is previewed only within saved limits, in the mode that was saved", async () => {
  state = account("paper", null);
  await draw();
  assert.equal(now.cannotPreview, true, "no limits are saved");
  state = account("paper", paperLimits());
  await press(() => now.pressRefresh());
  assert.equal(now.cannotPreview, false);
  await press(() => now.chooseMode("live"));
  assert.deepEqual([now.cannotPreview, now.cannotPlace], [true, true], "the other mode is only shown, not saved");
});

test("limits are saved over the account that was read, with the consent the owner gave and no other", async () => {
  await draw();
  await press(() => now.pressSaveLimits());
  const { mode, revision, liveConsent } = asked().at(-1)!.body!;
  assert.deepEqual({ mode, revision, liveConsent }, { mode: "paper", revision: 7, liveConsent: false });
  state = account("live", liveLimits());
  await press(() => now.pressRefresh());
  assert.equal(now.cannotSaveLimits, true, "real trades wait for the tick");
  await press(() => now.setConsent(true));
  assert.equal(now.cannotSaveLimits, false);
  await press(() => now.pressSaveLimits());
  const live = asked().at(-1)!.body!;
  assert.deepEqual([live.mode, live.revision, live.liveConsent], ["live", 7, true]);
});

test("nothing is set up while the wallet is not ready, while several could be meant, or while a new one is on its way", async () => {
  state = { binding: null, runtime: null };
  signer.ready = false; await draw();
  assert.equal(now.cannotSetUp, true);
  signer.ready = true; signer.ambiguous = true; await draw();
  assert.equal(now.cannotSetUp, true);
  signer.ambiguous = false; signer.address = null; await draw();
  assert.equal(now.cannotSetUp, false);
  await press(() => now.startSetup());
  assert.deepEqual([now.busy, now.setupAsked, now.cannotSetUp], [false, true, true], "made, but not here yet");
});

test("a permission is registered only from limits that still hold and say how much SOL may be sold", async () => {
  state = account("live", { ...liveLimits(), expiresAtMs: Date.now() - 1_000 });
  await draw();
  assert.match(now.registerBlock() ?? "", /^Your saved limits expired at .+\. Save new limits before registering\.$/);
  assert.equal(now.cannotRegister(), true);
  state = account("live", paperLimits());
  await press(() => now.pressRefresh());
  assert.equal(now.registerBlock(), "Save how much SOL a live trade and a live day may sell before registering.");
  assert.equal(now.cannotRegister(), true);
  state = account("live", liveLimits());
  await press(() => now.pressRefresh());
  assert.deepEqual([now.registerBlock(), now.cannotRegister()], [null, false]);
});

test("no permission is asked for in the name of a program this page does not know", async () => {
  state = account("live", liveLimits(), OTHER);
  await draw();
  assert.deepEqual([now.registerBlock(), now.programTrusted, now.cannotRegister()], [null, false, true]);
  await press(() => now.pressRegister());
  assert.deepEqual(asked(), []);
  assert.match(now.error, /not a released Merrymen vault program/);
});

test("a reviewed permission may be signed only while the form shows what it says, and its key is wiped with the review", async () => {
  const made: Uint8Array[] = [], random = crypto.getRandomValues.bind(crypto);
  const watch = mock.method(crypto, "getRandomValues", (bytes: Uint8Array<ArrayBuffer>) => { made.push(bytes); return random(bytes); });
  try {
    state = account("live", liveLimits());
    await draw();
    await press(() => now.pressRegister());
    assert.equal(now.error, "");
    assert.ok(now.review);
    assert.equal(now.cannotSign(), false);
    await press(() => now.setPerTrade("20"));
    assert.equal(now.cannotSign(), true, "typed over, not saved");
    const seed = made.find((bytes) => bytes.length === 32)!;
    assert.ok(seed.some((byte) => byte !== 0));
    signer.did = "did:privy:bob"; await draw();
    assert.equal(now.review, null);
    assert.ok(seed.every((byte) => byte === 0));
    assert.equal(opened, 0, "the wallet never opened");
  } finally { watch.mock.restore(); }
});

test("a signed permission whose answer was lost is sent again as it is, whatever the form shows by then", async () => {
  state = account("live", liveLimits());
  await draw();
  await press(() => now.pressRegister());
  await press(() => now.pressSign());
  assert.ok(now.registration, "kept: nobody knows whether it arrived");
  await press(() => now.setPerTrade("20"));
  assert.match(now.registerBlock() ?? "", /^The form has unsaved changes\./);
  assert.equal(now.cannotRegister(), false, "it can still be finished");
  await press(() => now.pressRegister());
  assert.deepEqual(asked().filter((call) => call.body?.stage === "submit").map((call) => call.body!.signedTransactionBase64), ["AQID", "AQID"]);
  assert.equal(opened, 1, "signed once");
});

test("the owner's own actions are for the wallet that was verified, and no other", async () => {
  state = account("live", liveLimits());
  await draw();
  assert.deepEqual([now.sameWallet, now.ownerActions.available, now.ownerActions.owner], [true, true, OWNER]);
  signer.address = OTHER; await draw();
  assert.deepEqual([now.sameWallet, now.ownerActions.available, now.ownerActions.owner], [false, false, null]);
});
