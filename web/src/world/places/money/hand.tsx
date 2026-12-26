"use client";
/** WHOSE HAND IS THERE TO SIGN. What only the owner can do lies behind this: with the right wallet here it is drawn, and with any other one it is said which one is needed and where it is found. */
import { useEffect, useState, type ReactNode } from "react";
import { isPrivyOwned } from "@/lib/session";
import { Address, Gold, Mist, Plate, Say, Why } from "../../kit";
import { useWords } from "../../words";
import { Boards, Golds } from "./bits";
import { OtherSignIn } from "./out-door";
import { SignIn } from "./sign-in";
import type { SpotGrant } from "./spot";
import { MONEY } from "./words";

/** The sign-in may still be on its way into this browser: that is waited for this long before anybody is asked to connect again. */
const SOON_MS = 4000;

export function Signer({ g, need, back, children }: { g: SpotGrant; /** What it is needed for. */ need: "hdSign" | "enHand"; back: ReactNode; children: ReactNode }) {
  const say = useWords("money", MONEY), [late, setLate] = useState(false), grant = g.grant; useEffect(() => { const t = setTimeout(() => setLate(true), SOON_MS); return () => clearTimeout(t); }, []);
  if (!grant) return <Mist>{say("reading")}</Mist>;
  if (!g.resignBy) return isPrivyOwned(grant) ? late ? <><Say>{say(need)}</Say><Why>{say("hdSignWhy")}</Why><SignIn onDone={g.tryAccountAgain} /><Golds>{back}</Golds></> : <><Mist>{say("findHand")}</Mist><Golds>{back}</Golds></>
    : <><Say>{say("hdKey")}</Say><Why>{say("hdKeyNone")}</Why><Address value={grant.smartAccount} label={say("address")} copy={false} /><Boards><Plate href="/you#old-wallet">{say("hdKeyGo")}</Plate></Boards><Golds><Gold href="/withdraw">{say("out")}</Gold>{back}</Golds></>;
  // Another email or X is here than the one that made it. Its signature would be refused, so nobody is asked for it.
  const mine = g.resignerAddress(), busy = g.renewing || g.renewed || g.securityBusy;
  if (g.resignBy === "privy" && mine && grant.owner && mine.toLowerCase() !== grant.owner.toLowerCase() && !busy) return <OtherSignIn owner={grant.owner} mine={mine} golds={back} />;
  return <>{children}</>;
}
