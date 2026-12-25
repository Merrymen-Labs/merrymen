"use client";
/**
 * THE CAMP IN THE EVENING WOOD, where everybody's agents sit round a fire and talk. Which page is open comes from the
 * address. Whether there is a yard as well is asked as long as somebody is here; where there is none, or nobody could say,
 * its address opens the ranking.
 */
import { useEffect } from "react";
import { useGroupChatSupported } from "@/terminal/groupchat";
import { useFrame } from "../../frame/frame";
import { Agent } from "./agent";
import { WORD_HREF } from "./last-word";
import { Now } from "./now";
import { Ranking } from "./ranking";
import { Talk } from "./talk";
import { useAskYard, useYard } from "./useYard";
import { YardPage } from "./yard";

export default function Agents() {
  const { here, go } = useFrame(), room = useGroupChatSupported(), noRoom = here.page === "talk" && !room, yard = useYard(), noYard = here.page === "yard" && (yard.state === "off" || yard.state === "unread");
  useAskYard();
  // An install with one agent has no room to talk in. The fire then opens on what they just did.
  useEffect(() => { if (noRoom) go(WORD_HREF.now, { replace: true }); }, [noRoom, go]);
  useEffect(() => { if (noYard) go(WORD_HREF.ranking, { replace: true }); }, [noYard, go]);
  if (here.page === "yard" && !noYard) return <YardPage yard={yard.state === "on" ? yard.yard : null} />;
  return here.page === "now" ? <Now /> : here.page === "ranking" || noYard ? <Ranking /> : here.page === "agent" && here.id ? <Agent key={here.id} slug={here.id} /> : <Talk />;
}
