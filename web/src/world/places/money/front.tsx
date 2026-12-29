"use client";
/** WHAT IS THERE, WHAT MAY BE DONE WITH IT, AND THE TWO THINGS SOMEBODY COMES HERE FOR: put money in, take money out. */
import { useEffect } from "react";
import { usd } from "@/lib/format";
import { realCashOf } from "@/terminal/account-read";
import { energyView } from "@/terminal/energy-view";
import { workerSilentSince } from "@/terminal/worker-stale";
import { useFrame, useOwner, useTouched } from "../../frame/frame";
import { InSky, OnHill, Pin } from "../../frame/hill";
import { useNow } from "../../frame/now";
import { useNews } from "../../frame/show";
import { Big, Gold, Mist, Plate, Say, Trouble, Why } from "../../kit";
import { moreOrLess, spentToday } from "../../logic/owner-feed";
import { keptSlip } from "../../logic/left-out";
import { planNote, planOf, RESTS_SAID } from "../../logic/plan";
import { useSpoken, useWords } from "../../words";
import { HOME } from "../home/words";
import { recordedAs, worthOf } from "../home/worth";
import { Back, Boards, Golds, Line, useAgentName } from "./bits";
import { Checked } from "./checked";
import { amount, clock, day, when } from "./figures";
import { Limits } from "./limits";
import { More } from "./more";
import { beltOf, dayOf, ethText, pocketsOf, wallOf } from "./pockets";
import { useGoing } from "./going";
import { sentSince, tookLately, wasSent } from "./sent";
import { standOf } from "./stand";
import type { Who } from "./who";
import { MONEY } from "./words";

export function Front({ who, more }: { who: Who; more: boolean }) {
  const say = useWords("money", MONEY), home = useWords("home", HOME), spoken = useSpoken(), f = useFrame(), o = useOwner(), { s, feed, nowMs, simulated, checked } = useNow(), { moved, seen } = useNews();
  const status = o.account?.status, name = useAgentName(), had = who === "own" || who === "check" || who === "stopped";
  const { dollars, wei } = pocketsOf(status), belt = beltOf(o.perDay, dayOf(status), spentToday(feed, nowMs)), wall = wallOf(status, nowMs), stand = who === "own" ? standOf(s.kind) : null, quiet = workerSilentSince(status);
  const worth = had ? worthOf({ kind: who === "own" ? s.kind : who === "check" ? "check" : "stopped", equity: o.mine?.equity ?? null, sent: sentSince(status?.grant?.smartAccount, feed?.countedMs), simulated, realCash: realCashOf(o.account), paperLabel: o.autonomy.moneyLabel, feed, moved: moreOrLess(feed, { simulated, moneyCheck: checked }), stopped: o.stoppedBook?.figures ?? null }) : null;

  const going = useGoing(), took = tookLately(status?.grant?.smartAccount, nowMs), tries = keptSlip(status?.grant?.smartAccount)?.tries ?? [], sum = tries.length === 1 ? amount(Number(tries[0]!.usd6) / 1e6) : say("ptSum");
  // What somebody sent away from here a moment ago is no riddle to them.
  const mineOut = moved?.way === "out" && wasSent(moved, status?.grant?.smartAccount); useEffect(() => { if (mineOut) seen("left"); }, [mineOut]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Where Merrymen pays the network there is one currency in here, and a nought of another would only send somebody on an errand. */
  const ether = status?.gasSponsored !== true || !!wei;
  useTouched((id) => { const to = who !== "own" ? null : id === "chest" || (id === "eth" && !ether) ? "/deposit" : id === "eth" ? "/deposit#ether" : id === "belt" || id === "wall" ? "/limits" : null; if (!to) return false; f.go(to); return true; });

  // On a phone everything else comes instead of the boards, so that it can be seen whole; beside the world there is room for both.
  const rest = more && !f.wide && who !== "reading";
  // Never counted, never traded, and nothing lies in it: that is known, and it is no dash.
  const worthNow = o.mine?.equity ?? null, empty = who === "own" && dollars === 0 && (worthNow === 0 || (worthNow === null && !!feed && feed.measured === null && feed.landed === 0)), /* practice pays no fee, and is told of none */ noFee = who === "own" && !simulated && !stand?.void && wei === 0n && status?.gasSponsored !== true;
  const energy = who === "own" && status?.energy ? energyView(status.energy, nowMs / 1000) : null, spent = energy && energy.kind !== "none" && energy.spent ? status!.energy!.resetsAt * 1000 : null, price = who === "own" ? planNote(planOf(status), nowMs / 1000) : null;
  const number = worth && <Big label={worth.usd === null ? home("worthNone") : say("worth", { usd: usd(worth.usd), name })} roll onPress={() => f.go("/home#holdings")}>{worth.usd === null ? "–" : usd(worth.usd)}</Big>;
  const about = worth && (worth.under?.kind === "recorded" ? worth.usd === null || worth.under.atMs === null ? home("neverRecorded") : home(recordedAs(worth.under), { when: when(worth.under.atMs, nowMs) }) : worth.under?.kind === "cash" ? home("realHere") : worth.under?.kind === "practice" ? <><span>{home("realHere")}</span><br /><span>{home("paper", { label: spoken(worth.under.label), usd: usd(worth.under.paper) })}</span></> : say("under", { name }));
  return <>
    {/* The number stands in the sky where the window is as high as the phone. Where the bars of a browser take their part he and the chest need all of the picture, and the number is the first line of the hill: the stylesheet decides, so that it is right before anything was measured. */}
    {worth && !rest && <InSky className="mny-sky">{number}<p className="mw-air mny-under">{about}</p></InSky>}
    {who === "own" && !f.low && !rest && <><Pin at="chest" up={-0.26} dx={6} keep={6} else={{ x: 0.5, y: 0.94 }}><Label grows big={usd(dollars)} small={say("dollars")} /></Pin>{ether && <Pin at="eth" up={-0.18} dx={-8} keep={6} else={{ x: 0.2, y: 0.94 }}><Label big={ethText(wei)} small={say("fees")} low={noFee} /></Pin>}</>}
    <OnHill label={say("title")} className="mny mny-front">
      {worth && !rest && <div className="mny-here"><div>{number}<p>{about}</p></div>{who === "own" && <p className="mny-pockets"><span><b>{usd(dollars)}</b> {say("dollars")}</span>{ether && <span data-low={noFee || undefined}><b>{ethText(wei)}</b> {say("fees")}</span>}</p>}</div>}
      {rest ? <><Say size="m">{say("rest")}</Say><More who={who} /></> : who === "reading" ? <Mist>{say("reading")}</Mist>
        : who === "unread" ? <><Trouble onRetry={o.refreshAccount} busy={o.accountBusy} retry={say("retry")}>{say("unread")}</Trouble></>
        : who === "out" ? <><Say>{say("signedOut")}</Say><Boards><Plate href="/create">{say("connect")}</Plate></Boards></>
        : who === "none" || who === "perps" ? <><Say>{say("nothing")}</Say><Boards><Plate href="/create">{say("meet")}</Plate></Boards></>
        : who === "stopped" ? <><Say>{say("stopped", { name })}</Say><Boards><Plate href="/withdraw">{say("out")}</Plate></Boards><Golds><Gold href="/home#start">{say("startAgain")}</Gold></Golds></>
        : who === "check" ? <Checked />
        : <>
          {moved?.way === "out" && !mineOut && <Line art="warning">{say.with("left", { time: clock(moved.atMs), usd: <b>{amount(moved.usd)}</b>, stop: <Gold small onPress={() => { seen("left"); f.go("/home#stop"); }}>{say("leftStop")}</Gold> })}</Line>}
          {stand ? <div className="mny-stand"><Say size="m">{stand.say === "ended" && s.atMs !== null ? home("ended", { day: day(s.atMs, nowMs) }) : home(stand.say === "ended" ? "endedSome" : stand.say)}</Say><Why lines={2}>{home(stand.why)}</Why>{stand.act && <Boards><Plate onPress={() => f.go(o.resignHref)}>{home(stand.act === "chain" ? "signChain" : "renew")}</Plate>{stand.act === "fewer" && <Gold small href="/settings#token">{home("fewer")}</Gold>}</Boards>}</div> : null}
          {!stand && o.autonomy.rule === "sells-only" && <div className="mny-stand"><Say size="m">{home("sellsOnly")}</Say></div>}
          {!stand && empty && <Say size="m">{say("empty")}</Say>}
          {(going === "way" || going === "unheard" || going === "none") && <Line art="box">{say(going === "way" ? "ptGoing" : going === "none" ? "ptGoingNot" : "ptUnheard", { usd: sum })} <Gold small href="/withdraw">{say("ptGoingLook")}</Gold></Line>}
          {took && <Line art="box">{say("ptTookAt", { usd: amount(took.usd), time: clock(took.atMs) })}</Line>}
          <Boards><Plate small href="/deposit">{say("add")}</Plate><Plate small href="/withdraw">{say("out")}</Plate></Boards>
          {moved?.way === "in" && <Line art="coin">{home.with("nCame", { usd: <b>{amount(moved.usd)}</b> })}</Line>}
          {noFee && <Line art="lamp">{say("noFee")} <Gold small href="/deposit#ether">{say("noFeeAct")}</Gold></Line>}
          {price?.rests ? <Line art="bowl">{home(RESTS_SAID[price.end], { day: day(price.until * 1000, nowMs) })} <Gold small href="/money#energy">{home("nRestsMore")}</Gold></Line> : spent !== null && <Line art="bowl">{home("nEnergy", { time: when(spent, nowMs) })} <Gold small href="/money#energy">{home("nEnergyMore")}</Gold></Line>}
          {!stand?.void && <Limits belt={belt} wall={wall} quietAt={quiet === null ? null : quiet * 1000} nowMs={nowMs} />}
        </>}
      {rest ? <Golds><Back /></Golds> : who !== "reading" && <><Golds>{SIDE[who] && <Gold href="/withdraw">{say(SIDE[who])}</Gold>}{who === "perps" && o.modeOffered && <Gold href="/perps">{say("myPerps")}</Gold>}{had || who === "none" || who === "perps" ? <Gold href="/you">{say("account")}</Gold> : null}{!f.wide && <Gold href="/money#more">{say("more")}</Gold>}</Golds>
        {f.wide && <More who={who} />}</>}
    </OnHill>
  </>;
}

/** The way out, for whoever has no open chest in front of them. */
const SIDE: Partial<Record<Who, "out" | "haveKey" | "hadOne">> = { unread: "out", out: "haveKey", none: "hadOne", perps: "hadOne" };

/** A paper label tied to a thing in the picture. One that grows does it to the right, away from its neighbour: "11,40 US$" is longer than "$11.40". */
const Label = ({ big, small, low, grows }: { big: string; small: string; low?: boolean; grows?: boolean }) => <div className={grows ? "mny-grows" : undefined}><span className="mny-label" data-low={low || undefined}><b>{big}</b><i>{small}</i></span></div>;
