"use client";
/**
 * THE DOOR OF THE SOLANA HUT: signing in, and putting two sign-ins right that do not match. Both are named and somebody
 * chooses; nothing here ever switches by itself.
 */
import { solanaAccountLoginText } from "@/lib/solana-sign-in";
import { OnHill } from "../../../../frame/hill";
import { Aside, Gold, Plate, Say, Why } from "../../../../kit";
import { LOGIN_NAMES, type SolanaDesk } from "../../../../logic/useSolanaDesk";
import { Spoken, useWords } from "../../../../words";
import { Golds } from "../drawn";
import { SignIn } from "../sign-in";
import { SOLANA } from "./words";

export function Enter({ d }: { d: SolanaDesk }) {
  const say = useWords("solana", SOLANA), r = d.phase === "refused" ? d.signInRefusal : null, bad = d.error ? <p className="hut-bad" role="alert"><Spoken>{d.error}</Spoken></p> : null;
  return <OnHill key={r ? `repair-${r.problem}` : "enter"} label={say("title")} className="hut hut-in">
    {!r ? <><Say>{say("outSay")}</Say><Why>{say("outWhy")}{d.accountLogin ? ` ${say("outLogin", { login: solanaAccountLoginText(d.accountLogin) })}` : ""}</Why>{bad}<SignIn onDone={d.signedIn} /></>
      : r.problem === "signed-out" ? <><Say>{say("finishSay")}</Say><Why>{say("finishWhy")}</Why>{bad}<SignIn onDone={d.signedIn} /></>
      : r.problem === "expired" ? <><Say>{say("expiredSay")}</Say><Why>{say("expiredWhy")}</Why>{bad}<div className="hut-boards"><Plate onPress={d.onSignOut} busy={d.signingOut} disabled={d.signingOut}>{say(d.signingOut ? "signingOut" : "signInAgain")}</Plate></div></>
      : <Two d={d} opens={r.loginHasAccount === true}>{bad}</Two>}
    <Golds quiet><Gold small href="/money">{say("back")}</Gold></Golds>
  </OnHill>;
}

/** Two logins, both named. The first way keeps the account that is open; the second one says before the press what it opens. */
function Two({ d, opens, children }: { d: SolanaDesk; opens: boolean; children: React.ReactNode }) {
  const say = useWords("solana", SOLANA), account = d.signInRefusal?.account ?? d.accountLogin, login = d.signer.login ?? say("otherLogin"), named = account && account.provider !== "wallet" ? LOGIN_NAMES[account.provider] : null;
  return <><Say>{say("twoSay")}</Say><Why>{say("twoWhy", { account: solanaAccountLoginText(account), login })}</Why>{children}
    {!d.switching && <div className="hut-boards"><Plate onPress={d.onSignOut} busy={d.signingOut} disabled={d.signingOut}>{d.signingOut ? say("signingOut") : named ? say("signInWith", { login: named }) : say("signInAgain")}</Plate></div>}
    <p className="hut-line">{say(opens ? "useOpens" : "useStarts", { login })}</p>
    {d.switching ? <SignIn onDone={d.signedIn} /> : <Aside onPress={d.onSwitch} disabled={d.signingOut}>{say("useThis")}</Aside>}
  </>;
}
