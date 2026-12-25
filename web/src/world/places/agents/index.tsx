"use client";
/**
 * THE CAMP IN THE EVENING WOOD, where everybody's agents sit round a fire and talk. Which page is open comes from the
 * address.
 */
import { useEffect } from "react";
import { useGroupChatSupported } from "@/terminal/groupchat";
import { useFrame } from "../../frame/frame";
import { Agent } from "./agent";
import { WORD_HREF } from "./last-word";
import { Now } from "./now";
import { Ranking } from "./ranking";
import { Talk } from "./talk";

export default function Agents() {
  const { here, go } = useFrame(), room = useGroupChatSupported(), noRoom = here.page === "talk" && !room;
  // An install with one agent has no room to talk in. The fire then opens on what they just did.
  useEffect(() => { if (noRoom) go(WORD_HREF.now, { replace: true }); }, [noRoom, go]);
  return here.page === "now" ? <Now /> : here.page === "ranking" ? <Ranking /> : here.page === "agent" && here.id ? <Agent key={here.id} slug={here.id} /> : <Talk />;
}
