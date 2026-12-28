"use client";
/** WHERE IT GOES, AND ALL OF IT SAID BACK before the bow. Everything the question names stands on this paper, whole. */
import { useEffect, useRef, type ReactNode } from "react";
import { CASH, grantTrencher } from "@merrymen/core";
import { normalizeAddr } from "@/lib/address";
import { useOwner } from "../../frame/frame";
import { Address, Gold, Paper, Pegs, Plate, Quill, Say, Tick, Why } from "../../kit";
import { KnownBow } from "../../parts/known-bow";
import { useWords } from "../../words";
import { saidOf, type Bag, type Thing } from "./bag";
import { Boards, Golds } from "./bits";
import { short, type NameOf } from "./names";
import { Amount, NotPaid, Stays, useNote } from "./out-bag";
import type { Recover } from "./out-door";
import { cleaned, whereOf, type Where } from "./pay";
import { MONEY } from "./words";

export type Whose = { kind: "own" | "exchange" | null; /** The box "They told me yes". */ told: boolean };
const WHY: Record<Exclude<Where, "ok">, keyof typeof MONEY> = { none: "needAddress", part: "notFull", typo: "typo", own: "isHere", coin: "isCoin", nobodys: "isNobodys" };

export function Whither({ r, whose, onWhose, onBack }: { r: Recover; whose: Whose; onWhose: (w: Whose) => void; onBack: () => void }) {
  const say = useWords("money", MONEY), o = useOwner(), { kind, told } = whose;
  const w = whereOf(r.to, { account: r.smartAccount, coins: [CASH.USDG, CASH.WETH, ...[...r.classHoldings, ...r.newCoins].map((h) => h.token), ...(o.account?.status.grant?.grantTokens ?? [])], vaults: [r.classVault, r.newCoinVault?.vault, ...r.classVaults.map((v) => v.vault), o.account?.status.grant && grantTrencher(o.account.status.grant)?.vault] }), ask = kind === "exchange" && !told, far = w === "ok" && (r.noEther || r.ethUnread) && !r.feePaid ? (r.ethUnread ? "gasUnread" : "feeElse") : null;
  const why = ask ? say("askThem") : far ? say(far) : w === "ok" ? null : say(WHY[w]), field = useRef<HTMLDivElement>(null);
  useEffect(() => { if (kind) field.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }, [kind]);
  return <>
    <Say>{say("whereSay")}</Say>
    <Pegs label={say("whereSay")} value={kind} onPick={(k) => onWhose({ kind: k as Whose["kind"], told: false })} options={[{ id: "own", label: say("ownWallet") }, { id: "exchange", label: say("exchange") }]} />
    {kind && <div ref={field} className="mny-ask">
      {kind === "exchange" && <><Why>{say("askFirst")}</Why><Tick checked={told} onChange={(on) => onWhose({ kind, told: on })}>{say("toldYes")}</Tick></>}
      <Quill value={r.to} onChange={(v) => r.setTo(cleaned(v))} label={say(kind === "own" ? "toOwn" : "toExchange")} placeholder={say("likeWallet")} lines={2} autoComplete="off" error={r.to.trim() && w !== "ok" && w !== "none" ? say(WHY[w]) : undefined} hint={w === "ok" ? say("isFull") : undefined} />
      {kind === "own" && r.feePaidTo && <><Why quiet>{say("feeHome")}</Why><p className="mny-side">{r.feePaidTo.map((a) => <Gold key={a} small onPress={() => r.setTo(normalizeAddr(a))}>{say("useMine", { address: short(a) })}</Gold>)}</p></>}{kind === "own" && r.feeNot === "wallet" && <NotPaid why="wallet" />}{far && <p className="mny-told mny-told-no" role="status">{say(far)} {far === "gasUnread" ? <Gold small busy={r.checkBlocked} onPress={r.check}>{say("lookAgain")}</Gold> : <Gold small href="/deposit#ether">{say("noFeeAct")}</Gold>}</p>}
      <Boards><Plate disabled={why !== null || r.recoverBlocked} why={why ?? undefined} onPress={r.recover}>{say("readBack")}</Plate></Boards>
      {r.error && <p className="mny-told mny-told-no" role="alert">{saidOf(r.error, say)}</p>}
    </div>}
    <Golds><Gold onPress={onBack}>{say("back")}</Gold></Golds>
  </>;
}

const Things = ({ list }: { list: Thing[] }) => <>{list.map((t) => <li key={t.key}><span translate="no">{t.coin}</span><Amount n={t.n} /></li>)}</>;
export function SayBack({ r, bag, name, nameOf, onYes, onNo }: { r: Recover; bag: Bag; name: string; nameOf: NameOf; onYes: () => void; onNo: () => void }): ReactNode {
  const say = useWords("money", MONEY), noted = useNote(), to = normalizeAddr(r.to);
  return <>
    <Paper className="mny-back" seed={11} title={say("thisGoes")}>
      <ul className="mny-goes">
        {bag.vault.length > 0 && <><li className="mny-goes-s">{say("fromVault")}</li><Things list={bag.vault} /></>}{bag.fresh.length > 0 && <><li className="mny-goes-s">{say("fromLaunch")}</li><Things list={bag.fresh} /></>}
        {bag.steps > 1 && (bag.goes.length > 0 || bag.eth) && <li className="mny-goes-s">{say("fromAccount")}</li>}<Things list={bag.goes} />
        {bag.eth && <li><span>{say("eth")}</span><span className="mny-n"><small>{say("aboutN")} </small><Amount n={bag.eth.goes} /></span></li>}
      </ul>
      <p className="mny-stay">{r.housePays ? say("feeOut") : bag.eth ? say("ethStays", { n: bag.eth.stays }) : say("ethKept")}</p>{bag.steps > 1 && <p className="mny-stay">{say("vaultsWhy", { n: bag.steps })}</p>}
      {[...bag.vault, ...bag.fresh, ...bag.goes].map((t, i) => t.note && <p key={i} className="mny-stay"><b>{t.coin}.</b> {noted(t.note)}</p>)}{bag.notes.map((n) => <p key={n} className="mny-stay">{noted(n)}</p>)}
      <Stays bag={bag} name={name} nameOf={nameOf} ruled />
      <p className="mny-back-to">{say("toThis")}</p><Address value={to} label={say("toThis")} copy={false} />
      <p className="mny-real">{say("real")}</p>
    </Paper>
    <KnownBow what="out" onDraw={onYes}>{say(bag.all ? "sendAll2" : "sendThese")}</KnownBow>
    <Golds><Gold onPress={onNo}>{say("notYetNo")}</Gold></Golds>
  </>;
}
