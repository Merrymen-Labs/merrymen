"use client";
/** THE TALK HILL, and what stands there when there is nobody to talk to. */
import { useEffect, type ReactNode } from "react";
import { useFrame, useOwner } from "../../../frame/frame";
import { OnHill } from "../../../frame/hill";
import { useNow } from "../../../frame/now";
import { Gold, Plate, Say, Why } from "../../../kit";
import { useWords } from "../../../words";
import { askHref } from "../../first/ask/address";
import { Talker } from "./talker";
import { HOMETALK } from "./words";

export default function TalkPage() {
  const { mine, mineSlug } = useOwner(), { world } = useFrame();
  useEffect(() => { world.go("home", "talk"); }, [world]);
  return mine ? <Talker key={mineSlug ?? ""} mine={mine} /> : <Nobody />;
}

/** Not read yet, not reached, signed out, stopped, or nobody made: each says which, and the one thing to do. */
function Nobody() {
  const o = useOwner(), { s } = useNow(), say = useWords("talk", HOMETALK), out = !!o.account && o.account.session.hosted && !o.account.session.address;
  const one = (head: string, why?: ReactNode, todo?: ReactNode) => <OnHill label={head} top="half" className="t-nobody"><div className="t-clean"><Say as="h1" size="l">{head}</Say>{why ? <Why>{why}</Why> : null}{todo ? <div className="t-do">{todo}</div> : null}</div></OnHill>;
  // Whoever stands in the picture then is nobody's: signed in or not, the same is to be done.
  const none = one(say("signedOut"), say("signedOutWhy"), <><Plate href="/create">{say("makeYours")}</Plate><Gold href={askHref()}>{say("askFirst")}</Gold></>); if (out) return none;
  if (s.kind === "unreached" || (!o.account && o.accountFailed) || (o.portfolioRead === "unreadable" && o.owner.kind === "live")) return one(say("unread"), say("unreadWhy"), <Plate small busy={o.accountBusy} onPress={o.refreshAccount}>{say("tryNow")}</Plate>);
  if (o.owner.kind === "stopped-stored" || o.owner.kind === "stopped-removed") return one(say("stopped"), say("stoppedWhy"), <Plate href="/home#start">{say("startAgain")}</Plate>);
  if (!o.account || o.ownerChecking || o.owner.kind === "checking" || o.owner.kind === "live") return one(say("reading"));
  return none;
}
