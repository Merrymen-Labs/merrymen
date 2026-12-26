/**
 * WHERE THE DEPOSIT ADDRESS IS SHOWN, THE ENERGY IS SAID TOO, AND ONLY WHERE IT WOULD HELP.
 *
 * Somebody who made an agent for another app lands here with the address in front of them. It is the one page outside the
 * world that says where the account stands, what full strength needs, and the two ways there, each only where it works: not
 * for an agent that is on another network (what is sent there would not count), no dollars where it is on practice, and
 * nothing at all while its books are being checked, for neither a purchase nor a new permission would mend that.
 * Nothing is said about a limit that limits nothing, and what nobody could read is our reading and never a number.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement as h } from "react";
import type { EnergyStatus } from "@merrymen/core";
import type { AccountState } from "@/terminal/account-state";
import { BOX, ME, NOW, open, sec } from "../../stand-in";
import { Fund } from "./Fund";

const report = (o: Partial<EnergyStatus> = {}): EnergyStatus => ({ v: 1, gated: true, mode: "enforce", level: "low", agentTokens: 2_000, holderTokens: 10_345, needTokens: 100_000, day: "2027-01-13", resetsAt: sec(NOW) + 36_000, reviews: { used: 2, allowed: 3 }, entries: { used: 1, allowed: 2 }, spent: false, buy: "ready", estimateUsdg: 37, at: sec(NOW) - 60, ...o });
const CHECK = { state: "history-only", tradingPaused: true, history: "available", memory: "unknown", checkedAt: sec(NOW) - 60, lastVerifiedHeartbeatAt: null };
/** What the page says to the owner of an account with this report. */
async function fund(energy: EnergyStatus | null, o: { chainId?: number; recovery?: object | null; liveBlocker?: string; balances?: object } = {}): Promise<string> {
  const account = { session: { hosted: true, address: ME }, status: { exists: true, energy, recovery: o.recovery, liveBlocker: o.liveBlocker, balances: o.balances, grant: { smartAccount: BOX, chainId: o.chainId ?? 4663, caps: { perTradeUsdg: 10, dailyUsdg: 50 } } } } as unknown as AccountState;
  const p = await open("/connect", {}, { app: () => h(Fund, { account }) }); try { assert.deepEqual(p.asked(), [], "reading it changes nothing"); return p.text(); } finally { await p.done(); }
}

describe("energy beside the deposit address", () => {
  it("not a word about a limit that limits nothing", async () => { for (const e of [null, report({ level: "full" }), report({ gated: false, mode: "off" }), report({ resetsAt: sec(NOW) - 60, spent: true })]) assert.doesNotMatch(await fund(e), /Energy/, JSON.stringify(e)); });
  it("low: what both hold together, what full strength needs, and both ways there", async () => {
    const t = await fund(report());
    assert.match(t, /your wallet and this account hold 12,345 \$MERRYMEN between them, 87,655 short/); assert.match(t, /Full strength needs 100,000 \$MERRYMEN between your wallet and this account/); assert.match(t, /below that your agent gets about a tenth of a standard day's AI reviews and new trades/);
    assert.match(t, /Stop-losses, take-profits and your own orders are never limited; its own AI reviews — including of its open positions — are paced along with the rest\./); assert.doesNotMatch(t, /\bSelling\b/, "an exit that the AI decides is paced: 'selling still runs' was false");
    assert.match(t, /Send \$MERRYMEN on Robinhood Chain to this same address, or send USDG here and ask your agent in chat to get its \$MERRYMEN — you confirm the amount first\./); assert.match(t, /Or change nothing/); assert.match(t, /Copy deposit address/); assert.ok(t.replace(/\s/g, "").includes(BOX), t);
  });
  it("no wallet of theirs that counts: the account's own figure, and never 'we couldn't read'", async () => {
    const t = await fund(report({ holderCounted: false, holderTokens: null, agentTokens: 5_000 })); assert.match(t, /this account holds 5,000 \$MERRYMEN, 95,000 short — no wallet of yours counts toward it/); assert.doesNotMatch(t, /couldn't read/);
    assert.match(await fund(report({ holderCounted: true, holderTokens: null })), /we couldn't read every \$MERRYMEN balance just now/, "a reading that really failed says so");
    const off = await fund(report({ buy: "not-mainnet", holderCounted: false, holderTokens: null, agentTokens: null }), { chainId: 46630 }); assert.match(off, /no wallet of yours counts toward it yet/); assert.doesNotMatch(off, /couldn't read/);
  });
  it("used up: when it is back", async () => assert.match(await fund(report({ spent: true })), /spent for today, back at 00:00 UTC/));
  it("not read is our reading, never a number", async () => { const t = await fund(report({ level: "unread", agentTokens: null, holderTokens: null })); assert.match(t, /that's our read failing, not your wallet/); assert.doesNotMatch(t, /\bhold\b/); });
  it("on practice no dollars are asked for, and no switch is named that Merrymen itself holds back", async () => {
    const t = await fund(report({ buy: "paper" })); assert.match(t, /won't spend real USDG on it — turn on “Trade with real money” in Settings first/); assert.doesNotMatch(t, /send USDG here/);
    for (const liveBlocker of ["real-trading-not-open", "rollout-hold"]) { const held = await fund(report({ buy: "paper" }), { liveBlocker }); assert.match(held, /Your agent is in Paper mode, so it won't spend real USDG on it\./); assert.doesNotMatch(held, /Trade with real money|Live trading/, liveBlocker); }
  });
  it("where its key cannot buy it yet, it says what comes first and that this costs a network fee", async () => assert.match(await fund(report({ buy: "resign" })), /renew your agent's permission \(revocation requires network fees — its current key can't buy it\)/));
  it("on another network nobody is told to send it here", async () => { const t = await fund(report({ buy: "not-mainnet", agentTokens: null, holderTokens: 50 }), { chainId: 46630 }); assert.match(t, /This account is on another network, so \$MERRYMEN sent to it would not count/); assert.doesNotMatch(t, /to this same address/); });
  it("while the books are checked: no purchase, no renewal, and the address is still there", async () => { for (const buy of ["ready", "paper", "resign"] as const) { const t = await fund(report({ spent: true, buy }), { recovery: CHECK }); assert.doesNotMatch(t, /Energy|spent for today|turn on “Trade with real money”|renew your agent's permission|ask your agent in chat to get its \$MERRYMEN/); assert.match(t, /Copy deposit address/); } });
  it("capacity and nothing more: no price, no returns, no percentage", async () => {
    for (const e of [report(), report({ spent: true, buy: "paper" }), report({ buy: "resign" }), report({ level: "unread" })]) { const t = await fund(e), words = t.slice(t.indexOf("Energy"), t.indexOf("More ways to add money")); assert.ok(words.length > 200, words); assert.doesNotMatch(words, /price|returns?\b|(?<!take-)profit|invest|\d+(\.\d+)?\s*%/i); }
  });
});

describe("the address while the books are checked", () => {
  /** 12.34 USDG of cash, and shares in the vault: a count, never dollars. */
  const balances = { ethWei: "1", cashUsdg: "12340000", vaultUsdg: "5000000000000000000" }, short = `${BOX.slice(0, 6)}…${BOX.slice(-4)}`;
  it("says first that trading is paused, where the funds are, and only what the chain counts as cash", async () => {
    const t = await fund(null, { recovery: CHECK, balances }); assert.match(t, new RegExp(`Trading paused for recovery.*Your funds are in your smart account ${short}.*Cash on chain: \\$12\\.34\\..*Copy deposit address`)); assert.doesNotMatch(t, /5000000000000000000|\$5\b|\$17\.34|\$0\.00/);
    // Neither a renewal, nor a day it began, nor a word on what is lost or when it trades again.
    assert.doesNotMatch(t.slice(t.indexOf("Trading paused"), t.indexOf("Add dollars")), /renew|re-sign|resign|since|lost|zero|restored|complete|resumes/i);
  });
  it("and without a check not a word of it", async () => { const t = await fund(null, { recovery: null, balances }); assert.match(t, /Copy deposit address/); assert.doesNotMatch(t, /Trading paused for recovery|Your funds are in|Cash on chain/); });
});
