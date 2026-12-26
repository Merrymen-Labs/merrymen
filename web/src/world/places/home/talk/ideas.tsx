"use client";
/**
 * WHAT CAN I ASK? Four kinds of things, a few words each. A touch puts them on the line and sends nothing: whoever asks
 * for the first time sees what they are about to say. And what a short touch on Home's horn does is chosen here too.
 */
import type { ReactNode } from "react";
import { useOwner } from "../../../frame/frame";
import { Gold } from "../../../kit";
import type { Talk } from "../../../logic/useTalk";
import { useVoice } from "../../../logic/useVoice";
import { useWords } from "../../../words";
import { HOMETALK } from "./words";

/** A name that is only the end of an address says nothing in a question. */
const spoken = (s: string | null | undefined) => (s && !/^0x|^T[0-9A-F]{6,}$/i.test(s) && s.length <= 12 ? s : null);

export function Ideas({ t, onFill }: { t: Talk; onFill: (words: string) => void }) {
  const { live } = useOwner(), say = useWords("talk", HOMETALK), voice = useVoice(), held = t.positions.map((p) => spoken(p.symbol)).find(Boolean) ?? null, traded = spoken(t.latest?.action === "buy" ? t.latest.symbol : null) ?? held, wanted = live.tokens.map((x) => spoken(x.symbol)).find((s) => s && s !== held) ?? null;
  const groups: [string, (string | null)[]][] = [
    [say("gAsk"), [say("eDoing"), traded ? say("eWhy", { coin: traded }) : null, say("eLimits")]],
    [say("gTrade"), [wanted ? say("eBuy", { coin: wanted }) : null, held ? say("eSell", { coin: held }) : null]],
    [say("gChange"), [say("eSize"), say("eName"), say("ePaper")]],
    [say("gGo"), [say("eAdd"), say("eOut")]],
  ];
  const one = (words: string): ReactNode => <li key={words}><Gold small onPress={() => onFill(words)}>{words}</Gold></li>;
  return <div className="t-ideas"><p className="t-ideas-how">{say("askNote")}</p>
    {groups.map(([head, all]) => { const some = all.filter((w): w is string => !!w); return some.length ? <section key={head}><h2>{head}</h2><ul>{some.map(one)}</ul></section> : null; })}
    {voice.canHear ? <p className="t-ideas-how">{say.with("tapOpens", { does: <Gold small onPress={() => voice.setTapTalks(!voice.tapTalks)}>{say(voice.tapTalks ? "tapListens" : "tapWrites")}</Gold> })}</p> : null}
  </div>;
}
