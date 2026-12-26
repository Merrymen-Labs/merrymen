"use client";
/**
 * GETTING MONEY OUT OF SOLANA. For an account that ever held real money it is open whatever else is closed. The order is
 * the hook's: prepared, read here, signed, sent, and sent again as it was. Nothing is said to be out before the chain
 * settled it, and taking back a permission is never held up by anything else.
 */
import { useRef, useState, type RefObject } from "react";
import { displaySolanaAmount, displaySolanaAmountOrNull } from "@/lib/solana-amounts";
import { SOLANA_USDG_MINT } from "../../../../../../../packages/core/src/ids";
import { OnHill } from "../../../../frame/hill";
import { Fold, Gold, Plate, Quill, Say, Why, Words } from "../../../../kit";
import { OWNER_MAX_PRIORITY_FEE_LAMPORTS } from "../../../../logic/solana-permission";
import { WSOL, type SolanaDesk } from "../../../../logic/useSolanaDesk";
import { ACTION_NAMES, type SolanaOwnerActionsState } from "../../../../logic/useSolanaOwnerActions";
import { useWords } from "../../../../words";
import { useBring } from "../bring";
import { Golds, OnDoor } from "../drawn";
import { NoteLine } from "../perps/front";
import { OnItsWay, Review } from "./out-sign";
import { full } from "./said";
import { Told } from "./told";
import { SOLANA, SOLANA_OUT } from "./words";

export function Out({ d, a }: { d: SolanaDesk; a: SolanaOwnerActionsState | null }) { return a ? <Real d={d} a={a} /> : <Nothing />; }

/** Only practice money was ever in it. An empty chest, and the moth that lives there. */
function Nothing() {
  const say = useWords("solana-out", SOLANA_OUT), front = useWords("solana", SOLANA);
  return <><OnDoor>{front("plank")}</OnDoor><OnHill key="out" label={say("title")} title={say("short")} className="hut hut-in">
    <span className="hut-moth-box"><Empty /><Moth /></span><Say>{say("none")}</Say><Why>{say("noneWhy")}</Why>
    <Golds><Gold href="/solana">{say("back")}</Gold></Golds></OnHill></>;
}
const Empty = () => <svg viewBox="0 0 132 104" width={132} height={104} aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round" stroke="#120f12" strokeWidth={3.6}>
  <path d="M14 52C12 26 22 8 34 7C56 4 80 4 98 7C110 9 120 27 118 52Z" fill="#7d4a2b" /><path d="M22 52C21 32 28 16 37 15C57 12.6 77 12.6 95 15C104 17 111 32 110 52Z" fill="#3a2018" strokeWidth={2.6} />
  <path d="M10 50H122L117 66H15Z" fill="#241019" /><path d="M26 52C40 58 92 58 106 52" fill="none" stroke="#5b3426" strokeWidth={3} />
  <path d="M95 17C90 26 92 36 104 42M95 17C96 27 99 35 104 42M95 17L110 44M100 24C97 27 95 28 92 28M103 32C99 35 96 36 92.5 35" fill="none" stroke="#c8b6de" strokeWidth={1.7} />
  <path d="M8 62H124L120 98Q66 103 12 98Z" fill="#a8653a" /><path d="M10 74C50 70 90 78 123 73M11 87C46 90 88 83 121 87" fill="none" stroke="#7d4a2b" strokeWidth={2.6} /><path d="M26 63L28 99M106 63L104 99" stroke="#ffc93c" strokeWidth={9} /><path d="M26 63L28 99M106 63L104 99" stroke="#b9801c" strokeWidth={2} /><path d="M56 58H76V76Q66 84 56 76Z" fill="#ffc93c" /><path d="M66 66V72" strokeWidth={4.6} /></svg>;
const Moth = () => <svg className="hut-moth" viewBox="0 0 48 40" width={48} height={40} aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round" stroke="#120f12">
  <g className="hut-moth-w"><path d="M23 19C15 3 2 4 3 13C4 21 14 23 23 21ZM23 22C15 23 9 28 12 33C16 37 22 30 24 24Z" fill="#c8b6de" strokeWidth={2.8} /><path d="M9 12.6A2.4 2.4 0 1 0 9 12.5" fill="#6e4d99" strokeWidth={1.8} /></g><g className="hut-moth-w hut-moth-r"><path d="M25 19C33 3 46 4 45 13C44 21 34 23 25 21ZM25 22C33 23 39 28 36 33C32 37 26 30 24 24Z" fill="#c8b6de" strokeWidth={2.8} /><path d="M39 12.6A2.4 2.4 0 1 1 39 12.5" fill="#6e4d99" strokeWidth={1.8} /></g>
  <path d="M24 14V30" strokeWidth={6.6} /><path d="M24 15V29" stroke="#f0e2c4" strokeWidth={2.6} /><path d="M23 13C22 8 20 6 17 5M25 13C26 8 28 6 31 5" fill="none" strokeWidth={2.2} /></svg>;

function Real({ d, a }: { d: SolanaDesk; a: SolanaOwnerActionsState }) {
  const say = useWords("solana-out", SOLANA_OUT), front = useWords("solana", SOLANA), max = displaySolanaAmount(OWNER_MAX_PRIORITY_FEE_LAMPORTS.toString(), 9), card = useRef<HTMLElement>(null), place = useRef<HTMLElement>(null);
  useBring(card, a.review?.deadline ?? null, place);
  return <>
    <OnDoor real>{front("plankReal")}</OnDoor>
    <OnHill key="out" label={say("title")} title={say("short")} className="hut hut-permit">
      {a.review ? <Review a={a} card={card} /> : <>
        <Say>{say("say")}</Say><Why>{say("why")}</Why>
        <OnItsWay a={a} d={d} />
        {a.short && <NoteLine art="warning" alert>{say("poor")}</NoteLine>}
        <TakeOut d={d} a={a} place={place} />
        <section className="hut-part"><h2>{say("revokeSay")}</h2><p className="hut-line">{say("revokeWhy")}</p><div className="hut-boards"><Plate onPress={() => a.run("revoke")} busy={a.busy} disabled={(a.cannotAct || a.revokeHeld) && !a.busy}>{say("revoke")}</Plate></div></section>
        {a.held && a.revokeNeeds && a.withdrawNeeds && <p className="hut-line hut-quiet hut-fine">{say("fees", { held: a.held, revoke: a.revokeNeeds, withdraw: a.withdrawNeeds, max })}</p>}
        <Fold label={say("resumeSay")}><p className="hut-line">{say("resumeWhy")}</p><div className="hut-boards"><Plate small onPress={() => a.run("resume-buys")} busy={a.busy} disabled={(a.cannotAct || a.othersHeld) && !a.busy}>{say("resume")}</Plate></div></Fold>
        <Fold label={say("outsideSay")}><p className="hut-line">{say("outsideWhy")}</p><Quill value={a.outside} onChange={a.setOutside} label={say("outside")} lines={6} disabled={a.busy} /><div className="hut-boards"><Plate small onPress={a.recordOutside} busy={a.busy} disabled={a.cannotRecord && !a.busy}>{say("record")}</Plate></div></Fold>
      </>}
      <Golds>{!a.busy && !a.review && !a.pending && <Gold onPress={d.pressRefresh}>{say("again")}</Gold>}<Gold href="/solana">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}

type What = "usdg" | "wsol" | "sol";
/** One of three, how much of it, and then what the wallet would sign. What is in it is said where it could be read. */
function TakeOut({ d, a, place }: { d: SolanaDesk; a: SolanaOwnerActionsState; place: RefObject<HTMLElement | null> }) {
  const say = useWords("solana-out", SOLANA_OUT), [what, setWhat] = useState<What>(a.mint === WSOL ? "wsol" : "usdg"), b = d.live?.balances ?? null, native = d.live?.recoverable?.nativeLamports ?? null, off = a.cannotAct || a.othersHeld;
  const raw = what === "usdg" ? b?.cashUsdg : what === "wsol" ? b?.wsolRaw : native, places = what === "usdg" ? 6 : 9, name = say(what), there = full(raw, places), set = what === "sol" ? a.setSolAmount : a.setAmount, value = what === "sol" ? a.solAmount : a.amount;
  const pick = (id: string) => { const next = id as What; setWhat(next); if (next !== "sol") { a.setMint(next === "wsol" ? WSOL : SOLANA_USDG_MINT); a.setAmount(""); } else a.setSolAmount(""); };
  return <section ref={place} tabIndex={-1} className="hut-part">
    <Words items={(["usdg", "wsol", "sol"] as const).map((id) => ({ id, label: say(id) }))} value={what} onPick={pick} label={say("what")} />
    <div className="hut-amount"><Quill short inputMode="decimal" value={value} onChange={set} label={say("howMuch", { coin: name })} max={40} disabled={a.busy} hint={there !== null ? say("there", { what: `${there} ${name}` }) : undefined} /></div>
    {there !== null && !/^0*$/.test(String(raw)) && !a.busy && <Golds small><Gold small onPress={() => set(displaySolanaAmountOrNull(raw, places) ?? "")}>{say("all")}</Gold></Golds>}
    {there === null && what !== "sol" && <p className="hut-line">{say("unread")}</p>}
    {what === "wsol" && a.unsynced && a.unsynced !== "0" && <p className="hut-line">{say("unsynced", { n: a.unsynced })}</p>}
    {what === "sol" && a.native && <p className="hut-line">{say("native", { n: a.native })}</p>}
    <div className="hut-boards"><Plate onPress={() => a.run(what === "sol" ? "withdraw-sol" : "withdraw")} busy={a.busy} disabled={off && !a.busy}>{say("take")}</Plate></div>
    <p className="hut-line hut-quiet">{say("takeWhy")}</p>
    <Told d={a} />
    {a.lapsed && <p className="hut-said" role="status">{say("lapsed", { action: ACTION_NAMES[a.lapsed] })}</p>}
  </section>;
}
