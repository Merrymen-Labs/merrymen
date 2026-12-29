/**
 * WHAT HAS TO BE SAID AROUND THE DEPOSIT ADDRESS, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old funding panel. No state and no hooks: what
 * the account's record says, sorted into what is said ABOVE the address and what
 * is said below it.
 */
import { ENERGY, type EnergyStatus } from "@merrymen/core";
import { count } from "@/lib/format";
import { blockerAdvice } from "@/lib/live-blocker";
import { realTradingHeld } from "@/lib/live-trading-words";
import { loadGrant } from "@/lib/session";
import type { AccountState } from "@/terminal/account-state";
import { energyRemedies, energyView } from "@/terminal/energy-view";
import { pausedRecovery, recoveryFunds } from "@/terminal/recovery-view";

/** The owner key this browser holds for THIS account, or "" when it holds none or another account's. Read once, as the panel opens. */
export function ownerKeyHere(account: AccountState): string {
  const grant=loadGrant("spot");
  return grant?.smartAccount.toLowerCase()===account.status.grant?.smartAccount.toLowerCase() ? grant?.demoOwnerPrivateKey ?? "" : "";
}

export function fundingNotices(account: AccountState) {
  const grant = account.status.grant;
  // WHEN MONEY IS NOT THE FIX, THAT COMES FIRST. A recovery hold, or a
  // blocker that USDG cannot clear (a dead policy, the wrong network, real
  // trading switched off), is said above the address and its copy button,
  // because of what was measured after the fleet stopped being killed
  // mid-tick: no-gas 12, wrong-chain 9, dead-policy 6, no-cash 2. Twelve
  // owners sent USDG exactly as told and got no trades, because the thing
  // missing was ETH for fees. The verdict is the child's
  // (`AgentStatus.liveBlocker`, resolved every tick); this only says what
  // to do about it. Where money IS the fix (no ETH, no USDG) the advice
  // sits just under the address it refers to.
  const held = pausedRecovery(account.status.recovery);
  const advice = blockerAdvice(account?.status.liveBlocker);
  const first = held
    ? { kind: "recovery" as const, recovery: account.status.recovery, funds: recoveryFunds(account.status) }
    : advice && !advice.funding ? { kind: "blocker" as const, say: advice.say } : null;
  const after = !held && advice?.funding ? { kind: "blocker" as const, say: advice.say } : null;
  const energy = !held && grant ? energyFunding({ energy: account.status.energy, chainId: grant.chainId, liveHeld: realTradingHeld(account.status.liveBlocker) }) : null;
  return { held, advice, first, after, energy };
}

/**
 * ENERGY, ON THE SCREEN WITH THE ADDRESS IT IS ABOUT.
 *
 * This is where an owner arrives from "How to top up" on the desk, from the
 * chat's open-deposit, and — through its /deposit WebView — from Android. So
 * it says the same thing the desk says, from the same worker report, in the
 * owner's voice rather than the agent's: where the account stands, what full
 * strength needs, and the two routes to it, each only where it would work.
 *
 * WHAT IT LEAVES OUT. Nothing about the token's price or returns — $MERRYMEN
 * here is capacity. No fee or tax percentage, which the token's owner can
 * change without a line of our code changing. And on another network, not
 * "send it here": tokens sent to this account there would not count.
 *
 * Shown only while the deployment is gating and the agent is below full, for
 * the reported UTC day (energyView): nothing is said about a limit that limits
 * nothing, and an unread balance is said to be unread — never 0.
 */
export function energyFunding({energy,chainId,liveHeld}:{energy:EnergyStatus|null|undefined;chainId:number;/** Merrymen holds real trading back for this agent: the Live switch would not open the purchase. */liveHeld:boolean}) {
  const view=energyView(energy,Date.now()/1000);
  if(view.kind==="none") return null;
  const remedies=energyRemedies(energy,chainId);
  const full=count(ENERGY.fullTokens);
  // "Couldn't read" ONLY for a read that failed. No wallet that counts (none
  // linked, or it already powers another account) is a knowable nothing, and
  // pointing the owner at an outage that does not exist sends them the wrong way.
  const standing=view.kind==="unread"
    ? "we couldn't read the $MERRYMEN balances — that's our read failing, not your wallet"
    : view.total!==null
      ? view.noWallet
        ? `this account holds ${count(view.total)} $MERRYMEN, ${count(view.short)} short — no wallet of yours counts toward it`
        : `your wallet and this account hold ${count(view.total)} $MERRYMEN between them, ${count(view.short)} short`
      : view.readFailed
        ? "we couldn't read every $MERRYMEN balance just now, so we can't say how far short"
        : "no wallet of yours counts toward it yet";
  const route=!remedies.sendToAgent
    ? `This account is on another network, so $MERRYMEN sent to it would not count — keep ${full} on Robinhood Chain in your own wallet.`
    : remedies.usdg==="ready"
      ? "Send $MERRYMEN on Robinhood Chain to this same address, or send USDG here and ask your agent in chat to get its $MERRYMEN — you confirm the amount first."
      : remedies.usdg==="paper"
        ? `Send $MERRYMEN on Robinhood Chain to this same address. Your agent is in Paper mode, so it won't spend real USDG on it${liveHeld ? "" : " — turn on “Trade with real money” in Settings first if you'd rather it got them itself"}.`
        : remedies.usdg==="resign"
          ? "Send $MERRYMEN on Robinhood Chain to this same address, or send USDG here, renew your agent's permission (revocation requires network fees — its current key can't buy it), then ask it in chat to get its $MERRYMEN."
          : "Send $MERRYMEN on Robinhood Chain to this same address.";
  return { view, remedies, full, standing, route };
}

export type EnergyWords = NonNullable<ReturnType<typeof energyFunding>>;
