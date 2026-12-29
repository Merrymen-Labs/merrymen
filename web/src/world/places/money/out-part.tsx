"use client";
/**
 * TAKE A PART OUT: one sentence with a sum and a wallet in it, read back once, one bow. Everything else stays where it is
 * and the agent goes on. How it ended is told by the chain alone, in four different sentences.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { normalizeAddr } from "@/lib/address";
import { CAP_FIELD, parseAmount } from "@/lib/parse-amount";
import { worthPaying } from "@/lib/sponsored-withdrawal-shape";
import { CASH } from "@merrymen/core";
import { useFrame } from "../../frame/frame";
import { Address, Gold, Mist, Paper, Plate, Quill, Receipt, Say, Why } from "../../kit";
import { KnownBow } from "../../parts/known-bow";
import { keptSlip } from "../../logic/left-out";
import type { Part, PartAt } from "../../logic/usePart";
import { useWords } from "../../words";
import { Back, Boards, Golds, Line } from "./bits";
import { clock, toTheCent } from "./figures";
import { short } from "./names";
import { cleaned, whereOf, type Where } from "./pay";
import { MONEY } from "./words";

export const ALL = "/withdraw#all"; const READ = "/withdraw#read", SAID = "/withdraw";
const dollars = (usd6: bigint) => Number(usd6) / 1e6, cents = (usd6: bigint) => usd6 - (usd6 % 10_000n);
const WHY = { free: "ptwFree", moved: "ptwMoved", ether: "ptwEther", fee: "ptwFee", unread: "ptwUnread", refused: "ptwRefused", leaving: "ptwLeaving", keep: "ptwKeep", lost: "ptwLost", turned: "ptwTurned", other: "ptwMoved" } as const satisfies Record<Extract<PartAt, { kind: "none" }>["why"], keyof typeof MONEY>;
const NOT = { none: "needAddress", part: "notFull", typo: "typo", own: "isHere", coin: "isCoin", nobodys: "isNobodys" } as const satisfies Record<Exclude<Where, "ok">, keyof typeof MONEY>;
/** These were sent, and it was the chain that said no. The others never left this browser. */
const SENT: ReadonlySet<string> = new Set(["lost", "turned", "other"]);

export interface PartOf {
  part: Part; /** It is being read back. */ reads: boolean; name: string; /** The wallet they signed in with. Null: the one of an email or X, which cannot pass coins on, or none that is known. */ mine: string | null; /** That wallet was linked, they did not sign in with it: its end is read back too. */ linked?: boolean;
  /** Where Merrymen pays the network fee. */ paidTo: readonly string[]; account: string; coins: readonly (string | null | undefined)[]; vaults: readonly (string | null | undefined)[];
  /** There is more than dollars in it. */ rest: boolean; explorer: string | null; onSell: ((draft: string) => void) | null;
}

export function TakePart({ part, reads, name, mine, linked = false, paidTo, account, coins, vaults, rest, explorer, onSell }: PartOf) {
  const say = useWords("money", MONEY), f = useFrame(), { at, seen } = part, [typed, setTyped] = useState<string | null>(null), [other, setOther] = useState<string | null>(null), [own, setOwn] = useState(false), field = useRef<HTMLDivElement>(null);
  const look = seen && seen !== "unread" ? seen : null, free = look && look.held !== null ? cents(look.cash > look.held ? look.cash - look.held : 0n) : null, held = look?.held ?? 0n;
  // Before anything is written the sentence stands with all that is free.
  const text = typed ?? (free ? dollars(free).toFixed(2).replace(".00", "") : ""), sum = parseAmount(text, CAP_FIELD), usd6 = sum.ok ? BigInt(Math.round(sum.value * 1e6)) : null, over = usd6 !== null && free !== null && usd6 > free;
  const to = other ?? mine ?? "", where = whereOf(to, { account, coins: [CASH.USDG, CASH.WETH, ...coins], vaults }), another = where === "ok" && normalizeAddr(to).toLowerCase() !== mine?.toLowerCase();
  const paid = !own && where === "ok" && usd6 !== null && worthPaying(CASH.USDG, usd6) && paidTo.some((a) => a.toLowerCase() === normalizeAddr(to).toLowerCase()), dry = where === "ok" && !paid && look?.ether === 0n;
  const usd = usd6 === null ? say("ptSum") : toTheCent(dollars(usd6)), ready = usd6 !== null && !over && free !== null && where === "ok" && !dry, reading = reads && ready && typed !== null;
  const whom = where === "ok" ? (another ? short(normalizeAddr(to)) : say("ptMine")) : say("ptOther"), write = () => field.current?.querySelector("input")?.focus();
  // From the bow on it is the end that stands here, also after a step back.
  useEffect(() => { if (at.kind !== "idle" && reads) f.go(SAID, { replace: true }); }, [at.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  if (at.kind === "asking") return <><Mist>{say("ptAsking")}</Mist><Golds><Gold href="/money">{say("toMoney")}</Gold></Golds></>;
  if (at.kind === "busy") return <div className="mny-signing" role="status"><Say>{say("signing")}</Say><Why>{say("signingWhy")}</Why></div>;
  if (at.kind === "way") {
    // The sum is the one on the slip, not the one that is written here. Of several only one goes, and nobody knows yet which.
    const tries = keptSlip(account)?.tries ?? [], one = tries.length === 1 ? tries[0]! : null;
    return <Ended title={say("ptWay")} why={one ? say("ptWayWhy", { usd: toTheCent(dollars(BigInt(one.usd6))), to: one.to.toLowerCase() === mine?.toLowerCase() ? say("ptMine") : short(one.to) }) : say("ptWayBare")} />;
  }
  if (at.kind === "unheard") return <Ended title={say("ptUnheard")} why={say("ptUnheardWhy")}>{explorer && <Boards><Plate small href={`${explorer}/address/${account}`}>{say("lookChain")}</Plate></Boards>}</Ended>;
  if (at.kind === "arrived") return <>
    <div role="status"><Say>{say("ptArrived")}</Say><Why>{say("ptTook", { usd: toTheCent(dollars(at.usd6)) })}</Why></div>
    <Receipt state="done" label={say("ptArrived")} lines={[{ t: clock(at.atMs ?? Date.now()), text: say(explorer ? "onChain" : "goneShort"), href: explorer ? `${explorer}/tx/${at.tx}` : undefined }]}><p className="mny-back-to">{say("goneTo")}</p><Address value={at.to} label={say("goneTo")} copy={false} /></Receipt>
    <Boards><Plate href="/money">{say("toMoney")}</Plate></Boards></>;
  if (at.kind === "none") return <div role="alert">
    <Say>{say(at.why === "other" ? "ptOther2" : SENT.has(at.why) ? "ptNot" : "notSent")}</Say><Why>{at.why === "other" ? null : say(WHY[at.why])}{free !== null ? ` ${free > 0n ? say("ptFree", { usd: toTheCent(dollars(free)) }) : say("ptNone")}` : ""}</Why>
    <Boards><Plate onPress={() => { if (at.why === "fee" && look && look.ether > 0n) setOwn(true); if (over) setTyped(null); part.done(); }}>{say(at.why === "fee" && look && look.ether > 0n ? "payOwn" : "retry")}</Plate></Boards>
    <Golds>{at.why === "ether" && <Gold href="/deposit#ether">{say("noFeeAct")}</Gold>}<Gold href="/money">{say("toMoney")}</Gold></Golds></div>;

  if (reading) return <>
    <Paper className="mny-back" seed={7} title={say("thisGoes")}>
      <p className="mny-real" translate="no">{usd}</p><p className="mny-back-to">{say("toThis")}</p><Address value={normalizeAddr(to)} label={say("toThis")} copy={false} />
      {(another || linked) && <p className="mny-stay">{say.with("ptFours", { four: <b translate="no">{to.trim().slice(-4)}</b> })}</p>}{another && <p className="mny-stay">{say("ptWarn")}</p>}
      <p className="mny-stay">{say(paid ? "feeOut" : "ptFeeOwn")}</p><p className="mny-stay">{say("ptKeeps", { name })}</p><p className="mny-real">{say("real")}</p>
    </Paper>
    <KnownBow what="out" onDraw={() => part.press(usd6!, normalizeAddr(to) as `0x${string}`, paid)}>{say("ptBow", { usd })}</KnownBow>
    <Golds><Gold onPress={f.back}>{say("notYetNo")}</Gold></Golds></>;

  const nobody = seen === "unread" || (look && look.held === null), enough = free !== null && free > 0n;
  return <>
    <Say>{say.with("ptSay", { usd: <Gold onPress={write}>{usd}</Gold>, to: <Gold onPress={() => setOther(other === null ? "" : mine ? null : "")}>{whom}</Gold> })}</Say>
    {nobody ? <Line art="warning">{say("ptUnread")} <Gold small onPress={() => void part.look()}>{say("lookAgain")}</Gold></Line> : free === null ? <Mist>{say("ptReading")}</Mist> : <>
      <Why>{enough ? say(over ? "ptOver" : "ptFree", { usd: toTheCent(dollars(free)) }) : say("ptNone")}{held > 0n ? ` ${say("ptHeld", { usd: toTheCent(dollars(held)) })}` : ""}</Why>
      {enough && <div className="mny-ask" ref={field}><Quill value={text} onChange={setTyped} label={say("ptHow")} inputMode="decimal" short autoComplete="off" error={typed?.trim() && usd6 === null ? say("ptNoSum") : undefined} /></div>}
      {(over || !enough) && <div role="status">{rest && <Line art="box">{say("ptRest")}</Line>}
        <Golds>{rest && onSell && <Gold onPress={() => onSell(say("ptSellText", { usd }))}>{say("ptSell", { name })}</Gold>}</Golds></div>}
      {(other !== null || !mine) && <div className="mny-ask"><Quill value={other ?? ""} onChange={(v) => setOther(cleaned(v))} label={say("toOwn")} placeholder={say("likeWallet")} lines={2} autoComplete="off" error={other?.trim() && where !== "ok" && where !== "none" ? say(NOT[where]) : undefined} hint={where === "ok" ? say("isFull") : undefined} />
        {another && <Why quiet>{say("ptWarn")}</Why>}{mine && <p className="mny-side"><Gold small onPress={() => setOther(null)}>{say("ptToMine")}</Gold></p>}</div>}
      {dry && <Line art="lamp">{say(paidTo.length ? (usd6 !== null && !worthPaying(CASH.USDG, usd6) ? "feeLittle" : "feeElse") : "ptwEther")} <Gold small href="/deposit#ether">{say("noFeeAct")}</Gold></Line>}
      {enough && <Boards>{over ? <Plate onPress={() => setTyped(null)}>{say("ptTakeFree", { usd: toTheCent(dollars(free)) })}</Plate> : <Plate disabled={!ready} why={say(usd6 === null ? "ptNoSum" : dry ? "ptwEther" : where === "ok" ? "ptReading" : NOT[where])} onPress={() => { /* what is read back does not follow the account any more */ setTyped(text); f.go(READ); }}>{say("readBack")}</Plate>}</Boards>}
    </>}
    <Golds><Gold href={ALL}>{say(enough ? "ptAll" : "ptOrAll")}</Gold>{mine && other === null && enough && <Gold onPress={() => setOther("")}>{say("otherWallet")}</Gold>}<Back /></Golds>
  </>;
}
const Ended = ({ title, why, children }: { title: string; why: string; children?: ReactNode }) => { const say = useWords("money", MONEY); return <><div role="status"><Say>{title}</Say><Why>{why}</Why></div>{children}<Golds><Gold href="/money">{say("toMoney")}</Gold></Golds></>; };
