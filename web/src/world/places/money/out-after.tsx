"use client";
/** AND AFTERWARDS THE TRUTH: signing, gone, nothing moved, nothing sent, or nobody knows. Each has its own words and its own next step. */
import { useState, type ReactNode } from "react";
import { formatEther } from "viem";
import { Address, Art, Fold, Gold, Plate, Receipt, Say, Why } from "../../kit";
import type { SweepRes } from "../../logic/useRecover";
import { useWords } from "../../words";
import { endedWord, exact, needsEther, NOBODY_PAID, onceMore, OWN_CAN_PAY, saidOf, stuckWord } from "./bag";
import { Boards, Golds, Line } from "./bits";
import { clock } from "./figures";
import type { NameOf } from "./names";
import { Amount, useCalled } from "./out-bag";
import { MONEY } from "./words";

/** The ETH that went along. Only the way through this browser says it, and it is the settled figure. */
const etherOf = (res: SweepRes): string | null => { const w = res.nativeSweptWei, wei = typeof w === "bigint" ? w : typeof w === "string" && /^[0-9]+$/.test(w) ? BigInt(w) : 0n; return wei > 0n ? exact(formatEther(wei)) : null; };

export function Signing() {
  const say = useWords("money", MONEY);
  return <div className="mny-signing" role="status"><span className="mny-sways"><Art name="lantern" size={72} /></span><Say>{say("signing")}</Say><Why>{say("signingWhy")}</Why></div>;
}

export function Gone({ res, nameOf, atMs, explorer, trades, more, onMore, onStop }: {
  res: SweepRes; nameOf: NameOf; atMs: number; explorer: string | null; /** The agent is still at work. */ trades: boolean; /** Another vault waits for its own turn. */ more: boolean; onMore: () => void; onStop: () => void;
}) {
  const say = useWords("money", MONEY), called = useCalled(nameOf), eth = etherOf(res), tx = explorer && res.txHash ? `${explorer}/tx/${res.txHash}` : undefined;
  const left = res.skipped ?? [], next = left.filter((l) => onceMore(l.reason)), dear = next.some((l) => needsEther(l.reason)), never = left.filter((l) => !onceMore(l.reason)), names = (of: typeof left) => [...new Set(of.map((l) => called(l.symbol)))].join(", "), again = more || next.length > 0;
  return <>
    <div role="status"><Say>{say("gone")}</Say></div>
    <Receipt state="done" label={say("gone")} lines={[{ t: clock(atMs), text: say(tx ? "onChain" : "goneShort"), href: tx }]}>
      <p className="mny-back-to">{say("goneTo")}</p><Address value={res.to} label={say("goneTo")} copy={false} />
      {(res.balances.length > 0 || eth) && <ul className="mny-goes">{(res.balances as { symbol: string; amount: string; address?: string }[]).map((b, i) => <li key={i}><span translate="no">{nameOf(b.symbol, b.address).name}</span><Amount n={exact(b.amount)} /></li>)}{eth && <li><span>{say("eth")}</span><Amount n={eth} /></li>}</ul>}
    </Receipt>
    {never.length > 0 && <Line art="box">{say("leftBehind", { names: names(never) })}</Line>}{next.length > 0 && <Line art="box">{say("nextTime", { names: names(next) })}</Line>}
    {dear && <><Line art="warning">{say("stuckGas")}</Line><Address value={res.smartAccount} label={say("address")} /></>}
    {more && <Why>{say("moreVault")}</Why>}{again && <Boards><Plate onPress={onMore}>{say("again2")}</Plate></Boards>}
    {trades && <Why>{say.with("mayTrade", { stop: <Gold small onPress={onStop}>{say("leftStop")}</Gold> })}</Why>}
    {again ? <Golds><Gold href="/money">{say("toMoney")}</Gold></Golds> : <Boards><Plate href="/money">{say("toMoney")}</Plate></Boards>}<Exactly words={left.map((s) => `${s.symbol}: ${s.reason}`)} />
  </>;
}

/** What came back, word for word, for somebody who has to show it to a person. */
function Exactly({ words }: { words: readonly string[] }) { const say = useWords("money", MONEY); return words.length ? <Fold label={say("exactly")}>{words.map((w, i) => <p key={i} className="mny-raw">{w}</p>)}</Fold> : null; }
const Page = ({ say: title, why, children }: { say: string; why: ReactNode; children: ReactNode }) => <><div role="alert"><Say>{title}</Say><Why>{why}</Why></div>{children}</>;
/** Not one coin let itself be moved, or there was none left. */
export function Still({ res, nameOf, onAgain }: { res: SweepRes; nameOf: NameOf; onAgain: () => void }) {
  const say = useWords("money", MONEY), left = res.skipped ?? [], called = useCalled(nameOf), why = !left.length ? "stillNone" : left.some((s) => onceMore(s.reason)) ? "stillLater" : "stillWhy";
  return <Page say={say("still")} why={say(why)}>
    {left.length > 0 && <ul className="mny-whys">{left.map((s, i) => { const w = stuckWord(s.reason); return <li key={i}><b translate="no">{called(s.symbol)}</b> {"word" in w ? say(w.word) : <span translate="no">{w.text}</span>}</li>; })}</ul>}
    <Boards><Plate onPress={onAgain}>{say("lookAgain")}</Plate></Boards><Golds><Gold href="/money">{say("toMoney")}</Gold></Golds><Exactly words={left.map((s) => `${s.symbol}: ${s.reason}`)} /></Page>;
}
/** The answer got lost on the way. Nobody sends twice before somebody has looked. */
export function Unsure({ chain, busy, error, onLook }: { chain: string | null; busy: boolean; error: string | null; onLook: () => void }) {
  const say = useWords("money", MONEY), [looked, setLooked] = useState(false), look = () => { setLooked(true); onLook(); };
  return <Page say={say("unsure")} why={say("unsureWhy")}>
    <Boards>{chain ? <Plate href={chain}>{say("lookChain")}</Plate> : null}</Boards><Golds><Gold busy={busy} onPress={look}>{say("lookIn")}</Gold><Gold href="/money">{say("toMoney")}</Gold></Golds>
    {looked && !busy && error && <p className="mny-told mny-told-no" role="alert">{say("noLook")}</p>}{error && <Exactly words={[error]} />}</Page>;
}
export function NotSent({ error, busy, onTry, onOwn, onLook, onBack }: { error: string; busy: boolean; onTry: () => void; /** The fee was not paid for: with the account's own ETH, after another look at the paper. */ onOwn?: () => void; onLook: () => void; onBack: () => void }) {
  const say = useWords("money", MONEY), w = endedWord(error), own = !!onOwn && OWN_CAN_PAY.test(error);
  // The coins of the separate vault may lie in the account by now: then the next step is a look, not the same press again.
  return <Page say={say(w?.say ?? "notSent")} why={w ? say(w.why) : saidOf(error, say)}><Boards>{w ? <Plate busy={busy} onPress={onLook}>{say("lookAgain")}</Plate> : own ? <Plate busy={busy} onPress={onOwn}>{say("payOwn")}</Plate> : <Plate busy={busy} onPress={onTry}>{say("retry")}</Plate>}</Boards><Golds>{own ? <Gold busy={busy} onPress={onTry}>{say("retry")}</Gold> : NOBODY_PAID.test(error) && <Gold href="/deposit#ether">{say("noFeeAct")}</Gold>}{!w && <Gold busy={busy} onPress={onLook}>{say("lookAgain")}</Gold>}<Gold onPress={onBack}>{say("back")}</Gold></Golds>{w && <Exactly words={[error]} />}</Page>;
}
