"use client";
/**
 * ONE WAY FOR WORDS, written or spoken: here it is decided whether they go to the agent at all.
 *
 * "Stop" opens the stop and is sent nowhere. "Show me the chart of Bitcoin" opens the chart, "show me my trades" the trades. A yes in words never draws the bow. A wish that has to wait for a price or
 * a day is answered here, because sent on it could come back as an order for now. Everything else goes to the agent
 * through the one `send`, the same for a voice as for a quill.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { ChatController } from "@/terminal/chat-controller";
import type { ChatMessage } from "@/terminal/account";
import { useFrame, useOwner } from "../../../frame/frame";
import { useWords } from "../../../words";
import { chartWishOf, strangeMarket, viewRequest } from "../../../logic/chart-wish";
import { goWishOf } from "../../../logic/go-wish";
import { chartHref } from "../../../logic/place";
import { forgetChart, noSuchChart, rememberChart, takeChart } from "../chart-memory";
import { CHART, nameOf } from "../words-chart";
import { LISTS, waitsFor, wishOf, type Lists, type Wish } from "./wish";
import { HOMETALK } from "./words";

/** `waits`: nothing happened, the words are still the writer's (an answer is on its way, or a yes is being carried out). */
export type Went = "sent" | "answered" | "stop" | "waits";
type Answer = "spokenYes" | "writtenYes" | "leftIt" | "waitBuy" | "waitSell" | "laterBuy" | "laterSell";
const LATER: Partial<Record<Wish, Answer>> = { "wait-buy": "waitBuy", "wait-sell": "waitSell", "later-buy": "laterBuy", "later-sell": "laterSell" };
/** What asks for money to move. A setting asked for in the same breath is something else. */
const ORDERS = new Set(["buy", "sell", "snipe"]);

/** What the reader's language calls these things, and what English does: that is always understood too. */
export function useLists(): readonly Lists[] {
  const say = useWords("talk", HOMETALK); return useMemo(() => [Object.fromEntries(LISTS.map((k) => [k, say(k)])) as Lists, HOMETALK], [say]);
}

// ── the second net ───────────────────────────────────────────────────────────
/** A question is sent as a question, even when it speaks of a price to come. An order that comes back for it is not one. */
let waiting: "price" | "day" | null = null;
const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect;
/** For the one place that is always on the page: the answer may arrive when the talk has long been closed. Before anything is painted, so that no card is seen for it. */
export function useNet(chat: ChatController): void {
  const say = useWords("talk", HOMETALK);
  useIt(() => {
    const w = waiting, p = chat.proposal; if (!w) return;
    if (p && ORDERS.has(p.id)) { waiting = null; chat.setProposal(null); chat.say({ role: "agent", text: say(p.id === "sell" ? (w === "day" ? "laterSell" : "waitSell") : w === "day" ? "laterBuy" : "waitBuy") }); }
    else if (!chat.sending) waiting = null;
  }, [chat, chat.proposal, chat.sending, say]);
}

// ── what was said aloud, so that a wrong word can be mended ──────────────────
let aloud: { text: string; atMs: number } | null = null;
export const wasSpoken = (m: ChatMessage | null): boolean => !!m && !!aloud && m.text === aloud.text && (m.at === null || Math.abs(m.at - aloud.atMs) < 5_000);

/** `send` is the talk's own (logic/useTalk.ts). What comes back says what became of the words. `late`: they were heard too long ago for anything but a stop. */
export function useWay({ send, name }: { send: (question: string) => Promise<void>; name: string | null }): (text: string, spoken: boolean, late?: boolean) => Went {
  const { chat, mineSlug } = useOwner(), { go, offered } = useFrame(), say = useWords("talk", HOMETALK), chartSay = useWords("chart", CHART), lists = useLists(), now = useRef({ chat, mineSlug, go, perps: offered.perps, name, say, chartSay, send, lists }); now.current = { chat, mineSlug, go, perps: offered.perps, name, say, chartSay, send, lists };
  return useCallback((text, spoken, late = false) => {
    const { chat, mineSlug, go, perps, name, say, chartSay, send, lists } = now.current, q = text.trim(); if (!q) return "waits";
    const wish = wishOf(q, lists, { asked: !!chat.proposal, name }), off = () => chat.setDraft((d) => (d.trim() === q ? "" : d));
    // Before everything else, also while an answer is on its way.
    if (wish === "stop") { off(); go("/home#stop"); return "stop"; }
    if (late || chat.sending || chat.confirming) return "waits";
    const { last, direct, strange } = takeChart(mineSlug), delay = waitsFor(q, lists), plain = viewRequest(q, name);
    const told = (text: string): Went => { off(); aloud = spoken ? { text: q, atMs: Date.now() } : null; chat.say({ role: "owner", text: q }); chat.say({ role: "agent", text }); return "answered"; }, answer = (key: Answer): Went => told(say(key));
    // The question stays open: only the bow answers it.
    if (wish === "yes") return answer(spoken ? "spokenYes" : "writtenYes");
    if (wish === "no") { chat.setProposal(null); return answer("leftIt"); }
    const later = LATER[wish]; if (later) { chat.setProposal(null); return answer(later); }
    // Only shown and read. An order that speaks of a chart is still an order and goes to the agent.
    const wished = (words: string) => chartWishOf(words, last, { direct, strange, pending: !!chat.proposal }), chart = delay ? null : wished(q) ?? (plain === q ? null : wished(plain)); if (chart) { rememberChart(mineSlug, chart); const went = told(chartSay("here", { name: nameOf(chart.market) })); go(chartHref(chart.market, chart.asks === "sides")); return went; }
    const to = delay ? null : goWishOf(q, perps) ?? goWishOf(plain, perps); if (to) { const went = told(chartSay("there")); go(to); return went; }
    if (strangeMarket(plain)) noSuchChart(); waiting = delay; aloud = spoken ? { text: q, atMs: Date.now() } : null;
    void send(q); return "sent";
  }, []);
}
export function resetWayForTest() { waiting = null; aloud = null; forgetChart(); }
