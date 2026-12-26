"use client";
/**
 * THE WAY IN, as far as it goes today: signing in, an invitation, somebody's yes, a wallet of its own. Every one of
 * these stands alone, with the one thing to do. Getting money out is under each of them.
 */
import { usePilotAccess } from "@/pilot/usePilotAccess";
import { useFrame, useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { Gold, Mist, Plate, Say, Trouble, Why } from "../../../../kit";
import type { PerpsDeskState } from "../../../../logic/usePerpsDesk";
import { useWords } from "../../../../words";
import { Golds, OnDoor } from "../drawn";
import { SignIn } from "../sign-in";
import { standAt } from "../stands";
import { PERPS } from "../words";

export function WayIn({ d }: { d: PerpsDeskState }) {
  const say = useWords("perps", PERPS), o = useOwner(), f = useFrame(), stranger = o.account?.session.hosted === true && !o.account.session.address;
  return <>
    {d.phase !== "checking" && <OnDoor quiet={d.phase === "unread"}>{say(d.phase === "unread" ? "plankUnread" : "plank")}</OnDoor>}
    {/* While the wallet is being read the hill already stands where the front will stand, so nothing jumps when the answer comes. */}
    <OnHill label={say("title")} top={d.phase === "checking" && !stranger && !f.here.open ? standAt(f, 300) : "rest"} className="hut hut-in">
      {d.phase === "checking" ? <Mist>{say("reading")}</Mist>
        : d.phase === "unread" ? <Trouble onRetry={d.refresh} busy={d.busy} retry={say("refresh")}>{say("accountUnread")} {d.error}</Trouble>
        : d.phase === "signed-out" ? <><Say>{say("outSay")}</Say><Why>{say("what1")} {say("what2")} {say("outWhy")}</Why><SignIn onDone={() => { void o.refreshAccount(); d.refresh(); }} /><Golds><Gold href="/perps/join">{say("haveCode")}</Gold></Golds></>
        : <Invited />}
      {/* Prices are open to everybody, with a wallet or without one. */}
      <Golds quiet><Gold small href="/perps#market">{say("market")}</Gold><Gold small href="/withdraw?wallet=perps">{say("out")}</Gold><Gold small href="/perps#stop-all">{say("stopAll")}</Gold></Golds>
    </OnHill>
  </>;
}

/** Signed in, and there is no Perps wallet yet. */
function Invited() {
  const say = useWords("perps", PERPS), p = usePilotAccess(), s = p.access?.status, code = <div className="hut-boards"><Plate href="/perps/join">{say("haveCode")}</Plate></div>;
  if (p.state === "loading") return <Mist>{say("reading")}</Mist>;
  // Not known whether they are invited: the code and the wallet both stay within reach, and the server decides.
  if (p.state !== "ready") return <><Trouble onRetry={p.refresh} retry={say("refresh")}>{say("inviteUnread")} {p.error}</Trouble><Golds><Gold href="/perps/join">{say("haveCode")}</Gold><Gold href="/create?for=perps">{say("setUp")}</Gold></Golds></>;
  if (s === "allowed") return p.access!.paperAvailable
    ? <><Say>{say("yesSay")}</Say><Why>{say("yesWhy")}</Why><div className="hut-boards"><Plate href="/create?for=perps">{say("setUp")}</Plate></div></>
    : <><Say>{say("nextSay")}</Say><Why>{say("nextWhy")}</Why></>;
  if (s === "pending") return <><Say>{say("waitSay")}</Say><Why>{say("waitWhy")}</Why><div className="hut-boards"><Plate small onPress={p.refresh}>{say("refresh")}</Plate></div></>;
  if (s === "revoked") return <><Say>{say("offSay")}</Say><Why>{say("offWhy")}</Why><div className="hut-boards"><Plate small onPress={p.refresh}>{say("refresh")}</Plate></div></>;
  return <><Say>{say("inviteSay")}</Say><Why>{say("what1")} {say("what2")} {say("inviteWhy")}</Why>{code}</>;
}
