"use client";
/**
 * ADD MONEY, one question at a time: what money cannot mend, what somebody has, where to send it, and whether it came.
 * Opening any of this sends nothing and signs nothing. The money leaves only from its owner's own wallet.
 */
import { useEffect, useRef, useState } from "react";
import { CASH, explorerFor } from "@merrymen/core";
import { arrivalOf } from "@/lib/deposit-arrival";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { useNow } from "../../frame/now";
import { useNews, useQuiet, useShow } from "../../frame/show";
import { Address, Fold, Gold, Mist, Plate, Say, Trouble, Why } from "../../kit";
import { fundingNotices } from "../../logic/fundingNotices";
import type { OwnerFeed } from "../../logic/owner-feed";
import { useArrivalWatch } from "../../logic/useArrivalWatch";
import { useCopy } from "../../logic/useCopy";
import { useGloamFunding } from "../../logic/useGloamFunding";
import { useWords } from "../../words";
import { GLOAM } from "../../words-gloam";
import { HOME } from "../home/words";
import { AddressSheet } from "./address-sheet";
import { Arrived, ArrivedSky, OnTheWay } from "./arrived";
import { Back, Boards, Golds, Line, useAgentName, useEvery, useFromTop } from "./bits";
import { ANY, cameOf, isIn, isStraight, movedByTrade, sureOf } from "./came";
import { Coin } from "./coins";
import { Convert } from "./convert";
import { Ether } from "./ether";
import { day } from "./figures";
import { pocketsOf } from "./pockets";
import { firstOf, type First } from "./wait";
import type { Who } from "./who";
import { MONEY } from "./words";

/** While an address lies open somebody is waiting for their money: the account is read this often instead of once a minute. */
export const DEPOSIT_EVERY_MS = 15_000;
type Way = "start" | "usdg" | "eth" | "sol" | "none" | "ether";
const WAYS: Record<string, Way> = { usdg: "usdg", "from-eth": "eth", "from-sol": "sol", "none-yet": "none", ether: "ether", eth: "ether" };

export function Add({ who, open }: { who: Who; open: string | null }) {
  const say = useWords("money", MONEY), o = useOwner(), name = useAgentName(), grant = o.account?.status.grant;
  if ((who === "own" || who === "check") && grant) return <Ways key={grant.smartAccount} agent={grant.smartAccount} chainId={grant.chainId} who={who} open={open} />;
  return <OnHill label={say("add")} className="mny">
    {who === "reading" ? <Mist>{say("reading")}</Mist>
      : who === "unread" ? <Trouble onRetry={o.refreshAccount} busy={o.accountBusy} retry={say("retry")}>{say("unread")}</Trouble>
      : who === "out" ? <><Say>{say("addOut")}</Say><Boards><Plate href="/create">{say("connect")}</Plate></Boards></>
      : who === "stopped" ? <><Say>{say("addStopped", { name })}</Say><Boards><Plate href="/home#start">{say("startAgain")}</Plate></Boards></>
      : who === "check" ? <><Say size="m">{say("wait")}</Say><Why>{say("noAddress")}</Why></>
      : <><Say>{say("nothing")}</Say><Boards><Plate href="/create">{say("meet")}</Plate></Boards></>}
    {who !== "reading" && <Golds>{(who === "stopped" || who === "unread" || who === "check") && <Gold href="/withdraw">{say("out")}</Gold>}{who === "out" && <Gold href="/withdraw">{say("haveKey")}</Gold>}<Back /></Golds>}
  </OnHill>;
}

function Ways({ agent, chainId, who, open }: { agent: string; chainId: number; who: Who; open: string | null }) {
  const say = useWords("money", MONEY), f = useFrame(), o = useOwner(), { s, feed, nowMs } = useNow(), { moved, seen } = useNews(), show = useShow(), name = useAgentName();
  const status = o.account!.status, { dollars, wei } = pocketsOf(status), sponsored = status.gasSponsored === true, needsFee = wei === 0n && !sponsored;
  const { converts, network, agentUsdg, watch, setWatch, startWatch, stopWatching } = useArrivalWatch({ agent, chainId, balances: status.balances });
  const [anyway, setAnyway] = useState(false), way: Way = WAYS[open ?? ""] ?? "start", first = firstOf(who === "check" ? "check" : s.kind, status.liveBlocker), held = (first?.kind === "wait" || first?.kind === "stand") && !anyway;
  const arrival = watch ? arrivalOf(watch, agentUsdg, nowMs) : null, sure = useSure(arrival?.kind === "arrived", feed);
  const came = watch && arrival ? cameOf({ arrival, watch, traded: movedByTrade(feed, status, watch.openedAt), sure, booked: moved }) : null, here = came !== null && isIn(came) ? came : null, still = came !== null && !isIn(came) ? came : null;
  const relay = watch !== null && !isStraight(watch), chain = `${explorerFor(chainId)}/address/${agent}`;

  // Somebody who has the address in front of them is waited for from this moment on: what it holds now is known, and only then.
  useEffect(() => { if (converts && way === "usdg" && !held && !watch && agentUsdg !== null) setWatch({ baseline: agentUsdg, minOut: ANY, openedAt: Date.now() }); }, [converts, way, held, watch, agentUsdg, setWatch]);
  useEvery(DEPOSIT_EVERY_MS, !held && !here && (watch !== null || way === "usdg" || way === "ether"), o.refreshAccount);

  // The first look that finds it: a sack comes down the shaft. The books will count the same money later; it is not told twice.
  const told = useRef(false), usd = here?.kind === "in" ? here.usd : null; useQuiet(here !== null, "money came");
  useEffect(() => { if (!here || told.current) return; told.current = true; f.world.hold("drop:usd"); f.world.hold(null); if (usd !== null) show.came(usd); }, [here, usd, f.world, show]);
  // Whoever leaves has read it. An address that was only looked at is not waited for any longer either; what was signed on Relay is.
  const end = () => { if (told.current) { told.current = false; stopWatching(); seen("came"); } else if (watch && isStraight(watch)) stopWatching(); };
  const last = useRef(end); last.current = end; useEffect(() => () => last.current(), []);

  const waiting = relay && still !== null && (way === "start" || way === "eth" || way === "sol"), view = here ? "in" : held ? "held" : waiting ? "waiting" : way; useFromTop(view);
  const converting = !held && !here && converts && (way === "eth" || way === "sol");
  return <>
    {here && <ArrivedSky came={here} />}
    <OnHill label={say("add")} className="mny">
      {here ? <Arrived came={here} waits={first?.kind === "wait" || first?.kind === "stand"} needsFee={needsFee} onRead={(href) => { last.current(); f.go(href); }} />
        : held ? <Before first={first!} onAnyway={() => setAnyway(true)} />
        : <>
          {waiting && <>
            <OnTheWay alone came={still!} straight={false} chain={chain} />
            {needsFee && <Line art="lamp">{say("roadToo")} <Gold small href="/deposit#ether">{say("noFeeAct")}</Gold></Line>}
            <Golds><Gold onPress={stopWatching}>{say("notSigned")}</Gold><Back /></Golds></>}
          {/* What was typed is still there for whoever comes back without having signed. */}
          {converting && <div hidden={waiting}><Convert key={way} coin={way === "eth" ? "eth" : "sol"} agent={agent} name={name} onLeave={startWatch} /></div>}
          {!waiting && !converting && (way === "ether" ? <Ether agent={agent} name={name} network={network} converts={converts} wei={wei} sponsored={sponsored} homePaid={status.withdrawalPaid === true} chain={chain} />
            : way === "usdg" ? <>
              <Say size="m">{say("usdgHere")}</Say>
              {still ? <OnTheWay came={still} straight={!relay} chain={chain} /> : converts && agentUsdg === null ? <Line art="warning">{say("unreadCash")} {say("unreadCashWhy")}</Line> : null}
              <AddressSheet value={agent} name={name} only={say(converts ? "usdgOnly" : "usdgTest", { network })} not={say("usdgOther")} />
              {sponsored ? <Why quiet>{status.withdrawalPaid ? `${say("feePaidShort")} ${say("feePaidOut")}` : say("feePaid")}</Why> : needsFee ? <Line art="lamp">{say("roadToo")} <Gold small href="/deposit#ether">{say("noFeeAct")}</Gold></Line> : null}
              {converts && <Fold label={say("whichUsdg")}><div className="mny-fold mny-which"><p>{say("whichUsdgWhy")}</p><Address value={CASH.USDG} label={say("usdgOwn")} /></div></Fold>}
              <Private agent={agent} chainId={chainId} on={who !== "check"} />
              <Golds><Gold href="/deposit">{say("otherWay")}</Gold><Back /></Golds></>
            : way === "none" ? <None agent={agent} name={name} />
            : <Start first={first} fresh={dollars === 0 && !!feed && feed.measured === null && feed.landed === 0} poor={needsFee && (dollars ?? 0) > 0} converts={converts} />)}
        </>}
    </OnHill>
  </>;
}

/** Looked at twice, or nothing there that could have been sold. */
function useSure(rose: boolean, feed: OwnerFeed | null): boolean {
  const roseAt = useRef<number | null>(null), read = useRef<{ feed: OwnerFeed | null; at: number | null }>({ feed: null, at: null });
  if (!rose) roseAt.current = null; else roseAt.current ??= Date.now(); if (feed && read.current.feed !== feed) read.current = { feed, at: Date.now() };
  return sureOf({ landed: feed?.landed, roseAt: roseAt.current, feedAt: read.current.at });
}

/** What money cannot mend. It is their money: the page can still be opened. */
const WAIT: Record<Extract<First, { kind: "wait" }>["why"], [keyof typeof HOME, keyof typeof HOME | null]> = {
  held: ["held", "heldWhy"], "not-open": ["notOpen", "notOpenWhy"], "sells-only": ["sellsOnly", null], "no-executor": ["noExecutor", "noExecutorWhy"], "switched-off": ["switchedOff", "switchedOffWhy"], check: ["check", "checkWhy"],
};
function Before({ first, onAnyway }: { first: NonNullable<First>; onAnyway: () => void }) {
  const say = useWords("money", MONEY), home = useWords("home", HOME), f = useFrame(), o = useOwner(), { s, nowMs } = useNow(), golds = <Golds><Gold onPress={onAnyway}>{say("anyway")}</Gold><Back /></Golds>;
  if (first.kind === "stand") {
    const { stand } = first; return <><Say size="m">{stand.say === "ended" && s.atMs !== null ? home("ended", { day: day(s.atMs, nowMs) }) : home(stand.say === "ended" ? "endedSome" : stand.say)}</Say><Why>{home(stand.why)}</Why>
      <Boards><Plate onPress={() => f.go(o.resignHref)}>{home(stand.act === "chain" ? "signChain" : "renew")}</Plate></Boards>{golds}</>;
  }
  if (first.kind === "line") return null; const [what, why] = WAIT[first.why];
  return <><Say>{say("wait")}</Say><Why>{home(what)}{why ? ` ${home(why)}` : ""}</Why>{first.why === "switched-off" && <Boards><Plate href="/settings#real-money">{home("turnOn")}</Plate></Boards>}{golds}</>;
}

function Start({ first, fresh, poor, converts }: { first: First; /** Nothing ever lay here. */ fresh: boolean; /** Dollars, and nothing to pay the fee with. */ poor: boolean; converts: boolean }) {
  const say = useWords("money", MONEY), home = useWords("home", HOME), o = useOwner(), energy = o.account ? fundingNotices(o.account).energy : null;
  return <>
    {first?.kind === "line" && <Line art={first.why === "silent" ? "moon" : "letter"}>{home(first.why === "picked" ? "picked" : first.why === "picked-late" ? "late" : "silentSome")} {say("cantSay")}</Line>}
    {poor && <><Say size="m">{home("noFee")}</Say><Boards><Plate href="/deposit#ether">{home("addEther")}</Plate></Boards></>}
    {poor ? <p className="mny-or">{say("orDollars")}</p> : <Say size="m">{say(fresh ? "doYou" : "whatHave")}</Say>}
    <div className="mny-coins"><Coin has="usdg" name={say("usdg")} under={say("usdgIs")} href="/deposit#usdg" />{converts && <><Coin has="eth" name={say("eth")} under={say("ethIs")} href="/deposit#from-eth" /><Coin has="sol" name={say("sol")} under={say("solIs")} href="/deposit#from-sol" /></>}</div>
    <Why quiet>{say(converts ? "turns" : "whereTest")}</Why>
    <Golds><Gold href="/deposit#none-yet">{say(fresh ? "noneYet" : "noneNow")}</Gold>{!poor && converts && <Gold href="/deposit#ether">{say("onlyFees")}</Gold>}{energy && <Gold href="/money#energy">{say("forThinking")}</Gold>}<Back /></Golds>
  </>;
}

/** No crypto yet. Somebody who has some is the shortest road, and nobody is sent to a seller by name. */
function None({ agent, name }: { agent: string; name: string }) {
  const say = useWords("money", MONEY), text = say("askText", { name, address: agent }), { done, copy } = useCopy(text), [asked, setAsked] = useState(false);
  const ask = async () => { try { if (navigator.share) { await navigator.share({ text }); setAsked(true); return; } } catch (e) { if ((e as { name?: string } | null)?.name === "AbortError") return; } await copy(); };
  return <><Say size="m">{say("noneSay")}</Say><Why>{say("noneWhy")}</Why><Boards><Plate onPress={() => void ask()}>{say("askSome")}</Plate></Boards>
    <p className="mny-told" role="status">{done ? say("askCopied") : asked ? say("asked") : ""}</p>
    <Why quiet>{say("noneRisk")}</Why><Golds><Gold href="/deposit">{say("haveSome")}</Gold><Back /></Golds></>;
}

/** From a private balance, where this build offers it. The words are its own. */
function Private({ agent, chainId, on }: { agent: string; chainId: number; on: boolean }) {
  const say = useWords("gloam", GLOAM), { href, status, copyAddress, copyBlocked } = useGloamFunding({ address: agent, chainId }); if (!href || !on) return null;
  return <Fold label={say("title")}><div className="mny-fold">
    <p>{say("body")}</p><p>{say("public")}</p><p>{say("beta")}</p><p>{say("steps")}</p><p>{say("unchanged")}</p>
    <Boards><Plate small onPress={() => void copyAddress()} busy={copyBlocked}>{say(status === "copying" ? "copying" : "copy")}</Plate><Plate small href={href}>{say("open")}</Plate></Boards>
    {status === "copied" && <p role="status">{say("copied")}</p>}{status === "failed" && <div role="alert"><p>{say("copyFailed")}</p><p className="mny-raw">{agent}</p></div>}
  </div></Fold>;
}
