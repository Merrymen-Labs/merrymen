"use client";
/**
 * SIGNING IN, at the door of a hut. Which of the two ways it is was decided when the app was built. It stays where it is
 * from the first press until it is done: taking it away while a window is open would cancel it.
 */
import { privyEnabled } from "@/lib/privy-client";
import { announceSignedIn } from "@/lib/resign-anchor";
import { startReason, usePrivySignIn } from "../../../logic/usePrivySignIn";
import { useWalletSignIn } from "../../../logic/useWalletSignIn";
import { Aside, Plate } from "../../../kit";
import { useWords, Spoken } from "../../../words";
import { DOOR } from "./words";

/** Pages that were opened signed out hear of it first, then this one goes on. */
export function SignIn({ onDone }: { onDone: () => void }) {
  const done = () => { announceSignedIn(); onDone(); };
  return privyEnabled() ? <Known onDone={done} /> : <OwnWallet onDone={done} />;
}

const Line = ({ children }: { children: string }) => <p className="hut-line">{children}</p>;
function Known({ onDone }: { onDone: () => void }) {
  const say = useWords("door", DOOR), s = usePrivySignIn({ onDone });
  if (s.start === "loading") return <div className="hut-sign"><Plate disabled>{say("loading")}</Plate></div>;
  if (s.start === "stuck") return <div className="hut-sign">
    <p className="hut-bad" role="alert">{s.startError ? say("stuck", { why: startReason(s.startError) }) : say("slow")}</p><Line>{say("stuckWhy")}</Line>
    <div className="hut-boards"><Plate small disabled={s.restarting} onPress={s.tryAgain}>{say("again")}</Plate><Plate small disabled={s.restarting} onPress={s.resetSignIn}>{say("reset")}</Plate></div><Line>{say("resetWhy")}</Line>
  </div>;
  const step = s.phase === "authorising" ? "stepWindow" : s.phase === "provisioning" ? "stepWallet" : s.phase === "proving" ? "stepSign" : null;
  return <div className="hut-sign">
    {s.choosing ? <><div className="hut-boards" role="group" aria-label={say("ways")}><Plate small onPress={s.signInWithEmail}>{say("email")}</Plate><Plate small onPress={s.signInWithX}>{say("x")}</Plate></div><Line>{say("same")}</Line></>
      : <Plate disabled={s.waiting} busy={s.waiting} onPress={s.continueSignIn}>{s.label}</Plate>}
    <div role="status" aria-live="polite">{step && <Line>{say(step)}</Line>}</div>
    {s.error && <p className="hut-bad" role="alert"><Spoken>{s.error}</Spoken></p>}
    {s.canStartOver && <Aside disabled={s.phase === "resetting"} onPress={() => void s.startOver()}>{say("over")}</Aside>}
  </div>;
}
function OwnWallet({ onDone }: { onDone: () => void }) {
  const say = useWords("door", DOOR), s = useWalletSignIn({ onDone });
  return <div className="hut-sign"><Plate busy={s.busy} disabled={s.busy} onPress={() => void s.signIn()}>{say(s.busy ? "waiting" : "wallet")}</Plate><Line>{say("walletWhy")}</Line>{s.error && <p className="hut-bad" role="alert"><Spoken>{s.error}</Spoken></p>}</div>;
}
