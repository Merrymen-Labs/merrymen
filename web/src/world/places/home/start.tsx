"use client";
/**
 * STARTING AGAIN, on Home's hill, by one bow. Where this browser holds the old permission it is renewed on its own page;
 * where it does not, a new one is signed here under the same name and way of trading. What will be spendable is written
 * under the bow before it is drawn.
 */
import { useFrame, useOwner } from "../../frame/frame";
import { Aside, Bow, Gold, Say, Trouble, Why } from "../../kit";
import { amount } from "../../logic/amount";
import { START } from "../../logic/stop-words";
import { useStartAgain } from "../../logic/useStartAgain";
import { useWords } from "../../words";
import { HOME } from "./words";

export default function Start() {
  const { account, accountFailed, refreshAccount } = useOwner(), { go } = useFrame(), say = useWords("home", HOME), start = useWords("start", START), it = useStartAgain({ account, accountFailed, refreshAccount }), { phase, limits, error } = it;
  const out = <Gold small href="/withdraw">{say("takeOut")}</Gold>, ask = limits ? start("ask", { buy: amount(limits.perTradeUsdg), day: amount(limits.dailyUsdg) }) : null;
  return <div className="home-start">
    {phase === "checking" || phase === "none" ? <p className="mw-quiet" role="status">{say("reading")}</p>
      : phase === "unread" ? <Trouble onRetry={it.readAgain}>{start("unread")}</Trouble>
      : phase === "connect" ? <><Why lines={3}>{start("connect")}</Why><Bow small onDraw={() => go("/create")}>{start("bow")}</Bow></>
      : phase === "signing" ? <Say as="p" size="s">{it.status || start("signing")}</Say>
      : phase === "signed" ? <Say as="p" size="s">{start("signed")}</Say>
      : phase === "not-stored" ? <Trouble onRetry={() => void it.retry()}>{error || start("notStored")}</Trouble>
      : <>{ask && <Why>{ask}</Why>}<Bow onDraw={it.startAgain} disabled={phase === "number" && !limits} why={phase === "number" && !limits ? start("numbers") : undefined}>{start("bow")}</Bow><Why quiet>{start(phase === "renew" ? "renew" : "number")}</Why>{phase === "number" && <Aside href="/create">{start("other")}</Aside>}{error && <p className="mw-warned" role="alert">{error}</p>}</>}
    <p className="home-row">{out}</p>
  </div>;
}
