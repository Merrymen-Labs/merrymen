/**
 * NOBODY IS SENT TO A KEY THEY WERE NEVER GIVEN.
 *
 * An owner who signed in with X or email has no recovery key and no machine to
 * run `merrymen recover` on: the wallet they sign in with is the owner, through
 * "Take money out" on the page of the money. On an owner's own machine there is
 * no login to do it with, and the command is the way.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { conceptsFor } from "../../packages/core/src/explain";
import { MONEY } from "../../web/src/world/places/money/words";
import { ownWayOut } from "./own-way-out";
import { checkPolicy, type AgentLimits } from "./policy";
import { executeCommand, type CommandDeps } from "./telegram/executor";
import { killDoneText } from "./telegram/kill-confirm";
import { HELP_TEXT, readWallet } from "./telegram/reads";

const was = process.env.MERRYMEN_HOSTED;
afterEach(() => { if (was === undefined) delete process.env.MERRYMEN_HOSTED; else process.env.MERRYMEN_HOSTED = was; });
const hosted = (on: boolean) => { if (on) process.env.MERRYMEN_HOSTED = "1"; else delete process.env.MERRYMEN_HOSTED; };

describe("the way out an owner really has", () => {
  it("is taking the money out on the hosted app, and the command on their own machine", () => {
    hosted(true);
    assert.equal(ownWayOut(), `“${MONEY.out}” under ${MONEY.title} in the app`);
    hosted(false);
    assert.equal(ownWayOut(), "`merrymen recover`");
  });

  it("is what every message about a coin the agent cannot sell names", () => {
    const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
    assert.equal((src.match(/\$\{ownWayOut\(\)\}/g) ?? []).length, 6);
    // The one that stays belongs to a self-hosted kill, which has just archived that key.
    assert.deepEqual(src.match(/.*merrymen recover.*/g)?.map((l) => l.trim()), ["`\\`merrymen recover\\` can still sweep the funds.`,"]);
  });

  it("/wallet on the hosted app names its own screens and no machine", () => {
    hosted(true);
    const text = readWallet(null);
    assert.match(text, /app\.merrymen\.dev\/grant<\/b>\. In the app the lantern at the top left opens it/);
    assert.match(text, /<b>Take money out<\/b>, under Money\. You sign it yourself/);
    assert.match(text, /<b>Renew it<\/b>\. That takes a new signature and a small network fee in ETH/);
    assert.doesNotMatch(text, /localhost|on the machine|merrymen recover|re-arm|no key needed/);
    hosted(false);
    const own = readWallet(null);
    assert.match(own, /localhost:3100\/grant/);
    assert.match(own, /merrymen recover/);
  });

  it("a refused transfer names it too, and nothing offers to sign a destination: no screen registers one", async () => {
    const deps = { controlEnabled: true, transferEnabled: true, grantHasTransfer: false, reads: {}, now: () => 0 } as unknown as CommandDeps;
    const to = `0x${"ab".repeat(20)}` as const;
    hosted(true);
    const app = await executeCommand({ kind: "transfer", to, usdg: 5 }, deps);
    assert.match(app, /Use “Take money out” under Money in the app: you sign it yourself\./);
    assert.doesNotMatch(app, /merrymen recover|owner key/);
    hosted(false);
    assert.match(await executeCommand({ kind: "transfer", to, usdg: 5 }, deps), /Move funds with your owner key: `merrymen recover`\./);
    const usdg = `0x${"cd".repeat(20)}` as const;
    const verdict = checkPolicy(
      { kind: "transfer", target: usdg, recipient: to, amountUsdg: 1n } as never,
      { perTradeUsdg: 10n, dailyUsdg: 10n, maxOpsPerDay: 5, allowedTargets: [usdg], withdrawalAddresses: [] } as unknown as AgentLimits,
      { spentTodayUsdg: 0n, opsToday: 0, equityUsdg: 100n, highWaterMarkUsdg: 100n } as never,
    );
    assert.ok(!verdict.ok && verdict.rule === "transfer-not-permitted", JSON.stringify(verdict));
    assert.match(verdict.detail, /“Take money out” under Money in the app, or `merrymen recover` on your own machine\./);
    assert.doesNotMatch(verdict.detail, /Re-sign/i);
    assert.match(HELP_TEXT, /\/transfer .* only for older wallets whose permission names where to/);
  });

  it("the agent answers the question the same way", () => {
    const entry = conceptsFor("how do I get my money out?").find((c) => c.aliases.includes("recovery"));
    assert.ok(entry, "the question has an entry");
    assert.match(entry.plain, /“Take money out” \(\/withdraw\)/);
    assert.match(entry.plain, /If you were shown a recovery key when you made the agent, that key is the owner/);
    assert.match(entry.plain, /If you were not, the wallet you sign in with is the owner: sign in the way you always do and sign there/);
  });

  it("a kill that was only half done says to end the permission there, not that this revokes it for good", () => {
    const text = killDoneText({ ok: true, revocation: "failed" } as never);
    assert.match(text, /End it yourself now: open https?:\/\/\S+\/grant#permission-security and press “Discard &amp; start over”\./);
    assert.doesNotMatch(text, /for good/);
  });
});
