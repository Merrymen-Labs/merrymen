"use client";
/** WHAT IS THERE, WHAT MAY BE DONE WITH IT, AND THE TWO THINGS SOMEBODY COMES HERE FOR: put money in, take money out. */
import { useEffect, useState, type ReactNode } from "react";
import { usd } from "@/lib/format";
import { realCashOf } from "@/terminal/account-read";
import { energyView } from "@/terminal/energy-view";
import { workerSilentSince } from "@/terminal/worker-stale";
import { useFrame, useOwner, useTouched, useWorld } from "../../frame/frame";
import { InSky, OnHill, Pin } from "../../frame/hill";
import { useGuest } from "../../frame/him";
import { useNow } from "../../frame/now";
import { useNews } from "../../frame/show";
import { Art, Big, Gold, Mist, Plate, Say, Trouble, Why } from "../../kit";
import { draftLook } from "../../logic/looks";
import { moreOrLess, spentToday } from "../../logic/owner-feed";
import { lookOf, type Look } from "../../look";
import { useWords } from "../../words";
import { HOME } from "../home/words";
import { worthOf } from "../home/worth";
import { Checked } from "./checked";
import { amount, clock, day, when } from "./figures";
import { Limits } from "./limits";
import { More } from "./more";
import { beltOf, dayOf, ethText, pocketsOf, wallOf } from "./pockets";
import { standOf } from "./stand";
import type { Who } from "./who";
import { MONEY } from "./words";

export function Front({ who, more }: { who: Who; more: boolean }) {
  const say = useWords("money", MONEY), home = useWords("home", HOME), world = useWorld(), f = useFrame(), o = useOwner(), { s, feed, nowMs, simulated, checked } = useNow(), { moved, seen } = useNews();
  const status = o.account?.status, name = o.stoppedAgent?.name ?? o.mine?.name ?? "", had = who === "own" || who === "check" || who === "stopped";
  const { dollars, wei } = pocketsOf(status), belt = beltOf(o.perDay, dayOf(status), spentToday(feed, nowMs)), wall = wallOf(status, nowMs), stand = who === "own" ? standOf(s.kind) : null, quiet = workerSilentSince(status);
  const last = o.stoppedBook?.figures?.equityUsdg ?? null, worth = had ? worthOf({ kind: who === "own" ? s.kind : who === "check" ? "check" : "stopped", equity: o.mine?.equity ?? null, simulated, realCash: realCashOf(o.account), paperLabel: o.autonomy.moneyLabel, feed, moved: moreOrLess(feed, { simulated, moneyCheck: checked }), stopped: o.stoppedBook?.figures ?? null }) : null;

  // The chest is as full as the pocket, or as it was when somebody last looked. Nothing read, and it lies under a cloth.
  const shown = who === "own" ? dollars : who === "stopped" ? last : who === "out" || who === "none" || who === "perps" ? 0 : null, open = who === "own" || who === "stopped", eth = who === "own" && wei !== null ? Number(wei) / 1e18 : who === "own" || had ? null : 0;
  useEffect(() => { world.data("chest", { open, dollars: shown, eth }); }, [world, open, shown, eth]);
  // Where nobody has an agent yet, the one they were dressing sits there; before that, somebody.
  const nobody = who === "out" || who === "none", [guest, setGuest] = useState<Look | null>(null); useEffect(() => setGuest(nobody ? draftLook() ?? lookOf("") : null), [nobody]); useGuest(guest);
  useTouched((id) => { const to = who !== "own" ? null : id === "chest" ? "/deposit" : id === "eth" ? "/deposit#ether" : id === "belt" || id === "wall" ? "/limits" : null; if (!to) return false; f.go(to); return true; });

  // On a small screen the picture is too low for paper labels: the same two figures stand in the hill then.
  // On a phone everything else comes instead of the boards, so that it can be seen whole; beside the world there is room for both.
  const low = !f.wide && f.h < 700, rest = more && !f.wide && who !== "reading";
  // Never counted, never traded, and nothing lies in it: that is known, and it is no dash.
  const worthNow = o.mine?.equity ?? null, empty = who === "own" && dollars === 0 && (worthNow === 0 || (worthNow === null && !!feed && feed.measured === null && feed.landed === 0)), noFee = who === "own" && !stand?.void && wei === 0n && status?.gasSponsored !== true;
  const energy = who === "own" && status?.energy ? energyView(status.energy, nowMs / 1000) : null, spent = energy && energy.kind !== "none" && energy.spent ? status!.energy!.resetsAt * 1000 : null;
  return <>
    {worth && <InSky className="mny-sky">
      <Big label={worth.usd === null ? home("worthNone") : say("worth", { usd: usd(worth.usd), name })} roll onPress={() => f.go("/home#holdings")}>{worth.usd === null ? "–" : usd(worth.usd)}</Big>
      <p className="mw-air mny-under">{worth.under?.kind === "recorded" ? worth.usd === null || worth.under.atMs === null ? home("neverRecorded") : home(worth.under.paper ? "lastPractice" : "lastRecorded", { when: when(worth.under.atMs, nowMs) }) : worth.under?.kind === "cash" ? home("realHere") : worth.under?.kind === "practice" ? <><span>{home("realHere")}</span><br /><span>{home("paper", { label: worth.under.label, usd: usd(worth.under.paper) })}</span></> : say("under", { name })}</p>
    </InSky>}
    {who === "own" && !low && !rest && <><Pin at="chest" up={-0.26} dx={46} keep={6} else={{ x: 0.6, y: 0.94 }}><Label big={usd(dollars)} small={say("dollars")} /></Pin><Pin at="eth" up={-0.18} dx={-8} keep={6} else={{ x: 0.2, y: 0.94 }}><Label big={ethText(wei)} small={say("fees")} low={noFee} /></Pin></>}
    <OnHill label={say("title")} className="mny mny-front">
      {rest ? <><Say size="m">{say("rest")}</Say><More who={who} /></> : who === "reading" ? <Mist>{say("reading")}</Mist>
        : who === "unread" ? <><Trouble onRetry={o.refreshAccount} busy={o.accountBusy} retry={say("retry")}>{say("unread")}</Trouble></>
        : who === "out" ? <><Say>{say("signedOut")}</Say><Boards><Plate href="/create">{say("connect")}</Plate></Boards></>
        : who === "none" || who === "perps" ? <><Say>{say("nothing")}</Say><Boards><Plate href="/create">{say("meet")}</Plate></Boards></>
        : who === "stopped" ? <><Say>{say("stopped", { name })}</Say><Boards><Plate href="/withdraw">{say("out")}</Plate></Boards><Golds><Gold href="/home">{say("startAgain")}</Gold></Golds></>
        : who === "check" ? <Checked />
        : <>
          {moved?.way === "out" && <Line art="warning">{say.with("left", { time: clock(moved.atMs), usd: <b>{amount(moved.usd)}</b>, stop: <Gold small onPress={() => { seen("left"); f.go("/home#stop"); }}>{say("leftStop")}</Gold> })}</Line>}
          {stand ? <div className="mny-stand"><Say size="m">{stand.say === "ended" && s.atMs !== null ? home("ended", { day: day(s.atMs, nowMs) }) : home(stand.say === "ended" ? "endedSome" : stand.say)}</Say><Why lines={2}>{home(stand.why)}</Why>{stand.act && <Boards><Plate onPress={() => f.go(o.resignHref)}>{home(stand.act === "chain" ? "signChain" : "renew")}</Plate>{stand.act === "fewer" && <Gold small href="/settings#trading-basket">{home("fewer")}</Gold>}</Boards>}</div> : null}
          {!stand && empty && <Say size="m">{say("empty")}</Say>}
          {low && <p className="mny-pockets"><span><b>{usd(dollars)}</b> {say("dollars")}</span><span data-low={noFee || undefined}><b>{ethText(wei)}</b> {say("fees")}</span></p>}
          <Boards><Plate small href="/deposit">{say("add")}</Plate><Plate small href="/withdraw">{say("out")}</Plate></Boards>
          {moved?.way === "in" && <Line art="coin">{home.with("nCame", { usd: <b>{amount(moved.usd)}</b> })}</Line>}
          {noFee && <Line art="lamp">{say("noFee")} <Gold small href="/deposit#ether">{say("noFeeAct")}</Gold></Line>}
          {spent !== null && <Line art="bowl">{home("nEnergy", { time: when(spent, nowMs) })} <Gold small href="/money#energy">{home("nEnergyMore")}</Gold></Line>}
          {!stand?.void && <Limits belt={belt} wall={wall} quietAt={quiet === null ? null : quiet * 1000} nowMs={nowMs} />}
        </>}
      {rest ? <Golds><Gold href="/money">{say("back")}</Gold></Golds> : who !== "reading" && <><Golds>{SIDE[who] && <Gold href="/withdraw">{say(SIDE[who])}</Gold>}{who === "perps" && o.modeOffered && <Gold href="/perps">{say("myPerps")}</Gold>}{had || who === "none" || who === "perps" ? <Gold href="/you">{say("account")}</Gold> : null}{!f.wide && <Gold href="/money#more">{say("more")}</Gold>}</Golds>
        {f.wide && <More who={who} />}</>}
    </OnHill>
  </>;
}

/** The way out, for whoever has no open chest in front of them. */
const SIDE: Partial<Record<Who, "out" | "haveKey" | "hadOne">> = { unread: "out", out: "haveKey", none: "hadOne", perps: "hadOne" };

/** A paper label tied to a thing in the picture. */
const Label = ({ big, small, low }: { big: string; small: string; low?: boolean }) => <div><span className="mny-label" data-low={low || undefined}><b>{big}</b><i>{small}</i></span></div>;
const Boards = ({ children }: { children: ReactNode }) => <div className="mny-two">{children}</div>;
export const Golds = ({ children }: { children: ReactNode }) => <p className="mny-golds">{children}</p>;
/** Something small that wants an eye, with its own picture beside it. */
const Line = ({ art, children }: { art: "warning" | "coin" | "lamp" | "bowl"; children: ReactNode }) => <div className="mny-note"><Art name={art} size={34} /><p>{children}</p></div>;
