"use client";
/**
 * WHAT BECAME OF AN ORDER. Placed is not bought. Turned back is not broken. What was only pretended is not drawn as done,
 * and an order nobody answered for is neither: it says so, and where to look before asking again. Everything here is read
 * from the conversation, which the chat keeps, so it still stands there after the page was closed and opened again.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { explorerFor, MERRYMEN_TOKEN, STOCK_TOKENS } from "@merrymen/core";
import { feel } from "@/lib/shell";
import { fetchOrderPoll, FOLLOW_EVERY_MS } from "@/terminal/order-follow";
import { useOwner } from "../frame/frame";
import { useNow } from "../frame/now";
import { useShow } from "../frame/show";
import { Address, Gold, Receipt, type ReceiptState } from "../kit";
import { amount } from "../logic/amount";
import { clock } from "../logic/at";
import { tradeHref } from "../logic/place";
import { REFUSED, refusedKey, remedyFor } from "../logic/refusals";
import { HOMETALK } from "../places/home/talk/words";
import { HOME } from "../places/home/words";
import { useWords } from "../words";
import { useCopied } from "./copied";
import { asWritten, besides, endingOf, isLost, plainEnd, storiesIn, type Ending, type Story } from "./order-facts";
import { shortOf, useClock } from "./order-lib";
import { useHelp } from "./what-helps";

type Words = ReturnType<typeof useWords<typeof HOMETALK>>;
/** Orders that were still open while this page lived, and those somebody put away. */
const seenOpen = new Set<string>(), putAway = new Set<string>();
/** Orders whose trade was already acted out, or whose refusal was already felt in the hand. */
const shown = new Set<string>();
/** For so long an order whose placing got no answer stands on every page that asks for orders. */
const LOST_FOR_MS = 15 * 60_000;

/**
 * The newest order: while it is open, and until it is put away once it ended. `coin`: only while it is about this one, by
 * the name the worker knows it by. `id`: this one order whatever became of it, for the conversation.
 */
export function OrderReceipt({ id, coin }: { id?: string; coin?: string | null }) {
  const { chat } = useOwner(), stories = useMemo(() => storiesIn(chat.messages), [chat.messages]), [, again] = useState(0), story = id ? stories.find((s) => s.id === id) ?? null : stories.at(-1) ?? null; if (!story) return null;
  if (!story.end || (isLost(story.id) && Date.now() - (story.end.atMs ?? 0) < LOST_FOR_MS)) seenOpen.add(story.id);
  if (!id && (putAway.has(story.id) || !seenOpen.has(story.id))) return null; if (coin && story.asked?.coin.toUpperCase() !== coin.toUpperCase()) return null;
  return <Told key={story.id} story={story} onAway={id || !story.end ? undefined : () => { putAway.add(story.id); again((n) => n + 1); }} />;
}

const coinOf = (story: Story, say: Words) => story.end?.receipt?.symbol ?? story.asked?.coin ?? (story.end?.receipt?.token ? shortOf(story.end.receipt.token) : say("aCoin"));
/** What the order was about, by its address: from its receipt, or a stock by its name. */
const addressOf = (story: Story): string | null => story.end?.receipt?.token?.toLowerCase() ?? STOCK_TOKENS.find((t) => t.symbol.toUpperCase() === coinSaid(story)?.toUpperCase())?.address.toLowerCase() ?? null;
const coinSaid = (story: Story): string | undefined => story.end?.receipt?.symbol ?? story.asked?.coin;
/** The books' own row of this trade, found by its proof. */
const rowOf = (feed: ReturnType<typeof useNow>["feed"], hash: string | null | undefined): number | null => (hash ? feed?.trades.find((t) => t.hash?.toLowerCase() === hash.toLowerCase())?.id ?? null : null);
/** The big words, the same on the receipt and in the lines of long ago. */
function headOf(story: Story, e: Ending, say: Words): string {
  const side = story.end?.receipt?.side ?? story.asked?.side ?? null, coin = coinOf(story, say);
  switch (e.is) {
    case "open": return say(side === "buy" ? "notBought" : side === "sell" ? "notSold" : "notDone");
    case "filled": { const usd = e.receipt?.usdgActual ?? null; return say(side === "sell" ? (usd === null ? "soldSome" : "sold") : usd === null ? "boughtSome" : "bought", { amount: amount(usd), coin }); }
    case "refused": return say("turnedBack"); case "failed": return say("didNotLand"); case "expired": return say("notSent"); case "practice": return say("onlyPractice"); case "sent": return say("sentOff");
    default: return say(e.how === "lost" ? "lostPlaced" : "lostEnd");
  }
}
/** Why, and what it means for the money. */
function whyOf(story: Story, e: Ending, say: Words, no: ReturnType<typeof useWords<typeof REFUSED>>): string {
  const side = story.end?.receipt?.side ?? story.asked?.side ?? null, more = besides(story.end?.text ?? ""), nothing = say(side === "buy" ? "nothingBought" : side === "sell" ? "nothingSold" : "nothingMoved");
  switch (e.is) {
    case "filled": return side !== "sell" ? "" : more.rest !== null ? say("soldPart", { amount: amount(more.rest) }) : more.all ? say(more.all === "more" ? "soldWhole" : "soldAllThere") : "";
    case "refused": { const rule = refusedKey(e.receipt?.rejectRule); return `${rule ? no(rule) : plainEnd(story.end!.text)} ${nothing}${more.again !== null ? ` ${say("againIn", { n: more.again })}` : ""}`; }
    // The chain knows it and turned it back, or it never got there, or nobody can say which.
    case "failed": { const rule = refusedKey(e.receipt?.rejectRule); return `${rule ? `${no(rule)} ` : ""}${say(more.dropped ? "neverThere" : e.receipt?.txHash ? "feePaid" : "feeMaybe")}`; }
    case "expired": return say("notPicked"); case "sent": return say("sentWait");
    case "practice": { const rule = refusedKey(e.rule); return `${story.asked ? say(side === "sell" ? "pretendSold" : "pretendBought", { amount: asWritten(story.asked.amount), coin: story.asked.coin }) : say("pretended")}${rule ? ` ${no(rule)}` : ""}`; }
    case "unknown": return `${say(e.how === "lost" ? "lostPlacedWhy" : e.how === "running" ? "endRunning" : e.how === "waits" ? "endWaits" : "endSilent")} ${say("lookFirst")}`;
    default: return "";
  }
}
const MARK: Record<Ending["is"], ReceiptState> = { open: "waiting", filled: "done", refused: "back", failed: "back", expired: "back", practice: "unknown", sent: "waiting", unknown: "unknown" };

function Told({ story, onAway }: { story: Story; onAway?: () => void }) {
  const say = useWords("talk", HOMETALK), no = useWords("refused", REFUSED), home = useWords("home", HOME), { account, chat } = useOwner(), { feed } = useNow(), { ordered } = useShow(), hash = story.end?.receipt?.txHash ?? null, copy = useCopied(hash ?? "");
  // The chat is told how it ended, not that somebody is at it. So that one thing is asked for here, until it is known.
  const [running, setRunning] = useState(false), now = useClock(story.end ? 60_000 : 1000), e = endingOf(story, now), open = e.is === "open";
  useEffect(() => { if (!open || running) return; let on = true; const look = async () => { const p = await fetchOrderPoll(story.id); if (on && p?.state === "running") setRunning(true); }; let t: ReturnType<typeof setInterval> | undefined; const first = setTimeout(() => { void look(); t = setInterval(() => void look(), FOLLOW_EVERY_MS); }, FOLLOW_EVERY_MS / 2); return () => { on = false; clearTimeout(first); clearInterval(t); }; }, [open, running, story.id]);
  // Whoever reads here how it ended need not be told at Home that there is news of it.
  const { sawOrder } = chat; useEffect(() => { if (!open) sawOrder(); }, [open, sawOrder, chat.waiting]);
  // This trade is what its owner asked for: it is acted out at once, once, and only when the books have it.
  const row = rowOf(feed, hash);
  useEffect(() => { if (row === null || e.is !== "filled" || !seenOpen.has(story.id) || shown.has(story.id)) return; shown.add(story.id); ordered(row); }, [row, e.is, ordered, story.id]);
  useEffect(() => { if (e.is !== "refused" || !seenOpen.has(story.id) || shown.has(story.id)) return; shown.add(story.id); feel("bad"); }, [e.is, story.id]);

  const { asked, placed } = story, rule = e.is === "refused" ? e.receipt?.rejectRule : e.is === "practice" ? e.rule : null, fix = useHelp(remedyFor(rule), addressOf(story)), why = whyOf(story, e, say, no), since = open && placed?.at ? Math.max(0, Math.floor((now - placed.at) / 1000)) : null;
  const lines: { t: string; text: ReactNode }[] = asked ? [{ t: "", text: say(asked.side === "buy" ? "askedBuy" : "askedSell", { amount: asWritten(asked.amount), coin: asked.coin }) }] : []; const head = headOf(story, e, say); lines.push({ t: "", text: <span key={head} className="t-told">{head}</span> });
  const at = story.end ? story.end.atMs : placed?.at ?? null, tail: ReactNode[] = [];
  if (at !== null && !open) tail.push(<span key="at">{clock(at)}</span>);
  if (hash) tail.push(<span key="hash" className="mw-num"><Gold small href={`${explorerFor(account?.status.grant?.chainId ?? MERRYMEN_TOKEN.chainId)}/tx/${hash}`} label={say("openProof")}>{shortOf(hash)}</Gold></span>, <Gold key="copy" small label={say("copyProof")} onPress={copy.copy}>{say(copy.is || "copy")}</Gold>);
  if (row !== null) tail.push(<Gold key="see" small href={tradeHref(String(row))}>{say("seeTrade")}</Gold>); else if (e.is === "unknown" || e.is === "sent") tail.push(<Gold key="trades" small href="/home#trades">{say("yourTrades")}</Gold>);
  if (fix) tail.push(<Gold key="fix" small href={fix[1]}>{home(fix[0])}</Gold>);
  if (onAway) tail.push(<Gold key="away" small onPress={onAway}>{say("away")}</Gold>);
  return <div className="t-receipt" data-is={e.is}><Receipt lines={lines} state={MARK[e.is]} label={say("receipt")}>
    {open ? <p className="t-told-why">{say(running ? "running" : "queued")}{since !== null ? <> <span className="mw-num" aria-hidden="true">{since < 60 ? say("secs", { n: since }) : say("mins", { n: Math.floor(since / 60) })}</span></> : null}</p> : why ? <p className="t-told-why">{why}</p> : null}
    {copy.is === "notCopied" ? <Address value={hash!} label={say("byHand")} copy={false} /> : null}
    {tail.length ? <p className="t-receipt-foot">{tail}</p> : null}
  </Receipt></div>;
}

/** An order of a while ago, in one line. */
export function OrderLine({ id }: { id: string }) {
  const say = useWords("talk", HOMETALK), no = useWords("refused", REFUSED), { chat } = useOwner(), { feed } = useNow(), story = useMemo(() => storiesIn(chat.messages).find((s) => s.id === id) ?? null, [chat.messages, id]); if (!story) return null;
  const e = endingOf(story, Date.now()), head = headOf(story, e, say), row = rowOf(feed, story.end?.receipt?.txHash), at = story.end?.atMs ?? story.placed?.at ?? null, why = e.is === "open" ? "" : whyOf(story, e, say, no);
  const what = story.asked && e.is !== "filled" ? say(story.asked.side === "buy" ? "askedBuy" : "askedSell", { amount: asWritten(story.asked.amount), coin: story.asked.coin }) : null;
  return <p className="t-line t-did">{at !== null ? <span className="t-when">{clock(at)} </span> : null}{what ? `${what} ` : null}{row !== null ? <Gold small href={tradeHref(String(row))} label={`${head} ${say("openIt")}`}>{head}</Gold> : head}{why ? ` ${why}` : null}</p>;
}
