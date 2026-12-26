"use client";
/**
 * WHAT HE SAYS WHILE HE ACTS, as plain words: for his mouth, for a screen reader, and for the page where the act is no
 * trade. A trade's own sentence, with its links, is drawn by the page itself (front.tsx) from the same decisions (said.ts).
 */
import { useMemo } from "react";
import { amount } from "../../logic/amount";
import { clock, nights, when } from "../../logic/at";
import { excerpt } from "@/terminal/groupchat";
import type { OwnerTrade } from "../../logic/owner-feed";
import { REFUSED, refusedKey } from "../../logic/refusals";
import type { Item } from "../../logic/show";
import { useWords, type Say } from "../../words";
import { SHOW } from "../../words-show";
import { amountOf, JUST_NOW_MS, told } from "./said";
import { HOME } from "./words";

/** A made-up name can be as long as its maker likes. */
export const short = (s: string) => (s.length > 14 ? `${s.slice(0, 13)}…` : s);
/** "just now", "at 14:10", "yesterday, 14:10", "on 23 January, 14:10". */
export function whenWords(ms: number | null, nowMs: number, say: Say<typeof HOME>): string {
  if (ms === null) return say("someTime"); if (nowMs - ms < JUST_NOW_MS) return say("now"); const n = nights(ms, nowMs); return n <= 0 ? say("at", { time: clock(ms) }) : n === 1 ? when(ms, nowMs) : say("on", { day: when(ms, nowMs) });
}
export type Line = { head: string; under: string | null };
export type Lines = {
  /** Null: the page's own sentence says it already ("Stopped. I buy nothing and sell nothing."). */
  own(it: Item, nowMs: number): Line | null;
  /** The same for every act, in one string. */
  aloud(it: Item, nowMs: number): string;
  /** A few words for the tag. */
  tag(it: Item): string;
};

export function useLines(): Lines { const say = useWords("home", HOME), no = useWords("refused", REFUSED), show = useWords("show", SHOW); return useMemo(() => linesOf(say, no, show), [say, no, show]); }
export function linesOf(say: Say<typeof HOME>, no: Say<typeof REFUSED>, show: Say<typeof SHOW>): Lines {
  const coin = (t: OwnerTrade) => short(t.symbol ?? t.name ?? say("aCoin")), what = (t: OwnerTrade) => { const paid = amountOf(t); return paid === null ? coin(t) : say("of", { usd: amount(paid), coin: coin(t) }); };
  const own = (it: Item, nowMs: number): Line | null => {
    switch (it.kind) {
      case "said": { const a = it.answer; return a ? { head: show(a.to === "owner" ? "saidYou" : "saidMe", { name: short(a.by.name), when: whenWords(a.atMs, nowMs, say) }), under: `${show(a.to === "owner" ? "youSaid" : "iSaid", { line: excerpt(a.said, 96) })}${a.practice ? ` ${show("saidPractice")}` : ""}` } : null; }
      case "lossStop": return { head: show("lossStop"), under: show("lossStopWhy") };
      case "expiring": return { head: it.days === undefined || it.days > 1 ? show("ending", { n: it.days ?? 0 }) : show(it.days === 1 ? "ending1" : "ending0"), under: null };
      case "renewed": return { head: show("renewed"), under: null };
      case "started": return { head: show("started"), under: null };
      case "woke": return { head: show("woke", { from: when(it.from!, it.to!), to: clock(it.to!) }), under: show("wokeWhy") };
      case "moneyIn": return { head: show("came", { usd: amount(it.usd ?? 0) }), under: show("cameWhy") };
      case "looked": case "kept": return it.text ? { head: it.text, under: null } : null;
      default: return null;
    }
  };
  const trade = (t: OwnerTrade, nowMs: number, first: boolean): string => {
    const d = told(t), head = first ? show("first", { what: what(t) }) : say(d.head, { what: what(t), coin: coin(t), when: whenWords(t.atMs, nowMs, say) });
    if (d.refused) { const rule = refusedKey(d.rule); return `${head} ${rule ? no(rule) : say("noRule")}`; }
    const made = d.made?.key === "cost" ? say("cost", { more: say(d.made.way, { usd: amount(d.made.usd) }) }) : d.made ? say(d.made.key) : null;
    return [head, first ? show("firstWhy") : null, made, d.reason ?? (d.why ? say(d.why) : null)].filter(Boolean).join(" ");
  };
  return {
    own, aloud: (it, nowMs) => { const o = own(it, nowMs); return it.answer && o ? `${o.head} ${it.answer.line}` : o ? [o.head, o.under].filter(Boolean).join(" ") : it.trade ? trade(it.trade, nowMs, !!it.first) : it.kind === "stopped" ? say("stopped") : it.kind === "expired" ? show("peekEnded") : ""; },
    tag: (it) => {
      const t = it.trade; switch (it.kind) {
        case "buy": return show(it.practice ? "peekBuyP" : "peekBuy", { what: what(t!) }); case "sell": return show(it.practice ? "peekSellP" : "peekSell", { what: what(t!) });
        case "sent": return show("peekSent", { what: coin(t!) }); case "failed": return show("peekFailed", { what: coin(t!) }); case "dropped": return show("peekDropped", { what: coin(t!) }); case "refused": return show("peekRefused", { what: coin(t!) });
        case "expired": return show("peekEnded"); default: return (own(it, it.atMs ?? 0)?.head ?? "").replace(/\.$/, "");
      }
    },
  };
}
