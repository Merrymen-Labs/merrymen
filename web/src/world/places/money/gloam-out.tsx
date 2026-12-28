"use client";
/**
 * TAKING IT OUT PRIVATELY, WITH GLOAM. One at a time, saved in this browser: prepared, read, signed once, and followed until
 * the chain has answered. One that is not finished lies on top of everything else here. Only where this build offers it.
 */
import { useEffect, useState, type ReactNode } from "react";
import type { Address } from "viem";
import type { PrivyOwner } from "@/terminal/usePrivyOwner";
import { useFrame } from "../../frame/frame";
import { Address as Whole, Gold, Mist, Paper, Plate, Quill, Say, Tick, Trouble, Why } from "../../kit";
import { KnownBow } from "../../parts/known-bow";
import { gloamWallet, gloamWithdrawalOffered, useGloamWithdrawal } from "../../logic/useGloamWithdrawal";
import { useWords, Spoken } from "../../words";
import { Boards, Golds, Line, useFromTop, useStay } from "./bits";
import { MONEY } from "./words";

type G = ReturnType<typeof useGloamWithdrawal>;
type Its = { account: string | undefined; chainId: number; ownerKey?: `0x${string}`; privyOwner: PrivyOwner | null; /** Its own page lies open. */ open: boolean; /** The bag, with what lies on top of it and what stands below it. */ children: (on: ReactNode, below: ReactNode) => ReactNode };
const AT = "/withdraw#private";

export function Privately(p: Its) { return p.account && gloamWithdrawalOffered(p.chainId) ? <Offered key={`${p.chainId}:${p.account}`} {...p} account={p.account} /> : <>{p.children(null, null)}</>; }
function Offered({ account, chainId, ownerKey, privyOwner, open, children }: Its & { account: string }) {
  const say = useWords("money", MONEY), f = useFrame(), g = useGloamWithdrawal({ wallet: gloamWallet({ account: account as Address, chainId, ownerKey, privyOwner }) }), go = () => { g.setOpen(true); f.go(AT); };
  // Its address opens it too: whoever reloads the page here, or follows a link, has pressed nothing.
  const { open: opened, setOpen } = g; useEffect(() => { if (open && !opened) setOpen(true); }, [open, opened, setOpen]);
  if (open) return <Private g={g} onBack={f.back} />;
  const on = g.record && !g.final ? <Line art="box">{say("gOpen")} <Gold small onPress={go}>{say("gCheck")}</Gold></Line> : g.final || g.error ? <Line art={g.error ? "warning" : "box"}>{say(g.error ? "gUnread" : "gEnded")} <Gold small onPress={go}>{say("look")}</Gold></Line> : null;
  return <>{children(on, on ? null : <Gold onPress={go}>{say("gName")}</Gold>)}</>;
}

/** Drawn from the hook alone, so that a test needs neither a wallet nor a chain. */
export function Private({ g, onBack }: { g: G; onBack: () => void }) {
  const say = useWords("money", MONEY), [signing, setSigning] = useState(false), { record, phase } = g, busy = g.busy, on = signing && busy; useFromTop(phase); useStay(on, say("imSigning"));
  const back = <Gold onPress={onBack}>{say("back")}</Gold>, told = <>{g.status && <p className="mny-told" role="status"><Spoken>{g.status}</Spoken></p>}{g.error && phase !== "unreadable" && <p className="mny-told mny-told-no" role="alert"><Spoken>{g.error}</Spoken></p>}</>;
  if (phase === "unreadable") return <><Trouble>{say("gUnread")} <Spoken>{g.error}</Spoken></Trouble><Golds>{back}</Golds></>;
  if (phase === "closed" || phase === "checking") return <><Mist>{say("reading")}</Mist><Golds>{back}</Golds></>;
  if (phase === "form") return <>
    <Say>{say("gSay")}</Say><Why>{say("gWhat")}</Why><Why quiet lines={2}>{say("gBeta")}</Why>
    <div className="mny-ask"><Quill value={g.amount} onChange={g.setAmount} label={say("gAmount")} placeholder={say("gLike")} inputMode="decimal" autoComplete="off" disabled={busy} hint={say("gMost")} />
      <Quill value={g.receiveTag} onChange={g.setReceiveTag} label={say("gTo")} placeholder={say("gToLike")} lines={3} autoComplete="off" disabled={busy} hint={say("gToHint")} /></div>
    <Boards><Plate busy={busy} disabled={!g.hasSigner || !g.amount.trim() || !g.receiveTag.trim()} why={say(g.hasSigner ? "gFill" : "gSigner")} onPress={() => g.review()}>{say("readBack")}</Plate></Boards>{told}<Golds>{back}</Golds></>;
  const details = <Paper className="mny-back" seed={17} title={say("gDollars", { n: g.amountUsdg ?? "" })}>
    <p className="mny-back-to">{say("gTo")}</p><p className="mny-raw" translate="no">{record!.receiveTag}</p><p className="mny-back-to">{say("fromHere")}</p><Whole value={record!.account} label={say("address")} copy={false} />
    <p className="mny-stay">{say("gNet")} {record!.state === "prepared" && !/^[\d.]+$/.test(g.maxFeeEth) ? say("gFeeNo") : say("gFee", { n: g.maxFeeEth })}</p>{record!.state === "prepared" && <p className="mny-real">{say("real")}</p>}
  </Paper>, receipt = <><Golds><Gold small onPress={g.backup}>{say("gReceipt")}</Gold></Golds><Why quiet lines={2}>{say("gReceiptWhy")}</Why></>, clear = (words: "gNo" | "gMore") => <Gold busy={g.clearBlocked} onPress={g.clear}>{say(words)}</Gold>;
  if (phase === "prepared") return <>{details}
    <Tick checked={g.confirmed} onChange={g.setConfirmed} disabled={busy}>{say("gMine")}</Tick>
    <KnownBow what="out" busy={busy} disabled={g.approveBlocked} why={say(g.hasSigner ? "gTick" : "gSigner")} onDraw={() => { setSigning(true); g.approve(); }}>{say("gSend")}</KnownBow>{told}{!on && <><Golds>{clear("gNo")}{back}</Golds>{receipt}</>}</>;
  if (phase === "signed") return <><Say>{say("gSaved")}</Say><Why>{say("gSavedWhy")}</Why><Boards><Plate busy={busy} disabled={!g.hasSigner} why={say("gSigner")} onPress={g.approve}>{say("gCheck")}</Plate></Boards>{told}{details}{receipt}<Golds>{back}</Golds></>;
  const went = phase === "confirmed";
  return <><div role={went ? "status" : "alert"}><Say>{say(went ? "gIn" : "gBack")}</Say><Why>{say(went ? "gInWhy" : "gBackWhy")}</Why></div>
    <Boards>{went && <Plate href="https://www.gloam.trade/app/vault">{say("gGo")}</Plate>}</Boards><Golds>{g.transactionUrl && <Gold href={g.transactionUrl}>{say("onChain")}</Gold>}{clear("gMore")}{back}</Golds>{told}{details}{receipt}</>;
}
