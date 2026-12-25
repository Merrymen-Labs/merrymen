"use client";
/**
 * THE ONE YES CARD, and the receipt of what came of it. Every order in the app goes through here.
 *
 * ── HOW TO USE IT ───────────────────────────────────────────────────────────
 *
 *   import { OrderCard, OrderReceipt } from "../../parts/order";
 *
 *   const { chat } = useOwner();
 *   // From a press, never from an address, an effect or a voice:
 *   chat.setProposal({ id: "buy",  args: { symbol: row.symbol, usdgAmount: 5,    address: row.id, name: row.name } });
 *   chat.setProposal({ id: "sell", args: { symbol: held.symbol, usdgAmount: 5.6, address: held.token, name: held.displaySymbol } });
 *
 *   // Where the question and its answer shall stand. Both draw nothing while there is nothing.
 *   <OrderCard />
 *   <OrderReceipt />
 *
 * `symbol` is the name the worker knows: a ticker, or for a holding its `symbol` from the books (not its display name).
 * `address` and `name` are only shown and checked, they are never sent. Leave `usdgAmount` out of a sale to start with all
 * of it. `quiet` keeps the page from scrolling to the card.
 *
 * The card asks in our own sentence (`commandFor(id).say`), says which coin the name means, what price was read and when,
 * and carries out a yes through `confirmWith`, which is the only thing that sends an order. It is deaf for a moment
 * whenever its words change, it runs out after two minutes, and it goes with the next message. Not now clears it.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { explorerFor, MERRYMEN_TOKEN } from "@merrymen/core";
import { commandFor, commandPayload, type ChatCommand } from "@/lib/chat-commands";
import { coinPrice, compactUsd, timeOnly, usd } from "@/lib/format";
import type { Proposal } from "@/terminal/chat-controller";
import { fetchOrderPoll, FOLLOW_EVERY_MS } from "@/terminal/order-follow";
import { pausedRecovery } from "@/terminal/recovery-view";
import { workerSilentSince } from "@/terminal/worker-stale";
import { useFrame, useOwner } from "../frame/frame";
import { useQuiet } from "../frame/show";
import { Gold, Quill, Receipt, YesCard, type ReceiptState } from "../kit";
import { confirmWith } from "../logic/confirmWith";
import { readMarket } from "../logic/market-rows";
import { REFUSED, refusedKey } from "../logic/refusals";
import { useCopy } from "../logic/useCopy";
import { agoWords, msOf } from "../logic/when";
import { HOMETALK } from "../places/home/talk/words";
import { useWords } from "../words";
import { cents, firstOf, heldIn, meantByCalled, storiesIn, thingOf, wholeOf, within, type Side, type Story, type Thing } from "./order-facts";

/** After this long a question is old: the price it was asked at has moved. */
export const OLD_AFTER_MS = 2 * 60_000;
/** A price older than this is said to be old, and can be read again. */
const PRICE_OLD_MS = 2 * 60_000;

/** When each question was first seen. Held by the question itself, so it is forgotten with it. */
const born = new WeakMap<Proposal, number>();
/** Starts a question's two minutes. Called by whatever is always on the page, so that a question put where no card is drawn ages too. */
export function noteQuestion(p: Proposal | null): void { if (p && !born.has(p)) born.set(p, Date.now()); }

function useClock(everyMs: number): number {
  const [now, set] = useState(() => Date.now()); useEffect(() => { const id = setInterval(() => set(Date.now()), everyMs); return () => clearInterval(id); }, [everyMs]); return now;
}
const keyOf = (p: Proposal) => `${p.id}|${JSON.stringify(p.args)}`;
const shortOf = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

export function OrderCard({ quiet }: { quiet?: boolean }) {
  const { chat } = useOwner(), p = chat.proposal, cmd = p ? commandFor(p.id) : null; noteQuestion(p);
  return p && cmd ? <Question key={keyOf(p)} p={p} cmd={cmd} quiet={!!quiet} /> : null;
}

/** An order, a snipe, a setting or a place, asked once. */
function Question({ p, cmd, quiet }: { p: Proposal; cmd: ChatCommand; quiet: boolean }) {
  const say = useWords("talk", HOMETALK), { account, autonomy, chat, clockShell, recovery, sources, stopped } = useOwner(), { go, tell } = useFrame(), now = useClock(1000), box = useRef<HTMLDivElement>(null);
  const { confirm } = confirmWith(chat), side: Side | null = p.id === "sell" ? "sell" : p.id === "buy" || p.id === "snipe" ? "buy" : null, order = cmd.via === "order" || cmd.via === "snipe";
  const held = useMemo(() => heldIn(sources.feed.body), [sources.feed.body]), grant = account?.status.grant;
  // Read once for this card: every name we know, so that a shared one can be told.
  const thing = useMemo<Thing | null>(() => {
    if (!side) return null; const mine = held ?? [];
    const market = readMarket({ sources, mine: mine.map((h) => ({ token: h.token, names: [h.symbol, h.called] })), grant, nowMs: Date.now() });
    return thingOf({ args: p.args, side, market, held: mine, coinsAtMs: msOf((sources.discoveries.body as { fetchedAt?: unknown } | null)?.fetchedAt) });
  }, [side, held, sources, grant, p.args]);

  const amount = Number(p.args.usdgAmount), worth = thing?.held?.worthUsd ?? null, whole = side === "sell" && thing?.curve !== false, ceiling = chat.ceiling;
  const ask = (args: Record<string, string | number | boolean>) => chat.setProposal({ id: p.id, args: { ...p.args, ...args } });
  // What stands on the card is what is sent. So whatever has to be different is asked anew, as a new question.
  useEffect(() => {
    if (chat.confirming || side !== "sell" || !thing || p.id !== "sell") return;
    const meant = held ? meantByCalled(p.args, held) : null; if (meant && !thing.shared) { ask({ symbol: meant.symbol, name: meant.called ?? meant.symbol, ...(meant.token ? { address: meant.token } : {}) }); return; }
    if (worth === null || worth <= 0) return;
    const want = within(whole || !Number.isFinite(amount) || amount <= 0 ? wholeOf(worth) : amount, ceiling); if (Math.abs(want - amount) >= 0.005 || !Number.isFinite(amount)) ask({ usdgAmount: want });
    // The question is new whenever its amount is, so this looks once at each.
  }, [thing, worth, whole, ceiling, held]); // eslint-disable-line react-hooks/exhaustive-deps
  const asked = useRef(false); useEffect(() => { if (asked.current || !order || (chat.ceiling !== null && chat.settings !== null)) return; asked.current = true; chat.refreshSettings(); }, [order, chat]);

  // The sentence is ours, and it says a coin's own name where the books only know the end of its address.
  const [question, rest] = firstOf(cmd.say(thing && thing.called !== thing.symbol && !/^a coin called /.test(thing.called) ? { ...p.args, symbol: thing.called } : p.args));
  useQuiet(true, "yes card");
  useEffect(() => { tell(say("cardOpen", { question })); if (!quiet) box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const old = now - (born.get(p) ?? now) > OLD_AFTER_MS, checked = pausedRecovery(recovery) !== null, over = order && side === "buy" && ceiling !== null && ceiling > 0 && amount > ceiling + 0.004;
  const again = () => { clockShell.refreshReads("market", "discoveries"); chat.setProposal({ id: p.id, args: { ...p.args } }); };
  const dead: ReactNode = chat.confirming ? null
    : order && checked ? say("checked")
    : order && account && !account.status.exists ? stopped ? say("stoppedNow") : say.with("noAgent", { make: <Gold small href="/create">{say("make")}</Gold> })
    : order && autonomy.rule === "expired" ? say.with("ended", { renew: <Gold small href="/grant#resign">{say("renew")}</Gold> })
    : side && thing?.shared ? <>{say("shared")} {side === "sell" ? <Gold small href="/withdraw">{say("takeOut")}</Gold> : say.with("sharedOpen", { market: <Gold small href="/markets">{say("market")}</Gold> })}</>
    : over ? say.with("limitBuy", { limit: usd(ceiling), less: <Gold small onPress={() => ask({ usdgAmount: cents(ceiling!) })}>{say("makeIt", { limit: usd(ceiling) })}</Gold>, raise: <Gold small href="/settings">{say("raise")}</Gold> })
    : old ? say.with("old", { again: <Gold small onPress={again}>{say("askAgain")}</Gold> })
    : null;

  const lines: ReactNode[] = [];
  if (thing) lines.push(<WhichCoin key="which" thing={thing} now={now} onRead={() => clockShell.refreshReads("market", "discoveries")} />);
  if (side === "sell") lines.push(<HowMuch key="much" thing={thing} read={held !== null} amount={amount} whole={whole} ceiling={ceiling} onAmount={(usdgAmount) => ask({ usdgAmount })} />);
  if (side) lines.push(<Slip key="slip" />);
  if (rest) lines.push(rest);
  if (cmd.via === "settings") lines.push(<WasWill key="was" p={p} cmd={cmd} />);
  if (order && autonomy.simulated) lines.push(say("practice"));

  const onYes = () => { if (cmd.via !== "navigate") return confirm(); const to = cmd.toFor ? cmd.toFor(p.args) : cmd.to!; chat.setProposal(null); go(to); };
  return <div ref={box} className="t-card" data-weighty={cmd.weighty ? "" : undefined}>
    <YesCard title={question} lines={lines} warn={order && !dead && workerSilentSince(account?.status) !== null ? say("quietNow") : undefined}
      yes={chat.confirming ? say("doing") : say(cmd.via === "navigate" ? "go" : "yes")} no={say("no")} busy={chat.confirming} dead={dead ? <>{dead} <Gold small onPress={() => chat.setProposal(null)}>{say("no")}</Gold></> : undefined}
      onYes={onYes} onNo={() => chat.setProposal(null)} />
  </div>;
}

/** Which coin that name means, its price with its age, and its pool. */
function WhichCoin({ thing, now, onRead }: { thing: Thing; now: number; onRead: () => void }) {
  const say = useWords("talk", HOMETALK), copy = useCopy(thing.id ?? ""), age = thing.priceAtMs === null ? null : now - thing.priceAtMs;
  return <span className="t-which">
    {thing.id ? <span className="t-which-id"><b>{thing.called}</b> <span className="mw-num">{shortOf(thing.id)}</span> <Gold small label={say("copyAddress", { coin: thing.called })} onPress={() => void copy.copy()}>{say(copy.done ? "copied" : "copy")}</Gold></span> : null}
    <span className="t-which-price">
      {thing.priceUsd === null ? say("priceUnread") : thing.priceAtMs === null ? say("priceNoTime", { price: coinPrice(thing.priceUsd) }) : say("price", { price: coinPrice(thing.priceUsd), ago: agoWords(thing.priceAtMs, now) })}
      {thing.curve === true ? ` · ${say("onCurve")}` : thing.poolUsd !== null ? ` · ${say("pool", { pool: compactUsd(thing.poolUsd) })}` : thing.what === "stock" ? "" : ` · ${say("poolUnread")}`}
    </span>
    {age !== null && age > PRICE_OLD_MS && thing.what !== "stock" ? <span>{say.with("oldPrice", { again: <Gold small onPress={onRead}>{say("readAgain")}</Gold> })}</span> : null}
  </span>;
}

/** The owner's own limit on how far a price may move before an order is turned back. */
function Slip() {
  const say = useWords("talk", HOMETALK), { chat } = useOwner(), s = chat.settings, bps = Number(s?.values?.slippageBps ?? s?.defaults?.slippageBps);
  const known = s !== null && Number.isFinite(bps); return <>{say.with(known ? "slip" : "slipUnread", { slip: <Gold small href="/settings">{known ? `${+(bps / 100).toFixed(2)}%` : "–"}</Gold> })}</>;
}

/** All, half or another amount. A coin that can only go whole has no choice, and the card says how much whole is. */
function HowMuch({ thing, read, amount, whole, ceiling, onAmount }: { thing: Thing | null; read: boolean; amount: number; whole: boolean; ceiling: number | null; onAmount: (usdg: number) => void }) {
  const say = useWords("talk", HOMETALK), worth = thing?.held?.worthUsd ?? null, [own, setOwn] = useState<string | null>(null);
  if (whole) return <>{thing?.curve === true ? worth === null ? say("wholeOnlyUnread") : say("wholeOnly", { worth: usd(worth) }) : worth === null ? say("wholeMaybeUnread") : say("wholeMaybe", { worth: usd(worth) })}</>;
  if (worth === null) return <>{say(read ? "holdsNone" : "holdsUnread")}</>;
  const typed = Number((own ?? "").replace(",", ".")), good = own !== null && Number.isFinite(typed) && typed >= 0.01, limited = ceiling !== null && ceiling > 0 && worth > ceiling && amount >= ceiling - 0.005;
  return <span className="t-much">
    <span>{say(thing?.held?.old ? "holdsOld" : "holds", { worth: usd(worth) })}</span>
    <span className="t-much-pick"><Gold small current={amount >= worth} onPress={() => onAmount(within(wholeOf(worth), ceiling))}>{say("all")}</Gold> · <Gold small current={Math.abs(amount - cents(worth / 2)) < 0.005} onPress={() => onAmount(within(cents(worth / 2), ceiling))}>{say("half")}</Gold> · <Gold small expanded={own !== null} onPress={() => setOwn(own === null ? "" : null)}>{say("other")}</Gold></span>
    {own !== null && <Quill short value={own} onChange={setOwn} label={say("amount")} inputMode="decimal" max={12} sendLabel={say("set")} error={own && !good ? say("amountBad") : undefined} onSend={() => { if (good) onAmount(within(cents(typed), ceiling)); }} />}
    {limited ? <span>{say.with("limitSell", { limit: usd(ceiling), amount: usd(amount), worth: usd(worth), raise: <Gold small href="/settings">{say("raise")}</Gold> })}</span> : amount >= worth ? <span>{say("allOfIt", { worth: usd(worth) })}</span> : null}
  </span>;
}

/** What a setting is now and what it would be. */
function WasWill({ p, cmd }: { p: Proposal; cmd: ChatCommand }) {
  const say = useWords("talk", HOMETALK), { chat } = useOwner(), s = chat.settings, next = commandPayload(cmd, p.args);
  if (!s) return <>{say("wasUnread")}</>;
  const text = (v: unknown) => (Array.isArray(v) ? v.join(", ") : v === true ? "on" : v === false ? "off" : v === null || v === undefined ? "–" : String(v));
  return <span className="t-was">{Object.entries(next).map(([k, v]) => <span key={k}>{say("was", { was: text(s.values?.[k] ?? s.defaults?.[k]) })} → {say("will", { will: text(v) })}</span>)}</span>;
}

// ── the receipt ──────────────────────────────────────────────────────────────

/** Orders that were still open while this page lived, and those somebody put away. */
const seenOpen = new Set<string>(), putAway = new Set<string>();

/**
 * What became of an order: the newest one while it is open, and until it is put away once it ended. It reads the
 * conversation, which the chat keeps, so it is still there after a reload. `id` shows one order and nothing else.
 */
export function OrderReceipt({ id }: { id?: string }) {
  const { chat } = useOwner(), stories = useMemo(() => storiesIn(chat.messages), [chat.messages]), [, again] = useState(0);
  const story = id ? stories.find((s) => s.id === id) ?? null : stories.at(-1) ?? null; if (story && !story.end) seenOpen.add(story.id);
  if (!story || (!id && (putAway.has(story.id) || (story.end && !seenOpen.has(story.id))))) return null;
  return <Told key={story.id} story={story} onAway={id || !story.end ? undefined : () => { putAway.add(story.id); again((n) => n + 1); }} />;
}

/** An order of a while ago, in one line. */
export function OrderLine({ id }: { id: string }) {
  const say = useWords("talk", HOMETALK), { chat } = useOwner(), story = useMemo(() => storiesIn(chat.messages).find((s) => s.id === id) ?? null, [chat.messages, id]); if (!story) return null;
  return <p className="t-line t-did">{story.end?.text ?? say("queued")}</p>;
}

function Told({ story, onAway }: { story: Story; onAway?: () => void }) {
  const say = useWords("talk", HOMETALK), { account } = useOwner(), { asked, placed, end } = story, r = end?.receipt ?? null, [running, setRunning] = useState(false), copy = useCopy(r?.txHash ?? "");
  // The conversation is told how it ended, not that somebody is at it. So that one thing is asked for here, until it is known.
  useEffect(() => { if (end || running) return; let on = true; const look = async () => { const p = await fetchOrderPoll(story.id); if (on && p?.state === "running") setRunning(true); }; void look(); const t = setInterval(() => void look(), FOLLOW_EVERY_MS); return () => { on = false; clearInterval(t); }; }, [end, running, story.id]);
  const side = r?.side ?? asked?.side ?? null, coin = r?.symbol ?? asked?.coin ?? (r?.token ? shortOf(r.token) : say("aCoin")), nothing = say(side === "buy" ? "nothingBought" : side === "sell" ? "nothingSold" : "nothingMoved");
  const lines: { t: string; text: ReactNode; href?: string }[] = [], at = (ms: number | null | undefined) => (typeof ms === "number" ? timeOnly(ms) : "");
  if (asked) lines.push({ t: at(placed?.at), text: say(asked.side === "buy" ? "askedBuy" : "askedSell", { amount: asked.amount, coin: asked.coin }) });
  let state: ReceiptState = "waiting";
  if (!end) { lines.push({ t: asked ? "" : at(placed?.at), text: say(side === "buy" ? "notBought" : side === "sell" ? "notSold" : "notDone") }); lines.push({ t: "", text: say(running ? "running" : "queued") }); }
  else if (r?.status === "filled") {
    state = "done"; const known = r.usdgActual !== null; lines.push({ t: at(end.atMs), text: say(side === "sell" ? known ? "sold" : "soldSome" : known ? "bought" : "boughtSome", { amount: usd(r.usdgActual), coin }) });
    if (r.txHash) lines.push({ t: "", text: say("proof", { hash: shortOf(r.txHash) }), href: `${explorerFor(account?.status.grant?.chainId ?? MERRYMEN_TOKEN.chainId)}/tx/${r.txHash}` });
  } else if (r?.status === "refused") { state = "back"; const why = refusedKey(r.rejectRule); lines.push({ t: at(end.atMs), text: `${why ? say("turnedBack", { why: REFUSED[why] }) : end.text} ${nothing}` }); }
  else if (r?.status === "failed") { state = "back"; lines.push({ t: at(end.atMs), text: say("didNotLand") }); }
  else if (r?.status === "expired") { state = "back"; lines.push({ t: at(end.atMs), text: say("expired") }); }
  // No receipt: only the worker's own words, or that nobody answered. It is never called a failure here.
  else { state = "unknown"; lines.push({ t: at(end.atMs), text: end.text }); }
  return <div className="t-receipt"><Receipt lines={lines} state={state} label={say("receipt")}>
    {r?.txHash || onAway ? <p className="t-receipt-foot">{r?.txHash ? <Gold small label={say("copyProof")} onPress={() => void copy.copy()}>{say(copy.done ? "copied" : "copy")}</Gold> : null}{onAway ? <Gold small onPress={onAway}>{say("away")}</Gold> : null}</p> : null}
  </Receipt></div>;
}
