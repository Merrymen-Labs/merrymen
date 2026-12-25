"use client";
/**
 * FOUR WAYS TO END IT, never mixed. The rope stops me; the chain kills the old key; discarding forgets the permission; the
 * last one ends everything this login runs. Each says for itself what it leaves behind, before there is anything to press.
 * Nothing here is done by opening a page or a line: only by a bow, or by the red board after its own question.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { explorerFor } from "@merrymen/core";
import { isPrivyOwned } from "@/lib/session";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { useNow } from "../../frame/now";
import { AllOfMine } from "../../frame/stop-all";
import { Address, Art, Bow, Gold, Hoops, Mist, Plate, Row, Rows, Say, Tick, Trouble, Why, YesCard, type ArtName } from "../../kit";
import { MAINNET } from "../../logic/useSpotGrant";
import type { useStopAll } from "../../logic/useStopAll";
import { useWords } from "../../words";
import type { Asked } from "./asking";
import { Boards, Golds, Line, useAgentName, useFromTop } from "./bits";
import { CONSENT } from "./consents";
import { BEGUN, endingAfter, type Ending } from "./ending";
import { Signer } from "./hand";
import { hoopWord } from "./hoops";
import { ethText, pocketsOf } from "./pockets";
import { SignIn } from "./sign-in";
import type { SpotGrant } from "./spot";
import type { Who } from "./who";
import { MONEY } from "./words";

type Way = "chain" | "throw" | "all";
/** The red board hears nothing for this long, as on the hill of the rope. */
const DEAF_MS = 1500;

/** How far ending it on the chain has come; and how it went stays known when the page was away, for as long as it is about the same key. */
export function useEnding(g: Pick<SpotGrant, "securityBusy" | "securityMessage" | "securityError" | "grant">) {
  const [e, setE] = useState<(Ending & { of: string }) | null>(null), on = useRef(false), of = g.grant?.sessionKeyAddress ?? "";
  useEffect(() => {
    const said = { busy: g.securityBusy, message: g.securityMessage, error: g.securityError };
    if (g.securityBusy && !on.current) { on.current = true; setE({ ...endingAfter(BEGUN, said), of }); return; }
    if (!on.current) return; setE((was) => was && { ...endingAfter(was, said), of }); if (!g.securityBusy) on.current = false;
  }, [g.securityBusy, g.securityMessage, g.securityError]); // eslint-disable-line react-hooks/exhaustive-deps
  return e && e.of === of ? e : null;
}
/** It was discarded, and the hook has let go of it. */
export function useThrown(g: Pick<SpotGrant, "discarding" | "grant" | "error">) {
  const [gone, setGone] = useState(false), on = useRef(false);
  useEffect(() => { if (g.discarding) { on.current = true; setGone(false); return; } if (!on.current) return; on.current = false; if (!g.grant && !g.error) setGone(true); }, [g.discarding]); // eslint-disable-line react-hooks/exhaustive-deps
  return gone;
}

export interface EndProps { g: SpotGrant; who: Who; all: ReturnType<typeof useStopAll>; /** The service said yes to stopping all. */ taken: boolean; /** Asks about it; sends nothing. */ onAll: () => void; ending: Ending | null; asked: Asked | null; thrown: boolean }
export function End(p: EndProps) {
  const { g, who, all, taken, onAll, ending, asked, thrown } = p, say = useWords("money", MONEY), { go } = useFrame(), name = useAgentName(), [way, setWay] = useState<Way | null>(null), [heard, setHeard] = useState("");
  // What is under way, or was asked, or was answered while nobody looked, stays before whoever sees to it, also when they come back to this page.
  const at: Way | null = all.sending || all.phase === "review" || (all.shown && all.shown !== heard) ? "all" : g.securityBusy ? "chain" : g.discarding || asked || thrown ? "throw" : way; useFromTop(at ?? "list");
  useEffect(() => () => { asked?.answer(false); }, [asked]);
  // The question about all of them takes the focus for itself, and a browser may scroll its first line away for that.
  useEffect(() => { if (at !== "all") return; const f = requestAnimationFrame(() => document.querySelector(".fhill")?.scrollTo({ top: 0 })); return () => cancelAnimationFrame(f); }, [at]);
  const close = () => { all.closeReview(); setHeard(all.shown); setWay(null); }, back = <Gold onPress={close}>{say("back")}</Gold>, held = who === "stopped", has = who === "own" || who === "check" || held;
  const row = (art: ArtName, title: string, under: string, onPress: () => void) => <Row key={title} art={<Art name={art} size={40} />} title={title} under={under} onPress={onPress} />;
  const allRow = row("horn", say("enAll"), say("enAllWhy"), () => { setWay("all"); onAll(); });
  return <OnHill label={say("enTitle")} className="mny mny-end-page"><div id="permission-security" tabIndex={-1}>{
    at === "all" ? <AllOfMine all={all} taken={taken} deafMs={DEAF_MS} onClose={close} />
      : at === "chain" ? <Chain g={g} held={held} ending={ending} back={back} />
      : at === "throw" ? <Throw {...p} held={held} back={back} onChain={() => setWay("chain")} />
      : who === "out" ? <><Say>{say("pmOut")}</Say><Why>{say("signInSame")}</Why><SignIn onDone={g.tryAccountAgain} /><Golds><Gold href="/money">{say("back")}</Gold></Golds></>
      : who === "reading" ? <Mist>{say("reading")}</Mist>
      : <>{who === "unread" ? <Trouble onRetry={g.tryAccountAgain} retry={say("retry")}>{say("pmFailed")}</Trouble>
        : has ? <><Say>{say("en")}</Say><Why>{held ? <>{say("enHeld", { name })} </> : null}{say("enWhy")}</Why></> : <><Say>{say("enNothing")}</Say><Why>{say("enNothingWhy")}</Why></>}
        <Rows label={say("end")}>
          {has && !held && row("rope", say("enStop"), say("enStopWhy"), () => go("/home#stop"))}
          {has && row("key", say("enChain"), say("enChainWhy"), () => setWay("chain"))}
          {has && (!held || g.grant) && row("fire", say("enThrow"), say("enThrowWhy"), () => setWay("throw"))}
          {allRow}
        </Rows><Golds><Gold href="/withdraw">{say("out")}</Gold><Gold href="/money">{say("back")}</Gold></Golds></>
  }</div></OnHill>;
}

/** No permission to be seen: not read yet, not readable, or truly not here. These are three different things. */
function NoGrant({ g, say: words, why, back }: { g: SpotGrant; say: string; why: string; back: ReactNode }) {
  const say = useWords("money", MONEY);
  return <>{g.phase === "ready" ? <><Say>{words}</Say><Why>{why}</Why></> : g.phase === "failed" ? <Trouble onRetry={g.tryAccountAgain} retry={say("retry")}>{say("pmFailed")}</Trouble> : <Mist>{say("reading")}</Mist>}<Golds>{back}</Golds></>;
}
/** What becomes of it, one small line for each thing. */
const Leaves = ({ children }: { children: ReactNode }) => <div className="mny-leaves">{children}</div>;

function Chain({ g, held, ending: e, back }: { g: SpotGrant; held: boolean; ending: Ending | null; back: ReactNode }) {
  const say = useWords("money", MONEY), o = useOwner(), grant = g.grant, off = g.working || g.securityBusy;
  if (!grant) return <NoGrant g={g} say={say("enUnknown")} why={say("enUnknownWhy")} back={back} />;
  const network = say(grant.chainId === MAINNET ? "netReal" : "netTest"), steps = e && <Hoops steps={[{ label: say("hpStop"), state: e.stop }, { label: say("enHoop"), state: e.end }]} />;
  if (g.securityBusy) { const word = hoopWord(g.securityMessage, 2); return <><Say>{say("enBusy")}</Say><Why>{say(!g.securityMessage ? "enFirst" : word ?? "hoPreparing")}</Why>{steps}<Why quiet>{say("rnStay")}</Why></>; }
  const wrong = g.securityError && <p className="mny-told mny-told-no" role="alert">{g.securityError}</p>;
  if (e?.end === "done") return <><div role="status"><Say>{say("enDone")}</Say></div><Why>{say("enDoneWhy", { network })}</Why>{steps}{wrong}<Boards><Plate href="/grant#renew">{say("startAgain")}</Plate></Boards>
    <Golds>{e.tx && <Gold href={`${explorerFor(grant.chainId)}/tx/${e.tx}`}>{say("onChain")}</Gold>}<Gold href="/withdraw">{say("out")}</Gold><Gold href="/money">{say("back")}</Gold></Golds></>;
  // The fee is paid from the account, so it is the account that is looked at; what nobody read is not said.
  const here = g.funding && !g.fundingUnread ? g.funding.gasWei : o.account?.status.grant?.chainId === grant.chainId ? pocketsOf(o.account.status).wei : null;
  // After one that didn't get through nobody needs to read again what it does: what holds now, why, and the same bow.
  const fell = e?.end === "failed";
  return <>
    {fell ? <div className="mny-fell"><Say>{say("enNot")}</Say>{e.stop === "done" && <Why>{say("enNotWhy")}</Why>}{steps}{wrong}</div> : <><Say>{say("enChain")}</Say>
      <Leaves><Line art="rope">{say(held ? "pmHeldHere" : "enIStop")}</Line><Line art="key">{say("enDead", { network })}</Line><Line art="chest">{say("enStays")}</Line><Line art="bow">{say("enAgain")}</Line></Leaves></>}
    <Signer g={g} need="enHand" back={back}>
      <div className="mny-fees"><Line art="lamp">{say("rnFee")}{here !== null && <> {here === 0n ? say("rnFeeNone") : say("rnFeeNow", { eth: ethText(here) })}</>}</Line><div className="mny-to"><Address value={grant.smartAccount} label={say("etherOnly", { network })} /></div></div>
      <Tick checked={g.revokeAck} disabled={off} why={say("rnWait")} onChange={g.setRevokeAck}>{CONSENT.revoke}</Tick>
      <Bow busy={off} disabled={g.revokeBlocked} why={say(off ? "rnWait" : "rnTick")} onDraw={() => g.stopOrRevoke(true)}>{say("enDo")}</Bow>
      <Golds>{back}</Golds>
    </Signer>
  </>;
}

function Throw({ g, asked, thrown, held, back, onChain }: EndProps & { held: boolean; back: ReactNode; onChain: () => void }) {
  const say = useWords("money", MONEY), o = useOwner(), { offered } = useFrame(), { simulated } = useNow(), [anyway, setAnyway] = useState(false), grant = g.grant;
  // Our service lets go of the login's Perps wallet in the same breath and leaves Solana alone (api/grants/discard): both are said before the bow.
  const perps = o.perpsWallet !== "none" && (offered.perps || !!o.perpsWallet);
  if (thrown) return <><div role="status"><Say>{say("enThrown")}</Say></div><Why>{g.startOverNote ?? say("enThrownWhy")}</Why><Boards><Plate href="/create">{say("siOver")}</Plate></Boards><Golds><Gold href="/withdraw">{say("out")}</Gold><Gold href="/money">{say("back")}</Gold></Golds></>;
  if (g.discarding) return <><Say>{say("enThrowing")}</Say><Why quiet>{say("rnStay")}</Why></>;
  // The hook's own question, whole and in its own words: its last sentence is what is asked, the rest is what to know before.
  if (asked) { const parts = asked.words.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean); return <YesCard title={parts.at(-1)!} lines={parts.slice(0, -1)} yes={say("enYes")} no={say("enKeep")} onYes={() => asked.answer(true)} onNo={() => asked.answer(false)} deafMs={900} />; }
  if (!grant) return <NoGrant g={g} say={say("enNothing")} why={say("enUnknown")} back={back} />;
  if (g.backedUp && !g.funding && !g.fundingUnread) return <><Mist>{say("looking")}</Mist><Golds>{back}</Golds></>;
  // Coins are money too, and so is what was there when the account was last read. The hook asks once more about the dollars.
  const last = o.stoppedBook?.figures, inside = (g.funding?.usdgUnits ?? 0n) > 0n || (!simulated && ((o.mine?.equity ?? 0) > 0 || (o.mine?.positions?.length ?? 0) > 0)) || (last?.book === "live" && (last.equityUsdg ?? 0) > 0), unread = !inside && (!g.funding || g.fundingUnread);
  if ((inside || unread) && !anyway) return <><Say>{say(inside ? "enMoney" : "enMaybe")}</Say>{unread && <Why>{say("enMaybeWhy")}</Why>}<Why>{say("enMoneyWhy")}</Why><Boards><Plate href="/withdraw">{say("enOutFirst")}</Plate></Boards><Golds><Gold onPress={() => setAnyway(true)}>{say("enAnyway")}</Gold>{back}</Golds></>;
  return <>
    <Say>{say("enThrow")}</Say>{g.error && <p className="mny-told mny-told-no" role="alert">{g.error}</p>}{g.startOverNote && <p className="mny-told" role="status">{g.startOverNote}</p>}
    <Leaves><Line art="rope">{say(held ? "enThrowWhy" : "enForget")}{perps && <> {say("enPerpsToo")}</>}{offered.solana && <> {say("enNotSolana")}</>}</Line><Line art="key">{say.with("enCopies", { way: <Gold small onPress={onChain}>{say("enChain")}</Gold> })}</Line>
      <Line art="chest">{isPrivyOwned(grant) ? say("enSame") : <>{say("enOther")} <Gold small href="/you#keys">{say("keys")}</Gold></>}</Line><Line art="letter">{say("enMemory")}</Line></Leaves>
    <Bow busy={g.discardBlocked} onDraw={() => g.discard()}>{say("enThrowDo")}</Bow><Golds>{back}</Golds>
  </>;
}
