"use client";
/**
 * MINE ARE IN ANOTHER WALLET. Its address, then its signature: made here, or anywhere else and pasted. A signature starts
 * only from the bow, it moves nothing, and the wallet never becomes a key to anything.
 */
import { Address, Bow, Fold, Gold, Plate, Quill, Say, Why } from "../../kit";
import type { useHolderLink } from "../../logic/useHolderLink";
import { useWords, Spoken } from "../../words";
import { Boards, Golds } from "./bits";
import { MONEY } from "./words";

type H = ReturnType<typeof useHolderLink>;
export function Holder({ h, back, own }: { h: H; back: string; /** One's own machine: the wallet stands in a file. */ own: boolean }) {
  const say = useWords("money", MONEY), away = <Golds><Gold href={back}>{say("back")}</Gold></Golds>, bad = h.error && <p className="mny-told mny-told-no" role="alert"><Spoken>{h.error}</Spoken></p>, note = !h.error && h.note && <p className="mny-told" role="status">{h.note}</p>;
  if (own) return <><Say>{say("tkOther")}</Say><Why>{say("tkOwn")}</Why>{away}</>;
  if (h.phase === "sign") return <><Say>{say("tkSign")}</Say><Why>{say("tkSignWhy")}</Why><div className="mny-to"><Address value={h.signer} label={say("tkWith")} copy={false} /></div>
    <div className="mny-fold"><Fold label={say("tkMessage")}><p className="mny-raw">{h.challenge!.message}</p><p><Gold small onPress={h.copyMessage}>{say("tkCopy")}</Gold></p></Fold></div>
    {!h.signature.trim() && <Bow tone="hill" busy={h.busy} onDraw={h.signHere}>{say("tkHand")}</Bow>}{note}
    <Quill value={h.signature} onChange={h.setSignature} label={say("tkPaste")} autoComplete="off" disabled={h.busy} why={say("reading")} />{bad}
    <Boards><Plate disabled={!h.signature.trim()} why={say("tkNoSign")} busy={h.busy} onPress={() => void h.submit()}>{say("tkFinish")}</Plate></Boards><Golds><Gold onPress={h.cancel}>{say("tkNo")}</Gold></Golds></>;
  const l = h.linked, standing = h.standing === "counting" ? "tkCounts" : h.standing === "unclaimed" ? "tkWaits" : h.standing === "claimed-elsewhere" ? "tkAway" : "tkMaybe", go = () => { if (!h.startBlocked) void h.start(); }, name = <>
    <Quill value={h.holder} onChange={h.setHolder} label={say("tkWhich")} placeholder="0x…" autoComplete="off" disabled={h.busy} why={say("reading")} onSend={h.startBlocked ? undefined : go} sendLabel={say("tkGo")} />
    <Boards><Plate disabled={h.startBlocked && !h.busy} why={say(h.holder.trim() ? "notFull" : "tkNeed")} busy={h.busy} onPress={go}>{say("tkGo")}</Plate></Boards><div className="mny-fold"><Fold label={say("tkRuleGo")}><p>{say("tkRule")}</p></Fold></div></>;
  if (l) return <><Say>{say("tkLinkedSay")}</Say><div className="mny-to"><Address value={l.address} label={say("tkLinkedGo")} /></div><Why>{say(standing)}</Why>{h.standing === "claimed-elsewhere" && <Why>{say("tkRule")}</Why>}{note}{bad}
    {h.standing !== "counting" && <Boards><Plate busy={h.busy} onPress={h.relink}>{say(h.standing === "claimed-elsewhere" ? "tkMove" : "tkAgain")}</Plate></Boards>}
    <div className="mny-fold"><Fold label={say("tkElse")}>{name}</Fold></div><Golds><Gold busy={h.busy} onPress={() => void h.unlink()}>{say("tkUnlink")}</Gold><Gold href={back}>{say("back")}</Gold></Golds></>;
  return <><Say>{say("tkWhichSay")}</Say><Why>{say("tkOtherWhy")}</Why>{h.reads === "none" && <Why>{say("tkBack")}</Why>}{name}{note}{bad}{away}</>;
}
