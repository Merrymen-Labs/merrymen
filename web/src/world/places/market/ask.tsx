"use client";
/**
 * CAN MY AGENT BUY IT? One sentence, one remedy, and then the ask. Nothing here buys: the bow puts a question on the yes
 * card, and only a yes on that card sends an order. There is no ask by a name that something else has, from an old
 * price, or for what is in none of our lists.
 */
import { Spoken } from "../../words";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { grantPonsAdapter } from "@merrymen/core";
import { useFrame, useOwner } from "../../frame/frame";
import { Arrow, Bow, Face, Gold, Plate, Quill, Say } from "../../kit";
import { amount } from "../../logic/amount";
import { useLooks } from "../../logic/looks";
import { SHARED_NAME } from "../../logic/shared-name";
import { OrderCard, OrderReceipt } from "../../parts/order";
import { cents, storiesIn, type Side } from "../../parts/order-facts";
import { setting } from "../home/hills/may-sell";
import { remedyOf, useCanBuy, usePutOn } from "./can";
import { sizesUpTo, type NoAsk } from "./coin-read";
import type { CoinWords } from "./facts";

const LOCAL: Record<Exclude<NoAsk, "shared">, Parameters<CoinWords>[0]> = { energy: "whyEnergy", dollars: "whyDollars", unlisted: "whyUnlisted", unread: "whyLists", old: "whyOld", price: "whyPrice", ticker: "whyTicker", watch: "whyWatch" };
/** What no server has to be asked for. */
const CERTAIN = new Set<NoAsk>(["energy", "dollars", "shared"]);
/** Which coin was asked for in this visit, which way, when and by which word, so that the receipt of another one of the same name never stands here. It outlives the holding: whoever sold all of it still reads what became of it. */
const askedFor = new Map<string, { atMs: number; symbol: string }>();
export const noteAsk = (id: string, symbol: string, side: Side = "buy") => { askedFor.set(`${side} ${id}`, { atMs: Date.now(), symbol: symbol.toUpperCase() }); };
/** What may be asked for in one go. Both limits hold: what one order from here may be, and what was signed for one trade. Nought is "no limit", null is "not read". */
export function useSizes(): { most: number | null; sizes: number[]; start: number | null } {
  const { chat, perTrade: signed } = useOwner(), most = chat.ceiling === null ? null : chat.ceiling === 0 ? signed ?? 0 : signed ? Math.min(chat.ceiling, signed) : chat.ceiling, usual = Number(setting(chat.settings, "buyPerTickUsdg"));
  return useMemo(() => ({ most, ...sizesUpTo(most, Number.isFinite(usual) ? usual : null) }), [most, usual]);
}

/** The answers whose remedy is the owner's own list, or a signature for it. */
const LISTED = new Set<string>(["not-allowed", "not-signed-yet", "not-on-list"]);
export function Ask({ id, coin, may, stock, halted, curve, noWay, slug, say }: { id: string; /** What a person calls it, or null. */ coin: string | null; /** It has no pool yet: it still trades on its launch curve. */ curve: boolean; /** The sentence for a coin no agent can get at, or null. The page says it above, also to whoever has no agent. */ noWay: string | null; may: { symbol: string | null; why: NoAsk | null }; /** Its ticker on our own list of stocks. */ stock: string | null; halted: boolean; slug: string | null; say: CoinWords }) {
  const o = useOwner(), { go } = useFrame(), { account, chat } = o, session = account?.session ?? null, exists = account?.status.exists === true || !!o.mine, owner = !account ? null : session?.hosted ? session.address : "here";
  const name = o.mine?.name ?? o.stoppedAgent?.name ?? say("yourAgent"), had = exists || !!o.stoppedAgent, { can, again } = useCanBuy(id, had ? owner : null), look = useLooks([slug]);
  const who = !account ? "unread" : owner === null ? "out" : !had ? "none" : "agent";
  const talk = () => { o.setChatDraft(coin ? say("aboutText", { coin, address: id }) : say("aboutNoName", { address: id })); go("/agent"); }, about = <p className="mk-about"><Gold small onPress={talk}>{say("about", { name })}</Gold></p>;
  const head = <Say as="h2" size="s">{say(who === "agent" ? "can" : "canAny", { name })}</Say>;
  // Nobody is sent to make an agent for a coin that none can buy.
  if (noWay && who !== "agent") return null;
  if (who === "unread") return <section className="mk-can"><div className="mk-can-say">{head}<p>{say("looking")}</p></div></section>;
  if (who !== "agent") return <section className="mk-can"><div className="mk-can-say">{head}<p>{say(who === "out" ? "out" : "noAgent")} <Gold href="/create">{say("connect")}</Gold></p></div></section>;

  // The server speaks first when it says no. What we see from here only matters for an order on somebody's word.
  const runs = account?.status.exists === true, said = can.is === "said" ? can.can : null, no = said?.can === "no", certain = may.why !== null && CERTAIN.has(may.why), open = may.symbol !== null && runs && !halted && !no && !noWay && (can.is === "unread" || said !== null);
  // While it is on its curve, a permission that reaches no curve could not buy it, and a curve cannot be practised. A list and a new signature, which costs a fee, would not change that, so neither is offered.
  const grant = account?.status.grant ?? null, practice = o.autonomy.simulated, bent = curve && (practice || (grant !== null && grantPonsAdapter(grant) === null)) && (said ? said.can !== "no" || LISTED.has(said.code) : can.is === "unread");
  const local = may.why === null ? null : may.why === "shared" ? SHARED_NAME : say(LOCAL[may.why]);
  const words: ReactNode = certain ? local : halted ? say("whyHalted") : noWay ? (said?.code === "no-way-in" ? <Spoken>{said.say}</Spoken> : noWay) : bent ? say(practice ? "whyCurveP" : "whyCurve") : no ? <Spoken>{said!.say}</Spoken> : can.is === "wait" || can.is === "out" ? say("looking") : !runs ? say("whyStopped") : local ?? (can.is === "unread" ? <>{say("notChecked")} {say("onAsk")} <Gold small onPress={again}>{say("again")}</Gold></> : <Spoken>{said!.say}</Spoken>);
  return <section className="mk-can" aria-label={say("can", { name })}>
    <div className="mk-can-say" data-face="">{slug ? <Face slug={slug} look={look(slug)} size={58} /> : null}<div>{head}<p role="status">{words}</p></div></div>
    {no && !certain && !halted && !noWay && !bent ? <Remedy can={said!} id={id} owner={owner === "here" ? null : owner} stock={stock} href={/* Whoever was stopped begins again on Home, and signs there. */ o.stoppedAgent && o.account?.status.exists !== true ? "/home#start" : o.resignHref} again={again} say={say} /> : null}
    {open && !bent && may.symbol ? <HowMuch id={id} symbol={may.symbol} coin={coin} name={name} say={say} /> : null}
    <Receipts id={id} />
    {about}
  </section>;
}

/** One gold word or one plate: whatever would change the answer. */
function Remedy({ can, id, owner, stock, href, again, say }: { can: Parameters<typeof remedyOf>[0]; id: string; owner: string | null; stock: string | null; href: string; again: () => void; say: CoinWords }) {
  const { chat } = useOwner(), what = remedyOf(can, href), sign = can.fix === "list-and-sign", it = usePutOn(owner, () => { chat.refreshSettings(); if (!sign) again(); });
  if (it.put) return <p className="mk-fix" role="status">{say(what?.do === "basket" ? "allowedBasket" : sign ? "allowed" : "allowedList")} {sign ? <Gold href={href}>{say("fixSign")}</Gold> : null}</p>;
  if (!what) return null; if (what.do === "go") return <p className="mk-fix"><Gold href={what.href}>{say(what.word)}</Gold></p>;
  if (what.do === "unread") return <p className="mk-fix">{say("tokenUnread")} <Gold small onPress={again}>{say("again")}</Gold></p>;
  const press = () => { if (what.do === "list") it.press({ coin: { symbol: what.coin.symbol, address: id, decimals: what.coin.decimals } }); else if (stock) it.press({ basket: stock }); };
  return <div className="mk-fix"><Plate onPress={press} busy={it.busy}>{it.busy ? say("allowing") : say(what.do === "basket" ? "allowBasket" : "allow")}</Plate>{sign ? <p className="mk-small">{say("allowNote")}</p> : null}{it.error !== null ? <p className="mk-fix-no" role="alert">{it.error || say("notAllowed")}</p> : null}</div>;
}

/** The loved row of numbers over an arrow, and the bow that asks. */
function HowMuch({ id, symbol, coin, name, say }: { id: string; symbol: string; coin: string | null; name: string; say: CoinWords }) {
  const { chat } = useOwner(), asked = useRef(false), { most, sizes, start } = useSizes(); useEffect(() => { if (asked.current || (chat.ceiling !== null && chat.settings !== null)) return; asked.current = true; chat.refreshSettings(); }, [chat]);
  const [picked, pick] = useState<number | null | undefined>(undefined), much = picked === undefined ? start : picked, [typed, type] = useState("");
  const p = chat.proposal, open = p?.id === "buy" && String(p.args.address ?? "").toLowerCase() === id; if (open || (p && chat.confirming && p.id === "buy")) return <div className="mk-card"><OrderCard /></div>;
  const ask = () => { if (much === null) return; noteAsk(id, symbol); chat.setProposal({ id: "buy", args: { symbol, usdgAmount: cents(much), address: id, name: coin ?? symbol } }); };
  return <div className="mk-ask">
    {sizes.length ? <Arrow value={much} stops={sizes} onChange={pick} format={amount} label={say("howMuch")} min={0.01} max={most ? most : undefined} />
      : <Quill short value={typed} onChange={(t) => { type(t); const n = Number(t.replace(",", ".")); pick(t.trim() && Number.isFinite(n) && n >= 0.01 ? n : null); }} label={say("howMuch")} inputMode="decimal" max={9} />}
    <Bow onDraw={ask} disabled={much === null} why={much === null ? say("noAmount") : undefined} deafMs={340}>{much === null ? say("askNone", { name }) : say("ask", { name, usd: amount(much) })}</Bow>
    <p className="mk-small">{say("askSaid")}</p>
  </div>;
}

/** What became of an order that was asked for in this place. */
export function Receipts({ id, side = "buy" }: { id: string; side?: Side }) {
  const { chat } = useOwner(), story = useMemo(() => storiesIn(chat.messages).at(-1) ?? null, [chat.messages]), was = askedFor.get(`${side} ${id}`);
  return was && story?.asked && story.placed && story.asked.side === side && (story.placed.at ?? 0) >= was.atMs - 1000 && story.asked.coin.toUpperCase() === was.symbol ? <OrderReceipt /> : null;
}
