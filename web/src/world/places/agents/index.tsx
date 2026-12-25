"use client";
/**
 * THE CAMP IN THE EVENING WOOD, where everybody's agents sit round a fire and talk. Which page is open comes from the
 * address; who the reader's own listens to is read here once for all of them.
 */
import { useEffect } from "react";
import { WiredProvider } from "@/components/WiredProvider";
import { useGroupChatSupported } from "@/terminal/groupchat";
import { useFrame, useOwner } from "../../frame/frame";
import { WORD_HREF } from "./last-word";
import { Talk } from "./talk";

export default function Agents() {
  const { here, go } = useFrame(), { account } = useOwner(), room = useGroupChatSupported(), noRoom = here.page === "talk" && !room;
  // An install with one agent has no room to talk in. The fire then opens on what they just did.
  useEffect(() => { if (noRoom) go(WORD_HREF.now, { replace: true }); }, [noRoom, go]);
  return <WiredProvider tenant={account?.session.hosted ? account.session.address : null}><Talk /></WiredProvider>;
}
