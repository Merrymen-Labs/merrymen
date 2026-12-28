"use client";
/**
 * STARTING AGAIN, as it stands on Home while the agent is stopped. One press leads on, and nothing here signs: where this
 * browser holds the old permission it is the page that renews it, everywhere else /home#start (start-page.tsx). Money in an
 * account this sign-in does not open comes first, because starting again leaves it where it is.
 */
import { useFrame, useOwner } from "../../frame/frame";
import { Gold, Plate, Trouble, Why } from "../../kit";
import { KnownBow } from "../../parts/known-bow";
import { toTheCent } from "../../logic/amount";
import { START } from "../../logic/stop-words";
import { RENEW, useStartAgain, type StartAgain } from "../../logic/useStartAgain";
import { useWords } from "../../words";
import { HOME } from "./words";

export const AGAIN = "/home#start";

export default function Start() {
  const o = useOwner(), { low } = useFrame(), say = useWords("home", HOME), start = useWords("start", START), it = useStartAgain({ account: o.account, accountFailed: o.accountFailed, refreshAccount: o.refreshAccount });
  switch (it.phase) {
    case "unread": return <div className="home-start"><Unread it={it} /></div>;
    case "renew": return <div className="home-start"><Renew it={it} /></div>;
    // Whether the wallet of the sign-in is here yet makes no difference before the page that needs it is open.
    case "connect": case "number": return <div className="home-start">{it.oldAccount
      ? <><Why lines={/* in the lowest window the board below has to be in sight too */ low === 2 ? 2 : 4}>{start("elsewhere")}</Why><Plate href="/withdraw">{say("takeOut")}</Plate><p className="home-row"><Gold small href={AGAIN}>{start("bow")}</Gold></p></>
      : <><Plate href={AGAIN}>{start("bow")}</Plate><p className="home-row"><Out /></p></>}</div>;
    default: return <div className="home-start"><Reading /></div>;
  }
}

export const Reading = () => <p className="mw-quiet" role="status">{useWords("home", HOME)("reading")}</p>;
export const Out = () => <Gold small href="/withdraw">{useWords("home", HOME)("takeOut")}</Gold>;
/** The page with the permission this browser holds: a full load, because what is open there was read before the stop. */
export const Permission = () => <Gold small href={RENEW}>{useWords("start", START)("page")}</Gold>;

export function Unread({ it }: { it: StartAgain }) {
  const start = useWords("start", START); return <><Trouble onRetry={it.readAgain}>{start("unread")}</Trouble><p className="home-row"><Out /><Permission /></p></>;
}
export function Renew({ it }: { it: StartAgain }) {
  const start = useWords("start", START), { limits } = it;
  return <>{limits && <Why>{start("ask", { buy: toTheCent(limits.perTradeUsdg), day: toTheCent(limits.dailyUsdg) })}</Why>}<KnownBow what="permission" onDraw={it.startAgain}>{start("bow")}</KnownBow><Why quiet>{start("renew")}</Why><p className="home-row"><Out /></p></>;
}
