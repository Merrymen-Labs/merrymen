"use client";
/**
 * AN ORDER WHOSE PAGE WENT AWAY BEFORE IT WAS ANSWERED IS LOOKED FOR BY THE NEXT ONE (left-yes.ts).
 *
 * One that is open on the key is followed to its end like any other. Where none is, the conversation says that nobody
 * knows whether it was placed, and where to look, in the words every lost answer gets (confirmWith.ts `orderLost`).
 * It only reads: the yes was given once, to one order.
 */
import { useEffect, useRef } from "react";
import { ownerOfChatKey, type ChatController } from "@/terminal/chat-controller";
import { fetchOpenOrder } from "@/terminal/order-follow";
import { orderLost } from "./confirmWith";
import { forgetYes, leftYes, noteYes, thisTab, waitFor } from "./left-yes";

/** An order may still be on its way in when the page is there again, so a second look follows the first. */
export const AGAIN_MS = 2_500;
const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function useLeftYes(chat: Pick<ChatController, "say" | "followOrder">, chatKey: string | null, sleep: (ms: number) => Promise<void> = later): void {
  const now = useRef({ chat, chatKey }), was = useRef<string | null>(null); now.current = { chat, chatKey };
  useEffect(() => {
    // Whoever left this browser left nothing in it: their conversation goes the same way (chat-controller.ts).
    if (was.current && was.current !== chatKey) forgetYes(ownerOfChatKey(was.current)); was.current = chatKey;
    if (!chatKey) return;
    const owner = ownerOfChatKey(chatKey), left = leftYes(owner); if (!left) return;
    let here = true; const alive = () => here && now.current.chatKey === chatKey, still = () => alive() && leftYes(owner)?.at === left.at;
    void (async () => {
      const wait = waitFor(left, thisTab()); if (wait) await sleep(wait);
      if (!still()) return; if (!(await fetchOpenOrder(owner)) && still()) await sleep(AGAIN_MS);
      if (!still()) return; if (left.asked) noteYes(left.asked);
      await orderLost({ owner, alive, say: (line) => { if (alive()) now.current.chat.say(line); }, followOrder: (id, ms) => { if (alive()) now.current.chat.followOrder(id, ms); }, setProposal: () => {}, refreshSettings: () => {} });
      if (alive()) forgetYes(owner);
    })();
    return () => { here = false; };
  }, [chatKey, sleep]);
}
