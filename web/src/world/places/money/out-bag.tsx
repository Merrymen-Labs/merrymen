"use client";
/** WHAT IS IN IT: a line for every coin that leaves, and in the same breath what does not. "Couldn't read" is never "nothing". */
import { useState, type ReactNode } from "react";
import { Address, Art, Gold, Plate, Quill, Row, Rows, Say, Why } from "../../kit";
import { leftOut } from "../../logic/left-out";
import { useWords } from "../../words";
import { AddressSheet } from "./address-sheet";
import { noteWord, saidOf, unreadName, type Bag, type Thing } from "./bag";
import { Back, Boards, Golds, Line } from "./bits";
import { CoinFace } from "./coins";
import { amount } from "./figures";
import type { Recover } from "./out-door";
import { whereOf } from "./pay";
import { short, type NameOf } from "./names";
import { MONEY } from "./words";

export const Face = ({ coin, size = 44 }: { coin: string; size?: number }) => /^USDG$/i.test(coin) ? <CoinFace has="usdg" size={size} /> : /^ETH$/i.test(coin) ? <CoinFace has="eth" size={size} /> : <Art name="coin" size={size} text={coin.replace(/^\$/, "").slice(0, 5)} />;
/** The digits that make up the amount somebody reads, and the rest of them smaller: all of it stands there. */
export function Amount({ n }: { n: string | null }) {
  const say = useWords("money", MONEY); if (n === null) return <span className="mny-n">{say("someOf")}</span>; const m = /^([\d,]+)(\.\d{1,4})?(\d*)$/.exec(n);
  return <span className="mny-n" translate="no">{m ? <>{m[1]}{m[2]}{m[3] && <small>{m[3]}</small>}</> : n}</span>;
}

/** A remark of the engine, in this place's words. */
export function useNote() { const say = useWords("money", MONEY); return (note: string) => { const w = noteWord(note); return "word" in w ? say(w.word) : w.text; }; }

/** What the engine calls a thing, as a person calls it. */
export function useCalled(nameOf: NameOf) { const say = useWords("money", MONEY); return (label: string) => { const w = unreadName(label, nameOf); return "word" in w ? say(w.word, { coin: w.coin ?? "" }) : w.coin; }; }

/** With which of the two sentences the agent is asked. Whoever has it sold first takes dollars out, and nobody needs ETH for those where Merrymen pays the fee. */
export type SellText = "launchAskText" | "dryAskText"; export type AskToSell = ((text: SellText) => void) | null;
/** What stays although it is theirs, each with what can be done about it. Drawn beside the list and again before the bow. */
export function Stays({ bag, name, nameOf, onAsk, onAgain, ruled }: { bag: Bag; name: string; nameOf: NameOf; /** Asks the agent to sell what only it can sell, or what no ETH is there to fetch. Null where nobody is there to ask. */ onAsk?: AskToSell; onAgain?: () => void; /** On paper: words only. */ ruled?: boolean }) {
  const say = useWords("money", MONEY), called = useCalled(nameOf), unread = [...new Set(bag.unread.map(called))].join(", "), l = bag.launch, lines: [string, ReactNode][] = [], ask = (text: SellText) => (onAsk ? <> <Gold small onPress={() => onAsk(text)}>{say("launchAsk", { name })}</Gold></> : null);
  if (l.state === "holds") lines.push(["launch", <>{l.coins ? say(l.coins === 1 ? "launchOne" : "launchCoins", { n: l.coins, name }) : say("launchCash", { usd: amount(l.usdg), name })}{l.coins && l.usdg >= 0.01 ? ` ${say("launchAnd", { usd: amount(l.usdg) })}` : ""}{ask("launchAskText")}</>]);
  if (l.state === "unread") lines.push(["launch?", <>{say("launchUnread")}{onAgain ? <> <Gold small onPress={onAgain}>{say("retry")}</Gold></> : null}</>]);
  if (bag.later.length) lines.push(["later", <>{say("notInBag", { what: bag.later.map((t) => `${t.n ?? say("someOf")} ${t.coin}`).join(", ") })} {say("laterWhy")}</>]);
  if (bag.dry.length) lines.push(["dry", <>{say("notInBag", { what: bag.dry.map((t) => `${t.n ?? say("someOf")} ${t.coin}`).join(", ") })} {say(bag.dryUnread ? "gasUnread" : "dryWhy")}{bag.dryUnread ? null : ask("dryAskText")}</>]);
  if (unread) lines.push(["unread", <>{say("couldNot", { names: unread })}{onAgain ? <> <Gold small onPress={onAgain}>{say("retry")}</Gold></> : null}</>]);
  if (!lines.length) return null;
  return ruled ? <>{lines.map(([k, w]) => <p key={k} className="mny-stay">{w}</p>)}</> : <>{lines.map(([k, w]) => <Line key={k} art={k === "later" || k === "launch" || k === "dry" ? "box" : "warning"}>{w}</Line>)}</>;
}

/** Why nobody pays the fee, and what mends it. */
const NOT_PAID = { signin: { why: "feeSignIn", go: "/you", act: "signIn" }, wallet: { why: "feeLink", go: "/money#other-wallet", act: "feeLinkAct" }, today: { why: "feeToday" }, little: { why: "feeLittle" } } as const satisfies Record<string, { why: keyof typeof MONEY; go?: string; act?: keyof typeof MONEY }>;
export function NotPaid({ why }: { why: keyof typeof NOT_PAID }) {
  const say = useWords("money", MONEY), n = NOT_PAID[why];
  return <Line art="lamp">{say(n.why)}{"go" in n && <> <Gold small href={n.go}>{say(n.act)}</Gold></>}</Line>;
}

export function InIt({ r, bag, name, nameOf, paysHere, dust, whole, onWhere, onAsk, onAgain, onLook, looked, onKey, byKey, on, below }: {
  r: Recover; bag: Bag; name: string; nameOf: NameOf; /** Merrymen pays the network fee on this service. */ paysHere?: boolean; /** A little ETH is in there, too little to leave. */ dust: boolean; /** Nobody named the account: say which one was looked at. */ whole: boolean; onWhere: () => void; onAsk: AskToSell; onAgain: () => void;
  /** One more coin to look for, by its address. Null where the look is not made here. */ onLook: ((address: string) => void) | null; looked: readonly string[]; onKey: () => void; byKey: boolean; /** A private withdrawal that is not finished lies on top; the way to begin one stands below. */ on: ReactNode; below: ReactNode;
}) {
  const say = useWords("money", MONEY), noted = useNote(), row = (t: Thing) => <Row key={t.key} art={<Face coin={t.coin} />} title={<span translate="no">{t.coin}</span>} right={<Amount n={t.n} />} under={t.own && t.address ? say("ownName", { address: short(t.address) }) : undefined} note={t.note && noted(t.note)} />, mayAsk = onAsk && bag.fresh.some((t) => !/^USDG$/i.test(t.label));
  // ETH alone is something too. What is only enough for the fee cannot leave, and the page says so.
  const nothing = r.empty && !bag.eth, gasUnread = r.needsGas && bag.unread.some((u) => /^eth$/i.test(u)), mine = whole && r.smartAccount && <><p className="mny-side">{say(r.fromKey ? "fromKey" : r.fromSignIn ? "fromSignIn" : "fromHere")}</p><Address value={r.smartAccount} label={say("address")} copy={false} /></>;
  const sent = leftOut(r.smartAccount), missing = onLook && <Missing onLook={onLook} looked={looked} busy={r.checkBlocked} />, oops = r.error && !r.needsGas ? <Line art="warning">{say("noLook")} {saidOf(r.error, say)}</Line> : null;
  if (nothing) return <>{on}
    <Say>{say(r.fromSignIn ? "nothingSignIn" : r.fromKey ? "nothingKey" : dust ? "onlyDust" : "accountEmpty")}</Say>{dust && <Why>{say("onlyDustWhy")}</Why>}{mine}<Stays bag={bag} name={name} nameOf={nameOf} onAsk={onAsk} onAgain={onAgain} />{(r.fromSignIn || r.fromKey) && <Why quiet>{say("mayMiss")}</Why>}{missing}
    <Golds>{!byKey && <Gold onPress={onKey}>{say("haveKey")}</Gold>}<Gold href="/lookup">{say("lookup")}</Gold><Back /></Golds></>;
  if (r.blind) return <>{on}<Say>{say("blindSay")}</Say><Stays bag={bag} name={name} nameOf={nameOf} onAsk={onAsk} />{mine}<Boards><Plate busy={r.checkBlocked} onPress={onAgain}>{say("lookAgain")}</Plate></Boards><Golds><Back /></Golds></>;
  return <>{on}
    <Say size="m">{say("canSend")}</Say>{sent && <Line art="warning">{say("onItsWay", { to: short(sent) })} <Gold small onPress={onAgain}>{say("lookAgain")}</Gold></Line>}{oops}
    <Rows label={say("canSend")}>{bag.goes.map(row)}{bag.eth && <Row art={<Face coin="ETH" />} title={say("eth")} right={<><small>{say("aboutN")} </small><Amount n={bag.eth.goes} /></>} under={say("ethStays", { n: bag.eth.stays })} />}</Rows>
    {bag.vault.length > 0 && <><p className="mny-sub">{say("vaultSay")}</p><Rows label={say("vaultSay")}>{bag.vault.map(row)}</Rows></>}
    {bag.fresh.length > 0 && <><p className="mny-sub">{say("launchSay", { name })}</p><Rows label={say("launchSay", { name })}>{bag.fresh.map(row)}</Rows></>}
    {bag.steps > 1 && <Why quiet>{say(bag.steps === 2 ? "vaultWhy" : "vaultsWhy", { n: bag.steps })}{mayAsk ? <> <Gold small onPress={() => onAsk("launchAskText")}>{say("launchAsk", { name })}</Gold></> : null}</Why>}
    {bag.notes.map((n) => <Line key={n} art="warning">{noted(n)}</Line>)}
    <Stays bag={bag} name={name} nameOf={nameOf} onAsk={onAsk} onAgain={onAgain} />
    {gasUnread ? <><Say size="m">{say("gasUnread")}</Say><Boards><Plate busy={r.checkBlocked} onPress={onAgain}>{say("lookAgain")}</Plate></Boards></> : r.needsGas && paysHere && r.feeNot === "unheard" ? <><Say size="m">{say("feeUnheard")}</Say><Boards><Plate busy={r.checkBlocked} onPress={onAgain}>{say("lookAgain")}</Plate></Boards></> : r.needsGas && r.smartAccount ? <>
      {r.feeNot && r.feeNot !== "unheard" && <NotPaid why={r.feeNot} />}<Say size="m">{say("noGas")}</Say><AddressSheet value={r.smartAccount} name={say("address")} only={say("etherOnly", { network: say(r.activeChain === 4663 ? "netReal" : "netTest") })} /><Boards><Plate busy={r.checkBlocked} onPress={onAgain}>{say("lookAgain")}</Plate></Boards></>
      : <>{r.feePaidTo && <Line art="lamp">{say("feeHome")}</Line>}<Why>{say("noHalf")}</Why><Boards><Plate onPress={onWhere} disabled={!r.canSubmit} why={say("noBundler")}>{say("whereTo")}</Plate></Boards>{!r.canSubmit && <Golds><Gold small href="/settings">{say("toSettings")}</Gold></Golds>}</>}
    {mine}{(r.fromSignIn || r.fromKey) && <Why quiet>{say("mayMiss")}</Why>}{missing}
    <Golds>{below}<Back /></Golds>
  </>;
}

/** A coin the account holds and no list knows. Its address is enough. */
function Missing({ onLook, looked, busy }: { onLook: (address: string) => void; looked: readonly string[]; busy: boolean }) {
  const say = useWords("money", MONEY), [open, setOpen] = useState(false), [typed, setTyped] = useState(""), w = whereOf(typed, { coins: looked }), send = () => { if (w !== "ok") return; onLook(typed); setTyped(""); setOpen(false); };
  if (!open) return <p className="mny-side">{looked.length > 0 && <>{say(looked.length === 1 ? "lookedOne" : "lookedMore", { n: looked.length })} </>}<Gold small onPress={() => setOpen(true)}>{say("missing")}</Gold></p>;
  return <div className="mny-ask"><Quill value={typed} onChange={setTyped} label={say("coinAddress")} placeholder={say("likeWallet")} autoComplete="off" onSend={w === "ok" ? send : undefined} sendLabel={say("lookToo")} error={w === "part" ? say("notFull") : w === "typo" ? say("typo") : w === "coin" ? say("lookedAlready") : undefined} />
    <Boards><Plate small disabled={w !== "ok"} why={say("coinNone")} busy={busy} onPress={send}>{say("lookToo")}</Plate></Boards></div>;
}
