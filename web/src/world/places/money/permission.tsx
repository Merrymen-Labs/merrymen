"use client";
/**
 * WHAT YOUR AGENT MAY DO, and until when. The wall is what the account itself refuses; the belt is what our software counts;
 * the two are never drawn alike. Everything that signs lies one step further, in renewal.tsx.
 */
import { useEffect, useState, type ReactNode } from "react";
import { isPrivyOwned } from "@/lib/session";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { useNow } from "../../frame/now";
import { Address, Fold, Gold, Mist, Plate, Say, Trouble, Why } from "../../kit";
import { spentToday } from "../../logic/owner-feed";
import { useWords } from "../../words";
import { HOME } from "../home/words";
import { allowedBy, type Allowed } from "./allowed";
import { Boards, Golds, Line, useAgentName, useFromTop } from "./bits";
import { Stonework, Strap } from "./drawn";
import { day } from "./figures";
import { beltWords } from "./limits";
import { capText, type Cap, CAPS } from "./numbers";
import { OtherSignIn } from "./out-door";
import { KeepIt } from "./own-key";
import { beltOf, dayOf } from "./pockets";
import { Renewal, type useSteps } from "./renewal";
import { SignIn } from "./sign-in";
import type { SpotGrant } from "./spot";
import { standOf } from "./stand";
import type { Who } from "./who";
import { MONEY } from "./words";

/** The sign-in may still be on its way into this browser: that is waited for this long before anybody is asked to connect again. */
const SOON_MS = 4000;
/** Renewing lies open at these: today's address, and the two this page writes itself. */
const OPEN = ["resign", "renew", "limits"];

export function Permission({ g, steps, who, wallets }: { g: SpotGrant; steps: ReturnType<typeof useSteps>; who: Who; /** The keys kept in this browser, for when nobody else answers. */ wallets: ReactNode }) {
  const say = useWords("money", MONEY), f = useFrame(), name = useAgentName(), [picked, setPicked] = useState<Cap | null>(null), [edit, setEdit] = useState(false);
  const wants = OPEN.includes(f.here.open ?? ""), busy = g.renewing || g.renewed, view = busy || (wants && who !== "check") ? "next" : "now"; useFromTop(view);
  useEffect(() => { if (f.here.open === "limits") setEdit(true); else if (!f.here.open) { setEdit(false); setPicked(null); } }, [f.here.open]);
  const to = (at: "renew" | "limits", cap: Cap | null = null) => { setPicked(cap); f.go(`/grant#${at}`); }, back = () => (f.here.open === "resign" ? f.go("/grant", { replace: true }) : f.back());
  return <OnHill label={say("pm")} className="mny">{
    // What is being signed, and how it ended, stays: no other reading takes it away.
    busy ? <Next g={g} steps={steps} name={name} picked={picked} onPick={setPicked} edit={edit} onEdit={() => setEdit(true)} onBack={back} />
      : who === "out" ? <Hand say="pmOut"><SignIn onDone={g.tryAccountAgain} /></Hand>
      : g.phase === "failed" || who === "unread" ? <>{g.error && <p className="mny-told mny-told-no" role="alert">{g.error}</p>}<Trouble onRetry={g.tryAccountAgain} retry={say("retry")}>{say("pmFailed")}</Trouble>{wallets}<Golds><Gold href="/withdraw">{say("out")}</Gold><Gold href="/money">{say("back")}</Gold></Golds></>
      : who === "reading" || (g.phase === "checking" && (who === "stopped" || view === "next")) ? <Mist>{say("reading")}</Mist>
      : who === "none" || who === "perps" ? <><Say>{say("pmNone")}</Say><Boards><Plate href="/create">{say("meet")}</Plate></Boards><Golds><Gold href="/you#old-wallet">{say("hadOne")}</Gold><Gold href="/money">{say("back")}</Gold></Golds></>
      : !g.grant && who === "stopped" ? <><Say>{say("pmStopped", { name })}</Say><Boards><Plate href="/home">{say("startAgain")}</Plate></Boards><Golds><Gold href="/withdraw">{say("out")}</Gold><Gold href="/you#old-wallet">{say("oldWallet")}</Gold><Gold href="/money">{say("back")}</Gold></Golds></>
      : view === "next" ? <Next g={g} steps={steps} name={name} picked={picked} onPick={setPicked} edit={edit} onEdit={() => setEdit(true)} onBack={back} />
      : <Facts g={g} who={who} onNext={to} />
  }</OnHill>;
}

/** Whose hand is there to sign; only with the right one is there a form at all. */
function Next(p: Parameters<typeof Renewal>[0]) {
  const { g } = p, say = useWords("money", MONEY), [late, setLate] = useState(false); useEffect(() => { const t = setTimeout(() => setLate(true), SOON_MS); return () => clearTimeout(t); }, []);
  const back = <Gold onPress={p.onBack}>{say("back")}</Gold>, grant = g.grant; if (!grant) return <Mist>{say("reading")}</Mist>;
  if (!g.backedUp && !g.desynced && !g.renewing && !g.renewed && !isPrivyOwned(grant) && grant.demoOwnerPrivateKey) return <KeepIt g={g} />;
  if (!g.resignBy) return isPrivyOwned(grant) ? late ? <><Say>{say("hdSign")}</Say><Why>{say("hdSignWhy")}</Why><SignIn onDone={g.tryAccountAgain} /><Golds>{back}</Golds></> : <><Mist>{say("findHand")}</Mist><Golds>{back}</Golds></>
    : <><Say>{say("hdKey")}</Say><Address value={grant.smartAccount} label={say("address")} copy={false} /><Boards><Plate href="/you#old-wallet">{say("hdKeyGo")}</Plate></Boards><Golds><Gold href="/withdraw">{say("out")}</Gold>{back}</Golds></>;
  // Another email or X is here than the one that made it. Its signature would be refused, so nobody is asked for it.
  const mine = g.resignerAddress(); if (g.resignBy === "privy" && mine && grant.owner && mine.toLowerCase() !== grant.owner.toLowerCase() && !g.renewing && !g.renewed) return <OtherSignIn owner={grant.owner} mine={mine} golds={back} />;
  return <Renewal {...p} />;
}
const Hand = ({ say: word, children }: { say: "pmOut"; children: ReactNode }) => { const say = useWords("money", MONEY); return <><Say>{say(word)}</Say><Why>{say("signInSame")}</Why>{children}<Golds><Gold href="/money">{say("back")}</Gold></Golds></>; };

function Facts({ g, who, onNext }: { g: SpotGrant; who: Who; onNext: (at: "renew" | "limits", cap?: Cap) => void }) {
  const say = useWords("money", MONEY), home = useWords("home", HOME), o = useOwner(), { s, feed, nowMs } = useNow(), status = o.account?.status, grant = status?.grant ?? g.grant; if (!grant) return <Mist>{say("reading")}</Mist>;
  // A part that was not read is a dash, never a nought and never a number of ours.
  const caps: Partial<Record<Cap, number>> = grant.caps ?? {}, stand = who === "own" ? standOf(s.kind) : null, held = who === "stopped", check = who === "check", { list, open, where } = allowedBy(grant as never, { coins: g.customTokens, v4: g.v4Adapter });
  const belt = beltOf(o.perDay, dayOf(status), spentToday(feed, nowMs)), text = (k: Cap) => { const n = caps[k]; return typeof n === "number" ? capText(k, n, say) : "–"; }, end = grant.expiresAt ? day(grant.expiresAt * 1000, nowMs) : "–";
  const word = (k: Cap, shown = text(k)) => { if (check) return <b>{shown}</b>; return <Gold label={say("pmNumber", { what: say(CAPS[k].label), n: shown })} onPress={() => onNext("limits", k)}>{shown}</Gold>; }, line = (l: Allowed) => say(l.say, l.holes as never);
  // Just signed: a second signature now would end the first one. And where renewing mends nothing it is not offered.
  const fresh = s.kind === "picked" || s.kind === "picked-late", act = check || (stand && !stand.act) ? null : stand?.act === "chain" ? <Boards><Plate href="/grant?chain=4663#resign">{say("pmRenew")}</Plate></Boards> : <Boards><Plate onPress={() => (held && g.session?.hosted === false && !g.replacementRequired ? g.reArmOrReview() : onNext("renew"))} busy={g.reArming}>{say(held ? "startAgain" : "pmRenew")}</Plate></Boards>;
  return <>
    {held ? <><Say>{say("pmHeldHere")}</Say><Why>{say("pmHeldWhy")}</Why></> : check ? <><Say>{home("check")}</Say><Why>{say("pmCheck")}</Why></> : stand ? <><Say>{stand.say === "ended" ? home("ended", { day: end }) : home(stand.say)}</Say><Why>{home(stand.why)}</Why></>
      : <Say>{say.with("pmSay", { each: word("perTradeUsdg"), day: word("dailyUsdg"), until: word("expiryDays", end) })}</Say>}
    {act}{g.error && <p className="mny-told mny-told-no" role="alert">{g.error}</p>}
    {!check && !fresh && <Golds>{stand?.act === "fewer" && <Gold href="/settings#trading-basket">{home("fewer")}</Gold>}<Gold onPress={() => onNext("limits")}>{say("pmEdit")}</Gold></Golds>}
    {(held || stand || check) && <p className="mny-was">{say("pmNow")} {say("pmSay", { each: text("perTradeUsdg"), day: text("dailyUsdg"), until: end })}</p>}

    <section className="mny-half"><Stonework /><Say as="h2" size="m">{say("pmWall")}</Say><Why>{say("pmWallWhy", { each: text("perTradeUsdg"), until: end })}</Why>
      {open.map((l) => <Line key={l.say} art={l.say === "pmVault" ? "box" : "warning"}>{line(l)}</Line>)}
      <Fold label={say("pmList")}><ul className="mny-list">{list.map((l) => <li key={l.say}>{line(l)}</li>)}</ul>{[...(grant.sessionKeyAddress ? [{ say: "pmExpert" as const, address: grant.sessionKeyAddress }] : []), ...where].map((a) => <Address key={a.say} value={a.address} label={say(a.say)} copy={false} />)}<p>{say("pmOnNet", { network: say(grant.chainId === 4663 ? "netReal" : "netTest") })}</p></Fold></section>
    <section className="mny-half"><Strap share={stand?.void || held ? 0 : belt.share ?? 0} /><Say as="h2" size="m">{say("pmBelt")}</Say><Why>{say("pmBeltWhy", { n: text("maxOpsPerDay"), loss: caps.maxDrawdownPct ?? "–" })} {!stand?.void && !held && !check ? beltWords(belt, say, null, nowMs) + "." : say("beltOnly", { limit: text("dailyUsdg") }) + "."}</Why></section>

    {g.uncoveredNames.length > 0 && <Line art="warning">{say("pmMissing", { names: g.uncoveredNames.join(", ") })}</Line>}
    {g.watchedNotTraded.length > 0 && <Line art="basket">{say("pmWatched", { names: g.watchedNotTraded.join(", ") })} <Gold small href="/settings#trading-basket">{say("pmBasket")}</Gold></Line>}
    <Golds><Gold href="/grant#permission-security">{say("end")}</Gold><Gold href="/you#keys">{say("keys")}</Gold><Gold href="/money">{say("back")}</Gold></Golds>
  </>;
}
