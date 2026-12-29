/**
 * WHO PAYS THE NETWORK FEE WHEN THE ONE WHO USUALLY DOES WILL NOT.
 *
 * The sponsor (paymaster.ts) is a company's account with money in it: it can be
 * empty, away, or say no, and none of that is the owner's doing. So it may cost
 * an agent its next buy, and it may not cost an owner a sale: whatever brings
 * money home goes out on the account's own ETH in the same moment
 * (executor.ts ExecuteHooks.ownGas), and where there is no ETH either, the owner
 * is told in words what would help, and we hear of it in the heartbeat.
 *
 * WHAT THE OWNER'S KEY MAY DO IS THE SAME WHOEVER PAYS. The wall judges the
 * calls of an operation and not its fee.
 */
import { sellsHeldLeg, type HeldCurveLeg } from "./energy";
import { outside } from "./fleet-wrong";
import { sponsorWillQuote, type Sponsor, type SponsorRefused } from "./paymaster";
import { isExitIntent, type AgentLimits, type TradeIntent } from "./policy";

/** A sale, a stop, a way back from the savings vault, a transfer home. The question the breaker asks, and a curve sale out of a leg the book holds. */
export const bringsHome = (
  intent: TradeIntent,
  limits: Pick<AgentLimits, "cashToken" | "quoteAssets">,
  held: ReadonlyMap<string, HeldCurveLeg>,
): boolean => isExitIntent(intent, limits) || sellsHeldLeg(intent, held);

/** Said in the heartbeat's list. */
export const sponsorSaidNo = (rule: SponsorRefused["rule"]): void =>
  outside.wrong("fee-payer", rule === "sponsor-unreachable" ? "unreachable" : "refused");

const nameOf = (kind: TradeIntent["kind"]): string =>
  kind === "vault-withdraw" ? "Taking the cash back from the savings vault" : kind === "transfer" ? "The transfer home" : "The sale";

/** For the owner, when their ETH paid what we usually pay. */
export const paidItself = (kind: TradeIntent["kind"]): string =>
  `${nameOf(kind)} went out, and its network fee was paid with this wallet's own ETH. We usually pay that fee, and just now ` +
  `that did not work. It is ours to put right: nothing is wrong with your agent or its permissions.`;

/** For the owner, when nobody can pay. */
export const nobodyPays = (kind: TradeIntent["kind"], wallet: string, chain: string): string =>
  `${nameOf(kind)} could not be sent: nobody could pay its network fee. We usually pay that fee, and just now that does not ` +
  `work; this wallet holds too little ETH to pay it itself. That is ours to put right, and it is tried again by itself. If you ` +
  `do not want to wait, a little ETH on ${chain}, sent to ${wallet}, is enough.`;

/** A sponsor that does not quote is asked again after this. */
export const ASK_AGAIN_MS = 15 * 60_000;

/**
 * THE ARMED ACCOUNT'S SPONSOR, AND WHETHER IT QUOTES.
 *
 * Asked when the account is armed, before any trade (sponsorWillQuote says why),
 * and again a few times an hour while the answer is no. The first answer used to
 * hold until the next restart: an account without ETH, armed in the minutes in
 * which the sponsor was away, could then neither buy nor sell for as long as the
 * process lived. Not asked again while it says yes: what it says to an operation
 * is known from the operation.
 */
export class FeeSponsor {
  quotes = true;
  private askedAt = -Infinity;
  constructor(
    readonly sponsor: Sponsor,
    private readonly who: Parameters<typeof sponsorWillQuote>[1],
    private readonly now: () => number = Date.now,
  ) {}

  async ask(): Promise<{ ok: boolean; why?: string }> {
    this.askedAt = this.now();
    const said = await sponsorWillQuote(this.sponsor, this.who);
    this.quotes = said.ok;
    if (said.ok) outside.well("fee-payer");
    else sponsorSaidNo(said.rule ?? "sponsor-unreachable");
    return said;
  }

  /** True when it quotes now and did not until now. */
  async askAgain(): Promise<boolean> {
    if (this.quotes || this.now() - this.askedAt < ASK_AGAIN_MS) return false;
    return (await this.ask()).ok;
  }
}
