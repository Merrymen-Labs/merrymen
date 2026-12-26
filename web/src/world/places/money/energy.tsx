"use client";
/**
 * HIS THINKING, FOR TODAY. What the agent itself reported, and only that: nothing is said to be limited where nothing is,
 * and a gap in our reading is never called an empty wallet. Then only what would really help, and the way to change nothing.
 */
import { energyRemedies, energyView, type EnergyRemedies, type EnergyView } from "@/terminal/energy-view";
import { realTradingHeld } from "@/lib/live-trading-words";
import { count } from "@/lib/format";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { useNow } from "../../frame/now";
import { Address, Gold, Plate, Say, Why } from "../../kit";
import { planOf } from "../../logic/plan";
import { useEnergyNote } from "../../logic/useEnergyNote";
import { useWords } from "../../words";
import { Back, Boards, Golds, Line, useFromTop } from "./bits";
import { Bowl } from "./bowl";
import { amount, when } from "./figures";
import { Price } from "./price";
import type { Who } from "./who";
import { MONEY } from "./words";

export function Energy({ who }: { who: Who }) {
  const say = useWords("money", MONEY), o = useOwner(), { nowMs } = useNow(), status = o.account?.status, e = who === "own" ? status?.energy ?? null : null, view = energyView(e, nowMs / 1000), grant = status?.grant ?? null, /* a price is named only while there is one */ plan = who === "own" ? planOf(status) : null; useFromTop("energy");
  return <OnHill label={say("egTitle")} className="mny">
    {plan?.state === "resting" ? null : e && view.kind !== "none" ? <Bowled view={view} remedies={energyRemedies(e, grant?.chainId)} account={grant?.smartAccount ?? null} resets={when(e.resetsAt * 1000, nowMs)} held={realTradingHeld(status?.liveBlocker)} cost={e.estimateUsdg} />
      : <Quiet who={who} reported={!!e && nowMs / 1000 < e.resetsAt} />}
    {plan && <Price plan={plan} />}
    <Golds>{who !== "out" && <Gold href="/money#merrymen">{say("token")}</Gold>}<Back /></Golds>
  </OnHill>;
}
/** No bowl where nothing is limited. That nothing was reported is another thing, and is said as that. */
function Quiet({ who, reported }: { who: Who; reported: boolean }) {
  const say = useWords("money", MONEY); if (who === "out") return <><Say>{say("signedOut")}</Say><Boards><Plate href="/you">{say("signIn")}</Plate></Boards></>;
  if (who === "reading") return <Why>{say("reading")}</Why>; return reported ? <><Say>{say("egNothing")}</Say></> : <><Say>{say("egNobody")}</Say>{who === "own" && <Why>{say("egNobodyWhy")}</Why>}</>;
}

function Bowled({ view, remedies, account, resets, held, cost }: { view: Exclude<EnergyView, { kind: "none" }>; remedies: EnergyRemedies; account: string | null; resets: string; /** Merrymen itself holds real trading back, so turning it on would open nothing. */ held: boolean; /** What it would take in dollars now, as the worker said it. */ cost: number | null }) {
  const say = useWords("money", MONEY), o = useOwner(), f = useFrame(), n = useEnergyNote({ view, remedies, account }), low = view.kind === "low" ? view : null, m = (x: number) => count(Math.floor(x));
  const used = (["reviews", "entries"] as const).flatMap((k) => { const v = low?.[k]; return v && v.used !== null && v.allowed !== null ? [say(k === "reviews" ? "egReviews" : "egEntries", { a: m(v.used), b: m(v.allowed) })] : []; });
  const ask = () => { o.setChatDraft(say("egAskText")); f.go("/agent"); };
  return <>
    <div className="mny-bowled"><Bowl level={view.spent ? "spent" : view.kind} /></div>
    <Say>{say(view.spent ? "egSpent" : view.kind === "unread" ? "egUnread" : "egLow")}</Say><Why>{view.spent ? say("egSpentWhy", { time: resets }) : view.kind === "unread" ? say("egUnreadWhy") : say("egLowWhy", { time: resets })}</Why>
    {view.spent && view.kind === "unread" && <Why quiet>{say("egUnreadWhy")}</Why>}
    {used.length > 0 && <p className="mny-used">{used.map((u) => <span key={u}>{u}</span>)}</p>}<Why quiet>{!view.spent && <>{say("egStill")} </>}{say("egPaced")}</Why>
    {low && <><p className="mny-sub">{say("egHelps")}</p><Why>{say("egNeed", { full: n.full })} {low.noWallet && <>{say("egNoWallet")} </>}{low.total !== null && low.short !== null ? say("egHave", { n: m(low.total), short: m(low.short) }) : low.readFailed ? say("egHaveNot") : null}</Why></>}
    {low && (n.route === "send" && account ? <><div className="mny-to"><Address value={account} label={say("egTo")} /></div>
      {remedies.usdg === "ready" && <><Boards><Plate small onPress={ask}>{say("egAsk")}</Plate></Boards><Why quiet>{cost !== null && <>{say("egAskFor", { usd: amount(cost) })} </>}{say("egAskWhy")}</Why></>}
      {remedies.usdg === "paper" && <Line art="woodCoin">{say("egPaper")}{!held && <> <Gold small href="/settings#real-money">{say("egReal")}</Gold></>}</Line>}
      {remedies.usdg === "resign" && <Line art="lantern">{say.with("egRenew", { renew: <Gold small href="/grant#renew">{say("pmRenew")}</Gold> })}</Line>}</>
      : <Why>{say(n.route === "not-mainnet" ? "egElsewhere" : "egKeep")}</Why>)}
    <Why quiet>{say("egLeave")}</Why>
  </>;
}
