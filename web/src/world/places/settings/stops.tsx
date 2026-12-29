"use client";
/**
 * WHAT KEEPS HIM FROM TRADING, in one sentence with the way to it, whatever hangs in front. It is decided once for the
 * whole app (logic/sentence.ts) and said in the words Home has for it; only what this form alone knows is added here.
 */
import type { ReactNode } from "react";
import { why } from "@/lib/why-quiet";
import { Gold } from "../../kit";
import { useOwner } from "../../frame/frame";
import { useNow } from "../../frame/now";
import { isWell, type Kind, type Touch } from "../../logic/sentence";
import { Spoken, useWords } from "../../words";
import { HEADS } from "../home/heads";
import { HOME } from "../home/words";
import { list } from "./figures";
import type { Tent } from "./form";
import { wayReads } from "./reads";
import { lineHref, type ThingId } from "./table";
import { keyless, wayOf } from "./tell";
import { SETTINGS } from "./words";

type Word = keyof typeof HOME;
/** Not a reason not to trade, or said before this is asked. */
const ELSE: ReadonlySet<Kind> = new Set<Kind>(["reading", "unreached", "visitor", "unread", "stopped", "silent"]);
/** Where Home fills in a day or an hour, or draws a picture beside it. */
const SHORT: Partial<Record<Kind, Word>> = { ended: "endedSome", "no-fee": "noFee", stopping: "stoppingWhy" };
const WAY: Partial<Record<Touch, readonly [word: Word, href: string | null]>> = { renew: ["renew", null], chain: ["signChain", null], smaller: ["fewer", "/settings#token"], "turn-on": ["turnOn", "/settings#real-money"], "add-money": ["addMoney", "/deposit"], "add-ether": ["addEther", "/deposit#ether"], where: ["where", "/money"] };
/** The gate says these itself, with what opens it. */
const AT_THE_GATE: ReadonlySet<Kind> = new Set<Kind>(["switched-off", "held", "not-open"]);

export function useStops(thing: ThingId, tent: Tent | null): ReactNode {
  const say = useWords("settings", SETTINGS), home = useWords("home", HOME), { s } = useNow(), { autonomy, resignHref } = useOwner(); if (thing === "bell" || thing === "account") return null;
  const word = isWell(s) || ELSE.has(s.kind) ? null : SHORT[s.kind] ?? HEADS[s.kind] ?? null, way = s.touch ? WAY[s.touch] : undefined;
  if (word && !(thing === "real" && AT_THE_GATE.has(s.kind))) return <>{home(word)}{way && <> <Gold small href={way[1] ?? resignHref}>{home(way[0])}</Gold></>}</>;
  if (autonomy?.rule === "sells-only" && thing !== "real") return home("sellsOnly");
  if (!tent) return null; if (keyless(tent.f) && thing !== "mind") return say.with("stop_key", { v: <Gold small href={lineHref("aikey")}>{say("aikey_vMine")}</Gold> });
  // The hunt has ways of its own to buy nothing, and Home's words for them (lib/why-quiet.ts).
  if (wayOf(tent.f.v) === "trencher") {
    const { v } = tent.f, to = (line: "assets" | "huntlive") => <Gold small href={lineHref(line)}>{say(`${line}_n`)}</Gold>;
    if (v.assetMode === "stocks") return <><Spoken>{why("stocks-only", !tent.f.hosted).say}</Spoken> {to("assets")}</>;
    if (v.liveTradingEnabled === true && v.trencherLiveEnabled !== true && thing !== "coins") return <><Spoken>{why("new-coins-off", !tent.f.hosted).say}</Spoken> {to("huntlive")}</>;
    if (v.trencherFastEnabled !== true) return say.with("stop_slow", { v: <Gold small href={lineHref("fast")}>{say("fast_v0")}</Gold> });
  }
  const { unsellable } = tent.form; return unsellable.length && wayReads(wayOf(tent.f.v), "basketSymbols") ? say.with("basket_hole", { names: list(unsellable, say), v: <Gold small href="/grant">{say("basket_sign")}</Gold> }) : null;
}
