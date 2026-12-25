"use client";
/** WHAT HOLDS EVERYTHING BACK, said once over the coins in Home's own words, with the one thing that helps. Null: nothing does, so a coin may be sold if nothing is wrong with the coin itself. */
import type { ReactNode } from "react";
import { useFrame, useOwner } from "../../../frame/frame";
import { useNow } from "../../../frame/now";
import { Bow, Gold } from "../../../kit";
import { clock, day, when } from "../../../logic/at";
import type { Kind } from "../../../logic/sentence";
import { useWords } from "../../../words";
import { HOME } from "../words";
import { noFeeKey } from "../worth";

type Key = keyof typeof HOME;
const SAYS: Partial<Record<Kind, readonly [Key, Key]>> = {
  check: ["check", "checkWhy"], stopped: ["stopped", "stoppedWhy"], picked: ["picked", "pickedWhy"], "picked-late": ["late", "lateWhy"], old: ["old", "oldWhy"], chain: ["chain", "chainWhy"], wide: ["wide", "wideWhy"],
  held: ["held", "heldWhy"], "not-open": ["notOpen", "notOpenWhy"], "no-executor": ["noExecutor", "noExecutorWhy"], "switched-off": ["switchedOff", "switchedOffWhy"], "no-fee": ["noFee", "noFeeWhy"],
  // These have a time in them.
  stopping: ["sending", "stoppingWhy"], ended: ["endedSome", "endedWhy"], silent: ["silentSome", "silentWhy"],
};

export interface Standing { head: string; why: string; help: ReactNode }
export function useStanding(): Standing | null {
  const o = useOwner(), { s, why, stop, nowMs, simulated } = useNow(), { go } = useFrame(), say = useWords("home", HOME), k = s.kind, keys = SAYS[k];
  // Practice goes on while real trading is closed or switched off.
  if (!keys || (simulated && (k === "not-open" || k === "switched-off"))) {
    // A pause sent from Telegram and the owner's own stop contract hold every order back, and only the server knows of them. Its sentence says whose job that is.
    return why && (why.code === "paused" || why.code === "own-breaker") ? { head: why.say, why: "", help: null } : null;
  }
  const at = s.atMs, head = k === "no-fee" ? say(noFeeKey(o.account)) : at === null ? say(keys[0]) : k === "ended" ? say("ended", { day: day(at, nowMs) }) : k === "silent" ? say("silent", { when: when(at, nowMs) }) : k === "stopping" && stop.phase === "accepted" ? say("stopping", { time: clock(at) }) : say(keys[0]);
  const help = k === "ended" || k === "old" || k === "chain" || k === "wide" ? <Bow small onDraw={() => go(o.resignHref)}>{say(k === "chain" ? "signChain" : "renew")}</Bow>
    : k === "check" ? <Gold href="/money">{say("where")}</Gold> : k === "switched-off" ? <Gold href="/settings#real-money">{say("turnOn")}</Gold> : k === "no-fee" ? <Gold href="/deposit#ether">{say("addEther")}</Gold> : null;
  return { head, why: say(keys[1]), help };
}
