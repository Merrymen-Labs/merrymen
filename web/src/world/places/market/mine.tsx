"use client";
/** WHAT THE AGENT HOLDS OF THIS COIN, and Sell. The same books, the same reasons and the same words as on the page of everything it holds. */
import { useEffect, useMemo, useRef } from "react";
import { useOwner } from "../../frame/frame";
import { Gold } from "../../kit";
import { amount } from "../../logic/amount";
import { useWords } from "../../words";
import { OrderCard } from "../../parts/order";
import { holdingsOf, type Holding } from "../home/hills/holding";
import { listedIn, listHref, noSale, setting, type NoSale } from "../home/hills/may-sell";
import { HILLS } from "../home/hills/words";
import { noteAsk, Receipts } from "./ask";
import type { CoinWords } from "./facts";
import { change } from "./figures";

const NO: Record<NoSale, readonly [keyof typeof HILLS, (readonly [keyof typeof HILLS, string])?]> = {
  worthless: ["noWorth"], unweighed: ["noWeight"], thinking: ["noThinking"], shared: ["sharedName"], oddName: ["noOddName"], hunted: ["noHunted"], unlisted: ["noUnlisted", ["addCoin", "/settings#token"]],
  uncovered: ["noUncovered", ["signNew", "/grant#resign"]], curveUnsigned: ["noUncovered", ["signNew", "/grant#resign"]], curvePractice: ["noCurvePractice"],
};
/** Whatever is worth something can leave with the owner's own key. */
const LEAVES = new Set<NoSale>(["unweighed", "shared", "oddName", "hunted", "unlisted", "uncovered", "curveUnsigned"]);

/** What the books say of this address. Null: none of it, or nobody read them. */
export function useMine(id: string): Holding | null { const body = useOwner().sources.feed.body; return useMemo(() => holdingsOf(body)?.find((h) => h.token === id) ?? null, [body, id]); }

export function Mine({ h, say }: { h: Holding; say: CoinWords }) {
  const o = useOwner(), hill = useWords("hills", HILLS), { chat, account, autonomy } = o, { settings, refreshSettings } = chat, asked = useRef(false), stopped = account?.status.exists !== true;
  useEffect(() => { if (settings === null && !stopped && !asked.current) { asked.current = true; refreshSettings(); } }, [settings, stopped, refreshSettings]);
  const way = o.mine?.mode ?? setting(settings, "strategy"), listed = useMemo(() => listedIn(settings), [settings]), no = noSale(h, { practice: autonomy.simulated, listed, signed: account?.status.grant ?? null, hunts: way === "trencher" });
  const p = chat.proposal, open = p?.id === "sell" && String(p.args.address ?? "").toLowerCase() === h.token, why = no ? NO[no] : null, made = h.made;
  // Stopped, ended or with a money check open, nothing is sold from here: the sentence over the ask says so.
  const still = stopped || autonomy.rule === "expired" || o.recovery !== null;
  const ask = () => { if (open) { chat.setProposal(null); return; } noteAsk(h.token!, h.symbol, "sell"); chat.setProposal({ id: "sell", args: { symbol: h.symbol, address: h.token!, ...(h.name ? { name: h.name } : {}) } }); };
  return <section className="mk-mine" aria-label={hill("held")}>
    <div className="mk-mine-in"><p className="mk-mine-t">{h.worthUsd === null ? say("mineUnread") : say.with(autonomy.simulated ? "mineP" : "mine", { usd: <b key="b">{amount(h.worthUsd)}</b> })}</p>
      {no === null && !still ? <Gold onPress={ask} expanded={open} label={hill("sellOf", { coin: h.name ?? h.symbol })}>{hill("sell")}</Gold> : null}</div>
    <p className="mk-mine-u">{made ? made.way === "even" ? say("even") : say(made.way, { usd: amount(made.usd), by: change(made.pct) }) : `${h.costUsd === null ? say("costUnread") : say(h.costSure ? "cost" : "costAbout", { usd: amount(h.costUsd) })}${h.old ? ` ${say("oldWorth")}` : ""}`}</p>
    {why && !still ? <p className="mk-mine-no">{hill(why[0])} {why[1] ? <><Gold small href={no === "unlisted" ? listHref(h.token) : why[1][1]}>{hill(why[1][0])}</Gold> </> : null}{no && LEAVES.has(no) ? <Gold small href="/withdraw">{hill("takeOut")}</Gold> : null}</p> : null}
    {open ? <div className="mk-card"><OrderCard /></div> : h.token ? <Receipts id={h.token} side="sell" /> : null}
  </section>;
}
