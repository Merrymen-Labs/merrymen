/**
 * WHAT THE SOLANA HUT SAYS ABOUT REAL MONEY, word for word: what stands in the way of a permission, what a signature would
 * cost and do, what is on its way and how it ended, and how somebody gets their money out without us. What is sent and what
 * is kept is proven with the hooks in terminal/SolanaScreen.test.ts; that the pages press them rightly, in states.test.ts.
 */
// First of all: it puts the wallet made by hand where the real one would be loaded.
import { HOUR, json, NOW, open, signer, type Opening, type Page } from "../stand-in";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "node:module";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { base58Encode } from "../../../../../../../packages/core/src/ids";
import { runSolanaRecoverCommand } from "../../../../../../../worker/src/solana-recover-command";
import { SOLANA_LIVE_CAP_DEFAULTS, SOLANA_LIVE_NOT_OPEN, SOLANA_LIVE_PAUSED, SOLANA_LIVE_PAUSED_NO_PERMISSION, SOLANA_LIVE_ROLLOUT_DIFFERS, SOLANA_LIVE_ROLLOUT_MISCONFIGURED, solanaLiveSavedAboveCaps } from "@/lib/solana-live-caps";
import { cashAccount, DUST, LIMITS, LIVE, OWNER, ownerDoes, PAPER, permission, priority, PROGRAM, REAL, SIG, solana, type Room } from "./stand-in";

// The list of released programs that the page reads (packages/core), as a test sets it. Undefined is the real one.
type Release = { programId: string; sha256: string }; let releases: Release[] | undefined;
const loader = Module as unknown as { _load: (id: string, parent: { filename?: string } | undefined, ...rest: unknown[]) => unknown }, load = loader._load;
loader._load = function (this: unknown, id, parent, ...rest) {
  const real = load.call(this, id, parent, ...rest) as Record<string, unknown>; if (!parent?.filename?.endsWith("/logic/useSolanaRecovery.ts") || !id.endsWith("/core/src/solana-live")) return real;
  return Object.defineProperty({ ...real }, "SOLANA_VAULT_RELEASES", { enumerable: true, get: () => releases ?? Reflect.get(real, "SOLANA_VAULT_RELEASES") });
};

const hut = async (w: Room, look: (p: Page) => void | Promise<void>, o: Opening & { at?: string } = {}) => { const p = await open(o.at ?? "/solana", { ...o, server: solana(w, o.server) }); try { await look(p); } finally { await p.done(); } };
const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); };
const hasNot = (p: Page, ...words: (string | RegExp)[]) => { for (const w of words) assert.ok(typeof w === "string" ? !p.text().includes(w) : !w.test(p.text()), `"${w}" is in: ${p.text()}`); };
const deaf = (p: Page, words: string) => { const e = p.find(words); assert.ok(e, `nothing called "${words}" in: ${p.text()}`); return e.getAttribute("aria-disabled") === "true" || (e as HTMLButtonElement).disabled === true; };
/** Where the words "Look it up on Solana" lead, in their order. */
const links = (p: Page) => [...p.container.querySelectorAll<HTMLAnchorElement>('a[href^="https://solscan.io/tx/"]')].map((a) => a.getAttribute("href")!.slice(22));
const said = (p: Page, text: string) => p.text().split(text).length - 1;
const NONE = { ready: false, session: null, blockers: ["Register a trading permission with your wallet before live trading."] };

describe("the door", () => {
  const no = (signIn: Record<string, unknown>, error: string) => ({ status: () => json({ error, ownerFacing: true, signIn }, 401) });
  it("a session that is missing is finished here, and the bare refusal is not what is said", () => hut(no({ problem: "signed-out" }, "Sign in before opening your Solana account."), (p) => { has(p, "Finish signing in.", "Confirm this browser's sign-in to open your Solana account."); hasNot(p, "Sign in before opening"); }));
  it("one that expired says so, and signs in again only by a press", () => hut(no({ problem: "expired" }, "Your sign-in expired. Sign in again."), async (p) => { has(p, "Your wallet sign-in on this browser has expired."); await p.later(5 * 60_000); assert.deepEqual(signer.asked, []); await p.tap("Sign in again"); assert.deepEqual(signer.asked, ["signOut"]); }));
  it("after signing the wrong one out it names the login that belongs to this account", () => {
    signer.set({ login: "email" }); return hut({ status: () => json({ error: "Two logins.", signIn: { problem: "mismatch", account: { provider: "twitter", handle: "robin" }, loginHasAccount: true } }, 403) }, async (p) => { await p.tap("Sign in with X"); has(p, "Your Merrymen account signs in with X (@robin)."); });
  });
  it("in a browser with another wallet it says so before anything else can be signed", () => { signer.set({ address: "11111111111111111111111111111112" }); return hut({ mode: "live" }, (p) => has(p, "Connect the exact embedded wallet shown above before signing a permission.")); });
});

describe("what stands in the way of real money", () => {
  const at = "/solana#permission";
  it("every dead board says why", async () => {
    const OTHER = base58Encode(new Uint8Array(32).fill(77));
    for (const [w, why] of [
      [{ onList: false, live: LIVE({ ...NONE, session: null, book: null, balances: null, tradable: null, ownerWallet: null, recoverable: null }) }, SOLANA_LIVE_NOT_OPEN],
      [{ onList: false, live: LIVE({ ready: false, blockers: [SOLANA_LIVE_PAUSED] }) }, SOLANA_LIVE_PAUSED],
      [{ onList: false, live: LIVE({ ready: false, canExit: false, blockers: ["The on-chain trading permission has expired.", SOLANA_LIVE_PAUSED_NO_PERMISSION] }) }, SOLANA_LIVE_PAUSED_NO_PERMISSION],
      [{ limits: { ...REAL, dailyUsdg: "50000000" }, live: LIVE(NONE) }, solanaLiveSavedAboveCaps(SOLANA_LIVE_CAP_DEFAULTS)],
      [{ live: LIVE({ ...NONE, blockers: [], programId: OTHER }) }, "The vault program this server names is not a released Merrymen vault program, so this page will not register a permission for it or show a deposit address."],
    ] as [Room, string][]) await hut({ mode: "live", ...w }, (p) => { has(p, why); assert.equal(said(p, why), 1, `said once: ${why}`); assert.equal(deaf(p, "Prepare the permission"), true, why); assert.deepEqual([p.asks(), signer.asked], [[], []]); }, { at });
  });
  it("whoever can't sell without a permission is never told that exits still work", () => hut({ mode: "live", onList: false, live: LIVE({ ready: false, canExit: false, blockers: [SOLANA_LIVE_PAUSED_NO_PERMISSION] }) }, (p) => { has(p, "Selling needs a current trading permission"); hasNot(p, "exits, revoke and withdraw still work"); }, { at }));
  it("what would be signed stands there in full, with the second it ends", () => hut({ mode: "live", live: LIVE(NONE) }, (p) => {
    has(p, "Your wallet will be asked to sign these saved limits.", "At most 10 USDG in a trade and 25 USDG in 24 hours.", "At most 0.1 SOL sold in a trade and 0.25 SOL sold in 24 hours.", "At most 20 trades in 24 hours.", `It ends ${new Date(REAL.expiresAtMs).toISOString().slice(0, 19).replace("T", " ")} UTC, in about 24 hours.`, "The 20% maximum drawdown is enforced by the Merrymen trading service, not by the on-chain permission.");
  }, { at }));
  it("limits that were changed and not kept are never signed", () => hut({ mode: "live", live: LIVE(NONE) }, async (p) => {
    await p.go("#limits"); await p.tap(/^10 USDG$/); await p.write("Another amount", "5"); await p.go("#permission");
    has(p, "The form has unsaved changes", "At most 10 USDG in a trade"); assert.equal(deaf(p, "Prepare the permission"), true); assert.equal(p.asks().length, 0);
  }, { at }));
  it("the fee is the one in the bytes, and what the wallet must hold is said before it opens", async () => {
    await hut({ mode: "live", live: LIVE(NONE) }, async (p) => { await p.tap("Prepare the permission"); has(p, "It carries a priority fee of 0.00001 SOL (at most 0.001 SOL), paid by your owner wallet", "your owner wallet must hold at least 0.00912 SOL (it holds 0.0312 SOL), including rent for any vault and token accounts it opens."); assert.deepEqual(signer.asked, []); }, { at, server: { "POST /api/solana/setup": ({ body }) => permission(body, REAL, false, priority(200_000, 50_000n)) } });
    await hut({ mode: "live", live: LIVE(NONE) }, async (p) => { await p.tap("Prepare the permission"); has(p, "It carries no priority fee: your owner wallet pays only the network signature fee."); hasNot(p, "It carries a priority fee"); await p.tap("Throw it away"); assert.deepEqual([signer.asked, p.asks().length], [[], 1]); assert.equal(deaf(p, "Prepare the permission"), false); }, { at });
  });
  it("the time left to sign counts down, and one second is never \"1 seconds\"", () => hut({ mode: "live", live: LIVE(NONE) }, async (p) => { await p.tap("Prepare the permission"); has(p, "Sign within about 45 seconds"); await p.later(10_000); has(p, "Sign within about 35 seconds"); await p.later(34_000); has(p, "Sign within about 1 second, or start again."); assert.deepEqual(signer.asked, []); }, { at }));
  it("every sentence of the server stands there, its warnings too, and who pays the network", async () => {
    const REFUND = "Someone sent USDG to your vault's next swap account. Reopen your USDG token account in your wallet, or withdraw a little USDG here, which opens it. Buying is paused until then; exits remain available.", LOW = "The shared network fee payer is low (0.01 SOL; operators are alerted below 0.02 SOL). Trading continues.";
    await hut({ mode: "live", live: LIVE({ ready: false, blockers: ["Live Solana trading needs the same answer from two independent RPC providers.", "The fee payer warning threshold is misconfigured.", REFUND], warnings: [LOW], feePayer: { lamports: "10000000", level: "low" } }) }, (p) => has(p, "Live Solana trading needs the same answer from two independent RPC providers.", "The fee payer warning threshold is misconfigured.", REFUND, LOW, "Shared network fee payer: low; trading continues and operators are alerted (0.01 SOL)."), { at });
    // An answer about it that makes no sense hides that one line and nothing else.
    await hut({ mode: "live", live: LIVE({ feePayer: { lamports: "-5", level: "drained" } }) }, (p) => { hasNot(p, "Shared network fee payer"); has(p, "It may trade with real money."); }, { at });
  });
  it("what its trades came to, its fees, and what of them is not known are three different things", async () => {
    await hut({ mode: "live", live: LIVE({ book: { realizedPnlUsdgRaw: "-1500001", networkFeesLamports: "5000" } }) }, (p) => { has(p, "Closed trades took 1.50 USDG. Network fees: 0.000005 SOL.", "Sales are limited to 0.1 SOL per trade and 0.25 SOL per 24 hours, whatever the price."); hasNot(p, "incomplete", "held aside"); }, { at });
    await hut({ mode: "live", live: LIVE({ book: { realizedPnlUsdgRaw: "0", networkFeesLamports: "0", unresolvedFeeCount: 1, reservedUnknownFeeLamports: "10000", quarantinedWsolRaw: "1" } }) }, (p) => has(p, "Network fees are incomplete for 1 expired submission(s). Their swaps are proven not executed; the recorded fee total excludes unknown fees. Reserved fee allowance: 0.00001 SOL.", "0.000000001 wrapped SOL arrived outside your recorded trades. It is held aside: never traded, never counted in performance, and you can withdraw it."), { at });
  });
  it("limits for real money say what this place allows and what a day of buying leaves for selling; practice limits say none of it", async () => {
    const words = ["Live limits on this platform are at most 10 USDG per trade, 25 USDG per 24 hours, 0.1 SOL sold per trade and 0.25 SOL sold per 24 hours.", "Each live trade must be worth at least 1 USDG; only a sale of your whole SOL position may be smaller.", "Sales back to USDG count against these USDG limits as buys do, and against the SOL sold limits.", "Withdrawing is never limited."];
    await hut({ mode: "live" }, (p) => has(p, ...words), { at: "/solana#limits" }); await hut({}, (p) => hasNot(p, ...words), { at: "/solana#limits" });
  });
  it("a setting nobody can read is said to whoever would be kept out by it", () => hut({ mode: "live", onList: false, live: LIVE({ ready: false, blockers: [SOLANA_LIVE_ROLLOUT_MISCONFIGURED] }) }, (p) => { has(p, SOLANA_LIVE_ROLLOUT_MISCONFIGURED); assert.equal(said(p, SOLANA_LIVE_ROLLOUT_MISCONFIGURED), 1); }));
  it("while two services disagree there is no address to send money to, and it says why", async () => { const cashTokenAccount = await cashAccount(); await hut({ mode: "live", live: LIVE({ ready: false, cashTokenAccount, blockers: [SOLANA_LIVE_ROLLOUT_DIFFERS] }) }, (p) => { has(p, "Buying is paused for this account, so no deposit address is shown: USDG sent now could not be traded. Exits, revoke and withdraw still work."); hasNot(p, cashTokenAccount.slice(0, 4)); }, { at: "/solana#deposit" }); });
  it("by itself: what it does stands there in one sentence, and the least of a trade only where the money is real", async () => {
    const at = "/solana#auto", strategy = { enabled: true, targetSolBps: 5000, rebalanceBps: 500, tradeUsdgRaw: "1000000", intervalSeconds: 60 }, least = "Each live trade must be worth at least 1 USDG, so set at least 1 USDG per strategy trade.";
    await hut({ strategy }, async (p) => { has(p, "I keep 50% in SOL. When it is off by 5% I trade, 1 USDG at a time, and I look every minute."); await p.tap(/^At most for one of these trades/); hasNot(p, least); }, { at });
    await hut({ mode: "live", strategy }, async (p) => { await p.tap(/^At most for one of these trades/); has(p, least); }, { at });
  });
});

describe("before the wallet opens", () => {
  const at = "/solana#out", out = { "POST /api/solana/owner": ({ body }: { body: Record<string, unknown> | null }) => (body!.stage === "prepare" ? ownerDoes(body, body!.action === "resume-buys" ? [] : body!.action === "withdraw" ? priority(400_000, 25_000n) : priority(200_000, 50_000n), { requiredLamports: "905880", ownerLamports: "10000000" }) : json({ result: { signature: SIG, status: "finalized" } })) };
  it("each of the four says what it does, what it costs and how long there is, and thrown away it did nothing", () => hut({ mode: "live" }, async (p) => {
    const read = async (press: string, effect: string, fee: boolean) => {
      const before = p.asks().length; await p.tap(press); assert.equal(p.asks().length, before + 1, "prepared, and nothing else was sent");
      has(p, "Read this before you sign.", effect, fee ? "It carries a priority fee of 0.00001 SOL (at most 0.001 SOL), paid by your owner wallet with the network fee so it lands under congestion." : "It carries no priority fee: your owner wallet pays only the network fee.", "Your owner wallet must hold at least 0.00090588 SOL for it (it holds 0.01 SOL)", "Nothing has been signed yet. Sign within about 45 seconds, or start it again.");
      await p.tap("Throw it away"); hasNot(p, "Read this before you sign."); assert.equal(p.asks().length, before + 1); assert.deepEqual(signer.asked, []);
    };
    await read("Revoke all of it", "The prepared revocation revokes every trading session of your vault, and nothing else.", true);
    await p.tap("Buying was paused?"); has(p, "Resuming buys keeps the existing risk limits and portfolio high-water mark. If the drawdown still exceeds your limit, buying pauses again."); await read("Let it buy again", "The prepared request to resume buys turns your vault's buying back on, with its existing limits, and nothing else.", false);
    await p.write("How much USDG", "2.5"); await read("Take it out", "The prepared withdrawal withdraws 2.5 USDG from your vault to your own USDG token account, and nothing else.", true);
    await p.tap("SOL"); await p.write("How much SOL", "0.75"); await read("Take it out", "The prepared native SOL withdrawal withdraws 0.75 SOL from your vault to your owner wallet, and nothing else.", true);
    await p.tap("Revoke all of it"); await p.draw("Sign it with my wallet"); assert.deepEqual(signer.asked, ["sign"]); has(p, "It is through. The chain has settled it."); assert.deepEqual(links(p), [SIG]);
  }, { at, server: out }));
  it("not signed in time it is thrown away, says so, and opens no wallet", () => hut({ mode: "live" }, async (p) => { await p.write("How much USDG", "1"); await p.tap("Take it out"); await p.later(44_000); has(p, "Sign within about 1 second, or start it again."); await p.later(1_000); hasNot(p, "Read this before you sign."); has(p, "The prepared withdrawal was not signed in time, so it was thrown away. Nothing was signed."); assert.deepEqual([signer.asked, p.asks().length], [[], 1]); }, { at, server: out }));
  it("the wallet's own SOL stands beside what taking back and taking out need, and too little of it is said loudly", async () => {
    await hut({ mode: "live", live: LIVE({ ownerWallet: { lamports: "500000", revokeLamports: "895880", withdrawLamports: "2934280" }, recoverable: { nativeLamports: "1500000000", unsyncedWsolLamports: "250000000" } }) }, async (p) => {
      has(p, "Your owner wallet holds 0.0005 SOL and pays the network fees of these transactions. To revoke it must hold at least 0.00089588 SOL; to withdraw, up to 0.00293428 SOL", "this page signs none above 0.001 SOL."); assert.match(p.container.querySelector("[role=alert]")!.textContent!, /That is too little to revoke\. Send SOL to your owner wallet now/);
      await p.tap("SOL"); has(p, "The vault account holds 1.5 SOL above its rent reserve. It is never traded or counted in performance."); await p.tap("Wrapped SOL"); has(p, "0.25 SOL was sent to the vault's wrapped SOL account without being wrapped. A wrapped SOL withdrawal wraps it first and can include it.");
    }, { at });
    await hut({ mode: "live", live: LIVE({ ownerWallet: { lamports: "900000", revokeLamports: "895880", withdrawLamports: "2934280" }, recoverable: { nativeLamports: "0", unsyncedWsolLamports: "0" } }) }, async (p) => { hasNot(p, "too little to revoke"); await p.tap("Wrapped SOL"); hasNot(p, "without being wrapped"); }, { at });
  });
});

describe("what was signed, and how it ended", () => {
  const at = "/solana#out", rec = (kind: string | undefined, status: string, more: Record<string, unknown> = {}) => LIVE({ ownerTransaction: { signature: "main-sig", status, kind, ...more } }), beside = (status: string) => ({ revoke: { signature: "revoke-sig", status, kind: "revoke" } });
  const HOLDS = "the server prepares no other withdrawal, resume request or permission; revoking stays available and is prepared beside it";
  it("what waits is named, with what it holds up, and is looked up by its own signature", async () => {
    await hut({ mode: "live", live: rec("withdraw", "pending") }, (p) => { has(p, `Your withdrawal is on its way. Until the chain has settled it, or its time runs out (usually within a few minutes), ${HOLDS}.`); assert.deepEqual(links(p), ["main-sig"]); }, { at });
    await hut({ mode: "live", live: rec("resume-buys", "pending", beside("pending")) }, (p) => { has(p, "Your request to resume buys is on its way.", "the server prepares no other owner transaction, and the revocation beside it is pending too", "Your revocation is on its way.", "a revocation included."); assert.deepEqual(links(p), ["main-sig", "revoke-sig"]); }, { at });
    // A kind nobody here knows is called what it is, and never looked up among the names every object has.
    await hut({ mode: "live", live: rec("constructor", "pending") }, (p) => has(p, "Your owner transaction is on its way."), { at });
  });
  it("what can't be settled is never said to take a few minutes, and names a way out only where this page has one", async () => {
    const UNREAD = "Owner transaction confirmation is unavailable.", stuck = LIVE({ ownerTransaction: { signature: "main-sig", status: "pending", kind: "withdraw" }, blockers: [UNREAD], ready: false, vault: DUST });
    await hut({ mode: "live", live: stuck }, (p) => { has(p, "Your withdrawal is on its way, and the server cannot read its outcome from Solana right now.", `Until it does, ${HOLDS}, and this may not resolve by itself.`, "Look again later. If it stays this way, Merrymen has to fix how the server reads Solana: nothing on this page can settle it."); hasNot(p, "usually within a few minutes", "owner key"); assert.equal(deaf(p, "Revoke all of it"), false); }, { at });
    await hut({ mode: "live", live: rec("withdraw", "pending") }, async (p) => { has(p, "usually within a few minutes"); await p.later(5 * 60_000 + 1_000); await p.tap("Look again"); has(p, "Your withdrawal has been on its way for over 5 minutes, well past the minute or so it has: the server has not been able to settle its outcome."); hasNot(p, "usually within a few minutes"); }, { at });
    await withKey(async () => { for (const [pin, words] of [[[{ programId: PROGRAM, sha256: "ab".repeat(32) }], "Step 2 of the page about your owner key revokes every session and withdraws your vault with your offline owner key, without this server."], [[], "Step 2 of the page about your owner key shows your vault and its session without this server."]] as [Release[], string][]) { releases = pin; await hut({ mode: "live", live: stuck }, (p) => { has(p, words); hasNot(p, "Merrymen has to fix"); assert.equal(p.find("Your owner key")!.getAttribute("href"), "/solana#key"); }, { at }); } });
  });
  it("whoever comes back later reads how the last one ended, the one beside it too, until something new is signed", async () => {
    await hut({ mode: "live", live: rec("withdraw", "finalized") }, (p) => { has(p, "Signed last: withdrawal. It is through. The chain has settled it."); assert.deepEqual(links(p), ["main-sig"]); }, { at });
    await hut({ mode: "live", live: rec("withdraw", "failed") }, (p) => { has(p, "Signed last: withdrawal. It didn't go through. Nothing moved."); hasNot(p, "It is through."); }, { at });
    await hut({ mode: "live", live: rec("session", "finalized", beside("failed")) }, (p) => { has(p, "Signed last: trading permission. It is through.", "Signed beside it: revocation. It didn't go through."); assert.deepEqual(links(p), ["main-sig", "revoke-sig"]); }, { at });
    await hut({ mode: "live", live: rec("withdraw", "pending", beside("finalized")) }, (p) => { has(p, "Your withdrawal is on its way.", "Signed beside it: revocation. It is through."); hasNot(p, "Signed last"); }, { at });
    await hut({ mode: "live", live: rec("revoke", "expired") }, (p) => has(p, "Signed last: revocation. The last word on it: expired."), { at });
    await hut({ mode: "live", live: LIVE({ ownerTransaction: null }) }, (p) => { hasNot(p, "Signed last", "Signed beside it"); assert.deepEqual(links(p), []); }, { at });
    await hut({ mode: "live", live: rec("withdraw", "finalized") }, async (p) => { await p.tap("Revoke all of it"); await p.draw("Sign it with my wallet"); has(p, "It is on its way. Sent is not out yet."); hasNot(p, "Signed last"); }, { at });
  });
  it("money taken out somewhere else is written down by its signatures, and nothing is signed", async () => {
    const one = base58Encode(new Uint8Array(64).fill(3)); let answer = () => json({ recorded: { booked: [{ signature: one, mint: "So11111111111111111111111111111111111111112", amountRaw: "1500000000" }], book: {} } });
    await hut({ mode: "live" }, async (p) => {
      await p.tap("Withdrew outside Merrymen?"); has(p, "Paste those transactions' signatures (up to eight) to record them.", "only an owner withdrawal from your own vault is recorded; nothing is signed or sent."); assert.equal(deaf(p, "Record these withdrawals"), true);
      await p.write("Their signatures", one); await p.tap("Record these withdrawals"); has(p, "Recorded your withdrawal made outside Merrymen: 1.5 wrapped SOL."); assert.deepEqual([p.asks().map((a) => a.body), signer.asked], [[{ stage: "record", action: "external-withdrawals", signatures: [one] }], []]);
      answer = () => json({ error: "That withdrawal is already recorded. Nothing was recorded.", ownerFacing: true }, 409); await p.write("Their signatures", one); await p.tap("Record these withdrawals"); has(p, "That withdrawal is already recorded. Nothing was recorded.");
    }, { at, server: { "POST /api/solana/owner": () => answer() } });
  });
});

describe("practice money", () => {
  it("what a day has used of its limits, what it began with and what closed trades came to", () => hut({ limits: { ...LIMITS, expiresAtMs: NOW + HOUR }, paper: PAPER({ initialCashRaw: "1000000000", realizedPnlRaw: "-250000", trades: [{ requestId: "a", side: "buy", createdAtMs: NOW - 60_000, notionalUsdgRaw: "10000000" }, { requestId: "b", side: "sell", createdAtMs: NOW - 120_000, notionalUsdgRaw: "2500000" }, { requestId: "c", side: "buy", createdAtMs: NOW - 26 * HOUR, notionalUsdgRaw: "40000000" }] }) }, (p) => has(p, "12.50 of 50 USDG and 2 of 20 trades are used up in 24 hours.", "It began with 1,000 USDG. Closed trades took 0.25 USDG so far, before network fees and account rent.")));
  it("a coin nobody buys: what writing it off means, and what it needs once the limits ended", async () => {
    const paper = PAPER({ positions: [{ mint: DUST, amountRaw: "12000000", decimals: 6 }] });
    await hut({ paper }, async (p) => { hasNot(p, "The limits ended on"); await p.tap("Can it be sold?"); await p.tap("Write it off"); has(p, "It is booked at zero and leaves the practice money without bringing anything.", "That makes room for another coin.", "This can't be undone."); }, { server: { "POST /api/solana/intent": () => json({ error: "This amount is too small to trade: no route returns anything for it. Nothing was sent or recorded. Try a larger amount." }, 400) } });
    await hut({ paper, limits: { ...LIMITS, expiresAtMs: Date.UTC(2025, 0, 2, 9, 30) } }, (p) => { has(p, "The limits ended on 2025-01-02 09:30:00 UTC. To see whether somebody buys it I ask for the price of all of it, and that needs limits: renew them first."); assert.equal(said(p, "The limits ended on"), 1); });
  });
});

// ── getting out without us ──
const FLAG = "NEXT_PUBLIC_MERRYMEN_SOLANA_OWNER_KEY_EXPORT";
async function withKey(run: () => Promise<void>) { const was = process.env[FLAG]; process.env[FLAG] = "1"; try { await run(); } finally { if (was === undefined) delete process.env[FLAG]; else process.env[FLAG] = was; releases = undefined; } }
/**
 * The real tool, offline: no answer ever comes from the chain, so it stops at its first read, or refuses before it. A key made
 * up here stands in on standard input, and the environment is always given, so that nothing in a developer's own shell counts.
 */
async function tool(args: string[], list: readonly Release[], env: Record<string, string | undefined> = { MERRYMEN_SOLANA_RECOVER_RPC: "https://rpc.example.test" }) {
  let reads = 0; const fetch = (async () => { reads++; throw new Error("offline"); }) as unknown as typeof globalThis.fetch, key = base58Encode(crypto.getRandomValues(new Uint8Array(32))), stdin = Object.assign((async function* () { yield key; })(), { isTTY: false });
  const error = await runSolanaRecoverCommand(args, { releases: list, fetch, stdin, env, sleep: async () => {}, log: () => {}, warn: () => {} }).then(() => "", (e: unknown) => (e as Error).message); return { reads, error };
}
describe("an offline copy of the owner key", () => {
  const VAULT = "Vau1tAddress1111111111111111111111111111111", at = "/solana#key", live = LIVE({ vault: VAULT, programSha256: "cd".repeat(32) }), RPC = "read -rs MERRYMEN_SOLANA_RECOVER_RPC; export MERRYMEN_SOLANA_RECOVER_RPC", PUBLIC = "Use --rpc <https-url> instead only for a public URL with no API key in it.", NOT_RELEASED = /is not a released Merrymen vault program/;
  /** Every command on the page, as somebody would copy it. */
  const commands = (p: Page) => [...p.container.querySelectorAll("code")].map((c) => c.textContent!.trim()).filter((t) => /^(pbpaste \| )?merrymen /.test(t)), recover = (p: Page) => commands(p).find((c) => c.startsWith("merrymen solana-recover --program "))!.split(/\s+/).slice(2), bare = (p: Page) => p.text().replace(/\s/g, "");
  it("is no page at all where whoever runs this server did not switch it on", () => hut({ mode: "live", live }, (p) => { hasNot(p, /owner key/i, "solana-recover"); assert.equal(p.find("Export owner key with Privy"), null); }, { at }));
  it("says what the key can do in anybody's hands, and never has a field for it", () => withKey(() => hut({ mode: "live", live }, async (p) => {
    has(p, "Anyone who has this key controls your owner wallet and everything in your vault, and a leaked key cannot be revoked.", "Merrymen never sees it and will never ask for it.", "Never paste it into a website, chat, email or support request, and never give it to any app or person offering to recover your funds."); assert.equal(p.container.querySelectorAll("input:not([type=checkbox]),textarea").length, 0);
    await p.tap("What it belongs to"); for (const a of [OWNER, PROGRAM, VAULT]) assert.ok(bare(p).includes(a), a);
  }, { at })));
  it("is asked for its yes before every single export", () => withKey(() => hut({ mode: "live", live }, async (p) => {
    assert.equal(deaf(p, "Export owner key with Privy"), true); await p.tap("Export owner key with Privy"); assert.deepEqual(signer.asked, []); await p.tap(/^I understand that anyone with this key can take my funds/); await p.tap("Export owner key with Privy"); assert.deepEqual(signer.asked, ["exportKey"]);
    has(p, "Privy's export window is closed. If you copied the key, store it offline and clear your clipboard."); assert.equal(deaf(p, "Export owner key with Privy"), true, "and again before the next one"); assert.equal(p.asks().length, 0);
  }, { at })));
  it("for a released program it names the command that signs, and the real tool takes it", () => withKey(async () => {
    const pin = releases = [{ programId: PROGRAM, sha256: "ab".repeat(32) }]; let args: string[] = [];
    await hut({ mode: "live", live }, async (p) => {
      has(p, "Second: recover without Merrymen", RPC, `merrymen solana-recover --program ${PROGRAM} --key-file - --send`, PUBLIC, "The key goes in on standard input (--key-file -), for example pbpaste | merrymen solana-recover … on a Mac", "Never type the key into the command itself", `run it with --owner ${OWNER} in place of --key-file - --send: nothing is signed or sent.`, "after checking that program's deployed binary against its released hash, built into the tool");
      // No address of a provider on a command line: it would stay in the shell's history. And never the way around the tool's own check.
      hasNot(p, /solana-recover --program \S+ --rpc/, "unlisted-program", "program-sha256"); await p.tap("What it belongs to"); assert.ok(bare(p).includes("ab".repeat(32)), "the hash is the page's own"); assert.ok(!bare(p).includes("cdcdcdcd"), "never the one the server names"); args = recover(p);
    }, { at });
    assert.deepEqual(args, ["--program", PROGRAM, "--key-file", "-", "--send"]); const run = await tool(args, pin); assert.ok(run.reads > 0, "past its own check, at its first read of the chain"); assert.doesNotMatch(run.error, NOT_RELEASED);
    const unset = await tool(args, pin, {}); assert.equal(unset.reads, 0); assert.match(unset.error, /^Set MERRYMEN_SOLANA_RECOVER_RPC /);
    // With no release the same command is refused before anything is read: why it is only named for a released program.
    const refused = await tool(args, []); assert.equal(refused.reads, 0); assert.match(refused.error, NOT_RELEASED);
  }));
  it("for any other program it only shows the way to look, which signs nothing", () => withKey(async () => {
    // None released, another one released, and an entry whose hash is no hash.
    for (const pin of [[], [{ programId: OWNER, sha256: "ab".repeat(32) }], [{ programId: PROGRAM, sha256: "AB".repeat(32) }]]) {
      releases = pin; let args: string[] = [];
      await hut({ mode: "live", live }, (p) => { has(p, "Second: check your vault without Merrymen", "This vault program is not a released Merrymen vault program yet, so the Merrymen command-line tool does not sign for it.", RPC, `Nothing is signed or sent. ${PUBLIC}`); hasNot(p, "--send", "--key-file", "SHA-256", "released hash", "unlisted-program", /solana-recover --program \S+ --rpc/); assert.ok(p.find("Export owner key with Privy")); args = recover(p); }, { at });
      assert.deepEqual(args, ["--program", PROGRAM, "--owner", OWNER]); const run = await tool(args, []); assert.ok(run.reads > 0, `the tool takes it: ${args.join(" ")}: ${run.error}`); assert.doesNotMatch(run.error, NOT_RELEASED);
    }
  }));
  it("names no command that the command line does not have", () => withKey(async () => {
    const cli = readFileSync(fileURLToPath(new URL("../../../../../../../cli/bin.mjs", import.meta.url)), "utf8");
    for (const pin of [[], [{ programId: PROGRAM, sha256: "ab".repeat(32) }]]) { releases = pin; await hut({ mode: "live", live }, (p) => { const all = commands(p); assert.ok(all.length > 0); for (const c of all) { const name = /merrymen ([a-z][a-z0-9-]*)/.exec(c)![1]!; assert.ok(cli.includes(`case "${name}"`), `merrymen ${name}`); } }, { at }); }
  }));
});
