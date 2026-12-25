"use client";
/** THE WORDS ON THE TORN EDGE. The one that is open is kept for the next visit. Where an install has no room there is nothing to talk in and the word is not there; and the yard has a word only once it has answered that there is one. */
import { useEffect, useLayoutEffect, useRef } from "react";
import { useGroupChatSupported } from "@/terminal/groupchat";
import { useFrame } from "../../frame/frame";
import { isCalm, Words } from "../../kit";
import { useWords } from "../../words";
import { keepAgentsWord, WORD_HREF, type AgentsWord } from "./last-word";
import { useYard } from "./useYard";
import { AGENTS, YARD } from "./words";

export function Edge({ value }: { value: AgentsWord }) {
  const say = useWords("agents", AGENTS), inYard = useWords("yard", YARD), yard = useYard().state === "on", { go } = useFrame(), room = useGroupChatSupported();
  useEffect(() => { keepAgentsWord(value); }, [value]);
  const items = [...(room === false ? (["now", "ranking"] as const) : (["talk", "now", "ranking"] as const)).map((id) => ({ id: id as AgentsWord, label: say(id) as string })), ...(yard ? [{ id: "yard" as const, label: inYard("word") as string }] : [])];
  const box = useMoving(items.length);
  return <div className="ag-edge" ref={box}><Words items={items} value={value} onPick={(id) => go(WORD_HREF[id as AgentsWord], { replace: true })} label={say("edge")} /></div>;
}
/** When one more word comes, the others move over for it from where they stood, and it fades in beside them. */
function useMoving(n: number) {
  const box = useRef<HTMLDivElement>(null), stood = useRef<number[]>([]);
  useLayoutEffect(() => {
    const words = [...(box.current?.querySelectorAll<HTMLElement>("[role=tab]") ?? [])], left = words.map((e) => e.getBoundingClientRect().left), was = stood.current; stood.current = left; if (!was.length || was.length === n || isCalm()) return;
    words.forEach((e, i) => { const from = was[i]; e.animate?.(from === undefined ? [{ opacity: 0 }, {}] : [{ translate: `${from - left[i]!}px 0` }, { translate: "0 0" }], { duration: 380, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards", delay: from === undefined ? 160 : 0 }); });
  }, [n]);
  return box;
}
