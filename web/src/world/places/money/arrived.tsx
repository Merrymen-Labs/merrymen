"use client";
/** IS IT IN? While it is on its way one line says so; when it is in, the page says how much, once, and what comes next. */
import { usd } from "@/lib/format";
import { RELAY_ACTIVITY_URL } from "@/lib/relay-deposit";
import { InSky } from "../../frame/hill";
import { Big, Gold, Plate, Say, Why, type ArtName } from "../../kit";
import { useWords } from "../../words";
import { HOME } from "../home/words";
import { Boards, Golds, Line } from "./bits";
import type { Came } from "./came";
import { amount } from "./figures";
import { MONEY } from "./words";

/**
 * What the balance says so far, and where to look when it says nothing. `straight`: sent to the address by hand, so that is
 * the chain and not Relay. Nobody here knows whether anything was signed or sent, so nothing is said to be on its way.
 */
export function OnTheWay({ came, straight, chain, alone }: { came: Exclude<Came, IsIn>; straight: boolean; chain: string; /** It is what the page is about. */ alone?: boolean }) {
  const say = useWords("money", MONEY), look = came.kind === "waiting" || came.kind === "maybe" ? null : <Gold small href={straight ? chain : RELAY_ACTIVITY_URL}>{say(straight ? "onChain" : "onRelay")}</Gold>;
  const [what, more, art] = ((): [string, string, ArtName] => {
    switch (came.kind) {
      case "waiting": return [say("watching"), straight ? "" : say("afterSign"), "basket"];
      case "maybe": return [say("rose", { usd: usd(came.usd) }), say("maybe"), "basket"];
      case "part": return [say("part", { usd: amount(came.usd) }), say("partWhy"), "coin"];
      case "late": return [say(came.traded ? "cantTell" : "notYet"), say(came.traded ? "lateTraded" : straight ? "lateStraight" : "late"), "basket"];
      case "unread": return [say("unreadCash"), say("unreadCashWhy"), "warning"];
      case "blind": return [say("cantTell"), `${say("blind")}${came.usd === null ? "" : ` ${say("blindNow", { usd: amount(came.usd) })}`}`, "warning"];
    }
  })();
  if (alone) return <div role="status"><Say size="m">{what}</Say>{(more || look) && <Why>{more} {look}</Why>}</div>;
  return <Line art={art} sways={art === "basket"} live>{what} {more} {look}</Line>;
}

type IsIn = Extract<Came, { kind: "in" | "rose" }>;
/** The number stands in the sky while the sack is carried to the chest. */
export function ArrivedSky({ came }: { came: IsIn }) {
  const say = useWords("money", MONEY), exact = came.kind === "in", text = usd(came.usd);
  return <InSky className="mny-sky"><Big label={say(exact ? "isIn" : "rose", { usd: text })} roll>{text}</Big><p className="mw-air mny-under">{say(exact ? "justIn" : "moreCash")}</p></InSky>;
}
export function Arrived({ came, waits, needsFee, onRead }: {
  came: IsIn; /** Something keeps the agent from trading. */ waits: boolean; needsFee: boolean;
  /** It was read; then go there. */ onRead: (href: string) => void;
}) {
  const say = useWords("money", MONEY), home = useWords("home", HOME), exact = came.kind === "in";
  return <>
    <div role="status"><Say size="m">{say(exact ? "inChest" : "roseSay")}</Say></div>
    <Why>{!exact ? say("roseWhy") : needsFee ? say("road") : say(waits ? "liesThere" : "tradesIt")}</Why>
    <Boards>{needsFee ? <Plate onPress={() => onRead("/deposit#ether")}>{home("addEther")}</Plate> : <Plate onPress={() => onRead("/home")}>{say("takeHome")}</Plate>}</Boards>
    <Golds>{needsFee && <Gold onPress={() => onRead("/home")}>{say("takeHome")}</Gold>}<Gold onPress={() => onRead("/deposit")}>{say("addMore")}</Gold></Golds>
  </>;
}
