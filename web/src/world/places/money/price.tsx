"use client";
/**
 * WHAT THIS AGENT COSTS, AND UNTIL WHEN IT IS PAID FOR. It is drawn only where the server names a price. One sentence says
 * how it stands, one what it costs, and the bow stands there only when there is something to pay for. What happens to
 * whoever does not pay stands right under it, and that nobody promises to earn it back.
 *
 * Inside our phone app there is the sentence and nothing to press.
 */
import { useState } from "react";
import { getEmbeddedConnectedWallet, usePrivy, useWallets } from "@privy-io/react-auth";
import { robinhoodChain } from "@merrymen/core";
import { isAndroidAuthWebView } from "@/lib/android-auth";
import { privyEnabled } from "@/lib/privy-client";
import type { BrowserWallet } from "@/lib/recover-client";
import { loadGrant } from "@/lib/session";
import { usePrivyOwner, type PrivyOwner } from "@/terminal/usePrivyOwner";
import { useOwner } from "../../frame/frame";
import { useNow } from "../../frame/now";
import { Address, Bow, Gold, Plate, Say, Why } from "../../kit";
import { endOf, freeAs, mayPay, shareOf, type OwnPlan, type PlanEnd } from "../../logic/plan";
import { usePlanPay } from "../../logic/usePlanPay";
import { knownAccount, whoSigns } from "../../logic/who-signs";
import { useWords } from "../../words";
import { Boards } from "./bits";
import { amount, day } from "./figures";
import { pocketsOf } from "./pockets";
import { OtherSignIn } from "./out-door";
import { rememberSent } from "./sent";
import { SignIn } from "./sign-in";
import { MONEY } from "./words";

export const Price = (p: { plan: OwnPlan }) => (privyEnabled() ? <WithPrivy {...p} /> : <Costs {...p} privyOwner={null} ready />);
/** The wallet of an email or X takes a moment to come into this browser. Until it is known whether it does, nobody is asked to connect it. */
function WithPrivy(p: { plan: OwnPlan }) {
  const { ready, authenticated } = usePrivy(), { ready: known, wallets } = useWallets(), mine = usePrivyOwner(), coming = authenticated && !mine && !!getEmbeddedConnectedWallet(wallets);
  return <Costs {...p} privyOwner={mine} ready={ready && known && !coming} />;
}

type Word = keyof typeof MONEY;
const NOTHING: Record<"dollars" | "ether" | "turned" | "unread" | "refused", Word> = { dollars: "plNoDollars", ether: "plNoEther", turned: "plTurned", unread: "plNotRead", refused: "plRefused" };
const RESTS: Record<PlanEnd, Word> = { paid: "plRestsPaid", free: "plRestsFree", none: "plRestsNone" };

export function Costs({ plan, privyOwner, ready }: { plan: OwnPlan; privyOwner: PrivyOwner | null; ready: boolean }) {
  const say = useWords("money", MONEY), o = useOwner(), [entering, setEntering] = useState(false), { nowMs, simulated } = useNow(), status = o.account?.status, grant = status?.grant ?? null, account = (grant?.smartAccount ?? "") as `0x${string}`, session = o.account?.session ?? null;
  const { dollars, wei } = pocketsOf(status), usd = amount(plan.price), cost = { usd, days: plan.days }, until = plan.until === null ? "" : day(plan.until * 1000, nowMs), free = freeAs(plan.freeDays);
  const inApp = typeof navigator !== "undefined" && isAndroidAuthWebView(navigator.userAgent);

  // Whose hand signs: the sign-in that owns this account, or the key this browser keeps for this very account. The engine looks once more.
  const hand = whoSigns({ server: knownAccount(o.account), saved: null, signIn: privyOwner?.account.address ?? null, session: privyEnabled() && !!session?.address }), here = hand.hand === "key" && typeof window !== "undefined" ? loadGrant("spot") : null;
  const own = here?.smartAccount?.toLowerCase() === account.toLowerCase() ? here?.demoOwnerPrivateKey : undefined, chainId = grant?.chainId ?? 0;
  const wallet: BrowserWallet | null = !account || chainId !== robinhoodChain.id ? null : hand.hand === "sign-in" && privyOwner ? { purpose: "spot", smartAccount: account, ownerAccount: privyOwner.account, chainId } : own ? { purpose: "spot", smartAccount: account, ownerKey: own, chainId } : null;
  const { at, waits, press } = usePlanPay({ plan, account, wallet, onSent: () => rememberSent(account, [{ symbol: "USDG", amount: String(plan.price) }], Date.now()), onCounted: () => void o.refreshAccount() });

  // The agent's own total may be from before the last deposit. What the chain shows in dollars is here for sure.
  const total = simulated ? null : o.mine?.equity ?? null, share = shareOf(plan.price, total === null ? dollars : Math.max(total, dollars ?? 0)), short = dollars !== null && dollars < plan.price, offered = !inApp && !!account && chainId === robinhoodChain.id && mayPay(plan, nowMs / 1000);
  const head = plan.state === "resting" ? say(RESTS[endOf(plan)], { day: until }) : plan.state === "unread" ? say("plUnread") : plan.state === "paid" ? say("plPaid", { day: until }) : plan.until !== null ? say("plFree", { day: until }) : say(free === "week" ? "plFirstWeek" : free === "days" ? "plFirstDays" : "plFirstBuy", { n: plan.freeDays });
  return <section className="mny-price" aria-label={say("plTitle")}>
    <Say size="m">{head}</Say>
    {plan.state === "resting" ? <Why>{say("plRestsWhy")}</Why> : plan.state === "unread" ? <Why>{say("plUnreadWhy")}</Why> : null}
    {inApp ? null : <Why quiet>{say(plan.state === "free" ? "plThen" : "plCost", cost)}{plan.credit > 0 ? ` ${say("plCredit", { usd: amount(plan.credit) })}` : ""}</Why>}
    {!offered ? null : at.kind === "sent" ? <Why><span role="status">{say("plSent")}</span></Why> : <>
      {at.kind === "none" || at.kind === "unsure" ? <p className="mny-told mny-told-no" role="alert">{say(at.kind === "none" ? NOTHING[at.why] : "plUnsure")}</p> : null}
      {waits && at.kind !== "busy" ? <Why>{say("plWaits")} <Gold small href={waits === "private" ? "/withdraw#private" : "/withdraw"}>{say("plWaitsLook")}</Gold></Why>
        : short && at.kind !== "busy" ? <><Why>{say("plShort", { have: amount(dollars!), usd })}</Why><Boards><Plate small href="/deposit">{say("add")}</Plate></Boards></>
        : wei === 0n && at.kind !== "busy" ? <><Why>{say("plNeedsEther")}</Why><Boards><Plate small href="/deposit#ether">{say("plAddEther")}</Plate></Boards></>
        // The wallet that signs is not in this browser, or belongs to another email or X. Both are mended as when money is taken out.
        : entering || (ready && !wallet && hand.hand === "connect") ? <><Why>{say("onceMore")}</Why><Why quiet>{say("onceMoreWhy")}</Why><SignIn onDone={() => void o.refreshAccount()} onBusy={setEntering} /></>
        : ready && hand.hand === "other-sign-in" ? <OtherSignIn owner={hand.account.owner ?? ""} mine={privyOwner?.account.address ?? ""} golds={null} />
        : wallet || !ready ? <><Bow onDraw={() => void press()} busy={at.kind === "busy" || !ready}>{say("plPay", cost)}</Bow><Why quiet>{say("plSign")} {share === null ? say("plNoShare") : say("plShare", { n: share })}</Why></>
        : <><Why>{say("plHand", { usd })}</Why><Address value={plan.payTo} label={say("plHandTo")} /></>}
      {plan.state === "resting" ? null : <Why quiet>{say("plElse")}</Why>}
    </>}
  </section>;
}
