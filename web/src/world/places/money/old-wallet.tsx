"use client";
/**
 * BRINGING BACK AN OLD WALLET. The key, then what it opens and what lies there, then the limits, because nobody can read
 * the old ones back, and only then the boxes and the bow. Looking signs nothing; the bow is the one thing here that does.
 * Our service keeps one account for each login and refuses a second one before anything is signed. So where it has another,
 * no bow is drawn: the money comes out with the key alone, and whoever wants to move lets go of the present account first.
 */
import { useEffect, useState, type ReactNode } from "react";
import { FAUCET_URL } from "@/lib/session";
import { isWallTooWide } from "@merrymen/core";
import { Address, Fold, Gold, Hoops, Mist, Paper, Pegs, Plate, Quill, Say, Tick, Why } from "../../kit";
import { KnownBow } from "../../parts/known-bow";
import { useFrame, useOwner } from "../../frame/frame";
import { PRESETS, sameCaps } from "../../logic/grant-presets";
import { MAINNET, TESTNET } from "../../logic/useSpotGrant";
import { useWords, Spoken } from "../../words";
import { Boards, Golds, Line, useAgentName } from "./bits";
import type { Brought } from "./brought";
import { CONSENT, restoreConsent } from "./consents";
import { amount } from "./figures";
import { HOOPS, hoopWord } from "./hoops";
import { giveKey } from "./key-over";
import { InOne } from "./keys";
import { Numbers, type Cap } from "./numbers";
import { ethText } from "./pockets";
import { SignIn } from "./sign-in";
import type { SpotGrant } from "./spot";
import type { Who } from "./who";
import { MONEY } from "./words";

const LABELS = ["hpCheck", "hpStop", "hpEnd", "hpSign", "hpGive"] as const;
type Its = { g: SpotGrant; name: string; brought: Brought };

export function OldWallet({ g, who, brought }: { g: SpotGrant; who: Who; brought: Brought }) {
  const say = useWords("money", MONEY), o = useOwner(), name = useAgentName(), { ended, on } = brought, back = <Golds><Gold href="/you">{say("back")}</Gold></Golds>;
  // Whoever leaves takes nothing half typed along: a key does not wait on a page nobody looks at.
  const leave = g.keepCurrentWallet; useEffect(() => () => leave(), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (on) return <Coming brought={brought} status={g.status} name={name} />;
  if (ended?.how === "back") return <div role="status"><Say>{say("owDone")}</Say><Why>{say("rnDoneWhy")}</Why><Boards><Plate href="/home">{say("takeHome")}</Plate></Boards><Golds><Gold href="/grant">{say("owTo")}</Gold></Golds></div>;
  if (ended?.how === "refused") return <><Say>{say("fa4")}</Say><Steps at={4} broken name={name} /><p className="mny-told mny-told-no" role="alert"><Spoken>{ended.error}</Spoken></p><Boards><Plate href="/grant">{say("owTo")}</Plate></Boards>{back}</>;
  if (who === "out") return <><Say>{say("oldWallet")}</Say><Why>{say("owSign")}</Why><SignIn onDone={o.refreshAccount} /><Golds><Gold href="/withdraw">{say("out")}</Gold><Gold href="/you">{say("back")}</Gold></Golds></>;
  if (g.phase === "checking") return <><Mist>{say("reading")}</Mist>{back}</>;
  return <>{ended && <Fell ended={ended} name={name} />}{g.preview ? <Bring g={g} name={name} brought={brought} /> : <WhichKey g={g} />}</>;
}

function Steps({ at, broken, name }: { at: number; broken?: boolean; name: string }) { const say = useWords("money", MONEY); return <Hoops steps={Array.from({ length: HOOPS }, (_, i) => ({ label: say(LABELS[i]!, { name }), state: i < at ? "done" as const : i === at ? broken ? "failed" as const : "now" as const : "todo" as const }))} />; }
function Coming({ brought, status, name }: { brought: Brought; status: string | null; name: string }) { const say = useWords("money", MONEY), word = hoopWord(status, brought.at); return <><Say>{say("owBusy")}</Say><Why>{word ? say(word) : status ?? say("reading")}</Why><Steps at={brought.at} name={name} /><Why quiet>{say("rnStay")}</Why></>; }
/** Which step broke is shown only where it is known, and what still holds stands under it. */
function Fell({ ended, name }: { ended: Extract<Brought["ended"], { how: "broke" }>; name: string }) {
  const say = useWords("money", MONEY); return <div className="mny-fell" role="alert"><Say>{say(ended.at === null ? "owNot" : ended.at >= 3 ? "fa3" : "fa2")}</Say>{ended.at !== null && <Steps at={ended.at} broken name={name} />}<p className="mny-told mny-told-no"><Spoken>{ended.error}</Spoken></p>{isWallTooWide(ended.error) && <Why>{say("faWide")} <Gold small href="/settings#token">{say("faCoins")}</Gold></Why>}{ended.at === null && <Why>{say("owNew")}{ended.error.startsWith(CHANGED) && <> {say.with("owMay", { drop: <Drop /> })}</>}</Why>}</div>;
}

/** How our service says no to a stop that names another account than the one it keeps. */
const CHANGED = "Your permission changed in another tab.";
function Drop() { const say = useWords("money", MONEY); return <Gold small href="/grant#permission-security">{say("owDrop")}</Gold>; }

function WhichKey({ g }: { g: SpotGrant }) {
  const say = useWords("money", MONEY), text = g.restoreKey.trim(), whole = /^0x[0-9a-fA-F]{64}$/.test(text), look = () => void g.checkOwnerKey(), here = g.savedWallets.some((w) => w.ownerKey);
  return <><Say>{say("owSay")}</Say><Why>{say("owWhy")}</Why>
    <Quill value={g.restoreKey} onChange={(t) => g.typeRestoreKey({ target: { value: t } } as never)} label={say("keyLabel")} secret autoComplete="off" disabled={g.previewing} why={say("looking")} onSend={whole ? look : undefined} sendLabel={say("look")} hint={say(g.session?.hosted === false ? "keyInstall" : "keyStays")} />
    {g.error && <p className="mny-told mny-told-no" role="alert"><Spoken>{g.error}</Spoken></p>}
    <Boards><Plate disabled={!whole} why={say(text ? "keyShort" : "keyNone")} busy={g.previewing} onPress={look}>{say("look")}</Plate></Boards><Why quiet>{say("owMail")}</Why>
    <div className="mny-fold"><Fold label={say("experts")}><Pegs label={say("whichNet")} shown value={String(g.chainId)} disabled={g.previewing} why={say("looking")} onPick={(id) => { g.setChainId(Number(id)); g.setMainnetAck(false); }} options={[{ id: String(MAINNET), label: say("netReal") }, { id: String(TESTNET), label: say("netTest"), hint: say(g.session?.hosted ? "rnToTestHosted" : "netTestWhy") }]} /></Fold></div>
    <Golds>{here && <Gold href="/you#keys">{say("kKeptAll")}</Gold>}<Gold href="/withdraw">{say("owOnlyOut")}</Gold><Gold href="/you">{say("back")}</Gold></Golds></>;
}

function Bring({ g, name, brought }: Its) {
  const say = useWords("money", MONEY), f = useFrame(), [picked, setPicked] = useState<Cap | null>(null), p = g.preview!, bal = g.previewFunding, same = !!g.restoreCurrentGrant, other = !same && !!g.grant, full = other && g.session?.hosted !== false, nets = g.restoreNetworks, busy = g.status !== null, off = busy || g.previewing;
  const set = PRESETS.find((x) => sameCaps(g.caps, x.caps))?.id ?? null, empty = !!bal && bal.gasWei === 0n && bal.usdgUnits === 0n, wait = say("rnWait");
  const why = busy ? "rnWait" : g.capsInputInvalid ? "rnFix" : g.createBlocked || !g.restoreRevocationAck ? (g.isMainnet ? "owTick" : "rnTick") : "rnWait", again = () => g.typeRestoreKey({ target: { value: "" } } as never);
  const net = (n: number): ReactNode => say(n === MAINNET ? "netReal" : "netTest");
  const opens = <><Say>{say("owOpens")}</Say><div className="mny-to"><Address value={p.smartAccount} label={say("address")} /></div>
    <Line art="chest">{bal ? empty ? say("kInNone") : <InOne bal={bal} /> : <>{say("kInUnread")} <Gold small busy={g.previewing} onPress={() => void g.checkOwnerKey()}>{say("lookAgain")}</Gold></>}</Line></>;
  const ways = <Golds><Gold onPress={again}>{say("owOther")}</Gold><Gold href="/you">{say("back")}</Gold></Golds>, take = () => { giveKey(g.restoreKey.trim(), g.chainId); f.go("/withdraw"); };
  if (full) return <>{opens}<Why>{say("owOne", { name })}</Why>{!empty && <Boards><Plate onPress={take}>{say("kTake")}</Plate></Boards>}
    <Why quiet>{say.with("owRoom", { name, take: <Gold small href="/withdraw">{say("owTakeIts")}</Gold>, drop: <Drop /> })}</Why>{empty && <Why quiet>{say("owNot2")}</Why>}{ways}</>;
  return <>{opens}
    {same && <Why>{say("owIs", { name })}</Why>}{other && <Why>{say.with("owMove", { name, take: <Gold small href="/withdraw">{say("owTake")}</Gold> })}</Why>}{empty && <Why quiet>{say("owNot2")}</Why>}
    <p className="mny-sub">{say("owLimits")}</p>
    <Paper className="mny-sheet" seed={7} label={say("rn")}><Numbers g={g} off={off} picked={picked} onPick={setPicked} /></Paper>
    <Pegs label={say("rnSets")} shown value={set} disabled={off} why={wait} onPick={(id) => { const x = PRESETS.find((y) => y.id === id); if (x) { g.choosePreset(x); setPicked(null); } }} options={PRESETS.map((x) => ({ id: x.id, label: say("rnSet", { each: amount(x.caps.perTradeUsdg), day: amount(x.caps.dailyUsdg) }), hint: say("rnSetHint", { loss: x.caps.maxDrawdownPct, n: x.caps.maxOpsPerDay }) }))} />
    <Why>{say("owHow")}</Why>
    <div className="mny-fees"><Line art="lamp">{say(nets.length > 1 ? "rnFeeTwo" : "owFee")}{bal && nets.length === 1 && <> {bal.gasWei === 0n ? say("rnFeeNone") : say("rnFeeNow", { eth: ethText(bal.gasWei) })}</>}</Line>
      {nets.map((n) => <div key={n} className="mny-to"><Address value={p.smartAccount} label={say("etherOnly", { network: String(net(n)) })} />{n === TESTNET && <Gold small href={FAUCET_URL}>{say("rnFaucet")}</Gold>}</div>)}</div>
    {g.isMainnet && <Tick checked={g.mainnetAck} disabled={off} why={wait} onChange={g.setMainnetAck}>{CONSENT.realFunds}</Tick>}
    <Tick checked={g.restoreRevocationAck} disabled={off} why={wait} onChange={g.setRestoreRevocationAck}>{restoreConsent(nets)}</Tick>
    <KnownBow what="permission" busy={busy} disabled={g.restoreBlocked || g.capsInputInvalid || g.previewing} why={say(why)} onDraw={brought.start}>{say("owDo")}</KnownBow>
    {ways}</>;
}
