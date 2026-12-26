"use client";
/**
 * SIGNING IN, HERE, so that somebody can go on with their money. Two boards, email or X; without that service the wallet
 * in this browser. It stays where it stands from the first press until it is done: taking it away would cancel it.
 */
import { useEffect, useRef } from "react";
import { privyEnabled } from "@/lib/privy-client";
import { announceSignedIn } from "@/lib/resign-anchor";
import { Gold, Plate, Why } from "../../kit";
import { startReason, usePrivySignIn } from "../../logic/usePrivySignIn";
import { useWalletSignIn } from "../../logic/useWalletSignIn";
import { useWords, Spoken } from "../../words";
import { Boards, Golds } from "./bits";
import { MONEY } from "./words";

type Its = { onDone: () => void; /** From the first press until it is known: whoever draws this must leave it where it is. */ onBusy?: (on: boolean) => void };
/** The rest of the page hears of it first, then this one goes on. */
export function SignIn({ onDone, onBusy }: Its) {
  const done = () => { announceSignedIn(); onDone(); };
  return privyEnabled() ? <Known onDone={done} onBusy={onBusy} /> : <OwnWallet onDone={done} onBusy={onBusy} />;
}
function useTold(busy: boolean, onBusy: Its["onBusy"]) { const tell = useRef(onBusy); tell.current = onBusy; useEffect(() => { tell.current?.(busy); }, [busy]); useEffect(() => () => tell.current?.(false), []); }
function Known({ onDone, onBusy }: Its) {
  const say = useWords("money", MONEY), s = usePrivySignIn({ onDone }); useTold(["authorising", "provisioning", "proving", "resetting"].includes(s.phase), onBusy);
  if (s.start === "loading") return <><Boards><Plate disabled>{say("siEmail")}</Plate><Plate disabled>{say("siX")}</Plate></Boards><p className="mny-told" role="status">{say("reading")}</p></>;
  if (s.start === "stuck") return <><p className="mny-told mny-told-no" role="alert">{s.startError ? say("siStuck", { why: startReason(s.startError) }) : say("siSlow")}</p><Why quiet>{say("siStuckWhy")}</Why>
    <Boards><Plate busy={s.restarting} onPress={s.tryAgain}>{say("retry")}</Plate></Boards><Golds><Gold busy={s.restarting} onPress={s.resetSignIn}>{say("siReset")}</Gold></Golds><Why quiet>{say("siResetWhy")}</Why></>;
  const now = s.phase === "authorising" ? "siWindow" : s.phase === "provisioning" ? "siMaking" : s.phase === "proving" ? "siProving" : null;
  return <>
    <Boards>{s.choosing ? <><Plate onPress={s.signInWithEmail}>{say("siEmail")}</Plate><Plate onPress={s.signInWithX}>{say("siX")}</Plate></>
      : s.phase === "error" || s.phase === "idle" ? <Plate onPress={s.continueSignIn}>{say(s.phase === "error" ? "retry" : "siOn")}</Plate> : <Plate busy>{say("reading")}</Plate>}</Boards>
    <p className="mny-told" role="status">{now ? say(now) : ""}</p>{s.error && <p className="mny-told mny-told-no" role="alert"><Spoken>{s.error}</Spoken></p>}
    {s.canStartOver && <Golds><Gold busy={s.phase === "resetting"} onPress={() => void s.startOver()}>{say("siOver")}</Gold></Golds>}
  </>;
}
function OwnWallet({ onDone, onBusy }: Its) {
  const say = useWords("money", MONEY), s = useWalletSignIn({ onDone }); useTold(s.busy, onBusy);
  return <><Boards><Plate busy={s.busy} onPress={() => void s.signIn()}>{say("siWallet")}</Plate></Boards><Why quiet>{say("siWalletWhy")}</Why>{s.error && <p className="mny-told mny-told-no" role="alert"><Spoken>{s.error}</Spoken></p>}</>;
}
