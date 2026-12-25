"use client";
/** THE THREE WORDS ON THE TORN EDGE. The one that is open is kept for the next visit; where an install has no room, there is nothing to talk in and the word is not there. */
import { useEffect } from "react";
import { useGroupChatSupported } from "@/terminal/groupchat";
import { useFrame } from "../../frame/frame";
import { Words } from "../../kit";
import { useWords } from "../../words";
import { keepAgentsWord, WORD_HREF, type AgentsWord } from "./last-word";
import { AGENTS } from "./words";

export function Edge({ value }: { value: AgentsWord }) {
  const say = useWords("agents", AGENTS), { go } = useFrame(), room = useGroupChatSupported();
  useEffect(() => { keepAgentsWord(value); }, [value]);
  const items = (room === false ? (["now", "ranking"] as const) : (["talk", "now", "ranking"] as const)).map((id) => ({ id, label: say(id) }));
  return <Words items={items} value={value} onPick={(id) => go(WORD_HREF[id as AgentsWord], { replace: true })} label={say("edge")} />;
}
