"use client";
/**
 * A QUESTION ABOUT MONEY, asked once: buy this, sell that, get energy. What stands on the card is what is sent, so whatever
 * has to be different is asked anew, as a new question. The words are ours (lib/chat-commands.ts), never a mind's. Which
 * coin the name means, what was read of it and when, and everything that forbids a yes comes from order-facts.ts, from the
 * settings and from the server's own answer about this coin. A sale is never held back by what only concerns buying.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MERRYMEN_TOKEN } from "@merrymen/core";
import type { ChatCommand } from "@/lib/chat-commands";
import { coinPrice, compactUsd, usd } from "@/lib/format";
import { CAP_FIELD, parseAmount } from "@/lib/parse-amount";
import type { Proposal } from "@/terminal/chat-controller";
import { useOwner } from "../frame/frame";
import { useNow } from "../frame/now";
import { Address, Gold, Quill, YesCard } from "../kit";
import { amount as inWords, toTheCent } from "../logic/amount";
import { confirmWith } from "../logic/confirmWith";
import { readMarket } from "../logic/market-rows";
import { coinHref } from "../logic/place";
import { useKeptIndex } from "../logic/useKeptIndex";
import { msOf } from "../logic/when";
import { holdingsOf } from "../places/home/hills/holding";
import { listedIn, noSale, setting, type NoSale } from "../places/home/hills/may-sell";
import { HILLS } from "../places/home/hills/words";
import { HOMETALK } from "../places/home/talk/words";
import { useCanBuy } from "../places/market/can";
import { useWords } from "../words";
import { useCopied } from "./copied";
import { asTitle, asWritten, cents, heldIn, isUnderWay, meantByCalled, noteYes, saleOf, saleRest, storiesIn, thingOf, wholeOf, within, type Side, type Thing } from "./order-facts";
import { ageOf, agoOf, shortOf, useCardComes, useClock } from "./order-lib";

/** After this long a question is old: the price it was asked at has moved. */
export const OLD_AFTER_MS = 2 * 60_000;
/** A price older than this is said to be old, and can be read again. */
const PRICE_OLD_MS = 2 * 60_000;
const NOTHING: never[] = [];
/** Why the worker would not sell this one on a word, and what helps besides taking it out: the same reasons and words as on the page of everything held. A price nobody read is no such reason: what cannot be priced may still be sold. */
const NO_SALE: Partial<Record<NoSale, readonly [why: keyof typeof HILLS, help?: readonly [keyof typeof HILLS, string]]>> = {
  thinking: ["noThinking"], oddName: ["noOddName"], hunted: ["noHunted"], unlisted: ["noUnlisted", ["addCoin", "/settings#token"]], uncovered: ["noUncovered", ["signNew", "/grant#resign"]], curveUnsigned: ["noUncovered", ["signNew", "/grant#resign"]], curvePractice: ["noCurvePractice"],
};

export function Ask({ p, cmd, quiet }: { p: Proposal; cmd: ChatCommand; quiet: boolean }) {
  const say = useWords("talk", HOMETALK), hill = useWords("hills", HILLS), o = useOwner(), { account, autonomy, chat, clockShell, sources } = o, { s } = useNow(), now = useClock(1000);
  const side: Side | null = p.id === "sell" ? "sell" : p.id === "buy" ? "buy" : null, held = useMemo(() => heldIn(sources.feed.body), [sources.feed.body]), grant = account?.status.grant, own = chat.settings?.values?.customTokens, index = useKeptIndex(sources.discoveries.body);
  // Every name we know, so that a shared one can be told: the lists, what is held, and what the owner put on their own list.
  const thing = useMemo<Thing | null>(() => {
    if (!side) return null; const mine = held ?? [], listed = Array.isArray(own) ? (own as { symbol?: unknown; address?: string }[]) : NOTHING;
    const market = readMarket({ sources, kept: index, mine: [...mine.map((h) => ({ token: h.token, names: [h.symbol, h.called] })), ...listed.map((t) => ({ token: t?.address, names: [t?.symbol] }))], grant, nowMs: Date.now() });
    return thingOf({ args: p.args, side, market, held: mine, coinsAtMs: msOf((sources.discoveries.body as { fetchedAt?: unknown } | null)?.fetchedAt) });
  }, [side, held, sources, index, grant, own, p.args]);

  // The order goes out with the coin this card shows, by its address. On the test network a share has another one, and the lists know only the real one.
  const { confirm } = confirmWith(chat, grant?.chainId === MERRYMEN_TOKEN.chainId ? thing?.id : null);
  const amount = Number(p.args.usdgAmount), real = Number.isFinite(amount) && amount >= 0.01, worth = thing?.held?.worthUsd ?? null, whole = side === "sell" && thing?.curve !== false, ceiling = chat.ceiling;
  const ask = (args: Record<string, string | number | boolean>) => chat.setProposal({ id: p.id, args: { ...p.args, ...args } });
  useEffect(() => {
    if (chat.confirming || !side || !thing) return;
    if (side === "buy") { if (real && Math.abs(cents(amount) - amount) > 1e-9) ask({ usdgAmount: cents(amount) }); return; }
    const meant = held ? meantByCalled(p.args, held) : null; if (meant && !thing.shared) { ask({ symbol: meant.symbol, name: meant.called ?? meant.symbol, ...(meant.token ? { address: meant.token } : {}) }); return; }
    const want = saleOf({ amount: real ? amount : null, worth, whole, curve: thing.curve, ceiling }); if (want !== null && (!real || Math.abs(want - amount) > 1e-9)) ask({ usdgAmount: want });
    // The question is new whenever its amount is, so this looks once at each.
  }, [thing, worth, whole, ceiling, held]); // eslint-disable-line react-hooks/exhaustive-deps
  // While another amount is being written there is no yes: it would be a yes to the old one.
  const [writing, setWriting] = useState<string | null>(null), asks = side !== null && !real, open = writing !== null || asks;
  const read = useRef(false); useEffect(() => { if (read.current || (chat.ceiling !== null && chat.settings !== null)) return; read.current = true; chat.refreshSettings(); }, [chat]);

  // ── the question ──
  // A coin's own name, where the books only know the end of its address. One that took a stock's name is not called by it.
  const called = thing && !/^a coin called /.test(thing.called) ? thing.called : thing?.symbol ?? "", coin = called.toUpperCase();
  const all = side === "sell" && (thing?.curve === true || (worth !== null && real && amount >= worth - 0.005));
  const [asked, more] = asTitle(cmd.say(thing ? { ...p.args, symbol: called } : p.args)), english = say("yes") === HOMETALK.yes;
  const question = side && !real ? say(side === "buy" ? "howMuchBuy" : "howMuchSell", { coin }) : all ? (worth === null ? say("askAllUnread", { coin }) : say("askAll", { coin, worth: inWords(worth) })) : english || !side ? asWritten(asked) : say(side === "buy" ? "askBuy" : "askSell", { coin, amount: toTheCent(amount) });
  const rest = side === "sell" ? (english ? asWritten(saleRest(more, whole || all)) : whole || all ? say("fineSell") : `${say("moreThanHeld")} ${say("fineSell")}`) : side === "buy" && !english ? say("fineBuy") : asWritten(more);
  const box = useCardComes(say("cardOpen", { question }), quiet);

  // ── what forbids a yes ──
  const session = account?.session ?? null, whose = side !== "buy" || !thing?.id || !account?.status.exists ? null : session?.hosted ? session.address : "here", { can } = useCanBuy(thing?.id ?? "", whose), no = can.is === "said" && can.can.can === "no" ? can.can : null;
  const holding = useMemo(() => (side === "sell" && thing ? holdingsOf(sources.feed.body)?.find((h) => (thing.id ? h.token === thing.id : h.symbol.toUpperCase() === thing.symbol.toUpperCase())) ?? null : null), [side, thing, sources.feed.body]);
  const kept = holding && account?.status.exists && grant ? NO_SALE[noSale(holding, { practice: autonomy.simulated, listed: listedIn(chat.settings), signed: grant, hunts: (o.mine?.mode ?? setting(chat.settings, "strategy")) === "trencher" }) ?? "worthless"] ?? null : null;
  const lastOrder = useMemo(() => storiesIn(chat.messages).at(-1), [chat.messages]);
  // Two limits hold for what is spent: the one signed for a trade, and the one for an order from here. The lower one is named, because only that amount goes.
  const signed = o.perTrade && o.perTrade > 0 ? o.perTrade : null, overChat = side !== "sell" && real && ceiling !== null && ceiling > 0 && amount > ceiling + 0.004, overSigned = side === "buy" && real && signed !== null && amount > signed + 0.004, over = overSigned && (!overChat || signed < ceiling!) ? "signed" : overChat ? "chat" : null;
  const again = () => { clockShell.refreshReads("market", "discoveries"); chat.setProposal({ id: p.id, args: { ...p.args } }); }, less = (to: number) => <Gold small onPress={() => ask({ usdgAmount: cents(to) })}>{say("makeIt", { limit: toTheCent(cents(to)) })}</Gold>;
  // No amount and no waiting changes anything about these, so then nothing on the card offers one.
  const never: ReactNode = chat.confirming ? null
    : s.kind === "check" || o.recovery ? say("checked")
    : s.kind === "stopping" || s.kind === "stopped" ? say("stoppedNow")
    : account && !account.status.exists ? say.with("noAgent", { make: <Gold small href="/create">{say("make")}</Gold> })
    : autonomy.rule === "expired" ? say.with("ended", { renew: <Gold small href={o.resignHref}>{say("renew")}</Gold> })
    : thing?.shared ? <>{say("shared")} {side === "sell" ? <Gold small href="/withdraw">{say("takeOut")}</Gold> : say.with("sharedOpen", { market: <Gold small href="/markets">{say("market")}</Gold> })}</>
    : kept ? <>{hill(kept[0])} {kept[1] ? <><Gold small href={kept[1][1]}>{hill(kept[1][0])}</Gold> </> : null}<Gold small href="/withdraw">{say("takeOut")}</Gold></>
    : null;
  const dead: ReactNode = chat.confirming || never ? never
    : open ? (real ? say.with("keepIt", { keep: <Gold small onPress={() => setWriting(null)}>{say("keep", { amount: toTheCent(amount) })}</Gold> }) : say("noAmount"))
    : over === "signed" ? say.with("limitSigned", { limit: toTheCent(signed), less: less(signed!) })
    : over === "chat" ? say.with("limitBuy", { limit: toTheCent(ceiling), less: less(ceiling!), raise: <Gold small href="/settings#chatsize">{say("raise")}</Gold> })
    : side === "buy" && thing?.halted ? say("halted")
    : no ? <>{no.say} {no.fix ? <Gold small href={coinHref(thing!.id!)}>{say("openCoin")}</Gold> : null}</>
    : isUnderWay(lastOrder, now) ? say("oneAtATime")
    : now - ageOf(p) > OLD_AFTER_MS ? say.with("old", { again: <Gold small onPress={again}>{say("askAgain")}</Gold> })
    : null;

  // The answer at the door, where no conversation stands beside the card to say it.
  const [back, setBack] = useState<string | null>(null), went = useRef(false);
  useEffect(() => { if (chat.confirming) { went.current = true; setBack(null); return; } if (!went.current) return; went.current = false; const last = chat.messages.at(-1); if (last?.role === "agent" && !last.order) setBack(last.text); }, [chat.confirming, chat.messages]);
  const warn = !dead && !quiet && back ? back : !dead && s.kind === "silent" ? say("quietNow") : side === "sell" && thing?.halted ? say("halted") : !dead && side === "buy" && thing && !thing.id ? say("unknownName") : undefined;

  const copy = useCopied(thing?.id ?? ""), lines: ReactNode[] = [];
  if (thing) lines.push(<WhichCoin key="which" thing={thing} title={question} now={now} copy={copy} onRead={() => clockShell.refreshReads("market", "discoveries")} />);
  if (side === "sell") lines.push(<Holding key="held" thing={thing} read={held !== null} amount={real ? amount : null} whole={whole} all={all} ceiling={ceiling} choice={!never} writing={writing !== null} onAmount={(usdgAmount) => { setWriting(null); ask({ usdgAmount }); }} onWrite={() => setWriting("")} />);
  if (!open && !never && autonomy.simulated) lines.push(<b key="practice">{say("practice")}</b>); if (!open && !never && (side || rest)) lines.push(<span key="fine" className="t-fine">{side ? <Slip /> : null} {rest}</span>);

  return <div ref={box} className="t-card" data-weighty="">
    <YesCard title={question} lines={lines} warn={warn} yes={say(chat.confirming ? "doing" : "yes")} no={say("no")} busy={chat.confirming} onYes={() => { noteYes({ side: side ?? "buy", amount: usd(amount), coin: String(p.args.symbol ?? MERRYMEN_TOKEN.symbol) }); return confirm(); }} onNo={() => chat.setProposal(null)}
      dead={dead ? <>{dead} <PutAway /></> : undefined}>
      {copy.is === "notCopied" && thing?.id ? <Address value={thing.id} label={say("byHand")} copy={false} /> : null}
      {open && !never ? <Another value={writing ?? ""} onChange={setWriting} most={side === "sell" ? ceiling : null} onAmount={(usdgAmount) => ask({ usdgAmount })} /> : null}
    </YesCard>
  </div>;
}

/** Where there is no yes there is nothing to say no to: the paper is put away. */
export function PutAway() { const say = useWords("talk", HOMETALK), { chat } = useOwner(); return <span className="t-away"><Gold small onPress={() => chat.setProposal(null)}>{say("away")}</Gold></span>; }

/** Another amount, written by hand. */
function Another({ value, onChange, most, onAmount }: { value: string; onChange: (v: string) => void; most: number | null; onAmount: (usdg: number) => void }) {
  const say = useWords("talk", HOMETALK), read = parseAmount(value.trim().replace(/^\$/, ""), CAP_FIELD), [tried, setTried] = useState(false), box = useRef<HTMLDivElement>(null);
  // A field that is taken away with the caret still in it tells nobody, and the page would go on as if somebody wrote.
  useLayoutEffect(() => { const el = box.current; return () => { const a = document.activeElement as HTMLElement | null; if (a && el?.contains(a)) a.blur(); }; }, []);
  return <div ref={box} className="t-another"><Quill short autoFocus value={value} onChange={(v) => { setTried(false); onChange(v); }} label={say("amount")} inputMode="decimal" max={12} sendLabel={say("set")} error={tried && !read.ok ? say("amountBad") : undefined} onSend={() => { if (read.ok) onAmount(within(cents(read.value), most)); else setTried(true); }} /></div>;
}

/** Which coin that name means, its price with its age, and its pool. */
function WhichCoin({ thing, title, now, copy, onRead }: { thing: Thing; title: string; now: number; copy: ReturnType<typeof useCopied>; onRead: () => void }) {
  const say = useWords("talk", HOMETALK), age = thing.priceAtMs === null ? null : now - thing.priceAtMs, stock = thing.what === "stock";
  const name = stock ? say("aStock", { name: thing.name ?? thing.symbol }) : title.toUpperCase().includes(thing.called.toUpperCase()) ? null : thing.called;
  const where = thing.curve === true ? say("onCurve") : thing.poolUsd !== null ? say("pool", { pool: compactUsd(thing.poolUsd) }) : stock || !thing.id ? null : say("poolUnread");
  return <span className="t-which">
    {name ? <span><b>{name}</b></span> : null}
    {thing.id ? <span className="t-which-id"><span><span className="mw-num" translate="no">{shortOf(thing.id)}</span> <Gold small label={say("copyAddress", { coin: thing.called })} onPress={copy.copy}>{say(copy.is || "copy")}</Gold></span>{where ? <> <span>{where}</span></> : null}</span> : null}
    <span>{thing.priceUsd === null ? say("priceUnread") : thing.priceAtMs === null ? say("priceNoTime", { price: coinPrice(thing.priceUsd) }) : say("price", { price: coinPrice(thing.priceUsd), ago: agoOf(thing.priceAtMs, now) })}</span>
    {age !== null && age > PRICE_OLD_MS && !stock ? <span>{say.with("oldPrice", { again: <Gold small onPress={onRead}>{say("readAgain")}</Gold> })}</span> : null}
  </span>;
}

/** The owner's own limit on how far a price may move before an order is turned back. */
function Slip() {
  const say = useWords("talk", HOMETALK), { chat } = useOwner(), s = chat.settings, bps = Number(s?.values?.slippageBps ?? s?.defaults?.slippageBps);
  const known = s !== null && Number.isFinite(bps); return <>{say.with(known ? "slip" : "slipUnread", { slip: <Gold small href="/settings#slip">{known ? `${+(bps / 100).toFixed(2)}%` : "–"}</Gold> })}</>;
}

/** What is held, and how much of it: all, half or another amount. A coin that can only go whole has no choice. */
function Holding({ thing, read, amount, whole, all, ceiling, choice, writing, onAmount, onWrite }: { thing: Thing | null; read: boolean; amount: number | null; whole: boolean; all: boolean; ceiling: number | null; choice: boolean; writing: boolean; onAmount: (usdg: number) => void; onWrite: () => void }) {
  const say = useWords("talk", HOMETALK), worth = thing?.held?.worthUsd ?? null;
  if (!choice) return <>{worth === null ? say(read && !thing?.held ? "holdsNone" : "holdsUnread") : say(thing?.held?.old ? "holdsOld" : "holds", { worth: inWords(worth) })}</>;
  if (whole) return <>{thing?.curve === true ? say("wholeOnly") : worth === null ? say("wholeMaybeUnread") : say("wholeMaybe", { worth: inWords(worth) })}</>;
  if (worth === null) return <>{say(read && !thing?.held ? "holdsNone" : "holdsUnread")}</>;
  const half = cents(worth / 2), limited = ceiling !== null && ceiling > 0 && worth > ceiling + 0.004 && amount !== null && amount >= ceiling - 0.005;
  return <span className="t-much">
    <span>{say(thing?.held?.old ? "holdsOld" : "holds", { worth: inWords(worth) })}</span>
    <span className="t-much-pick"><Gold small current={all && !writing} onPress={() => onAmount(within(wholeOf(worth), ceiling))}>{say("all")}</Gold> <Gold small current={!all && !writing && amount !== null && Math.abs(amount - half) < 0.005} onPress={() => onAmount(within(half, ceiling))}>{say("half")}</Gold> <Gold small current={writing} onPress={onWrite}>{say("other")}</Gold></span>
    {writing ? null : limited ? <span>{say.with("limitSell", { limit: toTheCent(ceiling), amount: toTheCent(amount), worth: inWords(worth), raise: <Gold small href="/settings#chatsize">{say("raise")}</Gold> })}</span> : all && amount !== null ? <span>{say("allHow", { amount: toTheCent(amount) })}</span> : null}
  </span>;
}
